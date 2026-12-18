import * as THREE from 'three';
import { ZONES } from '../config/zonesConfig.js';

/**
 * TerrainSystem — procedural 200x200 terrain with laterite soil texture,
 * flattened village core (radius 40m), and rolling hills outside.
 * Procedural canvas texture (0 KB download).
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

    this.villageRadius = 40;       // flatten radius around (0,0)
    this.villageFlatY  = 2.5;      // gentle flat height inside village

    this.mesh = null;
    this._tex = this._makeSoilTexture();
    this._build();
  }

  _makeSoilTexture() {
    const s = 512;
    const c = document.createElement('canvas');
    c.width = c.height = s;
    const ctx = c.getContext('2d');

    // Base warm reddish-brown laterite
    ctx.fillStyle = '#7a4525';
    ctx.fillRect(0, 0, s, s);

    // Broad colour variation (large soft blotches)
    for (let i = 0; i < 60; i++) {
      const x = Math.random() * s;
      const y = Math.random() * s;
      const r = 40 + Math.random() * 90;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      const dark = Math.random() < 0.4;
      const col = dark
        ? 'rgba(70,35,15,0.22)'
        : 'rgba(170,110,65,0.18)';
      g.addColorStop(0, col);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle horizontal streaks (compacted earth bands)
    for (let i = 0; i < 300; i++) {
      const x = Math.random() * s;
      const y = Math.random() * s;
      const w = 20 + Math.random() * 60;
      const h = 1 + Math.random() * 2;
      ctx.fillStyle = `rgba(${90 + Math.random()*70}, ${55 + Math.random()*40}, ${25 + Math.random()*25}, 0.12)`;
      ctx.fillRect(x, y, w, h);
    }

    // Fine grain speckles (tiny stones + dry leaf bits)
    for (let i = 0; i < 4000; i++) {
      const x = Math.random() * s;
      const y = Math.random() * s;
      const r = Math.random() * 1.4;
      const bright = Math.random() < 0.5;
      ctx.fillStyle = bright
        ? `rgba(${180 + Math.random()*40}, ${130 + Math.random()*40}, ${70 + Math.random()*30}, 0.5)`
        : `rgba(${30 + Math.random()*30}, ${15 + Math.random()*20}, ${8 + Math.random()*10}, 0.55)`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Darker damp patches
    for (let i = 0; i < 12; i++) {
      const x = Math.random() * s;
      const y = Math.random() * s;
      const r = 25 + Math.random() * 60;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(45,25,12,0.35)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Compacted dirt path stripes (mapped in world: N/S/E/W from center)
    // Texture repeats 20 times over 200m → each texture tile = 10m
    // Center of texture = village center (0,0)
    const center = s / 2;
    ctx.strokeStyle = 'rgba(130, 85, 45, 0.65)';
    ctx.lineWidth = 28;      // ≈ 2.8m wide at world scale
    ctx.lineCap = 'round';

    // Path south from center
    ctx.beginPath();
    ctx.moveTo(center, center);
    ctx.lineTo(center, s);
    ctx.stroke();
    // North
    ctx.beginPath();
    ctx.moveTo(center, center);
    ctx.lineTo(center, 0);
    ctx.stroke();
    // East
    ctx.beginPath();
    ctx.moveTo(center, center);
    ctx.lineTo(s, center);
    ctx.stroke();
    // West
    ctx.beginPath();
    ctx.moveTo(center, center);
    ctx.lineTo(0, center);
    ctx.stroke();

    // Track marks on paths (two thin darker lines)
    ctx.strokeStyle = 'rgba(85, 50, 25, 0.55)';
    ctx.lineWidth = 3;
    for (const offset of [-8, 8]) {
      ctx.beginPath();
      ctx.moveTo(center + offset, center);
      ctx.lineTo(center + offset, s);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(center, center + offset);
      ctx.lineTo(s, center + offset);
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(20, 20);
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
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
      map: this._tex,
      roughness: 0.95,
      metalness: 0.0,
    });

    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.position.set(this.centerX, 0, this.centerZ);
    this.mesh.receiveShadow = true;
    this.mesh.castShadow = false;
    this.game.scene.add(this.mesh);
  }

  /** Flatten around village center (smooth blend to hills) */
  _villageBlend(x, z) {
    const d = Math.hypot(x, z);
    if (d <= this.villageRadius) return 0;                       // fully flat inside
    if (d >= this.villageRadius + 25) return 1;                  // full hills outside
    const t = (d - this.villageRadius) / 25;
    return t * t * (3 - 2 * t);                                   // smoothstep
  }

  _noiseHeight(x, z) {
    const s1 = Math.sin(x * 0.03) * Math.cos(z * 0.03) * 4.0;
    const s2 = Math.sin(x * 0.07 + 1.3) * Math.cos(z * 0.05 + 2.1) * 2.0;
    const s3 = Math.sin(x * 0.15 + 0.7) * Math.cos(z * 0.12 + 0.3) * 0.8;
    const hills = Math.max(0, Math.min(this.maxHeight, (s1 + s2 + s3 + 6.5) * 0.8));

    // Gentle micro-unevenness inside village so ground isn't perfectly flat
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