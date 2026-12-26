import * as THREE from 'three';
import { ROAD_LINKS } from '../config/worldLayoutConfig.js';

export class WorldConnections {
  constructor(game, terrainSystem) {
    this.game = game;
    this.terrain = terrainSystem;
    this.group = new THREE.Group();
    this.game.scene.add(this.group);
    this._buildRoads();
  }

  _buildStrip(mat, a, b, width, segments = 24) {
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dz);
    const nx = -dz / len * (width / 2);
    const nz =  dx / len * (width / 2);

    const positions = [];
    const uvs = [];
    const indices = [];

    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const cx = a.x + dx * t;
      const cz = a.z + dz * t;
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

  _buildRoads() {
    const roadMat = new THREE.MeshStandardMaterial({
      color: 0x8a5a2b, roughness: 0.95, metalness: 0.0,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    });
    for (const road of ROAD_LINKS) {
      for (let i = 0; i < road.waypoints.length - 1; i++) {
        this._buildStrip(roadMat, road.waypoints[i], road.waypoints[i + 1], road.width, 24);
      }
    }
  }

  update() {}
}