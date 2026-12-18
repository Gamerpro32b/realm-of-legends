import * as THREE from 'three';
import { VillageTextures } from './VillageTextures.js';
import { assetManager } from '../assets/AssetManager.js';

/**
 * VillageSystem — Yoruba-inspired Starting Village built from zone.json.
 * Performance fixes:
 *  - All meshes inside house_1.glb are merged into ONE geometry → 1 InstancedMesh (1 call)
 *  - All dirt path segments merged into ONE geometry → 1 draw call
 *  - All wood/mud/thatch props merged into 3 draw calls total
 */
export class VillageSystem {
  constructor(game, terrainSystem, collisionsSystem, zoneConfig) {
    this.game = game;
    this.terrain = terrainSystem;
    this.collisions = collisionsSystem;
    this.zoneConfig = zoneConfig;

    this._fires = [];
    this._built = false;

    this._texMud = VillageTextures.mudBrick();
    this._texThatch = VillageTextures.thatch();
    this._texDirt = VillageTextures.dirt();

    this._matMud = new THREE.MeshStandardMaterial({
      map: this._texMud, color: 0xffffff, roughness: 0.95, metalness: 0.0,
    });
    this._matThatch = new THREE.MeshStandardMaterial({
      map: this._texThatch, color: 0xffffff, roughness: 1.0, metalness: 0.0,
    });
    this._matWood = new THREE.MeshStandardMaterial({
      color: 0x5c3a1e, roughness: 0.9, metalness: 0.0,
    });
    this._matDark = new THREE.MeshStandardMaterial({
      color: 0x241409, roughness: 1.0, metalness: 0.0,
    });
    this._matDirt = new THREE.MeshStandardMaterial({
      map: this._texDirt, color: 0xffffff, roughness: 1.0, metalness: 0.0,
    });
  }

  async load() {
    if (this._built || !this.zoneConfig) return;
    const cfg = this.zoneConfig;

    try {
      await this._loadHouseModel(cfg.buildings || []);
    } catch (err) {
      console.warn('[VillageSystem] house_1.glb failed, using fallback huts:', err);
      this._buildMainHuts(cfg.buildings || []);
    }

    this._buildDirtPlaza();
    this._buildElderCompound(0, -26);
    this._buildMarketStalls(24, 4);
    this._buildBlacksmith(20, 18);
    this._buildHunterHouse(-24, 6);
    this._buildGate(0, 28);
    this._buildNoticeBoard(6, 24);
    this._buildWell(-14, -14);
    this._buildGranaries(-20, -16);
    this._buildFarmingPlots(30, -18);
    this._buildLivestockPen(-30, 20);
    this._buildCookingArea(0, 0);
    this._buildDirtPathsMerged();

    this._built = true;
    console.log('[VillageSystem] Built optimized Yoruba-inspired village');
  }

  _dequantGeo(geo) {
    const g = geo.clone();
    const pos = g.getAttribute('position');
    if (pos && pos.normalized) {
      const arr = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) {
        arr[i*3+0] = pos.getX(i);
        arr[i*3+1] = pos.getY(i);
        arr[i*3+2] = pos.getZ(i);
      }
      g.setAttribute('position', new THREE.BufferAttribute(arr, 3, false));
    }
    const nrm = g.getAttribute('normal');
    if (nrm && nrm.normalized) {
      const arr = new Float32Array(nrm.count * 3);
      for (let i = 0; i < nrm.count; i++) {
        arr[i*3+0] = nrm.getX(i);
        arr[i*3+1] = nrm.getY(i);
        arr[i*3+2] = nrm.getZ(i);
      }
      g.setAttribute('normal', new THREE.BufferAttribute(arr, 3, false));
    }
    const uv = g.getAttribute('uv');
    if (uv && uv.normalized) {
      const arr = new Float32Array(uv.count * 2);
      for (let i = 0; i < uv.count; i++) {
        arr[i*2+0] = uv.getX(i);
        arr[i*2+1] = uv.getY(i);
      }
      g.setAttribute('uv', new THREE.BufferAttribute(arr, 2, false));
    }
    return g;
  }

  async _loadHouseModel(buildings) {
    const gltf = await assetManager.load('/assets/zones/starting_village/buildings/house_1.glb');
    const template = gltf.scene;
    template.updateMatrixWorld(true);

    // Collect all meshes in the GLB
    const meshes = [];
    template.traverse((o) => { if (o.isMesh) meshes.push(o); });
    if (meshes.length === 0) return;

    // Build a single merged geometry from all GLB meshes
    const parts = [];
    for (const mesh of meshes) {
      let g = this._dequantGeo(mesh.geometry);
      g.applyMatrix4(mesh.matrixWorld);
      parts.push({ geo: g, pos: new THREE.Vector3(0, 0, 0), rotY: 0, scale: 1 });
    }
    const mergedGeo = this._mergeParts(parts);
    if (!mergedGeo) return;

    // Measure height & align bottom to y=0
    mergedGeo.computeBoundingBox();
    const box = mergedGeo.boundingBox;
    const height = box.max.y - box.min.y;
    const targetHeight = 3.5;
    const scaleFactor = targetHeight / height;
    mergedGeo.translate(0, -box.min.y, 0);

    // Use the first mesh's material (all meshes share one material if GLB is clean)
    const mat = meshes[0].material.clone();
    mat.roughness = 0.95;
    mat.metalness = 0.0;

    const huts = buildings.filter(b => b.type === 'hut');
    const inst = new THREE.InstancedMesh(mergedGeo, mat, huts.length);
    inst.castShadow = true;
    inst.receiveShadow = true;
    inst.frustumCulled = false;

    const dummy = new THREE.Object3D();
    huts.forEach((h, i) => {
      const ty = this.terrain.heightAt(h.x, h.z);
      dummy.position.set(h.x, ty, h.z);
      dummy.rotation.set(0, (h.rotY ?? 0) + Math.PI, 0);
      const s = (h.scale ?? 1.0) * scaleFactor;
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);

      if (this.collisions) this.collisions.addObstacle(h.x, h.z, 2.2 * (h.scale ?? 1.0));
    });
    inst.instanceMatrix.needsUpdate = true;
    this.game.scene.add(inst);

    console.log(`[VillageSystem] Merged house_1.glb into ONE InstancedMesh × ${huts.length} huts (scale ${scaleFactor.toFixed(2)})`);
  }

  _buildMainHuts(buildings) {
    const bodyParts = [];
    const roofParts = [];
    const huts = buildings.filter(b => b.type === 'hut');
    for (const h of huts) {
      const y = this.terrain.heightAt(h.x, h.z);
      const s = h.scale ?? 1.0;
      bodyParts.push({ geo: new THREE.CylinderGeometry(1.8, 2.1, 2.5, 12), pos: new THREE.Vector3(h.x, y + 1.25 * s, h.z), rotY: h.rotY ?? 0, scale: s });
      roofParts.push({ geo: new THREE.ConeGeometry(2.8, 1.6, 12), pos: new THREE.Vector3(h.x, y + 3.4 * s, h.z), rotY: h.rotY ?? 0, scale: s });
      if (this.collisions) this.collisions.addObstacle(h.x, h.z, 2.2 * s);
    }
    this._addMerged(bodyParts, this._matMud, true);
    this._addMerged(roofParts, this._matThatch, true);
  }

  _mergeParts(parts) {
    const geos = [];
    for (const { geo, pos, rotY = 0, scale = 1 } of parts) {
      const g = geo.clone();
      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rotY, 0));
      m.compose(pos, q, new THREE.Vector3(scale, scale, scale));
      g.applyMatrix4(m);
      geos.push(g);
    }
    if (geos.length === 0) return null;

    let totalVerts = 0, totalIndices = 0;
    for (const g of geos) {
      totalVerts += g.attributes.position.count;
      totalIndices += g.index ? g.index.count : g.attributes.position.count;
    }

    const merged = new THREE.BufferGeometry();
    const posArr = new Float32Array(totalVerts * 3);
    const nrmArr = new Float32Array(totalVerts * 3);
    const uvArr = new Float32Array(totalVerts * 2);
    const idxArr = new Uint32Array(totalIndices);

    let vOffset = 0, iOffset = 0;
    for (const g of geos) {
      const pos = g.attributes.position, nrm = g.attributes.normal, uv = g.attributes.uv;
      const count = pos.count;
      for (let i = 0; i < count; i++) {
        posArr[(vOffset + i) * 3 + 0] = pos.getX(i);
        posArr[(vOffset + i) * 3 + 1] = pos.getY(i);
        posArr[(vOffset + i) * 3 + 2] = pos.getZ(i);
        if (nrm) {
          nrmArr[(vOffset + i) * 3 + 0] = nrm.getX(i);
          nrmArr[(vOffset + i) * 3 + 1] = nrm.getY(i);
          nrmArr[(vOffset + i) * 3 + 2] = nrm.getZ(i);
        }
        if (uv) {
          uvArr[(vOffset + i) * 2 + 0] = uv.getX(i);
          uvArr[(vOffset + i) * 2 + 1] = uv.getY(i);
        }
      }
      if (g.index) {
        for (let i = 0; i < g.index.count; i++) idxArr[iOffset + i] = g.index.getX(i) + vOffset;
        iOffset += g.index.count;
      } else {
        for (let i = 0; i < count; i++) idxArr[iOffset + i] = i + vOffset;
        iOffset += count;
      }
      vOffset += count;
    }

    merged.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
    if (nrmArr) merged.setAttribute('normal', new THREE.BufferAttribute(nrmArr, 3));
    if (uvArr) merged.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
    merged.setIndex(new THREE.BufferAttribute(idxArr, 1));
    merged.computeBoundingSphere();
    return merged;
  }

  _addMerged(parts, material, castShadow) {
    if (parts.length === 0) return;
    const merged = this._mergeParts(parts);
    if (!merged) return;
    const mesh = new THREE.Mesh(merged, material);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    this.game.scene.add(mesh);
  }

  _buildDirtPlaza() {
    const geo = new THREE.CircleGeometry(28, 32);
    geo.rotateX(-Math.PI / 2);
    const y = this.terrain.heightAt(0, 0);
    const mesh = new THREE.Mesh(geo, this._matDirt);
    mesh.position.set(0, y + 0.04, 0);
    mesh.receiveShadow = true;
    this.game.scene.add(mesh);
  }

  _buildElderCompound(x, z) {
    const y = this.terrain.heightAt(x, z);
    const wallParts = [], roofParts = [], woodParts = [];
    wallParts.push({ geo: new THREE.BoxGeometry(6, 3.0, 4.5), pos: new THREE.Vector3(x, y + 1.5, z) });
    roofParts.push({ geo: new THREE.BoxGeometry(6.8, 0.35, 3.2), pos: new THREE.Vector3(x, y + 3.5, z - 1.3) });
    roofParts.push({ geo: new THREE.BoxGeometry(6.8, 0.35, 3.2), pos: new THREE.Vector3(x, y + 3.5, z + 1.3) });
    for (const px of [-2.8, -1.4, 0, 1.4, 2.8]) {
      woodParts.push({ geo: new THREE.CylinderGeometry(0.12, 0.14, 3.0, 6), pos: new THREE.Vector3(x + px, y + 1.5, z + 2.6) });
    }
    const wallRing = [];
    const segs = 12, r = 6.5;
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      if (Math.abs(a - Math.PI * 1.5) < 0.35) continue;
      const wx = x + Math.cos(a) * r, wz = z + Math.sin(a) * r;
      wallRing.push({ geo: new THREE.BoxGeometry(1.2, 0.9, 0.35), pos: new THREE.Vector3(wx, y + 0.45, wz), rotY: -a + Math.PI / 2 });
    }
    this._addMerged([...wallParts, ...wallRing], this._matMud, true);
    this._addMerged(roofParts, this._matThatch, true);
    this._addMerged(woodParts, this._matWood, true);
    if (this.collisions) this.collisions.addObstacle(x, z, 3.5);
  }

  _buildMarketStalls(x, z) {
    const woodParts = [], roofParts = [];
    for (let i = 0; i < 4; i++) {
      const sx = x + (i % 2) * 5.5, sz = z + Math.floor(i / 2) * 5.5;
      const y = this.terrain.heightAt(sx, sz);
      for (const [dx, dz] of [[-1.2,-1.2],[1.2,-1.2],[-1.2,1.2],[1.2,1.2]]) {
        woodParts.push({ geo: new THREE.CylinderGeometry(0.1, 0.12, 2.4, 6), pos: new THREE.Vector3(sx + dx, y + 1.2, sz + dz) });
      }
      roofParts.push({ geo: new THREE.BoxGeometry(3.2, 0.2, 3.2), pos: new THREE.Vector3(sx, y + 2.5, sz) });
      woodParts.push({ geo: new THREE.BoxGeometry(2.0, 0.8, 1.2), pos: new THREE.Vector3(sx, y + 0.4, sz) });
      if (this.collisions) this.collisions.addObstacle(sx, sz, 1.5);
    }
    this._addMerged(woodParts, this._matWood, true);
    this._addMerged(roofParts, this._matThatch, true);
  }

  _buildBlacksmith(x, z) {
    const y = this.terrain.heightAt(x, z);
    const woodParts = [], roofParts = [], mudParts = [];
    for (const [dx, dz] of [[-2,-2],[2,-2],[-2,2],[2,2]]) {
      woodParts.push({ geo: new THREE.CylinderGeometry(0.15, 0.18, 3.2, 6), pos: new THREE.Vector3(x + dx, y + 1.6, z + dz) });
    }
    roofParts.push({ geo: new THREE.BoxGeometry(5.0, 0.3, 5.0), pos: new THREE.Vector3(x, y + 3.3, z) });
    mudParts.push({ geo: new THREE.BoxGeometry(1.6, 1.1, 1.4), pos: new THREE.Vector3(x + 0.5, y + 0.55, z - 0.5) });
    mudParts.push({ geo: new THREE.BoxGeometry(0.8, 0.5, 0.5), pos: new THREE.Vector3(x - 1.2, y + 0.9, z + 0.8) });
    this._addMerged(woodParts, this._matWood, true);
    this._addMerged(roofParts, this._matThatch, true);
    this._addMerged(mudParts, this._matDark, false);
    const forgeLight = new THREE.PointLight(0xff6633, 0.9, 8, 2);
    forgeLight.position.set(x + 0.5, y + 1.5, z - 0.5);
    this.game.scene.add(forgeLight);
    this._fires.push({ light: forgeLight, embers: null });
    if (this.collisions) this.collisions.addObstacle(x, z, 2.5);
  }

  _buildHunterHouse(x, z) {
    const y = this.terrain.heightAt(x, z);
    const mudParts = [], roofParts = [], woodParts = [];
    mudParts.push({ geo: new THREE.CylinderGeometry(1.6, 1.8, 2.2, 10), pos: new THREE.Vector3(x, y + 1.1, z) });
    roofParts.push({ geo: new THREE.ConeGeometry(2.4, 1.7, 10), pos: new THREE.Vector3(x, y + 2.9, z) });
    woodParts.push({ geo: new THREE.CylinderGeometry(0.08, 0.1, 2.2, 6), pos: new THREE.Vector3(x + 3, y + 1.1, z) });
    woodParts.push({ geo: new THREE.CylinderGeometry(0.08, 0.1, 2.2, 6), pos: new THREE.Vector3(x + 5, y + 1.1, z) });
    this._addMerged(mudParts, this._matMud, true);
    this._addMerged(roofParts, this._matThatch, true);
    this._addMerged(woodParts, this._matWood, true);
    if (this.collisions) this.collisions.addObstacle(x, z, 2.0);
  }

  _buildGate(x, z) {
    const y = this.terrain.heightAt(x, z);
    const woodParts = [];
    const postGeo = new THREE.CylinderGeometry(0.28, 0.32, 5.2, 8);
    woodParts.push({ geo: postGeo, pos: new THREE.Vector3(x - 2.6, y + 2.6, z) });
    woodParts.push({ geo: postGeo, pos: new THREE.Vector3(x + 2.6, y + 2.6, z) });
    woodParts.push({ geo: new THREE.BoxGeometry(6.2, 0.4, 0.4), pos: new THREE.Vector3(x, y + 5.0, z) });
    woodParts.push({ geo: new THREE.BoxGeometry(5.4, 0.3, 0.3), pos: new THREE.Vector3(x, y + 4.4, z) });
    for (const side of [-1, 1]) {
      for (let k = 0; k < 4; k++) {
        const fx = x + side * (3.8 + k * 1.4);
        woodParts.push({ geo: new THREE.CylinderGeometry(0.08, 0.1, 1.2, 5), pos: new THREE.Vector3(fx, y + 0.6, z) });
      }
      woodParts.push({ geo: new THREE.BoxGeometry(5.6, 0.12, 0.12), pos: new THREE.Vector3(x + side * 6.5, y + 0.9, z) });
    }
    this._addMerged(woodParts, this._matWood, true);
    if (this.collisions) {
      this.collisions.addObstacle(x - 2.6, z, 0.4);
      this.collisions.addObstacle(x + 2.6, z, 0.4);
    }
  }

  _buildNoticeBoard(x, z) {
    const y = this.terrain.heightAt(x, z);
    const woodParts = [];
    woodParts.push({ geo: new THREE.CylinderGeometry(0.08, 0.1, 1.8, 6), pos: new THREE.Vector3(x - 0.8, y + 0.9, z) });
    woodParts.push({ geo: new THREE.CylinderGeometry(0.08, 0.1, 1.8, 6), pos: new THREE.Vector3(x + 0.8, y + 0.9, z) });
    woodParts.push({ geo: new THREE.BoxGeometry(1.8, 1.1, 0.1), pos: new THREE.Vector3(x, y + 1.35, z) });
    this._addMerged(woodParts, this._matWood, true);
  }

  _buildWell(x, z) {
    const y = this.terrain.heightAt(x, z);
    const mudParts = [], woodParts = [];
    mudParts.push({ geo: new THREE.CylinderGeometry(1.2, 1.3, 0.9, 12, 1, true), pos: new THREE.Vector3(x, y + 0.45, z) });
    const water = new THREE.CircleGeometry(1.05, 12);
    water.rotateX(-Math.PI / 2);
    mudParts.push({ geo: water, pos: new THREE.Vector3(x, y + 0.55, z) });
    for (const dx of [-1.3, 1.3]) woodParts.push({ geo: new THREE.CylinderGeometry(0.08, 0.1, 2.2, 6), pos: new THREE.Vector3(x + dx, y + 1.1, z) });
    woodParts.push({ geo: new THREE.CylinderGeometry(0.07, 0.07, 2.8, 6), pos: new THREE.Vector3(x, y + 2.2, z) });
    this._addMerged(mudParts, this._matMud, true);
    this._addMerged(woodParts, this._matWood, true);
    if (this.collisions) this.collisions.addObstacle(x, z, 1.4);
  }

  _buildGranaries(x, z) {
    const mudParts = [], roofParts = [];
    for (let i = 0; i < 3; i++) {
      const gx = x + (i - 1) * 2.6, gz = z + (i % 2) * 1.4;
      const gy = this.terrain.heightAt(gx, gz);
      mudParts.push({ geo: new THREE.CylinderGeometry(0.9, 1.0, 1.8, 10), pos: new THREE.Vector3(gx, gy + 0.9, gz) });
      roofParts.push({ geo: new THREE.ConeGeometry(1.2, 0.9, 10), pos: new THREE.Vector3(gx, gy + 2.25, gz) });
      if (this.collisions) this.collisions.addObstacle(gx, gz, 1.0);
    }
    this._addMerged(mudParts, this._matMud, true);
    this._addMerged(roofParts, this._matThatch, true);
  }

  _buildFarmingPlots(x, z) {
    const y = this.terrain.heightAt(x, z);
    const dirtParts = [];
    for (let i = 0; i < 2; i++) {
      const px = x + i * 6, pz = z;
      dirtParts.push({ geo: new THREE.BoxGeometry(4.5, 0.12, 6.0), pos: new THREE.Vector3(px, y + 0.06, pz) });
      for (let r = 0; r < 4; r++) {
        dirtParts.push({ geo: new THREE.BoxGeometry(0.35, 0.25, 5.5), pos: new THREE.Vector3(px - 1.4 + r * 0.95, y + 0.18, pz) });
      }
    }
    this._addMerged(dirtParts, this._matDirt, false);
  }

  _buildLivestockPen(x, z) {
    const woodParts = [];
    const w = 8, d = 6;
    for (let i = -3; i <= 3; i++) {
      for (const [px, pz] of [[i * (w/6), -d/2], [i * (w/6), d/2], [-w/2, i * (d/6)], [w/2, i * (d/6)]]) {
        const py = this.terrain.heightAt(x + px, z + pz);
        woodParts.push({ geo: new THREE.CylinderGeometry(0.08, 0.1, 1.1, 5), pos: new THREE.Vector3(x + px, py + 0.55, z + pz) });
      }
    }
    const troughY = this.terrain.heightAt(x, z);
    woodParts.push({ geo: new THREE.BoxGeometry(2.2, 0.4, 0.6), pos: new THREE.Vector3(x, troughY + 0.3, z) });
    this._addMerged(woodParts, this._matWood, true);
  }

  _buildCookingArea(x, z) {
    const y = this.terrain.heightAt(x, z);
    const ringGeo = new THREE.TorusGeometry(0.85, 0.16, 6, 12);
    ringGeo.rotateX(Math.PI / 2);
    const stones = new THREE.Mesh(ringGeo, this._matDark);
    stones.position.set(x, y + 0.15, z);
    stones.receiveShadow = true;
    this.game.scene.add(stones);
    const emberGeo = new THREE.CircleGeometry(0.55, 10);
    emberGeo.rotateX(-Math.PI / 2);
    const embers = new THREE.Mesh(emberGeo, new THREE.MeshBasicMaterial({ color: 0xff7722 }));
    embers.position.set(x, y + 0.08, z);
    this.game.scene.add(embers);
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.3, 0.4, 8), this._matDark);
    pot.position.set(x, y + 0.35, z);
    pot.castShadow = true;
    this.game.scene.add(pot);
    const fireLight = new THREE.PointLight(0xff8833, 1.2, 10, 2);
    fireLight.position.set(x, y + 1.0, z);
    this.game.scene.add(fireLight);
    this._fires.push({ light: fireLight, embers });
    if (this.collisions) this.collisions.addObstacle(x, z, 1.1);
  }

  _buildDirtPathsMerged() {
    const pathParts = [];
    const createPath = (x1, z1, x2, z2, width = 2.8) => {
      const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz);
      const steps = Math.max(1, Math.round(len / 6));
      for (let i = 0; i < steps; i++) {
        const t0 = i / steps, t1 = (i + 1) / steps;
        const sx = x1 + dx * t0, sz = z1 + dz * t0;
        const ex = x1 + dx * t1, ez = z1 + dz * t1;
        const segLen = Math.hypot(ex - sx, ez - sz);
        const geo = new THREE.PlaneGeometry(width, segLen);
        geo.rotateX(-Math.PI / 2);
        const mx = (sx + ex) / 2, mz = (sz + ez) / 2;
        const y = this.terrain.heightAt(mx, mz);
        const rotY = Math.atan2(ex - sx, ez - sz);
        pathParts.push({ geo, pos: new THREE.Vector3(mx, y + 0.06, mz), rotY });
      }
    };
    createPath(0, 18, 0, 88);
    createPath(-18, 0, -88, 0);
    createPath(18, 0, 88, 0);

    if (pathParts.length === 0) return;
    const merged = this._mergeParts(pathParts);
    if (!merged) return;
    const mesh = new THREE.Mesh(merged, this._matDirt);
    mesh.receiveShadow = true;
    this.game.scene.add(mesh);
  }

  update(_delta, elapsed) {
    for (const f of this._fires) {
      const flicker = 1.0 + Math.sin(elapsed * 9.0) * 0.15 + Math.sin(elapsed * 17.0) * 0.08;
      f.light.intensity = (f.embers ? 1.2 : 0.9) * flicker;
    }
  }
}