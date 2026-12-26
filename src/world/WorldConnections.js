import * as THREE from 'three';
import { ROAD_LINKS, RIVER_SEGMENTS, BRIDGES } from '../config/worldLayoutConfig.js';

/**
 * WorldConnections — visible roads, river strips and wooden bridges.
 * - Built once on startup (no per-frame updates).
 * - Uses simple flat planes + instanced posts.
 * - Collisions NOT added — roads are walkable terrain decoration only.
 */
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

  _buildRoads() {
    const roadMat = new THREE.MeshStandardMaterial({
      color: 0x8a5a2b, roughness: 0.95, metalness: 0.0,
    });

    for (const road of ROAD_LINKS) {
      const points = road.waypoints.map(w => new THREE.Vector3(w.x, 0, w.z));
      for (let i = 0; i < points.length - 1; i++) {
        const a = points[i], b = points[i + 1];
        const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
        const len = a.distanceTo(b);
        const angle = Math.atan2(b.x - a.x, b.z - a.z);

        const geo = new THREE.PlaneGeometry(road.width, len);
        const mesh = new THREE.Mesh(geo, roadMat);
        mesh.rotation.x = -Math.PI / 2;
        mesh.rotation.z = -angle;
        mesh.position.copy(mid);
        mesh.position.y = this.terrain.heightAt(mid.x, mid.z) + 0.05;
        mesh.receiveShadow = true;
        this.group.add(mesh);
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
        const a = river.points[i], b = river.points[i + 1];
        const mid = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
        const len = Math.hypot(b.x - a.x, b.z - a.z);
        const angle = Math.atan2(b.x - a.x, b.z - a.z);

        const geo = new THREE.PlaneGeometry(river.width, len);
        const mesh = new THREE.Mesh(geo, waterMat);
        mesh.rotation.x = -Math.PI / 2;
        mesh.rotation.z = -angle;
        mesh.position.set(mid.x, 0.15, mid.z);
        mesh.position.y = this.terrain.heightAt(mid.x, mid.z) + 0.1;
        this.group.add(mesh);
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

      // 4 posts (2 each side)
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.2, 6), postMat);
          post.position.set(sx * (b.width / 2 - 0.15), y + 0.6, sz * (b.length / 2 - 0.4));
          post.castShadow = true;
          group.add(post);
        }
      }

      // 2 rails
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