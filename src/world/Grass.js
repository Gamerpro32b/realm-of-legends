import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/**
 * GrassSystem — scatters grass clumps across the terrain using InstancedMesh.
 * Uses both tall and short grass models for variety.
 */
export class GrassSystem {
  constructor(game, terrainSystem, options = {}) {
    this.game = game;
    this.terrain = terrainSystem;

    this.count      = options.count      ?? 800;    // total grass clumps
    this.areaSize   = options.areaSize   ?? 180;
    this.minSpacing = options.minSpacing ?? 0.8;
    this.minHeight  = options.minHeight  ?? 0.35;   // only place on slopes above this height (0 = anywhere)
    this.maxHeight  = options.maxHeight  ?? 100;

    this.loader = new GLTFLoader();
    this.tallTemplate = null;
    this.shortTemplate = null;
    this._placements = [];
  }

  async load() {
    try {
      const [tallGltf, shortGltf] = await Promise.all([
        this.loader.loadAsync('/models/Grass_Common_Tall.gltf'),
        this.loader.loadAsync('/models/Grass_Common_Short.gltf'),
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
    } catch (err) {
      console.error('[GrassSystem] Failed to load models:', err);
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
    template.traverse((o) => {
      if (o.isMesh) meshes.push(o);
    });

    for (const mesh of meshes) {
      const inst = new THREE.InstancedMesh(mesh.geometry, mesh.material, filtered.length);
      inst.castShadow = false;
      inst.receiveShadow = true;

      const dummy = new THREE.Object3D();
      for (let i = 0; i < filtered.length; i++) {
        const p = filtered[i];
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

  update(_delta, _elapsed) {
    // Static grass — nothing to animate yet.
  }
}