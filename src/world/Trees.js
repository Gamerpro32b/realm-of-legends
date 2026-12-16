import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/**
 * TreeSystem — loads the acacia tree GLB/GLTF and scatters instances
 * across the terrain using InstancedMesh for performance.
 */
export class TreeSystem {
  constructor(game, terrainSystem, options = {}) {
    this.game = game;
    this.terrain = terrainSystem;

    this.count      = options.count      ?? 40;    // how many trees
    this.areaSize   = options.areaSize   ?? 180;   // region to scatter in
    this.minSpacing = options.minSpacing ?? 8;     // spacing between trees
    this.modelPath  = options.modelPath  ?? '/models/TwistedTree_1.gltf';

    this.loader = new GLTFLoader();
    this.template = null;
    this._placements = [];  // {x, y, z, scale, rotY}
  }

  async load() {
    try {
      const gltf = await this.loader.loadAsync(this.modelPath);
      this.template = gltf.scene;

      // Normalize: ensure all meshes cast + receive shadows.
      this.template.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
          // Clone materials so each tree instance can be tinted if needed
          o.material = o.material.clone();
        }
      });

      this._generatePlacements();
      this._buildInstances();
    } catch (err) {
      console.error('[TreeSystem] Failed to load model:', this.modelPath, err);
    }
  }

  _generatePlacements() {
    const half = this.areaSize / 2;
    const tries = this.count * 8;
    const places = [];

    for (let i = 0; i < tries && places.length < this.count; i++) {
      const x = (Math.random() - 0.5) * this.areaSize;
      const z = (Math.random() - 0.5) * this.areaSize;

      // Check spacing against existing placements
      let ok = true;
      for (const p of places) {
        const dx = p.x - x, dz = p.z - z;
        if (dx * dx + dz * dz < this.minSpacing * this.minSpacing) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;

      // Place on terrain surface
      const y = this.terrain.heightAt(x, z);
      const scale = 0.85 + Math.random() * 0.5;     // slight size variation
      const rotY = Math.random() * Math.PI * 2;      // random rotation
      places.push({ x, y, z, scale, rotY });
    }

    this._placements = places;
  }

  _buildInstances() {
    // Collect all meshes in the template and instance them together.
    const meshes = [];
    this.template.updateMatrixWorld(true);
    this.template.traverse((o) => {
      if (o.isMesh) meshes.push(o);
    });

    if (meshes.length === 0) return;

    // For each mesh in the template, build an InstancedMesh.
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

  update(_delta, _elapsed) {
    // Static trees — nothing to animate yet.
  }
}