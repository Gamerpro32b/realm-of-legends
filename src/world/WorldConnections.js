import * as THREE from 'three';
import { ROAD_LINKS, RIVER_SEGMENTS, BRIDGES } from '../config/worldLayoutConfig.js';

export class WorldConnections {
  constructor(game, terrainSystem) {
    this.game = game;
    this.terrain = terrainSystem;
    this.group = new THREE.Group();
    this.game.scene.add(this.group);
    this._buildRoads();
    this._buildRivers();
    this._buildBridges();
  }

  /**
   * Build a terrain-hugging strip between two points.
   * Subdivides into `segments` slices so the strip follows terrain height.
   */
  _buildStrip(mat, a, b, width, segments = 20) {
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

  _buildRivers() {
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x3a6a8a, transparent: true, opacity: 0.85,
      roughness: 0.35, metalness: 0.1,
    });
    for (const river of RIVER_SEGMENTS) {
      for (let i = 0; i < river.points.length - 1; i++) {
        this._buildStrip(waterMat, river.points[i], river.points[i + 1], river.width, 20);
      }
    }
  }

  _buildBridges() {
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x5a3a1e, roughness: 0.9 });
    const postMat = new THREE.MeshStandardMaterial({ color: 0x3a2414, roughness: 0.95 });

    for (const b of BRIDGES) {
      const group = new THREE.Group();
      const y = this.terrain.heightAt(b.position.x, b.position.z) + 0.3;

      const deck = new THREE.Mesh(new THREE.BoxGeometry(b.width, 0.15, b.length), woodMat);
      deck.position.y = y;
      deck.receiveShadow = true;
      group.add(deck);

      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.2, 6), postMat);
          post.position.set(sx * (b.width / 2 - 0.15), y + 0.6, sz * (b.length / 2 - 0.4));
          post.castShadow = true;
          group.add(post);
        }
      }
      for (const sx of [-1, 1]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, b.length), woodMat);
        rail.position.set(sx * (b.width / 2 - 0.15), y + 1.0, 0);
        group.add(rail);
      }

      group.position.set(b.position.x, 0, b.position.z);
      group.rotation.y = b.rotationY;
      this.group.add(group);
    }
  }

  update() {}
}