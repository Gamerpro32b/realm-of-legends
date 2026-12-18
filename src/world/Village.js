import * as THREE from 'three';
import { VillageTextures } from './VillageTextures.js';
import { TerrainTextures } from './TerrainTextures.js';
import { assetManager } from '../assets/AssetManager.js';

/**
 * VillageSystem — Yoruba-inspired Starting Village (FPS-optimized).
 * - Stone road: color map only, 1 merged mesh
 * - Huts from house_1.glb: scaled to 4.5m, slight variation
 * - Windows: placed properly at hut radius
 * - Elder hall: moderate 7x5x3.4m
 * - Market: 3.8m canopy
 * - Gate: 5.8m posts
 * - Grass: outer rim only (60 clumps)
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
    // Stone: color map only (no normal/roughness → cheaper)
    this._matStone = new THREE.MeshStandardMaterial({
      map: this._stoneTex.color,
      roughness: 0.95,
      metalness: 0.0,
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
    this._buildMarketStalls(24, 4);
    this._buildGate(0, 30);
    this._buildNoticeBoard(6, 25);
    this._buildWell(-15, -15);
    this._buildFarmingPlots(30, -18);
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
    console.log('[VillageSystem] Built FPS-optimized village (7 merged meshes + 1 instanced huts)');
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
    const targetHeight = 4.5;              // moderate, believable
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
      const variation = 0.9 + ((i * 37) % 100) / 100 * 0.2; // 0.9–1.1
      const s = (h.scale ?? 1.0) * scaleFactor * variation;
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);

      // window position: house radius ~ 2.0m * scale
      const dx = -h.x, dz = -h.z;
      const len = Math.hypot(dx, dz) || 1;
      const nx = dx / len, nz = dz / len;
      const wx = h.x + nx * 2.05 * (h.scale ?? 1);
      const wz = h.z + nz * 2.05 * (h.scale ?? 1);
      this._allWindow.push({
        geo: new THREE.BoxGeometry(0.55, 0.65, 0.1),
        pos: new THREE.Vector3(wx, ty + 1.7, wz),
        rotY: Math.atan2(nx, nz),
      });

      if (this.collisions) this.collisions.addObstacle(h.x, h.z, 2.2 * (h.scale ?? 1.0));
    });
    inst.instanceMatrix.needsUpdate = true;
    this.game.scene.add(inst);

    console.log(`[VillageSystem] Instanced house_1.glb × ${huts.length} huts (${targetHeight}m)`);
  }

  _buildMainHuts(buildings) {
    const huts = buildings.filter(b => b.type === 'hut');
    for (const h of huts) {
      const y = this.terrain.heightAt(h.x, h.z);
      const s = h.scale ?? 1.0;
      this._allMud.push({ geo: new THREE.CylinderGeometry(2.0, 2.3, 2.9, 12), pos: new THREE.Vector3(h.x, y + 1.45 * s, h.z), rotY: h.rotY ?? 0, scale: s });
      this._allThatch.push({ geo: new THREE.ConeGeometry(3.1, 1.8, 12), pos: new THREE.Vector3(h.x, y + 3.8 * s, h.z), rotY: h.rotY ?? 0, scale: s });
      if (this.collisions) this.collisions.addObstacle(h.x, h.z, 2.4 * s);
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

  _buildStoneRoads() {
    const cx = 0, cz = 0;
    const centerY = this.terrain.heightAt(cx, cz);

    // Adjust UVs so stone repeats look natural (larger tiles) — handled by making the geometry wider
    const makeQuad = (w, d, x, z, y) => {
      const g = new THREE.PlaneGeometry(w, d, 1, 1);
      g.rotateX(-Math.PI / 2);
      // scale UV by size so texture doesn't look like checkerboard
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) {
        uv.setXY(i, uv.getX(i) * w / 3.0, uv.getY(i) * d / 3.0);
      }
      uv.needsUpdate = true;
      this._allStone.push({ geo: g, pos: new THREE.Vector3(x, y + 0.07, z) });
    };

    // Central stone disc
    const discGeo = new THREE.CircleGeometry(14, 32);
    discGeo.rotateX(-Math.PI / 2);
    const uvD = discGeo.attributes.uv;
    for (let i = 0; i < uvD.count; i++) {
      uvD.setXY(i, uvD.getX(i) * 9, uvD.getY(i) * 9);
    }
    uvD.needsUpdate = true;
    this._allStone.push({ geo: discGeo, pos: new THREE.Vector3(cx, centerY + 0.07, cz) });

    // South path (to gate)
    for (let i = 0; i < 4; i++) {
      const pz = 18 + i * 3.5;
      const py = this.terrain.heightAt(cx, pz);
      makeQuad(4.6, 3.6, cx, pz, py);
    }
    // North path (to elder)
    for (let i = 0; i < 3; i++) {
      const pz = -(17 + i * 3.5);
      const py = this.terrain.heightAt(cx, pz);
      makeQuad(4.6, 3.6, cx, pz, py);
    }
    // West path
    for (let i = 0; i < 3; i++) {
      const px = -(17 + i * 3.5);
      const py = this.terrain.heightAt(px, cz);
      makeQuad(3.6, 4.6, px, cz, py);
    }
    // East path
    for (let i = 0; i < 3; i++) {
      const px = 17 + i * 3.5;
      const py = this.terrain.heightAt(px, cz);
      makeQuad(3.6, 4.6, px, cz, py);
    }
  }

  _buildElderCompound(x, z) {
    const y = this.terrain.heightAt(x, z);
    this._allMud.push({ geo: new THREE.BoxGeometry(7, 3.4, 5), pos: new THREE.Vector3(x, y + 1.7, z) });
    this._allThatch.push({ geo: new THREE.BoxGeometry(8.2, 0.4, 3.8), pos: new THREE.Vector3(x, y + 3.95, z - 1.5) });
    this._allThatch.push({ geo: new THREE.BoxGeometry(8.2, 0.4, 3.8), pos: new THREE.Vector3(x, y + 3.95, z + 1.5) });
    for (const px of [-3.2, -1.6, 0, 1.6, 3.2]) {
      this._allWood.push({ geo: new THREE.CylinderGeometry(0.14, 0.16, 3.4, 6), pos: new THREE.Vector3(x + px, y + 1.7, z + 2.9) });
    }
    for (const wx of [-2.0, 0, 2.0]) {
      this._allWindow.push({ geo: new THREE.BoxGeometry(0.75, 0.9, 0.1), pos: new THREE.Vector3(x + wx, y + 2.0, z + 2.55) });
    }
    if (this.collisions) this.collisions.addObstacle(x, z, 4.2);
  }

  _buildMarketStalls(x, z) {
    for (let i = 0; i < 4; i++) {
      const sx = x + (i % 2) * 5.8, sz = z + Math.floor(i / 2) * 5.8;
      const y = this.terrain.heightAt(sx, sz);
      for (const [dx, dz] of [[-1.3,-1.3],[1.3,-1.3],[-1.3,1.3],[1.3,1.3]]) {
        this._allWood.push({ geo: new THREE.CylinderGeometry(0.12, 0.14, 2.8, 6), pos: new THREE.Vector3(sx + dx, y + 1.4, sz + dz) });
      }
      this._allThatch.push({ geo: new THREE.BoxGeometry(3.8, 0.28, 3.8), pos: new THREE.Vector3(sx, y + 2.95, sz) });
      this._allWood.push({ geo: new THREE.BoxGeometry(2.2, 0.85, 1.3), pos: new THREE.Vector3(sx, y + 0.42, sz) });
      if (this.collisions) this.collisions.addObstacle(sx, sz, 1.7);
    }
  }

  _buildGate(x, z) {
    const y = this.terrain.heightAt(x, z);
    const postGeo = new THREE.CylinderGeometry(0.32, 0.38, 5.8, 8);
    this._allWood.push({ geo: postGeo, pos: new THREE.Vector3(x - 2.9, y + 2.9, z) });
    this._allWood.push({ geo: postGeo, pos: new THREE.Vector3(x + 2.9, y + 2.9, z) });
    this._allWood.push({ geo: new THREE.BoxGeometry(6.8, 0.45, 0.45), pos: new THREE.Vector3(x, y + 5.5, z) });
    this._allWood.push({ geo: new THREE.BoxGeometry(5.9, 0.32, 0.32), pos: new THREE.Vector3(x, y + 4.85, z) });
    if (this.collisions) {
      this.collisions.addObstacle(x - 2.9, z, 0.45);
      this.collisions.addObstacle(x + 2.9, z, 0.45);
    }
  }

  _buildNoticeBoard(x, z) {
    const y = this.terrain.heightAt(x, z);
    this._allWood.push({ geo: new THREE.CylinderGeometry(0.09, 0.11, 1.9, 6), pos: new THREE.Vector3(x - 0.9, y + 0.95, z) });
    this._allWood.push({ geo: new THREE.CylinderGeometry(0.09, 0.11, 1.9, 6), pos: new THREE.Vector3(x + 0.9, y + 0.95, z) });
    this._allWood.push({ geo: new THREE.BoxGeometry(2.0, 1.2, 0.1), pos: new THREE.Vector3(x, y + 1.4, z) });
  }

  _buildWell(x, z) {
    const y = this.terrain.heightAt(x, z);
    this._allStone.push({ geo: new THREE.CylinderGeometry(1.25, 1.35, 0.95, 12, 1, true), pos: new THREE.Vector3(x, y + 0.47, z) });
    const water = new THREE.CircleGeometry(1.1, 12);
    water.rotateX(-Math.PI / 2);
    this._allDark.push({ geo: water, pos: new THREE.Vector3(x, y + 0.58, z) });
    for (const dx of [-1.35, 1.35]) this._allWood.push({ geo: new THREE.CylinderGeometry(0.09, 0.11, 2.3, 6), pos: new THREE.Vector3(x + dx, y + 1.15, z) });
    this._allWood.push({ geo: new THREE.CylinderGeometry(0.07, 0.07, 3.0, 6), pos: new THREE.Vector3(x, y + 2.3, z) });
    this._allThatch.push({ geo: new THREE.BoxGeometry(3.4, 0.22, 2.2), pos: new THREE.Vector3(x, y + 2.5, z) });
    if (this.collisions) this.collisions.addObstacle(x, z, 1.5);
  }

  _buildFarmingPlots(x, z) {
    const y = this.terrain.heightAt(x, z);
    for (let i = 0; i < 2; i++) {
      const px = x + i * 6.5, pz = z;
      this._allDark.push({ geo: new THREE.BoxGeometry(4.7, 0.14, 6.5), pos: new THREE.Vector3(px, y + 0.07, pz) });
      for (let r = 0; r < 4; r++) {
        this._allGrass.push({ geo: new THREE.BoxGeometry(0.38, 0.28, 5.9), pos: new THREE.Vector3(px - 1.5 + r * 1.0, y + 0.2, pz) });
      }
    }
  }

  _buildCookingArea(x, z) {
    const y = this.terrain.heightAt(x, z);
    const ringGeo = new THREE.TorusGeometry(0.9, 0.17, 6, 12);
    ringGeo.rotateX(Math.PI / 2);
    const stones = new THREE.Mesh(ringGeo, this._matDark);
    stones.position.set(x, y + 0.17, z);
    stones.receiveShadow = true;
    this.game.scene.add(stones);
    const emberGeo = new THREE.CircleGeometry(0.6, 10);
    emberGeo.rotateX(-Math.PI / 2);
    const embers = new THREE.Mesh(emberGeo, new THREE.MeshBasicMaterial({ color: 0xff7722 }));
    embers.position.set(x, y + 0.1, z);
    this.game.scene.add(embers);
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.33, 0.42, 8), this._matDark);
    pot.position.set(x, y + 0.38, z);
    pot.castShadow = true;
    this.game.scene.add(pot);
    const fireLight = new THREE.PointLight(0xff8833, 1.4, 12, 2);
    fireLight.position.set(x, y + 1.05, z);
    this.game.scene.add(fireLight);
    this._fires.push({ light: fireLight, embers });
    if (this.collisions) this.collisions.addObstacle(x, z, 1.2);
  }

  _buildGrassEdges() {
    // Outer rim only — keep tris low
    const rOuter = 40;
    for (let i = 0; i < 60; i++) {
      const angle = Math.random() * Math.PI * 2;
      const r = rOuter + (Math.random() - 0.5) * 8;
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
  }

  update(_delta, elapsed) {
    for (const f of this._fires) {
      const flicker = 1.0 + Math.sin(elapsed * 9.0) * 0.15 + Math.sin(elapsed * 17.0) * 0.08;
      f.light.intensity = (f.embers ? 1.4 : 0.9) * flicker;
    }
  }
}