import * as THREE from 'three';
import { assetManager } from '../assets/AssetManager.js';
import { makeCheapTree } from './LODHelper.js';

/**
 * TreeSystem — LOD-based instanced trees with real instance culling.
 * LOD0 (near): full CommonTree_1 GLB mesh — auto-scaled so its height matches LOD1
 * LOD1 (mid):  cheap 3-cone pine tree
 * Beyond lod1Dist: GPU doesn't draw them at all (inst.count trick)
 *
 * NOTE: Meshopt-compressed geometry stores positions/normals as normalized
 * Int16. We dequantize to Float32 BEFORE applying any matrix transform,
 * otherwise applyMatrix4 clamps values to [-1,1] and squashes the mesh.
 */
export class TreeSystem {
  constructor(game, terrainSystem, options = {}) {
    this.game = game;
    this.terrain = terrainSystem;

    this.count      = options.count      ?? 40;
    this.areaSize   = options.areaSize   ?? 180;
    this.minSpacing = options.minSpacing ?? 8;
    this.modelPath  = options.modelPath  ?? '/models/CommonTree_1_opt.glb';

    this.collisionRadius = options.collisionRadius ?? 1.0;
    this.collisions = options.collisions ?? null;

    this.lod0Dist = options.lod0Dist ?? 20;
    this.lod1Dist = options.lod1Dist ?? 40;

    this.cullInterval = options.cullInterval ?? 0.25;

    this.template = null;
    this._placements = [];
    this._lod0Instances = [];
    this._lod1Instances = [];
    this._cullTimer = 0;
    this._dummy = new THREE.Object3D();
    this._lod0BakeScale = 1;
  }

  async load() {
    try {
      const gltf = await assetManager.load(this.modelPath);
      this.template = gltf.scene;

      this.template.updateMatrixWorld(true);
      this.template.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
          o.material = o.material.clone();
        }
      });

      // Measure real heights of both LODs using float geometry
      const lod0Height = this._measureHeightAfterDequant(this.template);
      const cheap = makeCheapTree();
      cheap.updateMatrixWorld(true);
      const lod1Height = this._measureHeightAfterDequant(cheap);

      this._lod0BakeScale = lod1Height / lod0Height;

      console.log(
        `[TreeSystem] LOD0 h=${lod0Height.toFixed(2)}, ` +
        `LOD1 h=${lod1Height.toFixed(2)}, ` +
        `bake=${this._lod0BakeScale.toFixed(3)}`
      );

      this._generatePlacements();
      this._buildLOD0();
      this._buildLOD1();
      this._registerCollisions();
      this._applyCulling();
    } catch (err) {
      console.error('[TreeSystem] Failed:', this.modelPath, err);
    }
  }

  /**
   * Clone geometry and dequantize normalized (meshopt) position/normal
   * attributes to Float32 so applyMatrix4 won't clamp them.
   */
  _dequantGeo(geo) {
    const g = geo.clone();

    const pos = g.getAttribute('position');
    if (pos && pos.normalized) {
      const arr = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) {
        arr[i * 3 + 0] = pos.getX(i);
        arr[i * 3 + 1] = pos.getY(i);
        arr[i * 3 + 2] = pos.getZ(i);
      }
      g.setAttribute('position', new THREE.BufferAttribute(arr, 3, false));
    }

    const nrm = g.getAttribute('normal');
    if (nrm && nrm.normalized) {
      const arr = new Float32Array(nrm.count * 3);
      for (let i = 0; i < nrm.count; i++) {
        arr[i * 3 + 0] = nrm.getX(i);
        arr[i * 3 + 1] = nrm.getY(i);
        arr[i * 3 + 2] = nrm.getZ(i);
      }
      g.setAttribute('normal', new THREE.BufferAttribute(arr, 3, false));
    }

    // UV and color can also be normalized in meshopt — dequantize too
    for (const name of ['uv', 'uv2', 'color']) {
      const a = g.getAttribute(name);
      if (a && a.normalized) {
        const itemSize = a.itemSize;
        const arr = new Float32Array(a.count * itemSize);
        for (let i = 0; i < a.count; i++) {
          for (let k = 0; k < itemSize; k++) {
            arr[i * itemSize + k] = a.getComponent(i, k);
          }
        }
        g.setAttribute(name, new THREE.BufferAttribute(arr, itemSize, false));
      }
    }

    return g;
  }

  _measureHeightAfterDequant(root) {
    // Temporarily dequantize in place (doesn't change the source)
    const box = new THREE.Box3();
    const tmp = new THREE.Vector3();
    root.updateMatrixWorld(true);
    root.traverse((o) => {
      if (o.isMesh) {
        const g = this._dequantGeo(o.geometry);
        g.applyMatrix4(o.matrixWorld);
        g.computeBoundingBox();
        box.union(g.boundingBox);
      }
    });
    const size = new THREE.Vector3();
    box.getSize(size);
    return size.y || 1;
  }

  _generatePlacements() {
    const places = [];
    const tries = this.count * 8;
    for (let i = 0; i < tries && places.length < this.count; i++) {
      const x = (Math.random() - 0.5) * this.areaSize;
      const z = (Math.random() - 0.5) * this.areaSize;
      let ok = true;
      for (const p of places) {
        const dx = p.x - x, dz = p.z - z;
        if (dx * dx + dz * dz < this.minSpacing * this.minSpacing) { ok = false; break; }
      }
      if (!ok) continue;
      const y = this.terrain.heightAt(x, z);
      const scale = 0.85 + Math.random() * 0.5;
      const rotY = Math.random() * Math.PI * 2;
      places.push({ x, y, z, scale, rotY });
    }
    this._placements = places;
  }

  _buildLOD0() {
    const meshes = [];
    this.template.updateMatrixWorld(true);
    this.template.traverse((o) => { if (o.isMesh) meshes.push(o); });
    if (meshes.length === 0) return;

    for (const mesh of meshes) {
      // 1) Clone + dequantize FIRST (before any matrix multiply)
      const geo = this._dequantGeo(mesh.geometry);

      // 2) Bake mesh world transform (position/rotation/scale from GLB)
      geo.applyMatrix4(mesh.matrixWorld);

      // 3) Bake height-matching scale so LOD0 height === LOD1 height
      geo.applyMatrix4(new THREE.Matrix4().makeScale(
        this._lod0BakeScale,
        this._lod0BakeScale,
        this._lod0BakeScale
      ));

      geo.computeBoundingBox();
      geo.computeBoundingSphere();

      const inst = new THREE.InstancedMesh(geo, mesh.material, this._placements.length);
      inst.castShadow = true;
      inst.receiveShadow = true;
      inst.frustumCulled = false;
      inst.count = 0;
      this.game.scene.add(inst);
      this._lod0Instances.push(inst);
    }
  }

  _buildLOD1() {
    const cheap = makeCheapTree();
    cheap.updateMatrixWorld(true);
    const parts = [];
    cheap.traverse((o) => { if (o.isMesh) parts.push(o); });
    if (parts.length === 0) return;

    for (const part of parts) {
      const geo = this._dequantGeo(part.geometry);
      geo.applyMatrix4(part.matrixWorld);
      geo.computeBoundingBox();
      geo.computeBoundingSphere();

      const inst = new THREE.InstancedMesh(geo, part.material, this._placements.length);
      inst.castShadow = false;
      inst.receiveShadow = true;
      inst.frustumCulled = false;
      inst.count = 0;
      this.game.scene.add(inst);
      this._lod1Instances.push(inst);
    }
  }

  _registerCollisions() {
    if (!this.collisions) return;
    for (const p of this._placements) {
      this.collisions.addObstacle(p.x, p.z, this.collisionRadius * p.scale);
    }
  }

  _applyCulling() {
    if (this._lod0Instances.length === 0 && this._lod1Instances.length === 0) return;

    const player = this.game.systems.find(s => s.position && s.input && s.constructor.name === 'PlayerSystem');
    const px = player ? player.position.x : 0;
    const pz = player ? player.position.z : 0;

    const lod0Sq = this.lod0Dist * this.lod0Dist;
    const lod1Sq = this.lod1Dist * this.lod1Dist;

    let n0 = 0;
    let n1 = 0;

    for (const p of this._placements) {
      const dx = p.x - px;
      const dz = p.z - pz;
      const distSq = dx * dx + dz * dz;
      if (distSq > lod1Sq) continue;

      this._dummy.position.set(p.x, p.y, p.z);
      this._dummy.rotation.set(0, p.rotY, 0);
      this._dummy.scale.setScalar(p.scale);
      this._dummy.updateMatrix();

      if (distSq <= lod0Sq) {
        for (const inst of this._lod0Instances) inst.setMatrixAt(n0, this._dummy.matrix);
        n0++;
      } else {
        for (const inst of this._lod1Instances) inst.setMatrixAt(n1, this._dummy.matrix);
        n1++;
      }
    }

    for (const inst of this._lod0Instances) {
      inst.count = n0;
      inst.instanceMatrix.needsUpdate = true;
    }
    for (const inst of this._lod1Instances) {
      inst.count = n1;
      inst.instanceMatrix.needsUpdate = true;
    }
  }

  update(delta, _elapsed) {
    this._cullTimer += delta;
    if (this._cullTimer >= this.cullInterval) {
      this._cullTimer = 0;
      this._applyCulling();
    }
  }
}