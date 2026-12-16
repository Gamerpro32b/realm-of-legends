import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/**
 * TreeSystem — loads the acacia tree GLB/GLTF and scatters instances
 * across the terrain using InstancedMesh for performance.
 * Registers each tree as a collision obstacle for the player.
 */
export class TreeSystem {
  constructor(game, terrainSystem, options = {}) {
    this.game = game;
    this.terrain = terrainSystem;

    this.count      = options.count      ?? 40;
    this.areaSize   = options.areaSize   ?? 180;
    this.minSpacing = options.minSpacing ?? 8;
    this.modelPath  = options.modelPath  ?? '/models/TwistedTree_1.gltf';

    // Collision radius per tree (world units) — trunk + a bit of canopy
    this.collisionRadius = options.collisionRadius ?? 1.0;

    // Optional collision system (set by main.js after construction)
    this.collisions = options.collisions ?? null;

    this.loader = new GLTFLoader();
    this.template = null;
    this._placements = [];
  }

  async load() {
    try {
      const gltf = await this.loader.loadAsync(this.modelPath);
      this.template = gltf.scene;

      this.template.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
          o.material = o.material.clone();
        }
      });

      this._generatePlacements();
      this._buildInstances();
      this._registerCollisions();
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
        if (dx * dx + dz * dz < this.minSpacing * this.minSpacing) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;

      const y = this.terrain.heightAt(x, z);
      const scale = 0.85 + Math.random() * 0.5;
      const rotY = Math.random() * Math.PI * 2;
      places.push({ x, y, z, scale, rotY });
    }

    this._placements = places;
  }

  _buildInstances() {
    const meshes = [];
    this.template.updateMatrixWorld(true);
    this.template.traverse((o) => {
      if (o.isMesh) meshes.push(o);
    });

    if (meshes.length === 0) return;

    for (const mesh of meshes) {
      const inst = new THREE.InstancedMesh(mesh.geometry, mesh.material, this._placements.length);
      inst.castShadow = true;
      inst.receiveShadow = true;

      const dummy = new THREE.Object3D();
      for (let i = 0; i < this._placements.length; i++) {
        const p = this._placements[i];
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(0, p.rotY, 0);
        dummy.scale.setScalar(p.scale);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
      this.game.scene.add(inst);
    }
  }

  _registerCollisions() {
    if (!this.collisions) return;
    for (const p of this._placements) {
      // Scale collision radius with the tree's random scale
      this.collisions.addObstacle(p.x, p.z, this.collisionRadius * p.scale);
    }
  }

  update(_delta, _elapsed) {
    // Static trees — nothing to animate yet.
  }
}