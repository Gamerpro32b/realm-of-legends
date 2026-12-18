import * as THREE from 'three';
import { assetManager } from '../assets/AssetManager.js';
import { makeCheapTree } from './LODHelper.js';

/**
 * TreeSystem — LOD-based instanced trees with real instance culling.
 * LOD0 (near): full CommonTree_1 GLB mesh — auto-scaled so its height matches LOD1
 * LOD1 (mid):  cheap 3-cone pine tree
 * Beyond lod1Dist: GPU doesn't draw them at all (inst.count trick)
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
    this._lod0Height = 1;
    this._lod1Height = 1;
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

      // === Measure real heights of both LODs ===
      this._lod0Height = this._measureHeight(this.template);
      const cheap = makeCheapTree();
      cheap.updateMatrixWorld(true);
      this._lod1Height = this._measureHeight(cheap);

      // === Bake a scale into LOD0 geometry so its height === LOD1 height ===
      this._lod0BakeScale = this._lod1Height / this._lod0Height;

      console.log(
        `[TreeSystem] LOD0 height=${this._lod0Height.toFixed(2)}, ` +
        `LOD1 height=${this._lod1Height.toFixed(2)}, ` +
        `bake scale=${this._lod0BakeScale.toFixed(3)}`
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

  _measureHeight(root) {
    const box = new THREE.Box3().setFromObject(root);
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
      const geo = mesh.geometry.clone();
      // Bake the mesh's world transform (includes the GLB's own root scale)
      geo.applyMatrix4(mesh.matrixWorld);
      // Bake the height-matching scale so LOD0 height === LOD1 height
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
      const geo = part.geometry.clone();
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