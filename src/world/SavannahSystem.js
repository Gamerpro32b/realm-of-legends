import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import {
  ROCK_POSITIONS, HUNTER_CAMP, CAVE_ENTRANCE, TERMITE_MOUNDS,
} from '../data/savannahLayout.js';

export class SavannahSystem {
  constructor(game, terrainSystem, collisionsSystem) {
    this.game = game;
    this.terrain = terrainSystem;
    this.collisions = collisionsSystem;
    this.group = new THREE.Group();
    this.game.scene.add(this.group);

    this._loader = new GLTFLoader();
    this._loader.setMeshoptDecoder(MeshoptDecoder);
    const ktx2 = new KTX2Loader();
    ktx2.setTranscoderPath('/models/ktx2/');
    ktx2.detectSupport(game.renderer);
    this._loader.setKTX2Loader(ktx2);

    this._load();
  }

  async _load() {
    try {
      const [rockGltf, campGltf, caveGltf, termiteGltf] = await Promise.all([
        this._loader.loadAsync('/models/savannah/rock.glb'),
        this._loader.loadAsync('/models/savannah/camp.glb'),
        this._loader.loadAsync('/models/savannah/cave.glb'),
        this._loader.loadAsync('/models/savannah/termite_mound.glb'),
      ]);

      // Rocks (Quaternius, 12 positions)
      rockGltf.scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });
      for (const p of ROCK_POSITIONS) {
        const c = rockGltf.scene.clone(true);
        const y = this.terrain.heightAt(p.x, p.z);
        c.position.set(p.x, y, p.z);
        c.rotation.y = Math.random() * Math.PI * 2;
        const s = p.scale ?? 1;
        c.scale.setScalar(s);
        this.group.add(c);
        if (this.collisions) this.collisions.addObstacle(p.x, p.z, 1.0 * s, 'sav_rock');
      }

      // Camp — scaled ×3.5 to be a proper tent, collision 3.5
      campGltf.scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });
      {
        const c = campGltf.scene.clone(true);
        const y = this.terrain.heightAt(HUNTER_CAMP.x, HUNTER_CAMP.z);
        c.position.set(HUNTER_CAMP.x, y, HUNTER_CAMP.z);
        c.rotation.y = HUNTER_CAMP.rotationY;
        c.scale.setScalar(3.5);
        this.group.add(c);
        if (this.collisions) this.collisions.addObstacle(HUNTER_CAMP.x, HUNTER_CAMP.z, 3.5, 'camp');
      }

      // Cave — full size 1×
      caveGltf.scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });
      {
        const c = caveGltf.scene.clone(true);
        const y = this.terrain.heightAt(CAVE_ENTRANCE.x, CAVE_ENTRANCE.z);
        c.position.set(CAVE_ENTRANCE.x, y, CAVE_ENTRANCE.z);
        c.rotation.y = CAVE_ENTRANCE.rotationY;
        c.scale.setScalar(1.0);
        this.group.add(c);
        if (this.collisions) this.collisions.addObstacle(CAVE_ENTRANCE.x, CAVE_ENTRANCE.z, 2.2, 'cave');
      }

      // Termite mounds (6 positions)
      termiteGltf.scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });
      for (const p of TERMITE_MOUNDS) {
        const c = termiteGltf.scene.clone(true);
        const y = this.terrain.heightAt(p.x, p.z);
        c.position.set(p.x, y, p.z);
        c.rotation.y = p.rotationY ?? Math.random() * Math.PI * 2;
        const s = p.scale ?? 1;
        c.scale.setScalar(s);
        this.group.add(c);
        if (this.collisions) this.collisions.addObstacle(p.x, p.z, 1.0 * s, 'termite_mound');
      }

      console.log('[SavannahSystem] loaded: rock×' + ROCK_POSITIONS.length + ', camp, cave, termite×' + TERMITE_MOUNDS.length);
    } catch (err) {
      console.warn('[SavannahSystem] load failed', err);
    }
  }

  setActive(active) { this.group.visible = active; }
  update() {}
}