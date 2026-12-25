import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone as skeletonClone } from 'three/addons/utils/SkeletonUtils.js';
import { VILLAGER_DEFS } from '../data/villageNPCData.js';

/**
 * VillageNPCs — 4 ordinary walking villagers.
 * - Follow waypoint routes
 * - Obstacle-aware (use CollisionsSystem.resolve)
 * - Distance-based visibility (>60 m hidden)
 * - Markers (! / ?) ready for future quests
 */
export class VillageNPCs {
  constructor(game, terrainSystem, collisionsSystem) {
    this.game = game;
    this.terrain = terrainSystem;
    this.collisions = collisionsSystem;
    this.npcs = [];
    this._loaded = false;

    this._loader = new GLTFLoader();
    this._loader.setMeshoptDecoder(MeshoptDecoder);
    this._loadModel();
  }

  async _loadModel() {
    try {
      const gltf = await this._loader.loadAsync('/models/player_lite.glb');
      this._baseGltf = gltf;
      this._baseClips = gltf.animations || [];
      this._spawnAll();
      this._loaded = true;
    } catch (err) {
      console.warn('[VillageNPCs] load failed', err);
    }
  }

  _spawnAll() {
    const idleClip = (this._baseClips || []).find(c => c.name.toLowerCase() === 'idle') || this._baseClips[0];
    const walkClip = (this._baseClips || []).find(c => c.name.toLowerCase().includes('walk')) || idleClip;

    for (const def of VILLAGER_DEFS) {
      const y = this.terrain.heightAt(def.startX, def.startZ);
      const model = skeletonClone(this._baseGltf.scene);
      model.position.set(def.startX, y, def.startZ);

      const tint = new THREE.Color(def.color);
      model.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = false;
          o.receiveShadow = true;
          o.frustumCulled = true;
          if (o.material) {
            const mat = o.material.clone();
            if (mat.color) mat.color.multiply(tint);
            o.material = mat;
          }
        }
      });
      this.game.scene.add(model);

      let mixer = null;
      let idleAction = null, walkAction = null;
      if (this._baseClips.length > 0) {
        mixer = new THREE.AnimationMixer(model);
        if (idleClip) { idleAction = mixer.clipAction(idleClip); idleAction.play(); }
        if (walkClip && walkClip !== idleClip) { walkAction = mixer.clipAction(walkClip); walkAction.play(); walkAction.weight = 0; }
        mixer.update(0);
      }

      // Marker (hidden until quests)
      const marker = this._buildMarker();
      marker.position.set(0, 2.05, 0);
      model.add(marker);

      this.npcs.push({
        def, model, mixer,
        idleAction, walkAction,
        position: new THREE.Vector3(def.startX, y, def.startZ),
        rotationY: 0,
        wpIndex: 1,
        marker,
        _walkWeight: 0,
      });
    }
  }

  _buildMarker() {
    const cvs = document.createElement('canvas');
    cvs.width = 64; cvs.height = 64;
    const ctx = cvs.getContext('2d');
    const tex = new THREE.CanvasTexture(cvs);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: tex, transparent: true, depthTest: false,
    }));
    sprite.scale.set(0.7, 0.7, 1);
    sprite.visible = false;
    sprite._cvs = cvs;
    sprite._ctx = ctx;
    sprite._tex = tex;
    return sprite;
  }

  /** Show a marker above the NPC. type: '!' or '?' or null (hide) */
  setMarker(npcId, type) {
    const npc = this.npcs.find(n => n.def.id === npcId);
    if (!npc) return;
    if (!type) { npc.marker.visible = false; return; }
    const ctx = npc.marker._ctx;
    ctx.clearRect(0, 0, 64, 64);
    ctx.font = 'bold 52px Georgia';
    ctx.fillStyle = type === '!' ? '#e9c76a' : '#ffd966';
    ctx.strokeStyle = '#3a2b1c';
    ctx.lineWidth = 6;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeText(type, 32, 34);
    ctx.fillText(type, 32, 34);
    npc.marker._tex.needsUpdate = true;
    npc.marker.visible = true;
  }

  update(delta) {
    if (!this._loaded) return;
    const p = this.game.systems.find(s => s.__isPlayerSystem === true);
    if (!p) return;
    const px = p.position.x, pz = p.position.z;

    for (const n of this.npcs) {
      const dx = n.position.x - px;
      const dz = n.position.z - pz;
      const d2 = dx * dx + dz * dz;

      // Visibility culling
      n.model.visible = d2 < 60 * 60;
      if (!n.model.visible) continue;

      // Move toward waypoint (skip if far > 50 m)
      if (d2 < 50 * 50) {
        const wp = n.def.waypoints[n.wpIndex];
        const tx = wp.x - n.position.x;
        const tz = wp.z - n.position.z;
        const td = Math.hypot(tx, tz);
        if (td < 0.6) {
          n.wpIndex = (n.wpIndex + 1) % n.def.waypoints.length;
        } else {
          const targetAngle = Math.atan2(tx, tz);
          let diff = targetAngle - n.rotationY;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          n.rotationY += diff * Math.min(1, 4 * delta);

          let nx = n.position.x + Math.sin(n.rotationY) * n.def.speed * delta;
          let nz = n.position.z + Math.cos(n.rotationY) * n.def.speed * delta;

          if (this.collisions) {
            const resolved = this.collisions.resolve(n.position.x, n.position.z, nx, nz, 0.4);
            nx = resolved.x; nz = resolved.z;
          }
          n.position.x = nx;
          n.position.z = nz;
          n.position.y = this.terrain.heightAt(nx, nz);

          // Blend to walk
          n._walkWeight = Math.min(1, n._walkWeight + delta * 3);
        }
      } else {
        n._walkWeight = Math.max(0, n._walkWeight - delta * 3);
      }

      n.model.position.copy(n.position);
      n.model.rotation.y = n.rotationY;

      // Anim blend — idle vs walk
      if (n.idleAction && n.walkAction) {
        n.idleAction.weight = 1 - n._walkWeight;
        n.walkAction.weight = n._walkWeight;
      }

      if (n.mixer) n.mixer.update(delta);
    }
  }
}