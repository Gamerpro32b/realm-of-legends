import * as THREE from 'three';
import { ZONES } from '../config/zonesConfig.js';

/**
 * TerrainSystem — procedural 200x200 terrain with PBR grass + laterite blend.
 * Uses public/assets/zones/starting_village/terrain/grass/*.webp
 * (color + normal + roughness maps — 1K → 512px WebP, ~230 KB total).
 * Flattened village core (radius 40m), rolling hills outside.
 */
export class TerrainSystem {
  constructor(game, options = {}) {
    this.game = game;
    this.size = options.size ?? 200;
    this.segments = options.segments ?? 128;
    this.maxHeight = options.maxHeight ?? 12;

    this.centerX = options.centerX ?? 0;
    this.centerZ = options.centerZ ?? 0;

    this.currentZoneConfig = ZONES.starting_village.terrain;
    this._lowColor = new THREE.Color(this.currentZoneConfig.lowColor);
    this._midColor = new THREE.Color(this.currentZoneConfig.midColor);
    this._highColor = new THREE.Color(this.currentZoneConfig.highColor);
    this._tempColor = new THREE.Color();

    this.villageRadius = 40;
    this.villageFlatY  = 2.5;

    this._loaded = false;
    this._tex = null;

    this.mesh = null;
    this._build();
    this._loadPBRTextures();
  }

  _build() {
    const geo = new THREE.PlaneGeometry(this.size, this.size, this.segments, this.segments);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const localX = pos.getX(i);
      const localZ = pos.getZ(i);
      const worldX = localX + this.centerX;
      const worldZ = localZ + this.centerZ;
      pos.setY(i, this._noiseHeight(worldX, worldZ));
    }

    geo.computeVertexNormals();
    geo.computeBoundingBox();
    geo.computeBoundingSphere();

    const mat = new THREE.MeshStandardMaterial({
      color: 0x8a5430,
      roughness: 0.95,
      metalness: 0.0,
    });

    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.position.set(this.centerX, 0, this.centerZ);
    this.mesh.receiveShadow = true;
    this.mesh.castShadow = false;
    this.game.scene.add(this.mesh);
  }

  _loadPBRTextures() {
    const loader = new THREE.TextureLoader();
    const base = '/assets/zones/starting_village/terrain/grass/';

    Promise.all([
      new Promise((res) => loader.load(base + 'color.webp', res, undefined, res)),
      new Promise((res) => loader.load(base + 'normal.webp', res, undefined, res)),
      new Promise((res) => loader.load(base + 'rough.webp', res, undefined, res)),
    ]).then(([color, normal, rough]) => {
      if (!color) return;

      const applyRepeat = (t) => {
        if (!t) return;
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.repeat.set(20, 20);
        t.anisotropy = 4;
        t.needsUpdate = true;
      };
      applyRepeat(color);
      applyRepeat(normal);
      applyRepeat(rough);

      const mat = this.mesh.material;
      mat.map = color;
      mat.normalMap = normal;
      mat.roughnessMap = rough;
      mat.color.setHex(0xffffff);
      mat.normalScale = new THREE.Vector2(0.5, 0.5);
      mat.needsUpdate = true;

      this._loaded = true;
      console.log('[TerrainSystem] Grass PBR loaded');
    }).catch((err) => {
      console.warn('[TerrainSystem] Grass PBR load failed, using flat color:', err);
    });
  }

  _villageBlend(x, z) {
    const d = Math.hypot(x, z);
    if (d <= this.villageRadius) return 0;
    if (d >= this.villageRadius + 25) return 1;
    const t = (d - this.villageRadius) / 25;
    return t * t * (3 - 2 * t);
  }

  _noiseHeight(x, z) {
    const s1 = Math.sin(x * 0.03) * Math.cos(z * 0.03) * 4.0;
    const s2 = Math.sin(x * 0.07 + 1.3) * Math.cos(z * 0.05 + 2.1) * 2.0;
    const s3 = Math.sin(x * 0.15 + 0.7) * Math.cos(z * 0.12 + 0.3) * 0.8;
    const hills = Math.max(0, Math.min(this.maxHeight, (s1 + s2 + s3 + 6.5) * 0.8));

    const micro = Math.sin(x * 0.35) * 0.05 + Math.cos(z * 0.28) * 0.05;
    const flat = this.villageFlatY + micro;

    const blend = this._villageBlend(x, z);
    return flat * (1 - blend) + hills * blend;
  }

  heightAt(worldX, worldZ) {
    return this._noiseHeight(worldX, worldZ);
  }

  setZoneTerrain(zoneConfig) {
    this.currentZoneConfig = zoneConfig;
    this._lowColor.set(zoneConfig.lowColor);
    this._midColor.set(zoneConfig.midColor);
    this._highColor.set(zoneConfig.highColor);
    this.maxHeight = zoneConfig.maxHeight;
  }

  rebuildAt(cx, cz) {
    this.centerX = cx;
    this.centerZ = cz;

    const geo = this.mesh.geometry;
    const pos = geo.attributes.position;

    for (let i = 0; i < pos.count; i++) {
      const localX = pos.getX(i);
      const localZ = pos.getZ(i);
      const worldX = localX + cx;
      const worldZ = localZ + cz;
      pos.setY(i, this._noiseHeight(worldX, worldZ));
    }

    pos.needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    this.mesh.position.set(cx, 0, cz);
  }

  update() {}
}