import * as THREE from 'three';
import { ROAD_LINKS, ZONE_CENTERS } from '../config/worldLayoutConfig.js';

export class WorldConnections {
  constructor(game, terrainSystem) {
    this.game = game;
    this.terrain = terrainSystem;
    this.group = new THREE.Group();
    this.game.scene.add(this.group);
    this._currentZone = null;
  }

  _clearGroup() {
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

  _exits(zoneId) {
    const c = ZONE_CENTERS[zoneId];
    const out = [];
    for (const d of [{ x: 1, z: 0 }, { x: -1, z: 0 }, { x: 0, z: 1 }, { x: 0, z: -1 }]) {
      let best = null, bestDist = Infinity;
      for (const [id, o] of Object.entries(ZONE_CENTERS)) {
        if (id === zoneId) continue;
        const dx = o.x - c.x, dz = o.z - c.z;
        if (dx * d.x + dz * d.z <= 0) continue;
        const dist = Math.abs(dx) + Math.abs(dz);
        if (dist < bestDist) { bestDist = dist; best = id; }
      }
      if (best) out.push({ dir: d, to: best });
    }
    return out;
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

    for (const ex of this._exits(zoneId)) {
      const d = ex.dir;
      if (zoneId === 'starting_village' && d.z === 1) continue;
      const a = { x: center.x + d.x * 16, z: center.z + d.z * 16 };
      const b = { x: center.x + d.x * 90, z: center.z + d.z * 90 };
      this._buildStrip(roadMat, a, b, 3.5, 20);
      this._buildOneGate(b.x, b.z, Math.atan2(d.x, d.z), gateMat);
    }
    console.log('[WorldConnections] built for zone:', zoneId);
  }

  update() {}
}