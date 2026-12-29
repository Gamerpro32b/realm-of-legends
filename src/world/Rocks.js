import * as THREE from 'three';
import { assetManager } from '../assets/AssetManager.js';

export class RockSystem {
  constructor(game, terrainSystem, options = {}) {
    this.game = game;
    this.terrain = terrainSystem;

    this.countVillage  = options.count ?? 60;
    this.countSavannah = 0;
    this.countRainforest = 0;
    this.count = this.countVillage;
    this.areaSize   = options.areaSize   ?? 180;
    this.minSpacing = options.minSpacing ?? 4;
    this.modelPathVillage  = options.modelPathVillage  ?? '/models/Rock_Medium_1_opt.glb';
    this.modelPathSavannah = options.modelPathSavannah ?? '/models/savannah/rock.glb';

    this.collisionRadius = options.collisionRadius ?? 0.8;
    this.collisions = options.collisions ?? null;
    this.cullDistance = options.cullDistance ?? 20;
    this.cullInterval = options.cullInterval ?? 0.25;

    this.villageKeepOutRadius = 70;
    this.centerX = 0;
    this.centerZ = 0;
    this.zoneId = 'starting_village';

    this.template = null;
    this._placements = [];
    this._instances = [];
    this._cullTimer = 0;
    this._dummy = new THREE.Object3D();
  }

  async load() {
    await this._loadForZone('starting_village');
  }

  async setZone(zoneId) {
    if (zoneId === this.zoneId) return;
    await this._loadForZone(zoneId);
    this.recenterAt(this.centerX, this.centerZ);
  }

  async _loadForZone(zoneId) {
    this.zoneId = zoneId;
    if (zoneId === 'golden_savannah') this.count = this.countSavannah;
    else if (zoneId === 'ancient_rainforest') this.count = this.countRainforest;
    else this.count = this.countVillage;

    this._disposeInstances();

    if (this.count === 0) {
      this._placements = [];
      return;
    }

    const path = zoneId === 'golden_savannah' ? this.modelPathSavannah : this.modelPathVillage;
    try {
      const gltf = await assetManager.load(path);
      this.template = gltf.scene;
      this.template.updateMatrixWorld(true);
      this.template.traverse((o) => {
        if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.material = o.material.clone(); }
      });
      this._generatePlacements(this.centerX, this.centerZ);
      this._buildInstances();
      this._registerCollisions();
      this._applyCulling();
    } catch (err) {
      console.error('[RockSystem] Failed:', path, err);
    }
  }

  _disposeInstances() {
    for (const inst of this._instances) {
      if (inst.parent) inst.parent.remove(inst);
      inst.geometry.dispose();
    }
    this._instances = [];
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
    for (const name of ['uv', 'uv2', 'color']) {
      const a = g.getAttribute(name);
      if (a && a.normalized) {
        const itemSize = a.itemSize;
        const arr = new Float32Array(a.count * itemSize);
        for (let i = 0; i < a.count; i++) for (let k = 0; k < itemSize; k++) arr[i*itemSize+k]=a.getComponent(i,k);
        g.setAttribute(name, new THREE.BufferAttribute(arr, itemSize, false));
      }
    }
    return g;
  }

  _generatePlacements(cx, cz) {
    const places = [];
    const tries = this.count * 8;
    const keepOutSq = this.villageKeepOutRadius * this.villageKeepOutRadius;

    for (let i = 0; i < tries && places.length < this.count; i++) {
      const x = cx + (Math.random() - 0.5) * this.areaSize;
      const z = cz + (Math.random() - 0.5) * this.areaSize;
      if (this.zoneId === 'starting_village' && cx === 0 && cz === 0) {
        if (x * x + z * z < keepOutSq) continue;
      }
      let ok = true;
      for (const p of places) {
        const dx = p.x - x, dz = p.z - z;
        if (dx * dx + dz * dz < this.minSpacing * this.minSpacing) { ok = false; break; }
      }
      if (!ok) continue;
      const y = this.terrain.heightAt(x, z);
      const scale = 0.6 + Math.random() * 0.7;
      const rotY = Math.random() * Math.PI * 2;
      places.push({ x, y, z, scale, rotY });
    }
    this._placements = places;
  }

  _buildInstances() {
    if (!this.template) return;
    const meshes = [];
    this.template.traverse((o) => { if (o.isMesh) meshes.push(o); });

    for (const mesh of meshes) {
      const geo = this._dequantGeo(mesh.geometry);
      geo.applyMatrix4(mesh.matrixWorld);
      geo.computeBoundingBox();
      geo.computeBoundingSphere();
      const inst = new THREE.InstancedMesh(geo, mesh.material, this._placements.length);
      inst.castShadow = true;
      inst.receiveShadow = true;
      inst.frustumCulled = false;
      inst.count = 0;
      this.game.scene.add(inst);
      this._instances.push(inst);
    }
  }

  _registerCollisions() {
    if (!this.collisions) return;
    for (const p of this._placements) this.collisions.addObstacle(p.x, p.z, this.collisionRadius * p.scale);
  }

  _applyCulling() {
    if (this._instances.length === 0) return;
    const player = this.game.systems.find(s => s.__isPlayerSystem === true);
    const px = player ? player.position.x : 0;
    const pz = player ? player.position.z : 0;
    const cullSq = this.cullDistance * this.cullDistance;

    let n = 0;
    for (const p of this._placements) {
      const dx = p.x - px, dz = p.z - pz;
      if (dx * dx + dz * dz > cullSq) continue;
      this._dummy.position.set(p.x, p.y, p.z);
      this._dummy.rotation.set(0, p.rotY, 0);
      this._dummy.scale.setScalar(p.scale);
      this._dummy.updateMatrix();
      for (const inst of this._instances) inst.setMatrixAt(n, this._dummy.matrix);
      n++;
    }
    for (const inst of this._instances) { inst.count = n; inst.instanceMatrix.needsUpdate = true; }
  }

  recenterAt(cx, cz) {
    this.centerX = cx;
    this.centerZ = cz;
    if (this.count === 0) return;
    this._generatePlacements(cx, cz);
    this._registerCollisions();
    this._applyCulling();
  }

  update(delta) {
    this._cullTimer += delta;
    if (this._cullTimer >= this.cullInterval) {
      this._cullTimer = 0;
      this._applyCulling();
    }
  }
}