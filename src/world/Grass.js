import * as THREE from 'three';
import { assetManager } from '../assets/AssetManager.js';

/**
 * GrassSystem — scatters grass with real per-instance culling.
 * Uses optimized meshopt-compressed GLB files.
 */
export class GrassSystem {
  constructor(game, terrainSystem, options = {}) {
    this.game = game;
    this.terrain = terrainSystem;

    this.count      = options.count      ?? 200;
    this.areaSize   = options.areaSize   ?? 180;
    this.minSpacing = options.minSpacing ?? 0.8;
    this.minHeight  = options.minHeight  ?? 0.35;
    this.maxHeight  = options.maxHeight  ?? 100;

    this.cullDistance = options.cullDistance ?? 15;
    this.cullInterval = options.cullInterval ?? 0.25;

    this.tallTemplate = null;
    this.shortTemplate = null;
    this._placements = [];
    this._instances = [];
    this._placementTypes = [];
    this._cullTimer = 0;
    this._dummy = new THREE.Object3D();
  }

  async load() {
    try {
      const [tallGltf, shortGltf] = await Promise.all([
        assetManager.load('/models/Grass_Common_Tall_opt.glb'),
        assetManager.load('/models/Grass_Common_Short_opt.glb'),
      ]);
      this.tallTemplate = tallGltf.scene;
      this.shortTemplate = shortGltf.scene;

      [this.tallTemplate, this.shortTemplate].forEach((tpl) => {
        tpl.traverse((o) => {
          if (o.isMesh) {
            o.castShadow = false;
            o.receiveShadow = true;
            o.material = o.material.clone();
          }
        });
      });

      this._generatePlacements();
      this._buildInstances(this.tallTemplate, 'tall');
      this._buildInstances(this.shortTemplate, 'short');
      this._applyCulling();
    } catch (err) {
      console.error('[GrassSystem] Failed:', err);
    }
  }

  _generatePlacements() {
    const places = [];
    const tries = this.count * 4;
    for (let i = 0; i < tries && places.length < this.count; i++) {
      const x = (Math.random() - 0.5) * this.areaSize;
      const z = (Math.random() - 0.5) * this.areaSize;
      const y = this.terrain.heightAt(x, z);
      if (y < this.minHeight || y > this.maxHeight) continue;
      const scale = 0.7 + Math.random() * 0.8;
      const rotY = Math.random() * Math.PI * 2;
      const type = Math.random() < 0.5 ? 'tall' : 'short';
      places.push({ x, y, z, scale, rotY, type });
    }
    this._placements = places;
  }

  _buildInstances(template, type) {
    if (!template) return;
    const filtered = this._placements.filter((p) => p.type === type);
    if (filtered.length === 0) return;

    const meshes = [];
    template.updateMatrixWorld(true);
    template.traverse((o) => { if (o.isMesh) meshes.push(o); });

    for (const mesh of meshes) {
      const inst = new THREE.InstancedMesh(mesh.geometry, mesh.material, filtered.length);
      inst.castShadow = false;
      inst.receiveShadow = true;
      inst.frustumCulled = false;
      inst.count = 0;
      this.game.scene.add(inst);
      this._instances.push(inst);
      this._placementTypes.push(filtered);
    }
  }

  _applyCulling() {
    if (this._instances.length === 0) return;

    const player = this.game.systems.find(s => s.position && s.input && s.constructor.name === 'PlayerSystem');
    const px = player ? player.position.x : 0;
    const pz = player ? player.position.z : 0;
    const cullSq = this.cullDistance * this.cullDistance;

    for (let b = 0; b < this._instances.length; b++) {
      const inst = this._instances[b];
      const placements = this._placementTypes[b];
      let n = 0;

      for (const p of placements) {
        const dx = p.x - px;
        const dz = p.z - pz;
        if (dx * dx + dz * dz > cullSq) continue;

        this._dummy.position.set(p.x, p.y, p.z);
        this._dummy.rotation.set(0, p.rotY, 0);
        this._dummy.scale.setScalar(p.scale);
        this._dummy.updateMatrix();
        inst.setMatrixAt(n, this._dummy.matrix);
        n++;
      }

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