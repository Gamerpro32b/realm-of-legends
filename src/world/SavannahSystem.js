import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import {
  ROCK_POSITIONS, HUNTER_CAMP, CAVE_ENTRANCE, TERMITE_MOUNDS,
  WATERHOLE, RIVER_POINTS, RIVER_WIDTH,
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

    this._riverMeshes = [];
    this._load();
  }

  async _load() {
    try {
      const [rockGltf, campGltf, caveGltf, termiteGltf, riverGltf, waterGltf] = await Promise.all([
        this._loader.loadAsync('/models/savannah/rock.glb'),
        this._loader.loadAsync('/models/savannah/camp.glb'),
        this._loader.loadAsync('/models/savannah/cave.glb'),
        this._loader.loadAsync('/models/savannah/termite_mound.glb'),
        this._loader.loadAsync('/models/savannah/river_segment.glb'),
        this._loader.loadAsync('/models/savannah/waterhole.glb'),
      ]);

      // Rocks (12 positions)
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

      // Hunter's Camp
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

      // Cave entrance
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

      // Waterhole — flush with terrain, scaled to radius
      waterGltf.scene.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; o.frustumCulled = false; } });
      if (WATERHOLE) {
        const box = new THREE.Box3().setFromObject(waterGltf.scene);
        const size = box.getSize(new THREE.Vector3());
        const targetDiameter = (WATERHOLE.radius ?? 7) * 2;
        const nativeDiameter = Math.max(size.x, size.z) || 15.2;
        const scale = targetDiameter / nativeDiameter;

        const c = waterGltf.scene.clone(true);
        const y = this.terrain.heightAt(WATERHOLE.x, WATERHOLE.z) - 0.12;
        c.position.set(WATERHOLE.x, y, WATERHOLE.z);
        c.rotation.y = 0.6;
        c.scale.setScalar(scale);
        this.group.add(c);
        if (this.collisions) this.collisions.addObstacle(WATERHOLE.x, WATERHOLE.z, (WATERHOLE.radius ?? 7) * 0.45, 'waterhole');
      }

      // Flowing river — chained segments along RIVER_POINTS
      riverGltf.scene.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; o.frustumCulled = false; } });
      if (RIVER_POINTS.length >= 2) {
        const box = new THREE.Box3().setFromObject(riverGltf.scene);
        const size = box.getSize(new THREE.Vector3());
        const nativeSpan = Math.max(size.x, size.z) || 4.0;
        const stepLength = nativeSpan * 0.8;
        const scaleXZ = RIVER_WIDTH / nativeSpan;

        for (let i = 0; i < RIVER_POINTS.length - 1; i++) {
          const a = RIVER_POINTS[i];
          const b = RIVER_POINTS[i + 1];
          const dx = b.x - a.x, dz = b.z - a.z;
          const segLen = Math.hypot(dx, dz);
          const angle = Math.atan2(dx, dz);
          const count = Math.max(1, Math.round(segLen / stepLength));
          for (let k = 0; k < count; k++) {
            const t = count === 1 ? 0.5 : k / count;
            const cx = a.x + dx * t;
            const cz = a.z + dz * t;
            const y = this.terrain.heightAt(cx, cz) - 0.18;
            const c = riverGltf.scene.clone(true);
            c.position.set(cx, y, cz);
            c.rotation.y = angle;
            c.scale.set(scaleXZ, 1.0, scaleXZ);
            this.group.add(c);
            this._riverMeshes.push(c);
          }
        }
      }

      console.log('[SavannahSystem] loaded: rock×' + ROCK_POSITIONS.length + ', camp, cave, termite×' + TERMITE_MOUNDS.length + ', waterhole, river segments=' + this._riverMeshes.length);
    } catch (err) {
      console.warn('[SavannahSystem] load failed', err);
    }
  }

  setActive(active) { this.group.visible = active; }

  update(elapsed = 0) {
    // Lightweight water bobbing for river segments
    if (!this.group.visible) return;
    for (let i = 0; i < this._riverMeshes.length; i++) {
      const m = this._riverMeshes[i];
      m.position.y += Math.sin(elapsed * 2.0 + i) * 0.0004;
    }
  }
}