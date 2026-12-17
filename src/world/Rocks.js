import * as THREE from 'three';
import { assetManager } from '../assets/AssetManager.js';

export class RockSystem {
  constructor(game, terrainSystem, options = {}) {
    this.game = game;
    this.terrain = terrainSystem;

    this.count      = options.count      ?? 60;
    this.areaSize   = options.areaSize   ?? 180;
    this.minSpacing = options.minSpacing ?? 4;
    this.modelPath  = options.modelPath  ?? '/models/Rock_Medium_1_opt.glb';

    this.collisionRadius = options.collisionRadius ?? 0.8;
    this.collisions = options.collisions ?? null;

    this.cullDistance = options.cullDistance ?? 20;
    this.cullInterval = options.cullInterval ?? 0.25;

    this.template = null;
    this._placements = [];
    this._instances = [];
    this._cullTimer = 0;
    this._dummy = new THREE.Object3D();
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
      this._buildInstances();
      this._registerCollisions();
      this._applyCulling();
    } catch (err) {
      console.error('[RockSystem] Failed:', this.modelPath, err);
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
      const scale = 0.6 + Math.random() * 1.0;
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
      inst.frustumCulled = false;
      inst.count = 0;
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

  _applyCulling() {
    if (this._instances.length === 0) return;

    const player = this.game.systems.find(s => s.position && s.input && s.constructor.name === 'PlayerSystem');
    const px = player ? player.position.x : 0;
    const pz = player ? player.position.z : 0;
    const cullSq = this.cullDistance * this.cullDistance;

    let n = 0;
    for (const p of this._placements) {
      const dx = p.x - px;
      const dz = p.z - pz;
      if (dx * dx + dz * dz > cullSq) continue;

      this._dummy.position.set(p.x, p.y, p.z);
      this._dummy.rotation.set(0, p.rotY, 0);
      this._dummy.scale.setScalar(p.scale);
      this._dummy.updateMatrix();
      for (const inst of this._instances) inst.setMatrixAt(n, this._dummy.matrix);
      n++;
    }

    for (const inst of this._instances) {
      inst.count = n;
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