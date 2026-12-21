import * as THREE from 'three';
import { assetManager } from '../assets/AssetManager.js';

/**
 * FenceSystem — wattle fence around the village edge.
 * - Solid collision, with an opening at each gate.
 * - Instanced and distance-culled: only fence near the player is drawn.
 */
export class FenceSystem {
  constructor(game, terrain, collisions, options = {}) {
    this.game = game;
    this.terrain = terrain;
    this.collisions = collisions;
    this.half = options.half ?? 88;
    this.gateHalf = options.gateHalf ?? 4.2;
    this.modelPath = options.modelPath ?? '/models/town/wattle_fence_lite.glb';
    this.cullDistance = options.cullDistance ?? 30;
    this.cullInterval = options.cullInterval ?? 0.3;

    this._placements = [];
    this._instances = [];
    this._alongZ = false;
    this._timer = 0;
    this._player = null;
  }

  async load() {
    this._buildCollision();   // walls work even if the model fails to load

    const gltf = await assetManager.load(this.modelPath);
    const tpl = gltf.scene;
    tpl.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(tpl);
    const size = new THREE.Vector3(); box.getSize(size);
    const center = new THREE.Vector3(); box.getCenter(center);
    this._alongZ = size.z > size.x;
    const len = Math.max(size.x, size.z);

    this._makePlacements(len);

    tpl.traverse((o) => {
      if (!o.isMesh) return;
      const g = o.geometry.clone();
      g.applyMatrix4(o.matrixWorld);
      g.translate(-center.x, -box.min.y, -center.z);   // centre on origin, base at y=0
      const inst = new THREE.InstancedMesh(g, o.material, this._placements.length);
      inst.castShadow = false;
      inst.receiveShadow = true;
      inst.frustumCulled = false;
      inst.count = 0;
      this.game.scene.add(inst);
      this._instances.push(inst);
    });
    console.log('[FenceSystem] segments:', this._placements.length, 'piece length:', len.toFixed(2));
  }

  _buildCollision() {
    const H = this.half, G = this.gateHalf;
    const line = (axis, fixed, from, to) => {
      const n = Math.max(1, Math.ceil((to - from) / 6));
      const piece = (to - from) / n;
      for (let i = 0; i < n; i++) {
        const c = from + piece * (i + 0.5);
        const x = axis === 'x' ? c : fixed;
        const z = axis === 'x' ? fixed : c;
        this.collisions.addBox(x, z, piece / 2 + 0.1, 0.25, axis === 'x' ? 0 : Math.PI / 2, 'fence');
      }
    };
    for (const fixed of [-H, H]) {
      line('x', fixed, -H, -G);   // opening at the gate
      line('x', fixed, G, H);
      line('z', fixed, -H, H);
    }
  }

  _makePlacements(len) {
    const step = len - 0.05;
    const H = this.half, G = this.gateHalf;
    const d = new THREE.Object3D();
    d.rotation.order = 'YXZ';
    const sides = [
      { axis: 'x', fixed: -H, gap: true },
      { axis: 'x', fixed:  H, gap: true },
      { axis: 'z', fixed: -H, gap: false },
      { axis: 'z', fixed:  H, gap: false },
    ];
    for (const s of sides) {
      const ax = s.axis === 'x';
      for (let c = -H + step / 2; c < H; c += step) {
        if (s.gap && Math.abs(c) < G + step / 2) continue;
        const x1 = ax ? c - step / 2 : s.fixed, z1 = ax ? s.fixed : c - step / 2;
        const x2 = ax ? c + step / 2 : s.fixed, z2 = ax ? s.fixed : c + step / 2;
        const h1 = this.terrain.heightAt(x1, z1);
        const h2 = this.terrain.heightAt(x2, z2);
        const tilt = Math.atan2(h2 - h1, step);   // follow the slope
        const yaw = this._alongZ
          ? Math.atan2(x2 - x1, z2 - z1)
          : Math.atan2(-(z2 - z1), x2 - x1);
        d.position.set((x1 + x2) / 2, (h1 + h2) / 2 - 0.08, (z1 + z2) / 2);
        if (this._alongZ) d.rotation.set(-tilt, yaw, 0);
        else d.rotation.set(0, yaw, tilt);
        d.updateMatrix();
        this._placements.push({ x: d.position.x, z: d.position.z, m: d.matrix.clone() });
      }
    }
  }

  update(delta) {
    this._timer += delta;
    if (this._timer < this.cullInterval) return;
    this._timer = 0;
    if (this._instances.length === 0) return;

    if (!this._player) {
      this._player = this.game.systems.find(
        (s) => s.position && s.input && s.constructor.name === 'PlayerSystem'
      );
    }
    const px = this._player ? this._player.position.x : 0;
    const pz = this._player ? this._player.position.z : 0;
    const r2 = this.cullDistance * this.cullDistance;

    let n = 0;
    for (const f of this._placements) {
      const dx = f.x - px, dz = f.z - pz;
      if (dx * dx + dz * dz > r2) continue;
      for (const inst of this._instances) inst.setMatrixAt(n, f.m);
      n++;
    }
    for (const inst of this._instances) {
      inst.count = n;
      inst.instanceMatrix.needsUpdate = true;
    }
  }
}