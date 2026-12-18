import * as THREE from 'three';
import { VillageTextures } from './VillageTextures.js';
import { TerrainTextures } from './TerrainTextures.js';
import { assetManager } from '../assets/AssetManager.js';

/**
 * VillageSystem — Yoruba-inspired Starting Village.
 * Visual upgrade:
 *  - Irregular stone-paved village road (PBR: color + normal + roughness, 1 merged mesh)
 *  - Larger huts scaled to ~6 m tall, slight per-hut variation
 *  - Larger Elder hall, market canopies, gate
 *  - Emissive glowing windows at night
 *  - Grass clumps along road edges and village rim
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

    this._stoneTex = TerrainTextures.stone();

    this._matMud = new THREE.MeshStandardMaterial({
      map: this._texMud, color: 0xffe0c0, roughness: 0.9, metalness: 0.0,
      emissive: 0x1a0d05, emissiveIntensity: 0.25,
    });
    this._matThatch = new THREE.MeshStandardMaterial({
      map: this._texThatch, color: 0xffe6b0, roughness: 1.0, metalness: 0.0,
      emissive: 0x1a1206, emissiveIntensity: 0.2,
    });
    this._matWood = new THREE.MeshStandardMaterial({
      color: 0x7a512c, roughness: 0.85, metalness: 0.0,
    });
    this._matDark = new THREE.MeshStandardMaterial({
      color: 0x2e1a0c, roughness: 0.95, metalness: 0.0,
    });
    this._matWindow = new THREE.MeshStandardMaterial({
      color: 0xffcc66,
      emissive: 0xffaa33,
      emissiveIntensity: 0.85,
      roughness: 0.6,
    });
    this._matGrass = new THREE.MeshStandardMaterial({
      color: 0x4c6b2a, roughness: 0.95, metalness: 0.0,
    });
    this._matStone = new THREE.MeshStandardMaterial({
      map: this._stoneTex.color,
      normalMap: this._stoneTex.normal,
      roughnessMap: this._stoneTex.roughness,
      roughness: 0.95,
      metalness: 0.0,
      normalScale: new THREE.Vector2(0.8, 0.8),
    });

    this._allMud = [];
    this._allThatch = [];
    this._allWood = [];
    this._allDark = [];
    this._allWindow = [];
    this._allGrass = [];
    this._allStone = [];
  }

  async load() {
    if (this._built || !this.zoneConfig) return;
    const cfg = this.zoneConfig;

    try {
      await this._loadHouseModel(cfg.buildings || []);
    } catch (err) {
      console.warn('[VillageSystem] house_1.glb failed, falling back:', err);
      this._buildMainHuts(cfg.buildings || []);
    }

    this._buildStoneRoads();
    this._buildElderCompound(0, -28);
    this._buildMarketStalls(26, 4);
    this._buildGate(0, 30);
    this._buildNoticeBoard(6, 25);
    this._buildWell(-15, -15);
    this._buildFarmingPlots(32, -18);
    this._buildCookingArea(0, 0);
    this._buildGrassEdges();

    this._addMerged(this._allStone, this._matStone, false);
    this._addMerged(this._allMud, this._matMud, true);
    this._addMerged(this._allThatch, this._matThatch, true);
    this._addMerged(this._allWood, this._matWood, true);
    this._addMerged(this._allDark, this._matDark, false);
    this._addMerged(this._allWindow, this._matWindow, false);
    this._addMerged(this._allGrass, this._matGrass, false);

    this._allStone = [];
    this._allMud = [];
    this._allThatch = [];
    this._allWood = [];
    this._allDark = [];
    this._allWindow = [];
    this._allGrass = [];

    this._built = true;
    console.log('[VillageSystem] Built upgraded village (7 merged meshes + 1 instanced huts)');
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

    const meshes = [];
    template.traverse((o) => { if (o.isMesh) meshes.push(o); });
    if (meshes.length === 0) return;

    const parts = [];
    for (const mesh of meshes) {
      let g = this._dequantGeo(mesh.geometry);
      g.applyMatrix4(mesh.matrixWorld);
      parts.push({ geo: g, pos: new THREE.Vector3(0, 0, 0), rotY: 0, scale: 1 });
    }
    const mergedGeo = this._mergeParts(parts);
    if (!mergedGeo) return;

    mergedGeo.computeBoundingBox();
    const box = mergedGeo.boundingBox;
    const height = box.max.y - box.min.y;
    const targetHeight = 6.0;              // larger, believable proportion
    const scaleFactor = targetHeight / height;
    mergedGeo.translate(0, -box.min.y, 0);

    const mat = meshes[0].material.clone();
    mat.roughness = 0.9;
    mat.metalness = 0.0;
    if (mat.emissive) mat.emissive.setHex(0x140a04);
    mat.emissiveIntensity = 0.2;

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
      // small natural variation
      const variation = 0.85 + ((i * 37) % 100) / 100 * 0.3; // 0.85–1.15
      const s = (h.scale ?? 1.0) * scaleFactor * variation;
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);

      // glowing window facing center
      const dx = -h.x, dz = -h.z;
      const len = Math.hypot(dx, dz) || 1;
      const nx = dx / len, nz = dz / len;
      const wx = h.x + nx * 2.8 * (h.scale ?? 1);
      const wz = h.z + nz * 2.8 * (h.scale ?? 1);
      this._allWindow.push({
        geo: new THREE.BoxGeometry(0.7, 0.8, 0.12),
        pos: new THREE.Vector3(wx, ty + 2.2, wz),
        rotY: Math.atan2(nx, nz),
      });

      if (this.collisions) this.collisions.addObstacle(h.x, h.z, 2.8 * (h.scale ?? 1.0));
    });
    inst.instanceMatrix.needsUpdate = true;
    this.game.scene.add(inst);

    console.log(`[VillageSystem] Larger instanced house_1.glb × ${huts.length} huts`);
  }

  _buildMainHuts(buildings) {
    const huts = buildings.filter(b => b.type === 'hut');
    for (const h of huts) {
      const y = this.terrain.heightAt(h.x, h.z);
      const s = h.scale ?? 1.0;
      this._allMud.push({ geo: new THREE.CylinderGeometry(2.3, 2.7, 3.3, 12), pos: new THREE.Vector3(h.x, y + 1.65 * s, h.z), rotY: h.rotY ?? 0, scale: s });
      this._allThatch.push({ geo: new THREE.ConeGeometry(3.6, 2.0, 12), pos: new THREE.Vector3(h.x, y + 4.3 * s, h.z), rotY: h.rotY ?? 0, scale: s });
      if (this.collisions) this.collisions.addObstacle(h.x, h.z, 2.8 * s);
    }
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

  // === Stone-paved village roads ===
  _buildStoneRoads() {
    const cx = 0, cz = 0;
    const centerY = this.terrain.heightAt(cx, cz);

    // Central irregular stone plaza ring (radius 8–14)
    const ringGeo = new THREE.RingGeometry(7, 15, 48, 1);
    ringGeo.rotateX(-Math.PI / 2);
    this._allStone.push({ geo: ringGeo, pos: new THREE.Vector3(cx, centerY + 0.07, cz) });

    // Central stone disc
    const discGeo = new THREE.CircleGeometry(7, 48);
    discGeo.rotateX(-Math.PI / 2);
    this._allStone.push({ geo: discGeo, pos: new THREE.Vector3(cx, centerY + 0.08, cz) });

    // Main south road from center to gate (stones)
    for (let i = 0; i < 6; i++) {
      const z0 = 15 + i * 3.2;
      const pz = z0 + 1.6;
      const py = this.terrain.heightAt(cx, pz);
      const geo = new THREE.PlaneGeometry(4.5, 3.0, 1, 1);
      geo.rotateX(-Math.PI / 2);
      this._allStone.push({ geo, pos: new THREE.Vector3(cx, py + 0.07, pz) });
    }
    // West path
    for (let i = 0; i < 5; i++) {
      const px = -(15 + i * 3.2 + 1.6);
      const py = this.terrain.heightAt(px, cz);
      const geo = new THREE.PlaneGeometry(3.0, 4.5, 1, 1);
      geo.rotateX(-Math.PI / 2);
      this._allStone.push({ geo, pos: new THREE.Vector3(px, py + 0.07, cz) });
    }
    // East path
    for (let i = 0; i < 5; i++) {
      const px = 15 + i * 3.2 + 1.6;
      const py = this.terrain.heightAt(px, cz);
      const geo = new THREE.PlaneGeometry(3.0, 4.5, 1, 1);
      geo.rotateX(-Math.PI / 2);
      this._allStone.push({ geo, pos: new THREE.Vector3(px, py + 0.07, cz) });
    }
    // North path to elder hall
    for (let i = 0; i < 4; i++) {
      const pz = -(15 + i * 3.2 + 1.6);
      const py = this.terrain.heightAt(cx, pz);
      const geo = new THREE.PlaneGeometry(4.5, 3.0, 1, 1);
      geo.rotateX(-Math.PI / 2);
      this._allStone.push({ geo, pos: new THREE.Vector3(cx, py + 0.07, pz) });
    }
  }

  _buildElderCompound(x, z) {
    const y = this.terrain.heightAt(x, z);
    // Larger elder hall (8 x 6, walls 3.8m tall)
    this._allMud.push({ geo: new THREE.BoxGeometry(8, 3.8, 6), pos: new THREE.Vector3(x, y + 1.9, z) });
    this._allThatch.push({ geo: new THREE.BoxGeometry(9.2, 0.45, 4.4), pos: new THREE.Vector3(x, y + 4.4, z - 1.8) });
    this._allThatch.push({ geo: new THREE.BoxGeometry(9.2, 0.45, 4.4), pos: new THREE.Vector3(x, y + 4.4, z + 1.8) });
    for (const px of [-3.8, -1.9, 0, 1.9, 3.8]) {
      this._allWood.push({ geo: new THREE.CylinderGeometry(0.16, 0.18, 3.8, 6), pos: new THREE.Vector3(x + px, y + 1.9, z + 3.5) });
    }
    // Larger 3 glowing windows
    for (const wx of [-2.4, 0, 2.4]) {
      this._allWindow.push({ geo: new THREE.BoxGeometry(0.85, 1.0, 0.12), pos: new THREE.Vector3(x + wx, y + 2.2, z + 3.1) });
    }
    if (this.collisions) this.collisions.addObstacle(x, z, 5.0);
  }

  _buildMarketStalls(x, z) {
    for (let i = 0; i < 4; i++) {
      const sx = x + (i % 2) * 6.5, sz = z + Math.floor(i / 2) * 6.5;
      const y = this.terrain.heightAt(sx, sz);
      for (const [dx, dz] of [[-1.5,-1.5],[1.5,-1.5],[-1.5,1.5],[1.5,1.5]]) {
        this._allWood.push({ geo: new THREE.CylinderGeometry(0.14, 0.16, 3.0, 6), pos: new THREE.Vector3(sx + dx, y + 1.5, sz + dz) });
      }
      this._allThatch.push({ geo: new THREE.BoxGeometry(4.2, 0.32, 4.2), pos: new THREE.Vector3(sx, y + 3.15, sz) });
      this._allWood.push({ geo: new THREE.BoxGeometry(2.5, 0.9, 1.5), pos: new THREE.Vector3(sx, y + 0.45, sz) });
      if (this.collisions) this.collisions.addObstacle(sx, sz, 1.9);
    }
  }

  _buildGate(x, z) {
    const y = this.terrain.heightAt(x, z);
    const postGeo = new THREE.CylinderGeometry(0.36, 0.42, 6.6, 8);
    this._allWood.push({ geo: postGeo, pos: new THREE.Vector3(x - 3.2, y + 3.3, z) });
    this._allWood.push({ geo: postGeo, pos: new THREE.Vector3(x + 3.2, y + 3.3, z) });
    this._allWood.push({ geo: new THREE.BoxGeometry(7.6, 0.5, 0.5), pos: new THREE.Vector3(x, y + 6.3, z) });
    this._allWood.push({ geo: new THREE.BoxGeometry(6.6, 0.35, 0.35), pos: new THREE.Vector3(x, y + 5.5, z) });
    if (this.collisions) {
      this.collisions.addObstacle(x - 3.2, z, 0.5);
      this.collisions.addObstacle(x + 3.2, z, 0.5);
    }
  }

  _buildNoticeBoard(x, z) {
    const y = this.terrain.heightAt(x, z);
    this._allWood.push({ geo: new THREE.CylinderGeometry(0.1, 0.12, 2.0, 6), pos: new THREE.Vector3(x - 1.0, y + 1.0, z) });
    this._allWood.push({ geo: new THREE.CylinderGeometry(0.1, 0.12, 2.0, 6), pos: new THREE.Vector3(x + 1.0, y + 1.0, z) });
    this._allWood.push({ geo: new THREE.BoxGeometry(2.2, 1.3, 0.12), pos: new THREE.Vector3(x, y + 1.5, z) });
  }

  _buildWell(x, z) {
    const y = this.terrain.heightAt(x, z);
    this._allStone.push({ geo: new THREE.CylinderGeometry(1.4, 1.5, 1.0, 14, 1, true), pos: new THREE.Vector3(x, y + 0.5, z) });
    const water = new THREE.CircleGeometry(1.2, 14);
    water.rotateX(-Math.PI / 2);
    this._allDark.push({ geo: water, pos: new THREE.Vector3(x, y + 0.6, z) });
    for (const dx of [-1.5, 1.5]) this._allWood.push({ geo: new THREE.CylinderGeometry(0.1, 0.12, 2.4, 6), pos: new THREE.Vector3(x + dx, y + 1.2, z) });
    this._allWood.push({ geo: new THREE.CylinderGeometry(0.08, 0.08, 3.2, 6), pos: new THREE.Vector3(x, y + 2.4, z) });
    this._allThatch.push({ geo: new THREE.BoxGeometry(3.8, 0.25, 2.4), pos: new THREE.Vector3(x, y + 2.6, z) });
    if (this.collisions) this.collisions.addObstacle(x, z, 1.6);
  }

  _buildFarmingPlots(x, z) {
    const y = this.terrain.heightAt(x, z);
    for (let i = 0; i < 2; i++) {
      const px = x + i * 7, pz = z;
      this._allDark.push({ geo: new THREE.BoxGeometry(5.0, 0.15, 7.0), pos: new THREE.Vector3(px, y + 0.075, pz) });
      for (let r = 0; r < 4; r++) {
        this._allGrass.push({ geo: new THREE.BoxGeometry(0.4, 0.3, 6.4), pos: new THREE.Vector3(px - 1.6 + r * 1.1, y + 0.22, pz) });
      }
    }
  }

  _buildCookingArea(x, z) {
    const y = this.terrain.heightAt(x, z);
    const ringGeo = new THREE.TorusGeometry(0.95, 0.18, 6, 12);
    ringGeo.rotateX(Math.PI / 2);
    const stones = new THREE.Mesh(ringGeo, this._matDark);
    stones.position.set(x, y + 0.18, z);
    stones.receiveShadow = true;
    this.game.scene.add(stones);
    const emberGeo = new THREE.CircleGeometry(0.65, 10);
    emberGeo.rotateX(-Math.PI / 2);
    const embers = new THREE.Mesh(emberGeo, new THREE.MeshBasicMaterial({ color: 0xff7722 }));
    embers.position.set(x, y + 0.1, z);
    this.game.scene.add(embers);
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.35, 0.45, 8), this._matDark);
    pot.position.set(x, y + 0.4, z);
    pot.castShadow = true;
    this.game.scene.add(pot);
    const fireLight = new THREE.PointLight(0xff8833, 1.5, 14, 2);
    fireLight.position.set(x, y + 1.1, z);
    this.game.scene.add(fireLight);
    this._fires.push({ light: fireLight, embers });
    if (this.collisions) this.collisions.addObstacle(x, z, 1.3);
  }

  _buildGrassEdges() {
    // Grass clumps along road edges
    const rInner = 15.5, rOuter = 40;
    for (let i = 0; i < 150; i++) {
      const angle = Math.random() * Math.PI * 2;
      const r = (i < 90) ? rInner + Math.random() * 2 : rOuter + (Math.random() - 0.5) * 6;
      const x = Math.cos(angle) * r;
      const z = Math.sin(angle) * r;
      const y = this.terrain.heightAt(x, z);
      const s = 0.55 + Math.random() * 0.7;
      this._allGrass.push({
        geo: new THREE.ConeGeometry(0.28 * s, 1.0 * s, 4),
        pos: new THREE.Vector3(x, y + 0.4 * s, z),
        rotY: Math.random() * Math.PI,
      });
    }
    // Small scattered grass along paths
    for (let i = 0; i < 60; i++) {
      const side = Math.random() < 0.5 ? -1 : 1;
      const offset = 2.6 + Math.random() * 0.8;
      let x = 0, z = 0;
      if (i < 15) { x = side * offset; z = 18 + Math.random() * 12; }
      else if (i < 30) { x = side * offset; z = -(18 + Math.random() * 10); }
      else if (i < 45) { x = 18 + Math.random() * 10; z = side * offset; }
      else { x = -(18 + Math.random() * 10); z = side * offset; }
      const y = this.terrain.heightAt(x, z);
      const s = 0.45 + Math.random() * 0.55;
      this._allGrass.push({
        geo: new THREE.ConeGeometry(0.25 * s, 0.9 * s, 4),
        pos: new THREE.Vector3(x, y + 0.35 * s, z),
        rotY: Math.random() * Math.PI,
      });
    }
  }

  update(_delta, elapsed) {
    for (const f of this._fires) {
      const flicker = 1.0 + Math.sin(elapsed * 9.0) * 0.15 + Math.sin(elapsed * 17.0) * 0.08;
      f.light.intensity = (f.embers ? 1.5 : 0.9) * flicker;
    }
  }
}