import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { makeCheapTree } from './LODHelper.js';
import {
  RAINFOREST_CENTER as CENTER,
  TREE_POSITIONS, FERN_POSITIONS, LOG_POSITIONS, STUMP_POSITIONS,
  BOUNDARY_BOULDERS, ROCK_POSITIONS,
} from '../data/rainforestLayout.js';

const BASE = '/models/rainforest/';
const BOULDER_PATH = '/models/savannah/boulder_lite.glb';
const ROCK_PATH = '/models/Rock_Medium_1_opt.glb';

// ---- tune these (layout "scale" multiplies the base sizes) ----
const TREE_BASE_H = 6;       // layout scale 1.6–2.2 gives 10–13 m trees
const FERN_BASE_H = 1.0;
const LOG_BASE_LEN = 3.2;
const STUMP_BASE_H = 0.8;
const ROCK_BASE_H = 1.0;
const TREE_FULL_DIST = 26;   // full 5k-triangle tree inside this distance
const TREE_FAR_DIST = 75;    // low-detail tree up to here, nothing beyond
const FERN_DIST = 22;
const STUMP_DIST = 35;
const LOG_DIST = 35;
const ROCK_DIST = 45;
const BOULDER_DIST = 130;
const EXTRA_TREES = 35;      // extra seeded trees on top of your layout (0 = layout only)
const EXTRA_FERNS = 50;

function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Convert quantized (i16_norm etc.) attributes to plain floats so transforms can be baked
function toFloatGeo(src) {
  const g = src.clone();
  for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]]) {
    const a = g.getAttribute(name);
    if (!a) continue;
    if (a.isInterleavedBufferAttribute || a.normalized || !(a.array instanceof Float32Array)) {
      const arr = new Float32Array(a.count * size);
      for (let i = 0; i < a.count; i++) {
        arr[i * size] = a.getX(i);
        arr[i * size + 1] = a.getY(i);
        if (size > 2) arr[i * size + 2] = a.getZ(i);
      }
      g.setAttribute(name, new THREE.BufferAttribute(arr, size, false));
    }
  }
  return g;
}

/**
 * RainforestSystem — instanced, distance-culled forest for ancient_rainforest.
 * Uses src/data/rainforestLayout.js. One group: hidden completely in other zones.
 */
export class RainforestSystem {
  constructor(game, terrainSystem, collisionsSystem) {
    this.game = game;
    this.terrain = terrainSystem;
    this.collisions = collisionsSystem;

    this.group = new THREE.Group();
    this.group.visible = false;
    game.scene.add(this.group);

    this._loader = new GLTFLoader();
    this._loader.setMeshoptDecoder(MeshoptDecoder);
    const ktx2 = new KTX2Loader();
    ktx2.setTranscoderPath('/models/ktx2/');
    ktx2.detectSupport(game.renderer);
    this._loader.setKTX2Loader(ktx2);

    this._models = null;
    this._loading = null;
    this._placed = false;
    this._wantActive = false;
    this._player = null;
    this._timer = 0;
    this._dummy = new THREE.Object3D();
    this._fwd = new THREE.Vector3();
    this.sets = {};
  }

  // ---------- models ----------
  // mode: 'height' | 'length' = normalise size, base on ground; 'raw' = keep model as is
  _bake(root, target, mode) {
    root.updateMatrixWorld(true);
    const parts = [];
    root.traverse((o) => {
      if (!o.isMesh) return;
      const g = toFloatGeo(o.geometry);
      g.applyMatrix4(o.matrixWorld);
      parts.push({ geo: g, material: o.material });
    });
    if (mode === 'raw') {
      for (const p of parts) p.geo.computeBoundingSphere();
      return parts;
    }
    const box = new THREE.Box3();
    for (const p of parts) { p.geo.computeBoundingBox(); box.union(p.geo.boundingBox); }
    const size = box.getSize(new THREE.Vector3());
    const cx = (box.min.x + box.max.x) / 2, cz = (box.min.z + box.max.z) / 2;
    const ref = mode === 'length' ? Math.max(size.x, size.z) : size.y;
    const k = target / (ref || 1);
    for (const p of parts) {
      p.geo.translate(-cx, -box.min.y, -cz);
      p.geo.scale(k, k, k);
      p.geo.computeBoundingSphere();
    }
    return parts;
  }

  _loadModels() {
    if (this._loading) return this._loading;
    this._loading = (async () => {
      const L = (n) => this._loader.loadAsync(BASE + n + '.glb');
      const opt = (p) => this._loader.loadAsync(p).catch(() => null);
      const [tree, treeLod, fern, log, stump, boulder, rock] = await Promise.all([
        L('tree'), opt(BASE + 'tree_lod.glb'), L('fern'), L('fallen_log'), L('stump'),
        opt(BOULDER_PATH), opt(ROCK_PATH),
      ]);

      let far;
      if (treeLod) {
        far = this._bake(treeLod.scene, TREE_BASE_H, 'height');
      } else {
        far = this._bake(makeCheapTree(), TREE_BASE_H, 'height');   // pine fallback
        for (const p of far) {
          p.material = p.material.clone();
          if (p.material.color) p.material.color.multiplyScalar(0.8);
        }
      }
      const fernParts = this._bake(fern.scene, FERN_BASE_H, 'height');
      for (const p of fernParts) { p.material = p.material.clone(); p.material.side = THREE.DoubleSide; }

      this._models = {
        tree: this._bake(tree.scene, TREE_BASE_H, 'height'),
        far,
        fern: fernParts,
        log: this._bake(log.scene, LOG_BASE_LEN, 'length'),
        stump: this._bake(stump.scene, STUMP_BASE_H, 'height'),
        boulder: boulder ? this._bake(boulder.scene, 0, 'raw') : null,
        rock: rock ? this._bake(rock.scene, ROCK_BASE_H, 'height') : null,
      };
      if (!boulder) console.warn('[RainforestSystem] boulder model missing:', BOULDER_PATH);
    })();
    return this._loading;
  }

  // ---------- layout ----------
  _place() {
    const m = this._models, T = this.terrain, rnd = rng(90817);
    const TAU = Math.PI * 2;
    const mk = (p, dy = 0, stretch = 1) => ({
      x: p.x, z: p.z, y: T.heightAt(p.x, p.z) + dy,
      rot: p.rotationY ?? rnd() * TAU, scale: p.scale ?? 1, stretch,
    });

    const trees = TREE_POSITIONS.map((p) => mk(p, -0.05));
    const ferns = FERN_POSITIONS.map((p) => mk(p));
    const stumps = STUMP_POSITIONS.map((p) => mk(p));
    const logs = LOG_POSITIONS.map((p) => mk(p));
    const rocks = ROCK_POSITIONS.map((p) => mk(p));
    const boulders = BOUNDARY_BOULDERS.map((p) => mk({ ...p, scale: p.scale ?? 4 }, -0.5, 1.6));

    // Extra seeded filler, away from the two roads and the centre
    const blocked = (lx, lz, pad) =>
      Math.hypot(lx, lz) < 14 + pad ||
      (lx <= 0 && Math.abs(lz) < 8 + pad) ||
      (lz >= 0 && Math.abs(lx) < 8 + pad);
    const fill = (n, s0, s1, minTree, out, dy) => {
      let t = 0, c = 0;
      while (c < n && t++ < n * 40) {
        const lx = (rnd() - 0.5) * 2 * 86, lz = (rnd() - 0.5) * 2 * 86;
        if (blocked(lx, lz, minTree > 3 ? 1 : 0)) continue;
        const x = CENTER.x + lx, z = CENTER.z + lz;
        if (trees.some((q) => (q.x - x) ** 2 + (q.z - z) ** 2 < minTree * minTree)) continue;
        out.push(mk({ x, z, scale: s0 + rnd() * (s1 - s0) }, dy));
        c++;
      }
    };
    fill(EXTRA_TREES, 1.4, 2.0, 6, trees, -0.05);
    fill(EXTRA_FERNS, 0.8, 1.3, 1.5, ferns, 0);

    // ---- collisions ----
    for (const t of trees) this.collisions.addObstacle(t.x, t.z, 0.45 * t.scale, 'rain_tree');
    for (const s of stumps) this.collisions.addObstacle(s.x, s.z, 0.5 * s.scale, 'rain_stump');
    for (const r of rocks) this.collisions.addObstacle(r.x, r.z, 0.9 * r.scale, 'rain_rock');
    for (const b of boulders) this.collisions.addObstacle(b.x, b.z, 0.75 * b.scale, 'rain_boulder');
    const cx = CENTER.x, cz = CENTER.z;
    for (let a = -98; a <= 98; a += 2) {
      this.collisions.addObstacle(cx + a, cz - 96, 1.8, 'rain_bound');              // north
      if (Math.abs(a) > 6) this.collisions.addObstacle(cx + a, cz + 96, 1.8, 'rain_bound'); // south (road gap)
      this.collisions.addObstacle(cx + 98, cz + a, 1.8, 'rain_bound');              // east
      if (Math.abs(a) > 5) this.collisions.addObstacle(cx - 98, cz + a, 1.8, 'rain_bound'); // west (road gap)
    }

    // ---- instanced meshes ----
    const addSet = (name, list, nearParts, farParts, nearD, farD) => {
      if (!nearParts || list.length === 0) return;
      const make = (parts) => parts.map((p) => {
        const im = new THREE.InstancedMesh(p.geo, p.material, list.length);
        im.frustumCulled = false;
        im.castShadow = false;
        im.receiveShadow = true;
        im.count = 0;
        this.group.add(im);
        return im;
      });
      this.sets[name] = {
        list, near: make(nearParts), far: farParts ? make(farParts) : null,
        nearSq: nearD * nearD, farSq: (farD ?? nearD) ** 2,
      };
    };
    addSet('tree', trees, m.tree, m.far, TREE_FULL_DIST, TREE_FAR_DIST);
    addSet('fern', ferns, m.fern, null, FERN_DIST);
    addSet('stump', stumps, m.stump, null, STUMP_DIST);
    addSet('log', logs, m.log, null, LOG_DIST);
    addSet('rock', rocks, m.rock, null, ROCK_DIST);
    addSet('boulder', boulders, m.boulder, null, BOULDER_DIST);

    console.log('[RainforestSystem] placed trees:', trees.length, 'ferns:', ferns.length,
      'stumps:', stumps.length, 'logs:', logs.length, 'rocks:', rocks.length, 'boulders:', boulders.length);
  }

  // ---------- culling ----------
  _cull() {
    const p = this._player.position, cam = this.game.camera;
    cam.getWorldDirection(this._fwd);
    const fl = Math.hypot(this._fwd.x, this._fwd.z) || 1;
    const fx = this._fwd.x / fl, fz = this._fwd.z / fl;
    const d = this._dummy;

    for (const set of Object.values(this.sets)) {
      let nN = 0, nF = 0;
      for (const q of set.list) {
        const dx = q.x - p.x, dz = q.z - p.z, d2 = dx * dx + dz * dz;
        if (d2 > set.farSq) continue;
        if (d2 > 100 && (q.x - cam.position.x) * fx + (q.z - cam.position.z) * fz < -12) continue;
        d.position.set(q.x, q.y, q.z);
        d.rotation.set(0, q.rot, 0);
        d.scale.set(q.scale, q.scale * q.stretch, q.scale);
        d.updateMatrix();
        if (d2 <= set.nearSq) {
          for (const im of set.near) im.setMatrixAt(nN, d.matrix);
          nN++;
        } else if (set.far) {
          for (const im of set.far) im.setMatrixAt(nF, d.matrix);
          nF++;
        }
      }
      for (const im of set.near) { im.count = nN; im.instanceMatrix.needsUpdate = true; }
      if (set.far) for (const im of set.far) { im.count = nF; im.instanceMatrix.needsUpdate = true; }
    }
  }

  // ---------- zone switch ----------
  setActive(active) {
    this._wantActive = active;
    this.group.visible = active && this._placed;
    if (active) this._tryPlace();
  }

  async _tryPlace() {
    if (this._placed) { this.group.visible = this._wantActive; return; }
    try {
      await this._loadModels();
    } catch (e) {
      console.warn('[RainforestSystem] model load failed', e);
      this._loading = null;
      return;
    }
    if (!this._wantActive || this._placed) return;
    // heights are only right while the terrain is centred on this zone
    if (Math.abs(this.terrain.centerX - CENTER.x) > 1 || Math.abs(this.terrain.centerZ - CENTER.z) > 1) return;
    this._place();
    this._placed = true;
    this.group.visible = true;
    this._timer = 1;
  }

  update(delta) {
    if (!this.group.visible) return;
    if (!this._player) {
      this._player = this.game.systems.find(
        (s) => s.__isPlayerSystem === true || s.constructor?.name === 'PlayerSystem'
      );
      if (!this._player) return;
    }
    this._timer += delta;
    if (this._timer < 0.25) return;
    this._timer = 0;
    this._cull();
  }
}