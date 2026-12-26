import * as THREE from 'three';
import { ROAD_LINKS, ZONE_CENTERS } from '../config/worldLayoutConfig.js';

/**
 * WorldConnections — roads between zones + simple wooden arch gate at each
 * entrance (same visual language as Village.js's own entrance gate).
 */
export class WorldConnections {
  constructor(game, terrainSystem) {
    this.game = game;
    this.terrain = terrainSystem;
    this.group = new THREE.Group();
    this.game.scene.add(this.group);

    this._buildRoads();
    this._buildGates();
  }

  // ---------- ROADS ----------
  _buildStrip(mat, a, b, width, segments = 24) {
    const dx = b.x - a.x, dz = b.z - a.z;
    const len = Math.hypot(dx, dz);
    if (len < 0.01) return;
    const nx = -dz / len * (width / 2);
    const nz =  dx / len * (width / 2);
    const positions = [], uvs = [], indices = [];
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const cx = a.x + dx * t, cz = a.z + dz * t;
      const lx = cx - nx, lz = cz - nz;
      const rx = cx + nx, rz = cz + nz;
      const ly = this.terrain.heightAt(lx, lz) + 0.06;
      const ry = this.terrain.heightAt(rx, rz) + 0.06;
      positions.push(lx, ly, lz, rx, ry, rz);
      uvs.push(0, t, 1, t);
      if (i < segments) {
        const i0 = i * 2;
        indices.push(i0, i0 + 1, i0 + 2, i0 + 1, i0 + 3, i0 + 2);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    this.group.add(mesh);
  }

  _clampToZone(zoneId, p, maxR = 94) {
    const c = ZONE_CENTERS[zoneId];
    if (!c) return p;
    const dx = p.x - c.x, dz = p.z - c.z;
    const d = Math.hypot(dx, dz);
    if (d <= maxR) return p;
    return { x: c.x + dx / d * maxR, z: c.z + dz / d * maxR };
  }

  _buildRoads() {
    const roadMat = new THREE.MeshStandardMaterial({
      color: 0x8a5a2b, roughness: 0.95, metalness: 0.0,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    });
    for (const road of ROAD_LINKS) {
      const wps = road.waypoints.map(w => {
        const c1 = ZONE_CENTERS[road.from];
        const c2 = ZONE_CENTERS[road.to];
        const d1 = Math.hypot(w.x - c1.x, w.z - c1.z);
        const d2 = Math.hypot(w.x - c2.x, w.z - c2.z);
        return d1 < d2 ? this._clampToZone(road.from, w) : this._clampToZone(road.to, w);
      });
      for (let i = 0; i < wps.length - 1; i++) {
        this._buildStrip(roadMat, wps[i], wps[i + 1], road.width, 24);
      }
    }
  }

  // ---------- GATES (village.js style) ----------
  _buildOneGate(x, z, rotationY) {
    const g = new THREE.Group();
    const y = this.terrain.heightAt(x, z);

    const mat = new THREE.MeshStandardMaterial({ color: 0x4a2f18, roughness: 0.95 });
    const postGeo = new THREE.CylinderGeometry(0.4, 0.45, 6.4, 8);
    const pL = new THREE.Mesh(postGeo, mat); pL.position.set(-3.2, 3.2, 0); pL.castShadow = true; g.add(pL);
    const pR = new THREE.Mesh(postGeo, mat); pR.position.set( 3.2, 3.2, 0); pR.castShadow = true; g.add(pR);

    const beam1 = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.5, 0.5), mat);
    beam1.position.set(0, 6.1, 0); beam1.castShadow = true; g.add(beam1);

    const beam2 = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.35, 0.35), mat);
    beam2.position.set(0, 5.4, 0); g.add(beam2);

    const sign = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.9, 0.15), mat);
    sign.position.set(0, 6.9, 0); g.add(sign);

    g.position.set(x, y, z);
    g.rotation.y = rotationY;
    this.group.add(g);
  }

  _buildGates() {
    for (const road of ROAD_LINKS) {
      const a = ZONE_CENTERS[road.from];
      const b = ZONE_CENTERS[road.to];
      if (!a || !b) continue;
      const dx = b.x - a.x, dz = b.z - a.z;
      const len = Math.hypot(dx, dz) || 1;
      const nx = dx / len, nz = dz / len;
      const dist = 92;
      // Gate at each end, perpendicular to road direction
      this._buildOneGate(a.x + nx * dist, a.z + nz * dist, Math.atan2(nx, nz));
      this._buildOneGate(b.x - nx * dist, b.z - nz * dist, Math.atan2(-nx, -nz));
    }
  }

  update() {}
}