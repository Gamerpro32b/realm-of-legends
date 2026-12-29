import * as THREE from 'three';
import { assetManager } from '../assets/AssetManager.js';

export class GrassSystem {
  constructor(game, terrainSystem, options = {}) {
    this.game = game;
    this.terrain = terrainSystem;

    this.count = options.count ?? 200;
    this.areaSize = options.areaSize ?? 180;
    this.minSpacing = options.minSpacing ?? 0.8;
    this.minHeight = options.minHeight ?? 0.35;
    this.maxHeight = options.maxHeight ?? 100;
    this.cullDistance = options.cullDistance ?? 15;
    this.cullInterval = options.cullInterval ?? 0.25;

    this.centerX = 0;
    this.centerZ = 0;
    this.zoneId = 'starting_village';

    this.tallTemplate = null;
    this.shortTemplate = null;
    this._placements = [];
    this._instances = [];
    this._placementTypes = [];
    this._cullTimer = 0;
    this._dummy = new THREE.Object3D();

    this._windTime = { value: 0 };
    this._windStrength = { value: 0.35 };
    this._weather = null;
    this._materials = [];
  }

  async load() {
    try {
      const [tallGltf, shortGltf] = await Promise.all([
        assetManager.load('/models/Grass_Common_Tall_opt.glb'),
        assetManager.load('/models/Grass_Common_Short_opt.glb'),
      ]);
      this.tallTemplate = tallGltf.scene;
      this.shortTemplate = shortGltf.scene;

      [this.tallTemplate, this.shortTemplate].forEach((tpl) => {
        tpl.traverse((o) => {
          if (o.isMesh) {
            o.castShadow = false;
            o.receiveShadow = true;
            o.material = o.material.clone();
            this._patchMaterialForWind(o.material);
            this._materials.push(o.material);
          }
        });
      });

      this._generatePlacements(this.centerX, this.centerZ);
      this._buildInstances(this.tallTemplate, 'tall');
      this._buildInstances(this.shortTemplate, 'short');
      this._applyCulling();
    } catch (err) {
      console.error('[GrassSystem] Failed:', err);
    }
  }

  /** Tint grass per zone. Rainforest hides generic grass. */
  setZone(zoneId) {
    if (zoneId === this.zoneId) return;
    this.zoneId = zoneId;

    if (zoneId === 'ancient_rainforest') {
      for (const inst of this._instances) inst.visible = false;
      return;
    }

    for (const inst of this._instances) inst.visible = true;
    const isSavannah = zoneId === 'golden_savannah';
    for (const m of this._materials) {
      if (m.color) m.color.setHex(isSavannah ? 0xb8a04a : 0xffffff);
      m.needsUpdate = true;
    }
    this.recenterAt(this.centerX, this.centerZ);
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

  _patchMaterialForWind(material) {
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uWindTime = this._windTime;
      shader.uniforms.uWindStrength = this._windStrength;
      shader.vertexShader =
        'uniform float uWindTime;\n' +
        'uniform float uWindStrength;\n' +
        shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        if (uWindStrength > 0.01) {
          vec3 wPos = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
          float phase = wPos.x * 0.5 + wPos.z * 0.5;
          float sway = sin(uWindTime * 1.8 + phase) * 0.5
                     + sin(uWindTime * 3.3 + phase * 1.7) * 0.25;
          float bend = max(transformed.y, 0.0) * uWindStrength * 0.35;
          transformed.x += sway * bend;
          transformed.z += cos(uWindTime * 1.4 + phase) * bend * 0.6;
        }
        `
      );
    };
    material.needsUpdate = true;
  }

  _generatePlacements(cx, cz) {
    const places = [];
    const tries = this.count * 4;
    for (let i = 0; i < tries && places.length < this.count; i++) {
      const x = cx + (Math.random() - 0.5) * this.areaSize;
      const z = cz + (Math.random() - 0.5) * this.areaSize;
      const y = this.terrain.heightAt(x, z);
      if (y < this.minHeight || y > this.maxHeight) continue;
      const scale = 0.7 + Math.random() * 0.8;
      const rotY = Math.random() * Math.PI * 2;
      const type = Math.random() < 0.5 ? 'tall' : 'short';
      places.push({ x, y, z, scale, rotY, type });
    }
    this._placements = places;
  }

  _buildInstances(template, type) {
    if (!template) return;
    const filtered = this._placements.filter((p) => p.type === type);
    if (filtered.length === 0) return;

    const meshes = [];
    template.updateMatrixWorld(true);
    template.traverse((o) => { if (o.isMesh) meshes.push(o); });
    for (const mesh of meshes) {
      const geo = this._dequantGeo(mesh.geometry);
      geo.applyMatrix4(mesh.matrixWorld);
      geo.computeBoundingBox();
      geo.computeBoundingSphere();
      const inst = new THREE.InstancedMesh(geo, mesh.material, filtered.length);
      inst.castShadow = false;
      inst.receiveShadow = true;
      inst.frustumCulled = false;
      inst.count = 0;
      this.game.scene.add(inst);
      this._instances.push(inst);
      this._placementTypes.push(filtered);
    }
  }

  _applyCulling() {
    if (this._instances.length === 0) return;
    if (this.zoneId === 'ancient_rainforest') return;
    const player = this.game.systems.find(s => s.__isPlayerSystem === true);
    const px = player ? player.position.x : 0;
    const pz = player ? player.position.z : 0;
    const cullSq = this.cullDistance * this.cullDistance;

    for (let b = 0; b < this._instances.length; b++) {
      const inst = this._instances[b];
      const placements = this._placementTypes[b];
      let n = 0;
      for (const p of placements) {
        const dx = p.x - px, dz = p.z - pz;
        if (dx * dx + dz * dz > cullSq) continue;
        this._dummy.position.set(p.x, p.y, p.z);
        this._dummy.rotation.set(0, p.rotY, 0);
        this._dummy.scale.setScalar(p.scale);
        this._dummy.updateMatrix();
        inst.setMatrixAt(n, this._dummy.matrix);
        n++;
      }
      inst.count = n;
      inst.instanceMatrix.needsUpdate = true;
    }
  }

  recenterAt(cx, cz) {
    this.centerX = cx;
    this.centerZ = cz;
    if (this.zoneId === 'ancient_rainforest') return;
    this._generatePlacements(cx, cz);
    this._placementTypes = [];
    for (let b = 0; b < this._instances.length; b++) {
      const type = b < this._instances.length / 2 ? 'tall' : 'short';
      this._placementTypes.push(this._placements.filter((p) => p.type === type));
    }
    this._applyCulling();
  }

  update(delta, _elapsed) {
    if (this.zoneId === 'ancient_rainforest') return;
    if (!this._weather) {
      this._weather = this.game.systems.find(
        s => s.constructor && s.constructor.name === 'WeatherSystem'
      );
    }
    let windTarget = 0.35;
    if (this._weather) {
      const w = this._weather.wind || 0;
      const rainBoost = (this._weather.rainAmount || 0) * 1.2;
      const snowBoost = (this._weather.snowAmount || 0) * 0.8;
      windTarget = 0.35 + w * 0.4 + rainBoost + snowBoost;
      this._windStrength.value += (windTarget - this._windStrength.value) * Math.min(1, delta * 2);
    }
    if (this._windStrength.value > 0.05) this._windTime.value += delta;
    this._cullTimer += delta;
    if (this._cullTimer >= this.cullInterval) { this._cullTimer = 0; this._applyCulling(); }
  }
}