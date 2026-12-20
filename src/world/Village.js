import * as THREE from 'three';
import { VillageTextures } from './VillageTextures.js';
import { assetManager } from '../assets/AssetManager.js';
import { BuildingSystem } from './Buildings.js';

export class VillageSystem {
  constructor(game, terrainSystem, collisionsSystem, zoneConfig) {
    this.game = game;
    this.terrain = terrainSystem;
    this.collisions = collisionsSystem;
    this.zoneConfig = zoneConfig;

    this._fires = [];
    this._built = false;
    this.buildings = null;

    this._texMud = VillageTextures.mudBrick();
    this._texThatch = VillageTextures.thatch();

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
    this._matGrass = new THREE.MeshStandardMaterial({
      color: 0x4c6b2a, roughness: 0.95, metalness: 0.0,
    });
    this._matFire = new THREE.MeshBasicMaterial({ color: 0xff7722 });

    this._allMud = [];
    this._allThatch = [];
    this._allWood = [];
    this._allDark = [];
    this._allGrass = [];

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

    this._buildShops();
    this._buildCentralSquare();
    this._buildEntranceGate();
    this._buildNorthernExit();
    this._buildTrainingGround(this.POS.training.x, this.POS.training.z);
    this._buildGrassEdges();

    // medieval props (Stall_Bread at Food Market + fence ring + barrels/sacks)
    try { await this._buildTownProps(); } catch (e) { console.warn('[VillageSystem] town props failed:', e); }

    this._addMerged(this._allMud, this._matMud, true);
    this._addMerged(this._allThatch, this._matThatch, true);
    this._addMerged(this._allWood, this._matWood, true);
    this._addMerged(this._allDark, this._matDark, false);
    this._addMerged(this._allGrass, this._matGrass, false);

    this._allMud = []; this._allThatch = []; this._allWood = [];
    this._allDark = []; this._allGrass = [];

    this._built = true;
    console.log('[VillageSystem] RPG settlement built');
  }

  _buildShops() {
    this.buildings = new BuildingSystem(this.game, this.terrain, this.collisions);
    const P = this.POS;
    this.buildings.addShop({ id: 'blacksmith', name: 'BLACKSMITH',     x: P.blacksmith.x,    z: P.blacksmith.z,    w: 7,  d: 6, forge: true });
    this.buildings.addShop({ id: 'alchemist',  name: 'ALCHEMIST',      x: P.alchemist.x,     z: P.alchemist.z,     w: 6,  d: 6 });
    this.buildings.addShop({ id: 'trader',     name: 'GENERAL TRADER', x: P.generalTrader.x, z: P.generalTrader.z, w: 7,  d: 6 });
    // Food Market is handled via Stall_Bread below — skip the code-built building
    this.buildings.addShop({ id: 'questhall',  name: 'QUEST HALL',     x: P.questHall.x,     z: P.questHall.z,     w: 10, d: 7 });
    this.buildings.finalize();
    this.game.addSystem(this.buildings);
  }

  _dequantGeo(geo) {
    const g = geo.clone();
    const pos = g.getAttribute('position');
    if (pos && pos.normalized) {
      const arr = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) { arr[i*3]=pos.getX(i); arr[i*3+1]=pos.getY(i); arr[i*3+2]=pos.getZ(i); }
      g.setAttribute('position', new THREE.BufferAttribute(arr, 3, false));
    }
    const nrm = g.getAttribute('normal');
    if (nrm && nrm.normalized) {
      const arr = new Float32Array(nrm.count * 3);
      for (let i = 0; i < nrm.count; i++) { arr[i*3]=nrm.getX(i); arr[i*3+1]=nrm.getY(i); arr[i*3+2]=nrm.getZ(i); }
      g.setAttribute('normal', new THREE.BufferAttribute(arr, 3, false));
    }
    const uv = g.getAttribute('uv');
    if (uv && uv.normalized) {
      const arr = new Float32Array(uv.count * 2);
      for (let i = 0; i < uv.count; i++) { arr[i*2]=uv.getX(i); arr[i*2+1]=uv.getY(i); }
      g.setAttribute('uv', new THREE.BufferAttribute(arr, 2, false));
    }
    return g;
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

  _buildCentralSquare() {
    const wx = -4, wz = -3, wy = this.terrain.heightAt(wx, wz);
    this._allMud.push({ geo: new THREE.CylinderGeometry(1.1, 1.2, 0.85, 12, 1, true), pos: new THREE.Vector3(wx, wy + 0.42, wz) });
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
    this._allWood.push({ geo: new THREE.BoxGeometry(3.0, 0.12, 0.12), pos: new THREE.Vector3(x, y + 1.6, z - 4) });
    this._allWood.push({ geo: new THREE.BoxGeometry(3.0, 0.12, 0.12), pos: new THREE.Vector3(x, y + 0.9, z - 4) });
    for (const px of [-1.4, 1.4]) {
      this._allWood.push({ geo: new THREE.CylinderGeometry(0.1, 0.12, 1.8, 5), pos: new THREE.Vector3(x + px, y + 0.9, z - 4) });
    }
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

  // ===== Town props: Stall_Bread, Wattle_Fence, Barrel, Sack_Pile =====
  async _buildTownProps() {
    // Stall_Bread at Food Market
    try {
      const gltf = await assetManager.load('/models/town/stall_bread.glb');
      const stall = gltf.scene;
      const fx = this.POS.foodMerchant.x;
      const fz = this.POS.foodMerchant.z;
      const fy = this.terrain.heightAt(fx, fz);
      const R = Math.atan2(-fx, -fz);

      stall.position.set(fx, fy, fz);
      stall.rotation.y = R;
      stall.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });
      this.game.scene.add(stall);

      this.collisions.addBox(fx, fz, 1.6, 1.4, R, 'food_stall');
      console.log('[VillageSystem] stall_bread placed at', fx, fz);
    } catch (err) {
      console.warn('[VillageSystem] stall_bread load failed:', err);
    }

    // Wattle fence ring around the plaza edge (10 segments)
    try {
      const fenceGltf = await assetManager.load('/models/town/wattle_fence.glb');
      const template = fenceGltf.scene;
      template.updateMatrixWorld(true);

      // Measure fence size so we can position around the circle
      const box = new THREE.Box3().setFromObject(template);
      const size = new THREE.Vector3(); box.getSize(size);
      const fenceLength = Math.max(size.x, size.z);

      const ringRadius = 13;
      const count = Math.floor((2 * Math.PI * ringRadius) / fenceLength);

      const meshes = [];
      template.traverse((o) => { if (o.isMesh) meshes.push(o); });

      for (const mesh of meshes) {
        let g = this._dequantGeo(mesh.geometry);
        g.applyMatrix4(mesh.matrixWorld);
        const mat = mesh.material.clone();
        mat.roughness = 0.95;
        mat.metalness = 0.0;

        const inst = new THREE.InstancedMesh(g, mat, count);
        inst.castShadow = false;
        inst.receiveShadow = true;
        inst.frustumCulled = false;

        const dummy = new THREE.Object3D();
        for (let i = 0; i < count; i++) {
          const a = (i / count) * Math.PI * 2;
          const cx = Math.cos(a) * ringRadius;
          const cz = Math.sin(a) * ringRadius;
          const cy = this.terrain.heightAt(cx, cz);
          dummy.position.set(cx, cy, cz);
          dummy.rotation.set(0, -a + Math.PI / 2, 0); // tangent to circle
          dummy.scale.setScalar(1.0);
          dummy.updateMatrix();
          inst.setMatrixAt(i, dummy.matrix);
        }
        inst.instanceMatrix.needsUpdate = true;
        this.game.scene.add(inst);
      }
      console.log('[VillageSystem] wattle fence ring placed × ' + count + ' segments');
    } catch (err) {
      console.warn('[VillageSystem] wattle_fence load failed:', err);
    }

    // Barrels near Blacksmith and Trader
    try {
      const barrelGltf = await assetManager.load('/models/town/barrel.glb');
      const bTemplate = barrelGltf.scene;
      bTemplate.updateMatrixWorld(true);
      const positions = [
        { x: this.POS.blacksmith.x + 3.6, z: this.POS.blacksmith.z + 2.5 },
        { x: this.POS.generalTrader.x + 3.6, z: this.POS.generalTrader.z + 2.5 },
      ];
      for (const p of positions) {
        const b = bTemplate.clone(true);
        const by = this.terrain.heightAt(p.x, p.z);
        b.position.set(p.x, by, p.z);
        b.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; o.frustumCulled = false; } });
        this.game.scene.add(b);
      }
      console.log('[VillageSystem] 2 barrels placed');
    } catch (err) {
      console.warn('[VillageSystem] barrel load failed:', err);
    }

    // Sack piles near Food Market / Stall
    try {
      const sackGltf = await assetManager.load('/models/town/sack_pile.glb');
      const sTemplate = sackGltf.scene;
      sTemplate.updateMatrixWorld(true);
      const positions = [
        { x: this.POS.foodMerchant.x + 3.2, z: this.POS.foodMerchant.z - 1.5 },
        { x: this.POS.generalTrader.x + 2.2, z: this.POS.generalTrader.z + 3.8 },
      ];
      for (const p of positions) {
        const s = sTemplate.clone(true);
        const sy = this.terrain.heightAt(p.x, p.z);
        s.position.set(p.x, sy, p.z);
        s.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; o.frustumCulled = false; } });
        this.game.scene.add(s);
      }
      console.log('[VillageSystem] 2 sack piles placed');
    } catch (err) {
      console.warn('[VillageSystem] sack_pile load failed:', err);
    }
  }

  update(_delta, elapsed) {
    if (this.buildings) this.buildings.update();
    for (const f of this._fires) {
      const flicker = 1.0 + Math.sin(elapsed * 9.0) * 0.15 + Math.sin(elapsed * 17.0) * 0.08;
      f.light.intensity = (f.embers ? 1.4 : 1.0) * flicker;
    }
  }
}