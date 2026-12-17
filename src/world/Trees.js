import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/**
 * TreeSystem — scatters acacia trees with per-instance distance culling.
 * Same count, same model, but instances farther than `cullDistance` from the
 * player are hidden (zero-scale), saving GPU triangle load.
 * Collisions still register for ALL trees (player can walk into any of them).
 */
export class TreeSystem {
  constructor(game, terrainSystem, options = {}) {
    this.game = game;
    this.terrain = terrainSystem;

    this.count      = options.count      ?? 40;
    this.areaSize   = options.areaSize   ?? 180;
    this.minSpacing = options.minSpacing ?? 8;
    this.modelPath  = options.modelPath  ?? '/models/TwistedTree_1.gltf';

    this.collisionRadius = options.collisionRadius ?? 1.0;
    this.collisions = options.collisions ?? null;

    // Distance at which trees stop being rendered (they still exist in the world).
    this.cullDistance = options.cullDistance ?? 50;
    // How often we recompute the culling matrices (seconds).
    this.cullInterval = options.cullInterval ?? 0.2;

    this.loader = new GLTFLoader();
    this.template = null;
    this._placements = [];
    this._instances = [];   // array of InstancedMesh objects
    this._cullTimer = 0;
    this._dummy = new THREE.Object3D();
    this._zeroMatrix = new THREE.Matrix4().makeScale(0, 0, 0);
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
      this._applyCulling(true);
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

  _buildInstances() {
    const meshes = [];
    this.template.updateMatrixWorld(true);
    this.template.traverse((o) => { if (o.isMesh) meshes.push(o); });
    if (meshes.length === 0) return;

    for (const mesh of meshes) {
      const inst = new THREE.InstancedMesh(mesh.geometry, mesh.material, this._placements.length);
      inst.castShadow = true;
      inst.receiveShadow = true;
      inst.frustumCulled = false;  // we cull per-instance ourselves
      this.game.scene.add(inst);
      this._instances.push(inst);
    }
  }

  _registerCollisions() {
    if (!this.collisions) return;
    for (const p of this._placements) {
      this.collisions.addObstacle(p.x, p.z, this.collisionRadius * p.scale);
    }
  }

  /**
   * Recompute instance matrices — visible trees get their transform,
   * trees beyond cullDistance from player get a zero-scale matrix (hidden).
   */
  _applyCulling(force = false) {
    if (this._instances.length === 0) return;

    // Player position — default to origin if PlayerSystem missing
    const player = this.game.systems.find(s => s.position && s.input && s.constructor.name === 'PlayerSystem');
    const px = player ? player.position.x : 0;
    const pz = player ? player.position.z : 0;

    const cullSq = this.cullDistance * this.cullDistance;

    for (const inst of this._instances) {
      for (let i = 0; i < this._placements.length; i++) {
        const p = this._placements[i];
        const dx = p.x - px;
        const dz = p.z - pz;

        if (dx * dx + dz * dz > cullSq) {
          inst.setMatrixAt(i, this._zeroMatrix);
        } else {
          this._dummy.position.set(p.x, p.y, p.z);
          this._dummy.rotation.set(0, p.rotY, 0);
          this._dummy.scale.setScalar(p.scale);
          this._dummy.updateMatrix();
          inst.setMatrixAt(i, this._dummy.matrix);
        }
      }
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