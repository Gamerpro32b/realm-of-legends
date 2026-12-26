import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { ROAD_LINKS, ZONE_CENTERS } from '../config/worldLayoutConfig.js';

/**
 * WorldConnections
 * - Roads: terrain-hugging brown strips between zone centres.
 * - Gates: one wooden palisade gate at each road ENTRANCE to a zone.
 *   Loaded lazily — only visible/rendered when player is within 40 m.
 */
export class WorldConnections {
  constructor(game, terrainSystem) {
    this.game = game;
    this.terrain = terrainSystem;
    this.group = new THREE.Group();
    this.game.scene.add(this.group);

    this._buildRoads();

    // Gates are loaded async — placeholders (invisible) get filled when GLB loads
    this._gateProto = null;
    this._gateClones = [];
    this._loader = new GLTFLoader();
    this._loader.setMeshoptDecoder(MeshoptDecoder);
    this._loadGateModel();
    this._computeGatePositions();
  }

  // ---------- ROADS ----------
  _buildStrip(mat, a, b, width, segments = 24) {
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dz);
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

  // ---------- GATES ----------
  _computeGatePositions() {
    // One gate at each zone's entrance (first waypoint direction into that zone).
    // For each zone, find its road endpoints that touch it, place gate ~72 m from centre
    // toward that road (just inside the 190/2 = 95 m patch edge).
    const gatePositions = [];

    for (const [zoneId, center] of Object.entries(ZONE_CENTERS)) {
      for (const road of ROAD_LINKS) {
        let neighbour = null;
        if (road.from === zoneId) neighbour = road.to;
        else if (road.to === zoneId) neighbour = road.from;
        if (!neighbour) continue;

        const nCenter = ZONE_CENTERS[neighbour];
        const dx = nCenter.x - center.x;
        const dz = nCenter.z - center.z;
        const len = Math.hypot(dx, dz) || 1;
        const nx = dx / len, nz = dz / len;
        const dist = 75; // just inside the playable patch edge (95 - 20)
        gatePositions.push({
          x: center.x + nx * dist,
          z: center.z + nz * dist,
          rotationY: Math.atan2(nx, nz),
        });
      }
    }
    this._gatePositions = gatePositions;
  }

  async _loadGateModel() {
    try {
      const gltf = await this._loader.loadAsync('/models/town/gate.glb');
      this._gateProto = gltf.scene;
      this._gateProto.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
          o.frustumCulled = false;
        }
      });
      // Clone for each position and add to scene (hidden initially)
      for (const p of this._gatePositions) {
        const clone = this._gateProto.clone(true);
        clone.position.set(p.x, this.terrain.heightAt(p.x, p.z), p.z);
        clone.rotation.y = p.rotationY;
        clone.visible = false;
        this.group.add(clone);
        this._gateClones.push({ mesh: clone, x: p.x, z: p.z });
      }
      console.log('[WorldConnections] gates placed:', this._gateClones.length);
    } catch (err) {
      console.warn('[WorldConnections] gate load failed', err);
    }
  }

  update() {
    if (this._gateClones.length === 0) return;
    const player = this.game.systems.find(s => s.__isPlayerSystem === true);
    if (!player) return;
    const px = player.position.x, pz = player.position.z;
    const cullSq = 40 * 40; // 40 m visibility radius
    for (const g of this._gateClones) {
      const dx = g.x - px, dz = g.z - pz;
      g.mesh.visible = (dx * dx + dz * dz) <= cullSq;
    }
  }
}