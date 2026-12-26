import * as THREE from 'three';
import { ROAD_LINKS, ZONE_CENTERS } from '../config/worldLayoutConfig.js';

/**
 * WorldConnections
 * - Builds roads and wooden arch gates for the CURRENT ZONE ONLY.
 * - On zone change call updateZone(zoneId) — the old zone's mesh is disposed,
 *   only the new zone's roads/gates are built.
 * - No other zone's geometry is ever in the scene → no cross-zone visibility, no FPS drag.
 */
export class WorldConnections {
  constructor(game, terrainSystem) {
    this.game = game;
    this.terrain = terrainSystem;
    this.group = new THREE.Group();
    this.game.scene.add(this.group);
    this._currentZone = null;
  }

  _clearGroup() {
    // Dispose old meshes / geometry
    const toRemove = [];
    this.group.traverse(o => { if (o !== this.group) toRemove.push(o); });
    for (const o of toRemove) {
      if (o.parent) o.parent.remove(o);
      if (o.geometry) o.geometry.dispose();
      if (o.material && !Array.isArray(o.material)) o.material.dispose();
    }
    this.group.clear();
  }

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

  _buildOneGate(x, z, rotationY, mat) {
    const g = new THREE.Group();
    const y = this.terrain.heightAt(x, z);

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

  updateZone(zoneId) {
    if (this._currentZone === zoneId) return;
    this._currentZone = zoneId;
    this._clearGroup();

    const center = ZONE_CENTERS[zoneId];
    if (!center) return;

    const roadMat = new THREE.MeshStandardMaterial({
      color: 0x8a5a2b, roughness: 0.95, metalness: 0.0,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    });
    const gateMat = new THREE.MeshStandardMaterial({ color: 0x4a2f18, roughness: 0.95 });

    // Build only roads + gates that touch THIS zone.
    for (const road of ROAD_LINKS) {
      if (road.from !== zoneId && road.to !== zoneId) continue;
      // Clamped road segment inside this zone (from its boundary to the zone's road-mouth)
      const a = ZONE_CENTERS[road.from], b = ZONE_CENTERS[road.to];
      if (!a || !b) continue;
      const dx = b.x - a.x, dz = b.z - a.z;
      const len = Math.hypot(dx, dz) || 1;
      const nx = dx / len, nz = dz / len;

      // Pick correct direction: the road points OUT of this zone
      const outNx = (zoneId === road.from) ? nx : -nx;
      const outNz = (zoneId === road.from) ? nz : -nz;

      // Road inside this zone: from near edge (92 m) back toward zone centre (16 m inside)
      const startEdge = { x: center.x + outNx * 92, z: center.z + outNz * 92 };
      const startMid  = { x: center.x + outNx * 16, z: center.z + outNz * 16 };
      const wps = [startMid, startEdge];
      for (let i = 0; i < wps.length - 1; i++) {
        this._buildStrip(roadMat, wps[i], wps[i + 1], road.width, 20);
      }

      // Gate at the boundary edge — aligned with the road
      this._buildOneGate(startEdge.x, startEdge.z, Math.atan2(outNx, outNz), gateMat);
    }

    console.log('[WorldConnections] built for zone:', zoneId);
  }

  update() {}
}