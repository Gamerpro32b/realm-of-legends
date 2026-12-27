import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import {
  ROCK_POSITIONS, HUNTER_CAMP, CAVE_ENTRANCE, TERMITE_MOUNDS,
  WATERHOLE, DRYBED_POINTS, DRYBED_WIDTH,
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
      const [rockGltf, campGltf, caveGltf, termiteGltf, drybedGltf, waterGltf] = await Promise.all([
        this._loader.loadAsync('/models/savannah/rock.glb'),
        this._loader.loadAsync('/models/savannah/camp.glb'),
        this._loader.loadAsync('/models/savannah/cave.glb'),
        this._loader.loadAsync('/models/savannah/termite_mound.glb'),
        this._loader.loadAsync('/models/savannah/drybed_module.glb'),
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

      // Waterhole — flush with terrain, slightly sunk so rim sits naturally
      waterGltf.scene.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; o.frustumCulled = false; } });
      if (WATERHOLE) {
        const box = new THREE.Box3().setFromObject(waterGltf.scene);
        const size = box.getSize(new THREE.Vector3());
        // Original model spans ~15.2 x 11.8. Scale down to match desired radius.
        const targetDiameter = (WATERHOLE.radius ?? 9) * 2;
        const nativeDiameter = Math.max(size.x, size.z) || 15.2;
        const scale = targetDiameter / nativeDiameter;

        const c = waterGltf.scene.clone(true);
        const y = this.terrain.heightAt(WATERHOLE.x, WATERHOLE.z) - 0.15;
        c.position.set(WATERHOLE.x, y, WATERHOLE.z);
        c.rotation.y = 0;
        c.scale.setScalar(scale);
        this.group.add(c);

        if (this.collisions) this.collisions.addObstacle(WATERHOLE.x, WATERHOLE.z, (WATERHOLE.radius ?? 9) * 0.55, 'waterhole');
      }

      // Dry riverbed — aligned along path, wide and flat, sunk into terrain
      drybedGltf.scene.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; o.frustumCulled = false; } });
      if (DRYBED_POINTS.length >= 2) {
        const box = new THREE.Box3().setFromObject(drybedGltf.scene);
        const size = box.getSize(new THREE.Vector3());
        const nativeSpan = Math.max(size.x, size.z) || 6.0;
        const stepLength = nativeSpan * 0.85;
        const scaleXZ = DRYBED_WIDTH / nativeSpan;

        for (let i = 0; i < DRYBED_POINTS.length - 1; i++) {
          const a = DRYBED_POINTS[i];
          const b = DRYBED_POINTS[i + 1];
          const dx = b.x - a.x, dz = b.z - a.z;
          const segLen = Math.hypot(dx, dz);
          const angle = Math.atan2(dx, dz);
          const count = Math.max(1, Math.round(segLen / stepLength));
          for (let k = 0; k < count; k++) {
            const t = count === 1 ? 0.5 : k / count;
            const cx = a.x + dx * t;
            const cz = a.z + dz * t;
            const y = this.terrain.heightAt(cx, cz) - 0.25;
            const c = drybedGltf.scene.clone(true);
            c.position.set(cx, y, cz);
            c.rotation.y = angle;
            c.scale.set(scaleXZ, 0.35, scaleXZ);
            this.group.add(c);
          }
        }
      }

      console.log('[SavannahSystem] loaded: rock×' + ROCK_POSITIONS.length + ', camp, cave, termite×' + TERMITE_MOUNDS.length + ', waterhole, drybed');
    } catch (err) {
      console.warn('[SavannahSystem] load failed', err);
    }
  }

  setActive(active) { this.group.visible = active; }
  update() {}
}