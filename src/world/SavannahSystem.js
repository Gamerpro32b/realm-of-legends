import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { ROCK_POSITIONS } from '../data/savannahLayout.js';

export class SavannahSystem {
  constructor(game, terrainSystem, collisionsSystem) {
    this.game = game;
    this.terrain = terrainSystem;
    this.collisions = collisionsSystem;
    this.group = new THREE.Group();
    this.game.scene.add(this.group);

    this._loader = new GLTFLoader();
    this._loader.setMeshoptDecoder(MeshoptDecoder);

    this._load();
  }

  async _load() {
    try {
      const rockGltf = await this._loader.loadAsync('/models/savannah/rock.glb');
      rockGltf.scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });

      for (const p of ROCK_POSITIONS) {
        const c = rockGltf.scene.clone(true);
        const y = this.terrain.heightAt(p.x, p.z);
        c.position.set(p.x, y, p.z);
        c.rotation.y = Math.random() * Math.PI * 2;
        const s = p.scale ?? 1;
        c.scale.setScalar(s);
        this.group.add(c);
        // Quaternius rock ~1.5m footprint at scale 1 → 1.0 collision radius per unit
        if (this.collisions) this.collisions.addObstacle(p.x, p.z, 1.0 * s, 'sav_rock');
      }
      console.log('[SavannahSystem] loaded: rock×' + ROCK_POSITIONS.length + ' only');
    } catch (err) {
      console.warn('[SavannahSystem] load failed', err);
    }
  }

  setActive(active) { this.group.visible = active; }
  update() {}
}