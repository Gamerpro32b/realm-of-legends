import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const T = 0.3;
const H = 3.4;
const DOOR_W = 1.6;
const DOOR_H = 2.2;

function scaleBoxUV(g, w, h, d, tile) {
  const uv = g.attributes.uv;
  const f = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let face = 0; face < 6; face++) {
    for (let i = 0; i < 4; i++) {
      const k = face * 4 + i;
      uv.setXY(k, uv.getX(k) * f[face][0] / tile, uv.getY(k) * f[face][1] / tile);
    }
  }
  uv.needsUpdate = true;
}

/**
 * BuildingSystem — enterable shops: plaster walls, timber beams, shingle roof,
 * doorway, interior, roof/wall cutaway when inside.
 */
export class BuildingSystem {
  constructor(game, terrain, collisions) {
    this.game = game;
    this.terrain = terrain;
    this.collisions = collisions;
    this.shops = [];
    this._player = null;
    this._plasterMats = [];
    this._plasterMap = null;
    this._plasterNormal = null;

    this._s = { floor: [], wood: [], dark: [], glass: [] };
    this.matFloor = new THREE.MeshStandardMaterial({ color: 0x4e3622, roughness: 0.95 });
    this.matWood  = new THREE.MeshStandardMaterial({ color: 0x7a512c, roughness: 0.9 });
    this.matDark  = new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.95 });
    this.matGlass = new THREE.MeshBasicMaterial({ color: 0xffc060 });

    this._shingle = this._makeShingle();
    this._loadPlaster();

    this.light = new THREE.PointLight(0xffaa55, 0, 10, 2);
    game.scene.add(this.light);
  }

  _loadPlaster() {
    const loader = new THREE.TextureLoader();
    const base = '/assets/zones/starting_village/terrain/plaster/';
    const prep = (t, srgb) => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 4;
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    };
    loader.load(base + 'color.webp', (t) => {
      prep(t, true); this._plasterMap = t; this._applyPlaster();
    }, undefined, () => {});
    loader.load(base + 'normal.webp', (t) => {
      prep(t, false); this._plasterNormal = t; this._applyPlaster();
    }, undefined, () => {});
  }

  _applyPlaster() {
    for (const m of this._plasterMats) {
      m.map = this._plasterMap;
      m.normalMap = this._plasterNormal;
      m.needsUpdate = true;
    }
  }

  _makeShingle() {
    const s = 256;
    const c = document.createElement('canvas');
    c.width = c.height = s;
    const g = c.getContext('2d');
    g.fillStyle = '#3c3c3a';
    g.fillRect(0, 0, s, s);
    const rowH = 32, colW = 32;
    for (let row = 0; row < s / rowH; row++) {
      const off = (row % 2) * colW / 2;
      for (let x = -colW; x < s + colW; x += colW) {
        const v = 85 + Math.random() * 40;
        g.fillStyle = `rgb(${v | 0},${v | 0},${(v - 4) | 0})`;
        g.fillRect(x + off + 1, row * rowH + 1, colW - 2, rowH - 2);
        g.fillStyle = 'rgba(0,0,0,0.35)';
        g.fillRect(x + off + 1, row * rowH + rowH - 6, colW - 2, 5);
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(8, 3);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }

  _signTexture(name) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 64;
    const g = c.getContext('2d');
    g.fillStyle = '#3b2615'; g.fillRect(0, 0, 256, 64);
    g.strokeStyle = '#c9a24a'; g.lineWidth = 4; g.strokeRect(3, 3, 250, 58);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    let fs = 30;
    do { g.font = `bold ${fs}px serif`; fs -= 2; } while (g.measureText(name).width > 225 && fs > 10);
    g.fillStyle = '#e9c76a';
    g.fillText(name, 128, 34);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  _plasterMat() {
    const m = new THREE.MeshStandardMaterial({
      color: 0xefe6d6, roughness: 0.95, transparent: true,
      map: this._plasterMap, normalMap: this._plasterNormal,
    });
    m.normalScale.set(0.6, 0.6);
    this._plasterMats.push(m);
    return m;
  }

  addShop({ id, name, x, z, w, d, forge = false }) {
    const hw = w / 2, hd = d / 2;
    const R = Math.atan2(-x, -z);
    const cos = Math.cos(R), sin = Math.sin(R);
    const baseY = this.terrain.heightAt(x, z);

    this.terrain.addPad(x, z, Math.hypot(w, d) / 2 + 1.5, baseY, 6);

    const W2 = (lx, lz) => ({ x: x + lx * cos + lz * sin, z: z - lx * sin + lz * cos });
    const mat4 = new THREE.Matrix4().compose(
      new THREE.Vector3(x, baseY, z),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), R),
      new THREE.Vector3(1, 1, 1)
    );
    const mk = (bucket, bw, bh, bd, lx, ly, lz, tile = 0) => {
      const g = new THREE.BoxGeometry(bw, bh, bd);
      if (tile) scaleBoxUV(g, bw, bh, bd, tile);
      g.translate(lx, ly, lz);
      g.applyMatrix4(mat4);
      bucket.push(g);
    };
    const col = (lx, lz, bw, bd) => {
      const p = W2(lx, lz);
      this.collisions.addBox(p.x, p.z, bw / 2, bd / 2, R, id);
    };

    const pl = [], tb = [];
    const wy = (H - 0.3) / 2, wh = H + 0.3;

    mk(pl, w + T, wh, T, 0, wy, -hd, 2);
    mk(pl, T, wh, d - T, -hw, wy, 0, 2);
    mk(pl, T, wh, d - T,  hw, wy, 0, 2);
    const fw = w / 2 + T / 2 - DOOR_W / 2;
    const fx = (w / 2 + T / 2 + DOOR_W / 2) / 2;
    mk(pl, fw, wh, T, -fx, wy, hd, 2);
    mk(pl, fw, wh, T,  fx, wy, hd, 2);
    mk(pl, DOOR_W, H - DOOR_H, T, 0, (H + DOOR_H) / 2, hd, 2);

    col(0, -hd, w + T, T);
    col(-hw, 0, T, d - T);
    col(hw, 0, T, d - T);
    col(-fx, hd, fw, T);
    col(fx, hd, fw, T);

    const o = T / 2 + 0.03;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) mk(tb, 0.36, wh, 0.36, sx * hw, wy, sz * hd);
    for (const s of [-1, 1]) {
      mk(tb, fw, 0.14, 0.06, s * fx, H - 0.15, hd + o);
      mk(tb, fw, 0.14, 0.06, s * fx, 0.2, hd + o);
      const stud = (DOOR_W / 2 + (hw - 1.2 - 0.55)) / 2;
      mk(tb, 0.14, H - 0.3, 0.06, s * stud, H / 2, hd + o);
      mk(tb, 0.16, DOOR_H, T + 0.04, s * DOOR_W / 2, DOOR_H / 2, hd);
    }
    mk(tb, DOOR_W + 0.4, 0.2, T + 0.1, 0, DOOR_H + 0.1, hd);
    mk(tb, w + T, 0.14, 0.06, 0, H - 0.15, -hd - o);
    mk(tb, w + T, 0.14, 0.06, 0, 0.2, -hd - o);
    for (const s of [-1, 0, 1]) mk(tb, 0.14, H - 0.3, 0.06, s * w / 4, H / 2, -hd - o);
    for (const s of [-1, 1]) {
      mk(tb, 0.06, 0.14, d - T, s * (hw + o), H - 0.15, 0);
      mk(tb, 0.06, 0.14, d - T, s * (hw + o), 0.2, 0);
      for (const k of [-1, 1]) mk(tb, 0.06, H - 0.3, 0.14, s * (hw + o), H / 2, k * d / 4);
    }

    const win = (lx, lz, nx, nz) => {
      for (const s of [1, -1]) {
        const dims = (a, b, t) => (nz ? [a, b, t] : [t, b, a]);
        const off = s * (T / 2 + 0.02), off2 = s * (T / 2 + 0.045);
        mk(tb, ...dims(1.1, 1.2, 0.05), lx + nx * off, 1.7, lz + nz * off);
        mk(this._s.glass, ...dims(0.9, 1.0, 0.05), lx + nx * off2, 1.7, lz + nz * off2);
      }
    };
    win(-(hw - 1.2), hd, 0, 1);
    win( (hw - 1.2), hd, 0, 1);
    win(-hw, 0, -1, 0);
    win( hw, 0,  1, 0);

    mk(this._s.floor, w - T, 0.04, d - T, 0, 0.03, 0);

    const cw = Math.min(3.2, w * 0.5);
    const cz = -hd + 2.0;
    mk(this._s.wood, cw, 0.08, 0.75, 0, 1.0, cz);
    mk(this._s.wood, cw - 0.1, 0.95, 0.65, 0, 0.475, cz);
    col(0, cz, cw, 0.75);

    const shelfZ = -hd + T / 2 + 0.25;
    const shelfX = forge ? [-w / 4] : [-w / 4, w / 4];
    for (const sx of shelfX) {
      mk(this._s.wood, 1.8, 2.2, 0.04, sx, 1.1, -hd + T / 2 + 0.03);
      for (const u of [-0.87, 0.87]) mk(this._s.wood, 0.06, 2.2, 0.4, sx + u, 1.1, shelfZ);
      for (const py of [0.5, 1.1, 1.7]) mk(this._s.wood, 1.8, 0.06, 0.4, sx, py, shelfZ);
      col(sx, shelfZ, 1.8, 0.45);
    }

    if (forge) {
      mk(this._s.dark, 1.8, 1.0, 1.2, w / 4, 0.5, -hd + 0.9);
      mk(this._s.glass, 1.4, 0.05, 0.9, w / 4, 1.02, -hd + 0.9);
      col(w / 4, -hd + 0.9, 1.8, 1.2);
      mk(this._s.dark, 0.6, 0.7, 0.35, w / 4 - 1.6, 0.35, -hd + 2.4);
      const ap = W2(w / 4 - 1.6, -hd + 2.4);
      this.collisions.addObstacle(ap.x, ap.z, 0.4, id);
    }

    mk(this._s.wood, 0.8, 0.8, 0.8, -(hw - 0.65), 0.4, hd - 0.7);
    mk(this._s.wood, 0.55, 0.55, 0.55, -(hw - 0.75), 1.075, hd - 0.7);
    col(-(hw - 0.65), hd - 0.7, 0.8, 0.8);

    const wallMat = this._plasterMat();
    const timberMat = new THREE.MeshStandardMaterial({ color: 0x3a2514, roughness: 0.9, transparent: true });
    const wallMesh = new THREE.Mesh(mergeGeometries(pl, false), wallMat);
    const timberMesh = new THREE.Mesh(mergeGeometries(tb, false), timberMat);
    for (const m of [wallMesh, timberMesh]) {
      m.castShadow = true; m.receiveShadow = true;
      this.game.scene.add(m);
    }

    const roofMat = new THREE.MeshStandardMaterial({
      map: this._shingle, color: 0xb8b8b8, roughness: 1.0, transparent: true,
    });
    const rg = new THREE.ConeGeometry(Math.SQRT1_2, 1.9, 4, 1);
    rg.rotateY(Math.PI / 4);
    const roof = new THREE.Mesh(rg, roofMat);
    roof.scale.set(w + 1.8, 1, d + 1.8);
    roof.position.set(x, baseY + H + 0.85, z);
    roof.rotation.y = R;
    roof.castShadow = true; roof.receiveShadow = true;
    this.game.scene.add(roof);

    const signMat = new THREE.MeshLambertMaterial({ map: this._signTexture(name) });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.48), signMat);
    const sp = W2(0, hd + T / 2 + 0.06);
    sign.position.set(sp.x, baseY + 2.85, sp.z);
    sign.rotation.y = R;
    this.game.scene.add(sign);

    this.collisions.addZone(id, x, z, hw - 0.2, hd - 0.2, R);
    const lp = W2(0, 0);

    this.shops.push({
      id, roof, roofMat, wallMats: [wallMat, timberMat],
      wallOp: 1, roofOp: 1, lightPos: new THREE.Vector3(lp.x, baseY + 2.8, lp.z),
    });
  }

  finalize() {
    const add = (list, mat, cast) => {
      if (!list.length) return;
      const mesh = new THREE.Mesh(mergeGeometries(list, false), mat);
      mesh.castShadow = cast; mesh.receiveShadow = true;
      this.game.scene.add(mesh);
      list.length = 0;
    };
    add(this._s.floor, this.matFloor, false);
    add(this._s.wood, this.matWood, true);
    add(this._s.dark, this.matDark, true);
    add(this._s.glass, this.matGlass, false);

    this.terrain.rebuildAt(this.terrain.centerX, this.terrain.centerZ);
  }

  update(delta) {
    if (!this._player) {
      this._player = this.game.systems.find(
        (s) => s.position && s.input && s.constructor.name === 'PlayerSystem'
      );
    }
    const p = this._player;
    if (!p) return;

    const inside = this.collisions.zoneAt(p.position.x, p.position.z);
    const k = Math.min(1, delta * 6);
    let lightTarget = 0;

    for (const s of this.shops) {
      const isIn = inside === s.id;
      const wallT = isIn ? 0.25 : 1;
      const roofT = isIn ? 0 : 1;

      if (Math.abs(s.wallOp - wallT) > 0.002) {
        s.wallOp += (wallT - s.wallOp) * k;
        for (const m of s.wallMats) { m.opacity = s.wallOp; m.depthWrite = s.wallOp > 0.99; }
      }
      if (Math.abs(s.roofOp - roofT) > 0.002) {
        s.roofOp += (roofT - s.roofOp) * k;
        s.roofMat.opacity = s.roofOp;
        s.roofMat.depthWrite = s.roofOp > 0.99;
        s.roof.visible = s.roofOp > 0.02;
        s.roof.castShadow = s.roofOp > 0.5;
      }
      if (isIn) { this.light.position.copy(s.lightPos); lightTarget = 1.3; }
    }
    this.light.intensity += (lightTarget - this.light.intensity) * k;
  }
}