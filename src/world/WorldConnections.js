import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { ROAD_LINKS, ZONE_CENTERS } from '../config/worldLayoutConfig.js';

export class WorldConnections {
  constructor(game, terrainSystem) {
    this.game = game;
    this.terrain = terrainSystem;
    this.group = new THREE.Group();
    this.game.scene.add(this.group);

    this._buildRoads();
    this._gateClones = [];

    // Loader with Meshopt + KTX2 support for gate.glb (uses basisu textures)
    this._loader = new GLTFLoader();
    this._loader.setMeshoptDecoder(MeshoptDecoder);
    const ktx2 = new KTX2Loader();
    ktx2.setTranscoderPath('/models/ktx2/');
    ktx2.detectSupport(game.renderer);
    this._loader.setKTX2Loader(ktx2);

    this._computeGatePositions();
    this._loadGateModel();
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

  _clampEndpoint(p, nearZoneId) {
    const c = ZONE_CENTERS[nearZoneId];
    if (!c) return p;
    const dx = p.x - c.x, dz = p.z - c.z;
    const d = Math.hypot(dx, dz);
    const half = c.radius - 4;
    if (d <= half) return p;
    return { x: c.x + dx / d * half, z: c.z + dz / d * half };
  }

  _buildRoads() {
    const roadMat = new THREE.MeshStandardMaterial({
      color: 0x8a5a2b, roughness: 0.95, metalness: 0.0,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    });
    for (const road of ROAD_LINKS) {
      for (let i = 0; i < road.waypoints.length - 1; i++) {
        const a = this._clampEndpoint(road.waypoints[i], road.from);
        const b = this._clampEndpoint(road.waypoints[i + 1], road.to);
        this._buildStrip(roadMat, a, b, road.width, 24);
      }
    }
  }

  _computeGatePositions() {
    const gatePositions = [];
    for (const road of ROAD_LINKS) {
      const a = ZONE_CENTERS[road.from];
      const b = ZONE_CENTERS[road.to];
      if (!a || !b) continue;
      const dx = b.x - a.x, dz = b.z - a.z;
      const len = Math.hypot(dx, dz) || 1;
      const nx = dx / len, nz = dz / len;
      const dist = 88;
      gatePositions.push({ x: a.x + nx * dist, z: a.z + nz * dist, rotationY: Math.atan2(nx, nz) });
      gatePositions.push({ x: b.x - nx * dist, z: b.z - nz * dist, rotationY: Math.atan2(-nx, -nz) });
    }
    this._gatePositions = gatePositions;
  }

  async _loadGateModel() {
    try {
      const gltf = await this._loader.loadAsync('/models/town/gate.glb');
      this._gateProto = gltf.scene;
      this._gateProto.traverse((o) => {
        if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; }
      });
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
    const cullSq = 40 * 40;
    for (const g of this._gateClones) {
      const dx = g.x - px, dz = g.z - pz;
      g.mesh.visible = (dx * dx + dz * dz) <= cullSq;
    }
  }
}