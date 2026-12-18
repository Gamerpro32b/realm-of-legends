import * as THREE from 'three';
import { VillageTextures } from './VillageTextures.js';
import { TerrainTextures } from './TerrainTextures.js';
import { assetManager } from '../assets/AssetManager.js';

/**
 * VillageSystem — Starting Village RPG service & quest settlement.
 * PBR textures:
 *  - Stone road: Paving Stones 049 (color + normal + rough)
 *  - Mud walls:  Plaster 001 (color only — cheaper on buildings)
 * All geometry merged to ~7 draw calls + 1 InstancedMesh for huts.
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
    this._matFire = new THREE.MeshBasicMaterial({ color: 0xff7722 });

    // Stone road material — will get PBR texture asynchronously
    this._matStone = new THREE.MeshStandardMaterial({
      color: 0xa07a55,
      roughness: 0.9,
      metalness: 0.0,
    });
    // Dirt path material (fallback; we will use stone texture for all paths now)
    this._matPath = new THREE.MeshStandardMaterial({
      map: this._texDirt, color: 0xd8b088, roughness: 1.0, metalness: 0.0,
      transparent: true, opacity: 0.9, depthWrite: false,
    });

    this._allMud = [];
    this._allThatch = [];
    this._allWood = [];
    this._allDark = [];
    this._allWindow = [];
    this._allGrass = [];
    this._allStone = [];
    this._allPath = [];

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

    // Kick off PBR texture loads in parallel (non-blocking)
    this._loadPavingTextures();
    this._loadPlasterTextures();

    try {
      await this._loadResidentialHuts([
        { x: -38, z: -22, rotY: 1.2, scale: 1.0 },
        { x:  36, z:  24, rotY: 2.4, scale: 0.95 },
        { x: -18, z:  32, rotY: 3.6, scale: 1.05 },
      ]);
    } catch (err) {
      console.warn('[VillageSystem] Huts GLB failed, fallback:', err);
    }

    this._buildMainStoneRoad();
    this._buildCentralSquare();
    this._buildBranchPaths();

    this._buildEntranceGate();
    this._buildNorthernExit();
    this._buildBlacksmith(this.POS.blacksmith.x, this.POS.blacksmith.z);
    this._buildAlchemist(this.POS.alchemist.x, this.POS.alchemist.z);
    this._buildGeneralTrader(this.POS.generalTrader.x, this.POS.generalTrader.z);
    this._buildFoodMerchant(this.POS.foodMerchant.x, this.POS.foodMerchant.z);
    this._buildQuestHall(this.POS.questHall.x, this.POS.questHall.z);
    this._buildTrainingGround(this.POS.training.x, this.POS.training.z);
    this._buildGrassEdges();

    this._addMerged(this._allStone, this._matStone, false);
    this._addMerged(this._allPath,  this._matPath,  false);
    this._addMerged(this._allMud,   this._matMud,   true);
    this._addMerged(this._allThatch,this._matThatch,true);
    this._addMerged(this._allWood,  this._matWood,  true);
    this._addMerged(this._allDark,  this._matDark,  false);
    this._addMerged(this._allWindow,this._matWindow,false);
    this._addMerged(this._allGrass, this._matGrass, false);

    this._allStone = [];
    this._allPath = [];
    this._allMud = [];
    this._allThatch = [];
    this._allWood = [];
    this._allDark = [];
    this._allWindow = [];
    this._allGrass = [];

    this._built = true;
    console.log('[VillageSystem] RPG settlement built');
  }

  _loadPavingTextures() {
    const loader = new THREE.TextureLoader();
    const base = '/assets/zones/starting_village/terrain/paving/';
    Promise.all([
      new Promise((res) => loader.load(base + 'color.webp', res, undefined, res)),
      new Promise((res) => loader.load(base + 'normal.webp', res, undefined, res)),
      new Promise((res) => loader.load(base + 'rough.webp', res, undefined, res)),
    ]).then(([color, normal, rough]) => {
      if (!color) return;
      const apply = (t) => {
        if (!t) return;
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.anisotropy = 4;
        t.needsUpdate = true;
      };
      apply(color); apply(normal); apply(rough);
      this._matStone.map = color;
      this._matStone.normalMap = normal;
      this._matStone.roughnessMap = rough;
      this._matStone.color.setHex(0xffffff);
      this._matStone.normalScale = new THREE.Vector2(0.7, 0.7);
      this._matStone.needsUpdate = true;
      console.log('[VillageSystem] Paving PBR loaded');
    });
  }

  _loadPlasterTextures() {
    const loader = new THREE.TextureLoader();
    const base = '/assets/zones/starting_village/terrain/plaster/';
    loader.load(base + 'color.webp', (color) => {
      if (!color) return;
      color.wrapS = color.wrapT = THREE.RepeatWrapping;
      color.anisotropy = 4;
      color.needsUpdate = true;
      this._matMud.map = color;
      this._matMud.color.setHex(0xd8b48a); // warm laterite tint over plaster
      this._matMud.needsUpdate = true;
      console.log('[VillageSystem] Plaster PBR loaded');
    }, undefined, () => {});
  }

  _dequantGeo(geo) {
    const g = geo.clone();
    const pos = g.getAttribute('position');
    if (pos && pos.normalized) {
      const arr = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) {
        arr[i*3+0] = pos.getX(i); arr[i*3+1] = pos.getY(i); arr[i*3+2] = pos.getZ(i);
      }
      g.setAttribute('position', new THREE.BufferAttribute(arr, 3, false));
    }
    const nrm = g.getAttribute('normal');
    if (nrm && nrm.normalized) {
      const arr = new Float32Array(nrm.count * 3);
      for (let i = 0; i < nrm.count; i++) {
        arr[i*3+0] = nrm.getX(i); arr[i*3+1] = nrm.getY(i); arr[i*3+2] = nrm.getZ(i);
      }
      g.setAttribute('normal', new THREE.BufferAttribute(arr, 3, false));
    }
    const uv = g.getAttribute('uv');
    if (uv && uv.normalized) {
      const arr = new Float32Array(uv.count * 2);
      for (let i = 0; i < uv.count; i++) {
        arr[i*2+0] = uv.getX(i); arr[i*2+1] = uv.getY(i);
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

  _buildMainStoneRoad() {
    const width = 3.4;
    const zStart = -90, zEnd = 90;
    const steps = 72;
    const segLen = (zEnd - zStart) / steps;
    const verts = [], uvs = [], indices = [];
    for (let i = 0; i <= steps; i++) {
      const z = zStart + i * segLen;
      const yL = this.terrain.heightAt(-width / 2, z);
      const yR = this.terrain.heightAt( width / 2, z);
      verts.push(-width / 2, yL + 0.06, z);
      verts.push( width / 2, yR + 0.06, z);
      uvs.push(0, i * segLen / 2.5);
      uvs.push(width / 2.5, i * segLen / 2.5);
      if (i < steps) {
        const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
        indices.push(a, b, c);
        indices.push(b, d, c);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    this._allStone.push({ geo, pos: new THREE.Vector3(0, 0, 0) });
  }

  _buildCentralSquare() {
    const discGeo = new THREE.CircleGeometry(11, 36);
    discGeo.rotateX(-Math.PI / 2);
    const uvD = discGeo.attributes.uv;
    for (let i = 0; i < uvD.count; i++) {
      uvD.setXY(i, uvD.getX(i) * 8, uvD.getY(i) * 8);
    }
    uvD.needsUpdate = true;
    const y = this.terrain.heightAt(0, 0);
    this._allStone.push({ geo: discGeo, pos: new THREE.Vector3(0, y + 0.07, 0) });

    const wx = -4, wz = -3, wy = this.terrain.heightAt(wx, wz);
    this._allStone.push({ geo: new THREE.CylinderGeometry(1.1, 1.2, 0.85, 12, 1, true), pos: new THREE.Vector3(wx, wy + 0.42, wz) });
    const water = new THREE.CircleGeometry(0.95, 12); water.rotateX(-Math.PI / 2);
    this._allDark.push({ geo: water, pos: new THREE.Vector3(wx, wy + 0.52, wz) });
    for (const dx of [-1.2, 1.2]) this._allWood.push({ geo: new THREE.CylinderGeometry(0.08, 0.1, 2.1, 6), pos: new THREE.Vector3(wx + dx, wy + 1.05, wz) });
    this._allWood.push({ geo: new THREE.CylinderGeometry(0.06, 0.06, 2.7, 6), pos: new THREE.Vector3(wx, wy + 2.1, wz) });
    this._allThatch.push({ geo: new THREE.BoxGeometry(3.0, 0.2, 2.0), pos: new THREE.Vector3(wx, wy + 2.3, wz) });
    if (this.collisions) this.collisions.addObstacle(wx, wz, 1.3);

    const nx = 6, nz = 4, ny = this.terrain.heightAt(nx, nz);
    this._allWood.push({ geo: new THREE.CylinderGeometry(0.08, 0.1, 1.8, 6), pos: new THREE.Vector3(nx - 0.8, ny + 0.9, nz) });
    this._allWood.push({ geo: new THREE.CylinderGeometry(0.08, 0.1, 1.8, 6), pos: new THREE.Vector3(nx + 0.8, ny + 0.9, nz) });
    this._allWood.push({ geo: new THREE.BoxGeometry(1.8, 1.1, 0.1), pos: new THREE.Vector3(nx, ny + 1.35, nz) });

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

    for (const [bx, bz, br] of [[-8, 5, 0.6], [8, -6, -0.6]]) {
      const by = this.terrain.heightAt(bx, bz);
      this._allWood.push({ geo: new THREE.BoxGeometry(2.2, 0.12, 0.5), pos: new THREE.Vector3(bx, by + 0.4, bz), rotY: br });
      this._allWood.push({ geo: new THREE.CylinderGeometry(0.08, 0.08, 0.4, 6), pos: new THREE.Vector3(bx - 0.9, by + 0.2, bz), rotY: br });
      this._allWood.push({ geo: new THREE.CylinderGeometry(0.08, 0.08, 0.4, 6), pos: new THREE.Vector3(bx + 0.9, by + 0.2, bz), rotY: br });
    }
  }

  _buildBranchPaths() {
    // Use stone material (not dirt) for branch paths since we now have PBR stone
    const makePath = (x1, z1, x2, z2, width = 1.8) => {
      const dx = x2 - x1, dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      const steps = Math.max(1, Math.round(len / 4));
      const verts = [], uvs = [], indices = [];
      const nx = dz / len, nz = -dx / len;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const cx = x1 + dx * t, cz = z1 + dz * t;
        const lx = cx - nx * width / 2, lz = cz - nz * width / 2;
        const rx = cx + nx * width / 2, rz = cz + nz * width / 2;
        const ly = this.terrain.heightAt(lx, lz) + 0.05;
        const ry = this.terrain.heightAt(rx, rz) + 0.05;
        verts.push(lx, ly, lz);
        verts.push(rx, ry, rz);
        uvs.push(0, t * len / 2);
        uvs.push(width / 2, t * len / 2);
        if (i < steps) {
          const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
          indices.push(a, b, c);
          indices.push(b, d, c);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      geo.computeBoundingSphere();
      this._allStone.push({ geo, pos: new THREE.Vector3(0, 0, 0) });
    };

    makePath(0, 0, -58, -48, 1.8);
    makePath(0, 0,  56, -50, 1.8);
    makePath(0, 0, -64,   4, 1.8);
    makePath(0, 0,  64,   8, 1.8);
    makePath(0, 0, -44,  60, 1.8);
    makePath(0, 0,  46,  60, 1.8);
  }

  _buildEntranceGate() {
    const x = this.POS.entrance.x, z = this.POS.entrance.z;
    const y = this.terrain.heightAt(x, z);
    const postGeo = new THREE.CylinderGeometry(0.4, 0.45, 6.4, 8);
    this._allWood.push({ geo: postGeo, pos: new THREE.Vector3(x - 3.2, y + 3.2, z) });
    this._allWood.push({ geo: postGeo, pos: new THREE.Vector3(x + 3.2, y + 3.2, z) });
    this._allWood.push({ geo: new THREE.BoxGeometry(7.6, 0.5, 0.5), pos: new THREE.Vector3(x, y + 6.1, z) });
    this._allWood.push({ geo: new THREE.BoxGeometry(6.6, 0.35, 0.35), pos: new THREE.Vector3(x, y + 5.4, z) });
    this._allWood.push({ geo: new THREE.BoxGeometry(3.0, 0.9, 0.15), pos: new THREE.Vector3(x, y + 6.9, z) });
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

  _buildBlacksmith(x, z) {
    const y = this.terrain.heightAt(x, z);
    for (const [dx, dz] of [[-2.5,-2.5],[2.5,-2.5],[-2.5,2.5],[2.5,2.5]]) {
      this._allWood.push({ geo: new THREE.CylinderGeometry(0.22, 0.26, 3.8, 8), pos: new THREE.Vector3(x + dx, y + 1.9, z + dz) });
    }
    this._allThatch.push({ geo: new THREE.BoxGeometry(6.6, 0.4, 6.6), pos: new THREE.Vector3(x, y + 4.0, z) });
    this._allMud.push({ geo: new THREE.BoxGeometry(5.4, 1.8, 0.35), pos: new THREE.Vector3(x, y + 0.9, z - 2.5) });
    this._allMud.push({ geo: new THREE.BoxGeometry(0.35, 1.8, 5.4), pos: new THREE.Vector3(x - 2.5, y + 0.9, z) });
    this._allMud.push({ geo: new THREE.BoxGeometry(0.35, 1.8, 5.4), pos: new THREE.Vector3(x + 2.5, y + 0.9, z) });
    this._allMud.push({ geo: new THREE.BoxGeometry(2.0, 1.2, 1.6), pos: new THREE.Vector3(x - 0.8, y + 0.6, z - 1.4) });
    this._allMud.push({ geo: new THREE.BoxGeometry(0.9, 4.5, 0.9), pos: new THREE.Vector3(x - 0.8, y + 2.25, z - 1.6) });
    this._allDark.push({ geo: new THREE.BoxGeometry(0.9, 0.55, 0.55), pos: new THREE.Vector3(x + 1.4, y + 0.95, z + 1.0) });
    const forgeLight = new THREE.PointLight(0xff6633, 1.2, 10, 2);
    forgeLight.position.set(x - 0.8, y + 1.6, z - 1.4);
    this.game.scene.add(forgeLight);
    this._fires.push({ light: forgeLight, embers: null });
    if (this.collisions) this.collisions.addObstacle(x, z, 3.2);
  }

  _buildAlchemist(x, z) {
    const y = this.terrain.heightAt(x, z);
    this._allMud.push({ geo: new THREE.CylinderGeometry(2.3, 2.6, 3.1, 12), pos: new THREE.Vector3(x, y + 1.55, z) });
    this._allThatch.push({ geo: new THREE.ConeGeometry(3.3, 2.0, 12), pos: new THREE.Vector3(x, y + 4.1, z) });
    const dx = -x, dz = -z, len = Math.hypot(dx, dz) || 1;
    const nx = dx / len, nz = dz / len;
    this._allDark.push({ geo: new THREE.BoxGeometry(0.9, 1.7, 0.15), pos: new THREE.Vector3(x + nx * 2.45, y + 0.9, z + nz * 2.45), rotY: Math.atan2(nx, nz) });
    this._allWindow.push({ geo: new THREE.BoxGeometry(0.6, 0.7, 0.1), pos: new THREE.Vector3(x + nx * 2.4, y + 2.1, z + nz * 2.4), rotY: Math.atan2(nx, nz) });
    this._allWood.push({ geo: new THREE.CylinderGeometry(0.06, 0.08, 2.0, 5), pos: new THREE.Vector3(x + 3.6, y + 1.0, z + 0.8) });
    this._allWood.push({ geo: new THREE.CylinderGeometry(0.06, 0.08, 2.0, 5), pos: new THREE.Vector3(x + 3.6, y + 1.0, z - 0.8) });
    this._allWood.push({ geo: new THREE.BoxGeometry(0.1, 0.1, 1.8), pos: new THREE.Vector3(x + 3.6, y + 1.9, z) });
    if (this.collisions) this.collisions.addObstacle(x, z, 2.8);
  }

  _buildGeneralTrader(x, z) {
    const y = this.terrain.heightAt(x, z);
    this._allMud.push({ geo: new THREE.BoxGeometry(4.8, 2.8, 3.8), pos: new THREE.Vector3(x, y + 1.4, z) });
    this._allThatch.push({ geo: new THREE.BoxGeometry(5.6, 0.35, 4.6), pos: new THREE.Vector3(x, y + 3.05, z) });
    this._allThatch.push({ geo: new THREE.BoxGeometry(5.0, 0.22, 1.8), pos: new THREE.Vector3(x + 2.8, y + 2.4, z + 2.2) });
    for (const [dx, dz] of [[2.2, 1.4], [3.4, 1.4], [2.2, 3.0], [3.4, 3.0]]) {
      this._allWood.push({ geo: new THREE.CylinderGeometry(0.08, 0.1, 2.4, 5), pos: new THREE.Vector3(x + dx, y + 1.2, z + dz) });
    }
    this._allWindow.push({ geo: new THREE.BoxGeometry(0.6, 0.65, 0.1), pos: new THREE.Vector3(x + 2.45, y + 1.8, z - 0.6) });
    this._allDark.push({ geo: new THREE.BoxGeometry(0.9, 1.6, 0.12), pos: new THREE.Vector3(x + 2.45, y + 0.8, z + 0.7) });
    if (this.collisions) this.collisions.addObstacle(x, z, 3.0);
  }

  _buildFoodMerchant(x, z) {
    const y = this.terrain.heightAt(x, z);
    this._allMud.push({ geo: new THREE.CylinderGeometry(2.1, 2.4, 2.8, 12), pos: new THREE.Vector3(x, y + 1.4, z) });
    this._allThatch.push({ geo: new THREE.ConeGeometry(3.1, 1.9, 12), pos: new THREE.Vector3(x, y + 3.75, z) });
    for (const [dx, dz] of [[-3.2, -1.0], [-3.2, 1.0], [-4.6, -1.0], [-4.6, 1.0]]) {
      this._allWood.push({ geo: new THREE.CylinderGeometry(0.08, 0.1, 2.1, 5), pos: new THREE.Vector3(x + dx, y + 1.05, z + dz) });
    }
    this._allThatch.push({ geo: new THREE.BoxGeometry(2.0, 0.2, 2.6), pos: new THREE.Vector3(x - 3.9, y + 2.2, z) });
    const dx = -x, dz = -z, len = Math.hypot(dx, dz) || 1;
    const nx = dx / len, nz = dz / len;
    this._allDark.push({ geo: new THREE.BoxGeometry(0.85, 1.6, 0.12), pos: new THREE.Vector3(x + nx * 2.2, y + 0.8, z + nz * 2.2), rotY: Math.atan2(nx, nz) });
    this._allWindow.push({ geo: new THREE.BoxGeometry(0.55, 0.6, 0.1), pos: new THREE.Vector3(x + nx * 2.2, y + 1.95, z + nz * 2.2), rotY: Math.atan2(nx, nz) });
    if (this.collisions) this.collisions.addObstacle(x, z, 2.6);
  }

  _buildQuestHall(x, z) {
    const y = this.terrain.heightAt(x, z);
    this._allMud.push({ geo: new THREE.BoxGeometry(8.5, 3.6, 5.5), pos: new THREE.Vector3(x, y + 1.8, z) });
    this._allThatch.push({ geo: new THREE.BoxGeometry(9.4, 0.45, 3.6), pos: new THREE.Vector3(x, y + 4.15, z - 1.6) });
    this._allThatch.push({ geo: new THREE.BoxGeometry(9.4, 0.45, 3.6), pos: new THREE.Vector3(x, y + 4.15, z + 1.6) });
    for (const px of [-3.6, -1.8, 0, 1.8, 3.6]) {
      this._allWood.push({ geo: new THREE.CylinderGeometry(0.16, 0.18, 3.6, 6), pos: new THREE.Vector3(x + px, y + 1.8, z - 3.3) });
    }
    for (const wx of [-2.4, 0, 2.4]) {
      this._allWindow.push({ geo: new THREE.BoxGeometry(0.85, 1.0, 0.12), pos: new THREE.Vector3(x + wx, y + 2.1, z - 2.85) });
    }
    const segs = 14, r = 7.2;
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      if (Math.abs(a - Math.PI * 0.5) < 0.45) continue;
      const wxs = x + Math.cos(a) * r, wzs = z + Math.sin(a) * r;
      this._allMud.push({ geo: new THREE.BoxGeometry(1.4, 1.1, 0.4), pos: new THREE.Vector3(wxs, y + 0.55, wzs), rotY: -a + Math.PI / 2 });
    }
    if (this.collisions) this.collisions.addObstacle(x, z, 5.0);
  }

  _buildTrainingGround(x, z) {
    const y = this.terrain.heightAt(x, z);
    for (let i = 0; i < 3; i++) {
      const dx = x + (i - 1) * 4.2, dz = z;
      const dy = this.terrain.heightAt(dx, dz);
      this._allWood.push({ geo: new THREE.CylinderGeometry(0.14, 0.16, 2.4, 6), pos: new THREE.Vector3(dx, dy + 1.2, dz) });
      this._allWood.push({ geo: new THREE.BoxGeometry(1.6, 0.14, 0.14), pos: new THREE.Vector3(dx, dy + 1.7, dz) });
      this._allWood.push({ geo: new THREE.CylinderGeometry(0.5, 0.5, 0.25, 8), pos: new THREE.Vector3(dx, dy + 2.35, dz) });
      if (this.collisions) this.collisions.addObstacle(dx, dz, 0.7);
    }
    const ry = y;
    this._allWood.push({ geo: new THREE.BoxGeometry(3.0, 0.12, 0.12), pos: new THREE.Vector3(x, ry + 1.6, z - 4) });
    this._allWood.push({ geo: new THREE.BoxGeometry(3.0, 0.12, 0.12), pos: new THREE.Vector3(x, ry + 0.9, z - 4) });
    for (const px of [-1.4, 1.4]) {
      this._allWood.push({ geo: new THREE.CylinderGeometry(0.1, 0.12, 1.8, 5), pos: new THREE.Vector3(x + px, ry + 0.9, z - 4) });
    }
    const disc = new THREE.CircleGeometry(8.5, 24);
    disc.rotateX(-Math.PI / 2);
    this._allMud.push({ geo: disc, pos: new THREE.Vector3(x, y + 0.05, z) });
  }

  _buildGrassEdges() {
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