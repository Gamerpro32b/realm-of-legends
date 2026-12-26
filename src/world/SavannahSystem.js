import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import {
  SAVANNAH_CENTER,
  ACACIA_POSITIONS, ROCK_POSITIONS,
  WATERHOLE, DRYBED_POINTS, DRYBED_WIDTH,
  HUNTER_CAMP, CAVE_ENTRANCE,
} from '../data/savannahLayout.js';

/**
 * SavannahSystem — Golden Savannah environment.
 * - Uses real GLB props you downloaded (acacia, rock, camp, cave).
 * - Waterhole + dry riverbed are flat textured discs (landscape surface,
 *   not big 3D structures — matches rule).
 * - Terrain textures for savannah zone live in
 *   public/assets/zones/golden_savannah/terrain/soil|grass/.
 *   TerrainSystem loads them via its existing 'grass/color.webp' convention
 *   → we simply ensured those files exist in the savannah zone folder.
 */
export class SavannahSystem {
  constructor(game, terrainSystem) {
    this.game = game;
    this.terrain = terrainSystem;
    this.group = new THREE.Group();
    this.game.scene.add(this.group);

    this._loader = new GLTFLoader();
    this._loader.setMeshoptDecoder(MeshoptDecoder);
    const ktx2 = new KTX2Loader();
    ktx2.setTranscoderPath('/models/ktx2/');
    ktx2.detectSupport(game.renderer);
    this._loader.setKTX2Loader(ktx2);

    this._loaded = false;
    this._load();
  }

  async _load() {
    try {
      const [acaciaGltf, rockGltf, campGltf, caveGltf] = await Promise.all([
        this._loader.loadAsync('/models/savannah/acacia.glb'),
        this._loader.loadAsync('/models/savannah/rock.glb'),
        this._loader.loadAsync('/models/savannah/camp.glb'),
        this._loader.loadAsync('/models/savannah/cave.glb'),
      ]);

      this._placeAcacias(acaciaGltf.scene);
      this._placeRocks(rockGltf.scene);
      this._placeSingle(campGltf.scene, HUNTER_CAMP.x, HUNTER_CAMP.z, HUNTER_CAMP.rotationY, 1.0);
      this._placeSingle(caveGltf.scene, CAVE_ENTRANCE.x, CAVE_ENTRANCE.z, CAVE_ENTRANCE.rotationY, 1.0);

      this._placeWaterhole();
      this._placeDryBed();

      this._loaded = true;
      console.log('[SavannahSystem] loaded: acacia×' + ACACIA_POSITIONS.length + ', rock×' + ROCK_POSITIONS.length + ', camp, cave, waterhole, drybed');
    } catch (err) {
      console.warn('[SavannahSystem] load failed', err);
    }
  }

  _placeAcacias(proto) {
    proto.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });
    for (const p of ACACIA_POSITIONS) {
      const c = proto.clone(true);
      const y = this.terrain.heightAt(p.x, p.z);
      c.position.set(p.x, y, p.z);
      c.rotation.y = Math.random() * Math.PI * 2;
      c.scale.setScalar(0.85 + Math.random() * 0.35);
      this.group.add(c);
    }
  }

  _placeRocks(proto) {
    proto.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });
    for (const p of ROCK_POSITIONS) {
      const c = proto.clone(true);
      const y = this.terrain.heightAt(p.x, p.z);
      c.position.set(p.x, y, p.z);
      c.rotation.y = Math.random() * Math.PI * 2;
      const s = p.scale ?? 1;
      c.scale.setScalar(s);
      this.group.add(c);
    }
  }

  _placeSingle(proto, x, z, rotationY, scale) {
    proto.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });
    const c = proto.clone(true);
    const y = this.terrain.heightAt(x, z);
    c.position.set(x, y, z);
    c.rotation.y = rotationY;
    c.scale.setScalar(scale);
    this.group.add(c);
  }

  _placeWaterhole() {
    const w = WATERHOLE;
    const y = this.terrain.heightAt(w.x, w.z);
    const geo = new THREE.CircleGeometry(w.radius, 32);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({
      color: 0x1f3a44, roughness: 0.15, metalness: 0.35,
      transparent: true, opacity: 0.92,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(w.x, y + 0.06, w.z);
    mesh.receiveShadow = true;
    this.group.add(mesh);
  }

  _placeDryBed() {
    const mat = new THREE.MeshStandardMaterial({
      color: 0xb8a37c, roughness: 0.98, metalness: 0.0,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    });
    const pts = DRYBED_POINTS;
    const w = DRYBED_WIDTH;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const dx = b.x - a.x, dz = b.z - a.z;
      const len = Math.hypot(dx, dz);
      if (len < 0.01) continue;
      const nx = -dz / len * (w / 2);
      const nz =  dx / len * (w / 2);
      const positions = [], indices = [];
      const seg = 12;
      for (let j = 0; j <= seg; j++) {
        const t = j / seg;
        const cx = a.x + dx * t, cz = a.z + dz * t;
        const lx = cx - nx, lz = cz - nz;
        const rx = cx + nx, rz = cz + nz;
        const ly = this.terrain.heightAt(lx, lz) + 0.05;
        const ry = this.terrain.heightAt(rx, rz) + 0.05;
        positions.push(lx, ly, lz, rx, ry, rz);
        if (j < seg) {
          const i0 = j * 2;
          indices.push(i0, i0 + 1, i0 + 2, i0 + 1, i0 + 3, i0 + 2);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, mat);
      mesh.receiveShadow = true;
      this.group.add(mesh);
    }
  }

  /** Show only when player is in golden_savannah. */
  setActive(active) {
    this.group.visible = active;
  }

  update() {}
}