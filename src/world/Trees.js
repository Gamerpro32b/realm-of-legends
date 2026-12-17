import * as THREE from 'three';
import { assetManager } from '../assets/AssetManager.js';
import { makeCheapTree } from './LODHelper.js';

/**
 * TreeSystem — LOD-based instanced trees.
 * LOD0 (near): full CommonTree_1 GLTF mesh (~5.6k tris)
 * LOD1 (mid):  cheap cone + cylinder tree (~30 tris)
 * LOD2 (far):  culled (0 tris)
 */
export class TreeSystem {
  constructor(game, terrainSystem, options = {}) {
    this.game = game;
    this.terrain = terrainSystem;

    this.count      = options.count      ?? 40;
    this.areaSize   = options.areaSize   ?? 180;
    this.minSpacing = options.minSpacing ?? 8;
    this.modelPath  = options.modelPath  ?? '/models/CommonTree_1.gltf';

    this.collisionRadius = options.collisionRadius ?? 1.0;
    this.collisions = options.collisions ?? null;

    // LOD distances (player → tree)
    this.lod0Dist = options.lod0Dist ?? 25;   // full detail
    this.lod1Dist = options.lod1Dist ?? 50;   // cheap tree
    // beyond lod1Dist → culled

    this.cullInterval = options.cullInterval ?? 0.25;

    this.template = null;         // full tree (LOD0)
    this._placements = [];
    this._lod0Instances = [];     // InstancedMesh array for LOD0
    this._lod1Instances = [];     // InstancedMesh array for LOD1
    this._lod2Instances = [];     // InstancedMesh array for LOD2 (cheap tree)
    this._cullTimer = 0;
    this._dummy = new THREE.Object3D();
    this._zeroMatrix = new THREE.Matrix4().makeScale(0, 0, 0);
  }

  async load() {
    try {
      const gltf = await assetManager.load(this.modelPath);
      this.template = gltf.scene;

      this.template.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
          o.material = o.material.clone();
        }
      });

      this._generatePlacements();
      this._buildLOD0();
      this._buildLOD1();
      this._registerCollisions();
      this._applyCulling();
    } catch (err) {
      console.error('[TreeSystem] Failed to load model:', this.modelPath, err);
    }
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

  /**
   * Build full-detail InstancedMeshes (one per sub-mesh of the GLTF).
   */
  _buildLOD0() {
    const meshes = [];
    this.template.updateMatrixWorld(true);
    this.template.traverse((o) => { if (o.isMesh) meshes.push(o); });
    if (meshes.length === 0) return;

    for (const mesh of meshes) {
      const inst = new THREE.InstancedMesh(mesh.geometry, mesh.material, this._placements.length);
      inst.castShadow = false;
      inst.receiveShadow = true;
      inst.frustumCulled = false;
      this.game.scene.add(inst);
      this._lod0Instances.push(inst);
    }
  }

  /**
   * Build cheap cone+cylinder tree — grouped into ONE combined geometry per instance.
   * We extract the merged geometry from makeCheapTree for instancing.
   */
  _buildLOD1() {
    const cheap = makeCheapTree();
    cheap.updateMatrixWorld(true);
    // Collect geometries and materials — just 2 meshes (trunk + canopy)
    const parts = [];
    cheap.traverse((o) => { if (o.isMesh) parts.push(o); });

    if (parts.length === 0) return;

    for (const part of parts) {
      const inst = new THREE.InstancedMesh(part.geometry, part.material, this._placements.length);
      inst.castShadow = true;
      inst.receiveShadow = true;
      inst.frustumCulled = false;
      // The part's local transform (position/scale) needs to apply to each instance too —
      // but for our simple cheap tree, trunk is at y=1.25 and canopy at y=3.5.
      // We bake that into the instance matrix per-frame by translating.
      // Simpler: apply part's local matrix to the geometry right now.
      part.geometry = part.geometry.clone();
      part.geometry.applyMatrix4(part.matrixWorld);
      inst.geometry = part.geometry;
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

    for (let i = 0; i < this._placements.length; i++) {
      const p = this._placements[i];
      const dx = p.x - px;
      const dz = p.z - pz;
      const distSq = dx * dx + dz * dz;

      // Decide which LOD this tree should use
      let showLod0 = distSq <= lod0Sq;
      let showLod1 = distSq > lod0Sq && distSq <= lod1Sq;

      // Compute matrices once, apply to the correct set
      this._dummy.position.set(p.x, p.y, p.z);
      this._dummy.rotation.set(0, p.rotY, 0);
      this._dummy.scale.setScalar(p.scale);
      this._dummy.updateMatrix();

      for (const inst of this._lod0Instances) {
        inst.setMatrixAt(i, showLod0 ? this._dummy.matrix : this._zeroMatrix);
      }
      for (const inst of this._lod1Instances) {
        inst.setMatrixAt(i, showLod1 ? this._dummy.matrix : this._zeroMatrix);
      }
    }

    for (const inst of this._lod0Instances) inst.instanceMatrix.needsUpdate = true;
    for (const inst of this._lod1Instances) inst.instanceMatrix.needsUpdate = true;
  }

  update(delta, _elapsed) {
    this._cullTimer += delta;
    if (this._cullTimer >= this.cullInterval) {
      this._cullTimer = 0;
      this._applyCulling();
    }
  }
}