import * as THREE from 'three';
import { ZONES } from '../config/zonesConfig.js';

/**
 * TerrainSystem — procedural 200x200 terrain with per-zone vertex colors.
 * Reads low/mid/high colors and maxHeight from zonesConfig based on active zone.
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

    this.mesh = null;
    this._build();
  }

  _build() {
    const geo = new THREE.PlaneGeometry(this.size, this.size, this.segments, this.segments);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);

    for (let i = 0; i < pos.count; i++) {
      const localX = pos.getX(i);
      const localZ = pos.getZ(i);
      const worldX = localX + this.centerX;
      const worldZ = localZ + this.centerZ;

      const y = this._noiseHeight(worldX, worldZ);
      pos.setY(i, y);

      const t = THREE.MathUtils.clamp(y / this.maxHeight, 0, 1);
      if (t < 0.5) {
        this._tempColor.copy(this._lowColor).lerp(this._midColor, t * 2);
      } else {
        this._tempColor.copy(this._midColor).lerp(this._highColor, (t - 0.5) * 2);
      }
      colors[i * 3 + 0] = this._tempColor.r;
      colors[i * 3 + 1] = this._tempColor.g;
      colors[i * 3 + 2] = this._tempColor.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    geo.computeBoundingBox();
    geo.computeBoundingSphere();

    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.95,
      metalness: 0.0,
    });

    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.position.set(this.centerX, 0, this.centerZ);
    this.mesh.receiveShadow = true;
    this.mesh.castShadow = false;
    this.game.scene.add(this.mesh);
  }

  _noiseHeight(x, z) {
    const s1 = Math.sin(x * 0.03) * Math.cos(z * 0.03) * 4.0;
    const s2 = Math.sin(x * 0.07 + 1.3) * Math.cos(z * 0.05 + 2.1) * 2.0;
    const s3 = Math.sin(x * 0.15 + 0.7) * Math.cos(z * 0.12 + 0.3) * 0.8;
    const h = (s1 + s2 + s3 + 6.5) * 0.8;
    return Math.max(0, Math.min(this.maxHeight, h));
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
    const colors = geo.attributes.color;

    for (let i = 0; i < pos.count; i++) {
      const localX = pos.getX(i);
      const localZ = pos.getZ(i);
      const worldX = localX + cx;
      const worldZ = localZ + cz;

      const y = this._noiseHeight(worldX, worldZ);
      pos.setY(i, y);

      const t = THREE.MathUtils.clamp(y / this.maxHeight, 0, 1);
      if (t < 0.5) {
        this._tempColor.copy(this._lowColor).lerp(this._midColor, t * 2);
      } else {
        this._tempColor.copy(this._midColor).lerp(this._highColor, (t - 0.5) * 2);
      }
      colors.setXYZ(i, this._tempColor.r, this._tempColor.g, this._tempColor.b);
    }

    pos.needsUpdate = true;
    colors.needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingBox();
    geo.computeBoundingSphere();

    this.mesh.position.set(cx, 0, cz);
  }

  update() {}
}