import * as THREE from 'three';
import { VillageTextures } from './VillageTextures.js';
import { TerrainTextures } from './TerrainTextures.js';
import { assetManager } from '../assets/AssetManager.js';

/**
 * VillageSystem — Starting Village as an RPG service & quest settlement.
 * Layout (scaled to current 200x200 terrain; later un-scaled to 500x500):
 *   - Main south entrance gate: (0, -88)
 *   - Northern exit to Golden Savannah: (0, +88)
 *   - Central village square (open): (0, 0) — well, notice board, fire, 2 trees
 *   - General trader: (-58, -48)
 *   - Food merchant: (+56, -50)
 *   - Blacksmith (forge + chimney): (-64, +4)
 *   - Alchemist (potion shop): (+64, +8)
 *   - Training ground: (-44, +60)
 *   - Quest Hall / Elder compound: (+46, +60)
 *   - 3 scattered residential huts away from square
 * All geometry merged into ~8 draw calls + 1 InstancedMesh for huts.
 * No NPCs/shop interiors yet — reserved footprints only.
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
      emissive: 0x1a0d05, emissiveIntensity: 0.22,
    });
    this._matThatch = new THREE.MeshStandardMaterial({
      map: this._texThatch, color: 0xffe6b0, roughness: 1.0, metalness: 0.0,
      emissive: 0x1a1206, emissiveIntensity: 0.18,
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
      roughness: 0.95,
      metalness: 0.0,
    });
    this._matFire = new THREE.MeshBasicMaterial({ color: 0xff7722 });

    this._allMud = [];
    this._allThatch = [];
    this._allWood = [];
    this._allDark = [];
    this._allWindow = [];
    this._allGrass = [];
    this._allStone = [];

    // Key coordinates (active 200x200 scale)
    this.POS = {
      entrance:     { x: 0,   z: -88 },
      northExit:    { x: 0,   z:  88 },
      square:       { x: 0,   z:   0 },
      generalTrader:{ x: -58, z: -48 },
      foodMerchant: { x:  56, z: -50 },
      blacksmith:   { x: -64, z:   4 },
      alchemist:    { x:  64, z:   8 },
      training:     { x: -44, z:  60 },
      questHall:    { x:  46, z:  60 },
    };
  }

  async load() {
    if (this._built || !this.zoneConfig) return;

    try {
      await this._loadResidentialHuts([
        { x: -38, z: -22, rotY: 1.2, scale: 1.0 },
        { x:  36, z:  24, rotY: 2.4, scale: 0.95 },
        { x: -18, z:  32, rotY: 3.6, scale: 1.05 },
      ]);
    } catch (err) {
      console.warn('[VillageSystem] Huts GLB failed, fallback:', err);
    }

    // Ground & roads
    this._buildStoneMainRoad();
    this._buildBranchPaths();
    this._buildCentralSquare();

    // Service buildings (RPG settlement)
    this._buildEntranceGate();
    this._buildNorthernExit();
    this._buildBlacksmith(this.POS.blacksmith.x, this.POS.blacksmith.z);
    this._buildAlchemist(this.POS.alchemist.x, this.POS.alchemist.z);
    this._buildGeneralTrader(this.POS.generalTrader.x, this.POS.generalTrader.z);
    this._buildFoodMerchant(this.POS.foodMerchant.x, this.POS.foodMerchant.z);
    this._buildQuestHall(this.POS.questHall.x, this.POS.questHall.z);
    this._buildTrainingGround(this.POS.training.x, this.POS.training.z);
    this._buildGrassEdges();

    // Merge all into draw calls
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
    console.log('[VillageSystem] RPG Service Settlement built');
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

  async _loadResidentialHuts(huts) {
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
    const targetHeight = 4.5;
    const scaleFactor = targetHeight / height;
    mergedGeo.translate(0, -box.min.y, 0);

    const mat = meshes[0].material.clone();
    mat.roughness = 0.9;
    mat.metalness = 0.0;
    if (mat.emissive) mat.emissive.setHex(0x140a04);
    mat.emissiveIntensity = 0.2;

    const inst = new THREE.InstancedMesh(mergedGeo, mat, huts.length);
    inst.castShadow = true;
    inst.receiveShadow = true;
    inst.frustumCulled = false;

    const dummy = new THREE.Object3D();
    huts.forEach((h, i) => {
      const ty = this.terrain.heightAt(h.x, h.z);
      dummy.position.set(h.x, ty, h.z);
      dummy.rotation.set(0, h.rotY ?? 0, 0);
      const s = (h.scale ?? 1.0) * scaleFactor;
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);

      if (this.collisions) this.collisions.addObstacle(h.x, h.z, 2.2 * (h.scale ?? 1.0));
    });
    inst.instanceMatrix.needsUpdate = true;
    this.game.scene.add(inst);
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

  // === MAIN ROAD: South entrance to North exit (stone paving) ===
  _buildStoneMainRoad() {
    const makeQuad = (w, d, x, z) => {
      const y = this.terrain.heightAt(x, z);
      const g = new THREE.PlaneGeometry(w, d, 1, 1);
      g.rotateX(-Math.PI / 2);
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) {
        uv.setXY(i, uv.getX(i) * w / 2.5, uv.getY(i) * d / 2.5);
      }
      uv.needsUpdate = true;
      this._allStone.push({ geo: g, pos: new THREE.Vector3(x, y + 0.06, z) });
    };

    // Main north-south paved road, 3m wide, from entrance (-88) to north exit (+88)
    for (let z = -86; z <= 86; z += 4) {
      makeQuad(3.2, 3.8, 0, z);
    }

    // Circular central square paving (radius 12)
    const discGeo = new THREE.CircleGeometry(12, 32);
    discGeo.rotateX(-Math.PI / 2);
    const uvD = discGeo.attributes.uv;
    for (let i = 0; i < uvD.count; i++) {
      uvD.setXY(i, uvD.getX(i) * 8, uvD.getY(i) * 8);
    }
    uvD.needsUpdate = true;
    const yCenter = this.terrain.heightAt(0, 0);
    this._allStone.push({ geo: discGeo, pos: new THREE.Vector3(0, yCenter + 0.07, 0) });
  }

  // === BRANCH PATHS TO SERVICES ===
  _buildBranchPaths() {
    const makePath = (x1, z1, x2, z2, width = 2.2) => {
      const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz);
      const steps = Math.max(1, Math.round(len / 4));
      for (let i = 0; i < steps; i++) {
        const t = (i + 0.5) / steps;
        const mx = x1 + dx * t;
        const mz = z1 + dz * t;
        const y = this.terrain.heightAt(mx, mz);
        const g = new THREE.PlaneGeometry(width, len / steps + 0.2, 1, 1);
        g.rotateX(-Math.PI / 2);
        const uv = g.attributes.uv;
        for (let k = 0; k < uv.count; k++) {
          uv.setXY(k, uv.getX(k) * width / 2.5, uv.getY(k) * (len / steps) / 2.5);
        }
        uv.needsUpdate = true;
        this._allStone.push({
          geo: g,
          pos: new THREE.Vector3(mx, y + 0.06, mz),
          rotY: Math.atan2(dx, dz),
        });
      }
    };

    // From central square to each service
    makePath(0, 0, -58, -48, 2.2);   // General trader
    makePath(0, 0,  56, -50, 2.2);   // Food merchant
    makePath(0, 0, -64,   4, 2.2);   // Blacksmith
    makePath(0, 0,  64,   8, 2.2);   // Alchemist
    makePath(0, 0, -44,  60, 2.2);   // Training ground
    makePath(0, 0,  46,  60, 2.2);   // Quest hall
  }

  // === CENTRAL SQUARE (keep open: well, fire, notice board, 2 trees) ===
  _buildCentralSquare() {
    // Well at (-4, -3)
    const wx = -4, wz = -3;
    const wy = this.terrain.heightAt(wx, wz);
    this._allStone.push({ geo: new THREE.CylinderGeometry(1.1, 1.2, 0.85, 12, 1, true), pos: new THREE.Vector3(wx, wy + 0.42, wz) });
    const water = new THREE.CircleGeometry(0.95, 12); water.rotateX(-Math.PI / 2);
    this._allDark.push({ geo: water, pos: new THREE.Vector3(wx, wy + 0.52, wz) });
    for (const dx of [-1.2, 1.2]) this._allWood.push({ geo: new THREE.CylinderGeometry(0.08, 0.1, 2.1, 6), pos: new THREE.Vector3(wx + dx, wy + 1.05, wz) });
    this._allWood.push({ geo: new THREE.CylinderGeometry(0.06, 0.06, 2.7, 6), pos: new THREE.Vector3(wx, wy + 2.1, wz) });
    this._allThatch.push({ geo: new THREE.BoxGeometry(3.0, 0.2, 2.0), pos: new THREE.Vector3(wx, wy + 2.3, wz) });
    if (this.collisions) this.collisions.addObstacle(wx, wz, 1.3);

    // Notice board at (6, 4)
    const nx = 6, nz = 4, ny = this.terrain.heightAt(nx, nz);
    this._allWood.push({ geo: new THREE.CylinderGeometry(0.08, 0.1, 1.8, 6), pos: new THREE.Vector3(nx - 0.8, ny + 0.9, nz) });
    this._allWood.push({ geo: new THREE.CylinderGeometry(0.08, 0.1, 1.8, 6), pos: new THREE.Vector3(nx + 0.8, ny + 0.9, nz) });
    this._allWood.push({ geo: new THREE.BoxGeometry(1.8, 1.1, 0.1), pos: new THREE.Vector3(nx, ny + 1.35, nz) });

    // Central fire pit at (0, 0)
    const fy = this.terrain.heightAt(0, 0);
    const ringGeo = new THREE.TorusGeometry(0.85, 0.16, 6, 12);
    ringGeo.rotateX(Math.PI / 2);
    this._allDark.push({ geo: ringGeo, pos: new THREE.Vector3(0, fy + 0.16, 0) });
    const emberGeo = new THREE.CircleGeometry(0.55, 10); emberGeo.rotateX(-Math.PI / 2);
    const embers = new THREE.Mesh(emberGeo, this._matFire);
    embers.position.set(0, fy + 0.09, 0);
    this.game.scene.add(embers);
    const fireLight = new THREE.PointLight(0xff8833, 1.4, 12, 2);
    fireLight.position.set(0, fy + 1.05, 0);
    this.game.scene.add(fireLight);
    this._fires.push({ light: fireLight, embers });
    if (this.collisions) this.collisions.addObstacle(0, 0, 1.2);

    // Two benches around square
    for (const [bx, bz, br] of [[-8, 5, 0.6], [8, -6, -0.6]]) {
      const by = this.terrain.heightAt(bx, bz);
      this._allWood.push({ geo: new THREE.BoxGeometry(2.2, 0.12, 0.5), pos: new THREE.Vector3(bx, by + 0.4, bz), rotY: br });
      this._allWood.push({ geo: new THREE.CylinderGeometry(0.08, 0.08, 0.4, 6), pos: new THREE.Vector3(bx - 0.9, by + 0.2, bz), rotY: br });
      this._allWood.push({ geo: new THREE.CylinderGeometry(0.08, 0.08, 0.4, 6), pos: new THREE.Vector3(bx + 0.9, by + 0.2, bz), rotY: br });
    }
  }

  // === MAIN SOUTH ENTRANCE GATE ===
  _buildEntranceGate() {
    const x = this.POS.entrance.x, z = this.POS.entrance.z;
    const y = this.terrain.heightAt(x, z);
    const postGeo = new THREE.CylinderGeometry(0.4, 0.45, 6.4, 8);
    this._allWood.push({ geo: postGeo, pos: new THREE.Vector3(x - 3.2, y + 3.2, z) });
    this._allWood.push({ geo: postGeo, pos: new THREE.Vector3(x + 3.2, y + 3.2, z) });
    this._allWood.push({ geo: new THREE.BoxGeometry(7.6, 0.5, 0.5), pos: new THREE.Vector3(x, y + 6.1, z) });
    this._allWood.push({ geo: new THREE.BoxGeometry(6.6, 0.35, 0.35), pos: new THREE.Vector3(x, y + 5.4, z) });
    // Sign board on top
    this._allWood.push({ geo: new THREE.BoxGeometry(3.0, 0.9, 0.15), pos: new THREE.Vector3(x, y + 6.9, z) });
    // Low fence wings
    for (const side of [-1, 1]) {
      for (let k = 0; k < 5; k++) {
        const fx = x + side * (4.4 + k * 1.5);
        this._allWood.push({ geo: new THREE.CylinderGeometry(0.09, 0.11, 1.3, 5), pos: new THREE.Vector3(fx, y + 0.65, z) });
      }
      this._allWood.push({ geo: new THREE.BoxGeometry(7.0, 0.14, 0.14), pos: new THREE.Vector3(x + side * 7.4, y + 1.0, z) });
    }
    if (this.collisions) {
      this.collisions.addObstacle(x - 3.2, z, 0.5);
      this.collisions.addObstacle(x + 3.2, z, 0.5);
    }
  }

  // === NORTHERN EXIT TO GOLDEN SAVANNAH ===
  _buildNorthernExit() {
    const x = this.POS.northExit.x, z = this.POS.northExit.z;
    const y = this.terrain.heightAt(x, z);
    const postGeo = new THREE.CylinderGeometry(0.35, 0.4, 5.6, 8);
    this._allWood.push({ geo: postGeo, pos: new THREE.Vector3(x - 2.8, y + 2.8, z) });
    this._allWood.push({ geo: postGeo, pos: new THREE.Vector3(x + 2.8, y + 2.8, z) });
    this._allWood.push({ geo: new THREE.BoxGeometry(6.6, 0.45, 0.45), pos: new THREE.Vector3(x, y + 5.4, z) });
    if (this.collisions) {
      this.collisions.addObstacle(x - 2.8, z, 0.45);
      this.collisions.addObstacle(x + 2.8, z, 0.45);
    }
  }

  // === BLACKSMITH (forge + chimney, substantial) ===
  _buildBlacksmith(x, z) {
    const y = this.terrain.heightAt(x, z);
    // Main open-sided workshop: 4 thick corner posts + roof
    for (const [dx, dz] of [[-2.5,-2.5],[2.5,-2.5],[-2.5,2.5],[2.5,2.5]]) {
      this._allWood.push({ geo: new THREE.CylinderGeometry(0.22, 0.26, 3.8, 8), pos: new THREE.Vector3(x + dx, y + 1.9, z + dz) });
    }
    this._allThatch.push({ geo: new THREE.BoxGeometry(6.6, 0.4, 6.6), pos: new THREE.Vector3(x, y + 4.0, z) });
    // Low mud walls on 3 sides (open front facing center)
    this._allMud.push({ geo: new THREE.BoxGeometry(5.4, 1.8, 0.35), pos: new THREE.Vector3(x, y + 0.9, z - 2.5) });
    this._allMud.push({ geo: new THREE.BoxGeometry(0.35, 1.8, 5.4), pos: new THREE.Vector3(x - 2.5, y + 0.9, z) });
    this._allMud.push({ geo: new THREE.BoxGeometry(0.35, 1.8, 5.4), pos: new THREE.Vector3(x + 2.5, y + 0.9, z) });
    // Forge block + chimney
    this._allMud.push({ geo: new THREE.BoxGeometry(2.0, 1.2, 1.6), pos: new THREE.Vector3(x - 0.8, y + 0.6, z - 1.4) });
    this._allMud.push({ geo: new THREE.BoxGeometry(0.9, 4.5, 0.9), pos: new THREE.Vector3(x - 0.8, y + 2.25, z - 1.6) });
    // Anvil
    this._allDark.push({ geo: new THREE.BoxGeometry(0.9, 0.55, 0.55), pos: new THREE.Vector3(x + 1.4, y + 0.95, z + 1.0) });
    // Forge light
    const forgeLight = new THREE.PointLight(0xff6633, 1.2, 10, 2);
    forgeLight.position.set(x - 0.8, y + 1.6, z - 1.4);
    this.game.scene.add(forgeLight);
    this._fires.push({ light: forgeLight, embers: null });
    if (this.collisions) this.collisions.addObstacle(x, z, 3.2);
  }

  // === ALCHEMIST / POTION SHOP ===
  _buildAlchemist(x, z) {
    const y = this.terrain.heightAt(x, z);
    // Round-ish hut body
    this._allMud.push({ geo: new THREE.CylinderGeometry(2.3, 2.6, 3.1, 12), pos: new THREE.Vector3(x, y + 1.55, z) });
    this._allThatch.push({ geo: new THREE.ConeGeometry(3.3, 2.0, 12), pos: new THREE.Vector3(x, y + 4.1, z) });
    // Door facing center (west)
    const dx = -x, dz = -z, len = Math.hypot(dx, dz) || 1;
    const nx = dx / len, nz = dz / len;
    this._allDark.push({ geo: new THREE.BoxGeometry(0.9, 1.7, 0.15), pos: new THREE.Vector3(x + nx * 2.45, y + 0.9, z + nz * 2.45), rotY: Math.atan2(nx, nz) });
    // Glowing window
    this._allWindow.push({ geo: new THREE.BoxGeometry(0.6, 0.7, 0.1), pos: new THREE.Vector3(x + nx * 2.4, y + 2.1, z + nz * 2.4), rotY: Math.atan2(nx, nz) });
    // Herb drying rack outside
    this._allWood.push({ geo: new THREE.CylinderGeometry(0.06, 0.08, 2.0, 5), pos: new THREE.Vector3(x + 3.6, y + 1.0, z + 0.8) });
    this._allWood.push({ geo: new THREE.CylinderGeometry(0.06, 0.08, 2.0, 5), pos: new THREE.Vector3(x + 3.6, y + 1.0, z - 0.8) });
    this._allWood.push({ geo: new THREE.BoxGeometry(0.1, 0.1, 1.8), pos: new THREE.Vector3(x + 3.6, y + 1.9, z) });
    if (this.collisions) this.collisions.addObstacle(x, z, 2.8);
  }

  // === GENERAL TRADER ===
  _buildGeneralTrader(x, z) {
    const y = this.terrain.heightAt(x, z);
    // Rectangular mud shop with flat thatched roof
    this._allMud.push({ geo: new THREE.BoxGeometry(4.8, 2.8, 3.8), pos: new THREE.Vector3(x, y + 1.4, z) });
    this._allThatch.push({ geo: new THREE.BoxGeometry(5.6, 0.35, 4.6), pos: new THREE.Vector3(x, y + 3.05, z) });
    // Front awning toward center
    this._allThatch.push({ geo: new THREE.BoxGeometry(5.0, 0.22, 1.8), pos: new THREE.Vector3(x + 2.8, y + 2.4, z + 2.2) });
    for (const [dx, dz] of [[2.2, 1.4], [3.4, 1.4], [2.2, 3.0], [3.4, 3.0]]) {
      this._allWood.push({ geo: new THREE.CylinderGeometry(0.08, 0.1, 2.4, 5), pos: new THREE.Vector3(x + dx, y + 1.2, z + dz) });
    }
    // Window + door
    this._allWindow.push({ geo: new THREE.BoxGeometry(0.6, 0.65, 0.1), pos: new THREE.Vector3(x + 2.45, y + 1.8, z - 0.6) });
    this._allDark.push({ geo: new THREE.BoxGeometry(0.9, 1.6, 0.12), pos: new THREE.Vector3(x + 2.45, y + 0.8, z + 0.7) });
    if (this.collisions) this.collisions.addObstacle(x, z, 3.0);
  }

  // === FOOD MERCHANT ===
  _buildFoodMerchant(x, z) {
    const y = this.terrain.heightAt(x, z);
    // Round hut with larger canopy
    this._allMud.push({ geo: new THREE.CylinderGeometry(2.1, 2.4, 2.8, 12), pos: new THREE.Vector3(x, y + 1.4, z) });
    this._allThatch.push({ geo: new THREE.ConeGeometry(3.1, 1.9, 12), pos: new THREE.Vector3(x, y + 3.75, z) });
    // Cooking stall awning outside
    for (const [dx, dz] of [[-3.2, -1.0], [-3.2, 1.0], [-4.6, -1.0], [-4.6, 1.0]]) {
      this._allWood.push({ geo: new THREE.CylinderGeometry(0.08, 0.1, 2.1, 5), pos: new THREE.Vector3(x + dx, y + 1.05, z + dz) });
    }
    this._allThatch.push({ geo: new THREE.BoxGeometry(2.0, 0.2, 2.6), pos: new THREE.Vector3(x - 3.9, y + 2.2, z) });
    // Door facing center (west)
    const dx = -x, dz = -z, len = Math.hypot(dx, dz) || 1;
    const nx = dx / len, nz = dz / len;
    this._allDark.push({ geo: new THREE.BoxGeometry(0.85, 1.6, 0.12), pos: new THREE.Vector3(x + nx * 2.2, y + 0.8, z + nz * 2.2), rotY: Math.atan2(nx, nz) });
    this._allWindow.push({ geo: new THREE.BoxGeometry(0.55, 0.6, 0.1), pos: new THREE.Vector3(x + nx * 2.2, y + 1.95, z + nz * 2.2), rotY: Math.atan2(nx, nz) });
    if (this.collisions) this.collisions.addObstacle(x, z, 2.6);
  }

  // === QUEST HALL / ELDER'S COMPOUND (largest, most distinctive) ===
  _buildQuestHall(x, z) {
    const y = this.terrain.heightAt(x, z);
    // Main long hall with pitched thatch roof (Yoruba obi style)
    this._allMud.push({ geo: new THREE.BoxGeometry(8.5, 3.6, 5.5), pos: new THREE.Vector3(x, y + 1.8, z) });
    this._allThatch.push({ geo: new THREE.BoxGeometry(9.4, 0.45, 3.6), pos: new THREE.Vector3(x, y + 4.15, z - 1.6) });
    this._allThatch.push({ geo: new THREE.BoxGeometry(9.4, 0.45, 3.6), pos: new THREE.Vector3(x, y + 4.15, z + 1.6) });
    // Veranda posts facing south (toward center)
    for (const px of [-3.6, -1.8, 0, 1.8, 3.6]) {
      this._allWood.push({ geo: new THREE.CylinderGeometry(0.16, 0.18, 3.6, 6), pos: new THREE.Vector3(x + px, y + 1.8, z - 3.3) });
    }
    // 3 large glowing windows
    for (const wx of [-2.4, 0, 2.4]) {
      this._allWindow.push({ geo: new THREE.BoxGeometry(0.85, 1.0, 0.12), pos: new THREE.Vector3(x + wx, y + 2.1, z - 2.85) });
    }
    // Low compound wall with south gate gap
    const segs = 14, r = 7.2;
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      if (Math.abs(a - Math.PI * 0.5) < 0.45) continue; // gap facing center (south)
      const wxs = x + Math.cos(a) * r, wzs = z + Math.sin(a) * r;
      this._allMud.push({ geo: new THREE.BoxGeometry(1.4, 1.1, 0.4), pos: new THREE.Vector3(wxs, y + 0.55, wzs), rotY: -a + Math.PI / 2 });
    }
    if (this.collisions) this.collisions.addObstacle(x, z, 5.0);
  }

  // === TRAINING GROUND ===
  _buildTrainingGround(x, z) {
    const y = this.terrain.heightAt(x, z);
    // 3 wooden training dummies (posts with crossbars)
    for (let i = 0; i < 3; i++) {
      const dx = x + (i - 1) * 4.2;
      const dz = z;
      const dy = this.terrain.heightAt(dx, dz);
      this._allWood.push({ geo: new THREE.CylinderGeometry(0.14, 0.16, 2.4, 6), pos: new THREE.Vector3(dx, dy + 1.2, dz) });
      this._allWood.push({ geo: new THREE.BoxGeometry(1.6, 0.14, 0.14), pos: new THREE.Vector3(dx, dy + 1.7, dz) });
      this._allWood.push({ geo: new THREE.CylinderGeometry(0.5, 0.5, 0.25, 8), pos: new THREE.Vector3(dx, dy + 2.35, dz) });
      if (this.collisions) this.collisions.addObstacle(dx, dz, 0.7);
    }
    // Weapon rack
    const ry = y;
    this._allWood.push({ geo: new THREE.BoxGeometry(3.0, 0.12, 0.12), pos: new THREE.Vector3(x, ry + 1.6, z - 4) });
    this._allWood.push({ geo: new THREE.BoxGeometry(3.0, 0.12, 0.12), pos: new THREE.Vector3(x, ry + 0.9, z - 4) });
    for (const px of [-1.4, 1.4]) {
      this._allWood.push({ geo: new THREE.CylinderGeometry(0.1, 0.12, 1.8, 5), pos: new THREE.Vector3(x + px, ry + 0.9, z - 4) });
    }
    // Dirt circle for the training area
    const disc = new THREE.CircleGeometry(8.5, 24);
    disc.rotateX(-Math.PI / 2);
    this._allMud.push({ geo: disc, pos: new THREE.Vector3(x, y + 0.05, z) });
  }

  _buildGrassEdges() {
    // Light grass around the outer rim only
    for (let i = 0; i < 60; i++) {
      const angle = Math.random() * Math.PI * 2;
      const r = 68 + (Math.random() - 0.5) * 14;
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
      f.light.intensity = (f.embers ? 1.4 : 1.0) * flicker;
    }
  }
}