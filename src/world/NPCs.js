import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone as skeletonClone } from 'three/addons/utils/SkeletonUtils.js';

/**
 * NPCSystem — one shopkeeper per shop, standing behind the counter, facing the door.
 * - Clones the player model once via SkeletonUtils.clone
 * - Tints material per NPC (shared geometry, cheap material)
 * - Idle animation
 * - Update cost control: mixer updates only when player is within 25 m
 * - HTML talk button (bottom-right) shows only when within 3 m (checked every 0.2s)
 */

const SHOP_DEFS = [
  { id: 'blacksmith', name: 'Keth',     color: 0x9b6b3f, lines: [
    "Ahh... so you have come to join the fight?",
    "Welcome, I am Keth, the town's blacksmith.",
    "Bring me iron and I'll forge you a blade."
  ]},
  { id: 'alchemist',  name: 'Amara',    color: 0x5a8a5a, lines: [
    "Herbs, roots, and rare dusts — I have them all.",
    "Careful with the glowing one, traveller."
  ]},
  { id: 'trader',     name: 'Tunde',    color: 0x8a6a3a, lines: [
    "Tools, rope, torches. Everything a traveller needs.",
    "What are you buying today?"
  ]},
  { id: 'food',       name: 'Ngozi',    color: 0xa0553a, lines: [
    "Fresh stew, hot bread, cool water.",
    "You look hungry, warrior."
  ]},
  { id: 'questhall',  name: 'Elder Ade', color: 0x6a6a8a, lines: [
    "The old roads are not safe anymore.",
    "There is a task for one with your courage."
  ]},
];

export class NPCSystem {
  constructor(game, terrainSystem, collisionsSystem, villageSystem) {
    this.game = game;
    this.terrain = terrainSystem;
    this.collisions = collisionsSystem;
    this.village = villageSystem;

    this.npcs = [];
    this._player = null;
    this._nearest = null;
    this._talkTimer = 0;
    this._talkCheckInterval = 0.2;
    this._playerPos = new THREE.Vector3();

    this._loader = new GLTFLoader();
    this._loader.setMeshoptDecoder(MeshoptDecoder);

    this._modelReady = false;
    this._pendingSpawns = [];

    this._buildTalkButton();
    this._loadBaseModel();
  }

  _buildTalkButton() {
    this.talkBtn = document.createElement('button');
    this.talkBtn.id = 'talk-button';
    this.talkBtn.innerHTML = '💬';
    Object.assign(this.talkBtn.style, {
      position: 'fixed',
      right: '20px',
      bottom: '170px',
      width: '64px',
      height: '64px',
      borderRadius: '50%',
      background: 'radial-gradient(circle at 30% 30%, #66d966, #2a8a2a)',
      border: '3px solid #ffe4b5',
      color: '#fff',
      fontSize: '28px',
      lineHeight: '58px',
      textAlign: 'center',
      cursor: 'pointer',
      zIndex: '1050',
      display: 'none',
      boxShadow: '0 0 12px rgba(0,0,0,0.6)',
      touchAction: 'manipulation',
    });
    this.talkBtn.addEventListener('click', () => {
      if (this._nearest) {
        // Step 2 will hook dialogue here.
        console.log('[NPCSystem] talk clicked:', this._nearest.def.name);
      }
    });
    document.body.appendChild(this.talkBtn);
  }

  _loadBaseModel() {
    this._loader.loadAsync('/models/player.glb').then((gltf) => {
      this._baseGltf = gltf;
      this._baseClips = gltf.animations || [];
      this._modelReady = true;
      this._spawnAll();
    }).catch((err) => {
      console.warn('[NPCSystem] player.glb load failed, NPCs skipped:', err);
    });
  }

  _spawnAll() {
    const shops = this.village?.buildings?.shops || [];
    for (const shop of shops) {
      const def = SHOP_DEFS.find((d) => d.id === shop.id);
      if (!def) continue;
      this._spawnNPC(def, shop);
    }
    this._modelReady = true;
  }

  _spawnNPC(def, shop) {
    const b = this.village?.buildings;
    if (!b) return;

    // Shop placement values come from BuildingSystem.addShop config.
    // We reconstruct the same local->world transform used by Buildings.js:
    // Shop position (x, z) and size (w, d) are stored on the shop mesh owner.
    // We read the shop's mesh position for x,z and derive R = atan2(-x, -z).
    const roofPos = shop.roof.position;
    const x = roofPos.x;
    const z = roofPos.z;
    const baseY = this.terrain.heightAt(x, z);
    const R = Math.atan2(-x, -z);
    const cos = Math.cos(R), sin = Math.sin(R);

    // Approx shop depth ~6m for each shop in current config.
    // The counter is at local z = -d/2 + 2.0; NPC stands behind it at local z = -d/2 + 1.0.
    const d = 6;
    const lx = 0;
    const lz = -d / 2 + 1.0;
    const wx = x + lx * cos + lz * sin;
    const wz = z - lx * sin + lz * cos;

    // Clone skeleton + meshes. Reuse geometry, clone materials for tinting.
    const model = skeletonClone(this._baseGltf.scene);
    model.position.set(wx, baseY, wz);
    model.rotation.y = R + Math.PI; // face the door (+Z local)

    const tint = new THREE.Color(def.color);
    model.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
        o.frustumCulled = false;
        if (o.material) {
          const mat = o.material.clone();
          if (mat.color) mat.color.multiply(tint);
          o.material = mat;
        }
      }
    });

    this.game.scene.add(model);

    // Idle animation
    let mixer = null;
    let idleAction = null;
    const idleClip = (this._baseClips || []).find(c => c.name.toLowerCase() === 'idle') || this._baseClips[0];
    if (idleClip) {
      mixer = new THREE.AnimationMixer(model);
      idleAction = mixer.clipAction(idleClip);
      idleAction.play();
    }

    // Small collision circle for the NPC body
    if (this.collisions) {
      this.collisions.addObstacle(wx, wz, 0.35, 'npc_' + def.id);
    }

    this.npcs.push({
      def,
      shop,
      model,
      mixer,
      idleAction,
      position: new THREE.Vector3(wx, baseY, wz),
      worldX: wx,
      worldZ: wz,
    });
  }

  update(delta) {
    if (!this._player) {
      this._player = this.game.systems.find(
        (s) => s.position && s.input && s.constructor.name === 'PlayerSystem'
      );
    }
    if (!this._player || this.npcs.length === 0) return;

    this._playerPos.copy(this._player.position);

    // Update animation mixers only when close (25 m) — cheap on mobile
    const updateSq = 25 * 25;
    for (const npc of this.npcs) {
      if (!npc.mixer) continue;
      const dx = npc.worldX - this._playerPos.x;
      const dz = npc.worldZ - this._playerPos.z;
      if (dx * dx + dz * dz <= updateSq) {
        npc.mixer.update(delta);
      }
    }

    // Talk button check every 0.2 s (not every frame)
    this._talkTimer += delta;
    if (this._talkTimer >= this._talkCheckInterval) {
      this._talkTimer = 0;
      this._checkNearest();
    }
  }

  _checkNearest() {
    const interactSq = 3 * 3;
    let nearest = null;
    let bestSq = Infinity;
    for (const npc of this.npcs) {
      const dx = npc.worldX - this._playerPos.x;
      const dz = npc.worldZ - this._playerPos.z;
      const d2 = dx * dx + dz * dz;
      if (d2 <= interactSq && d2 < bestSq) {
        bestSq = d2;
        nearest = npc;
      }
    }

    if (nearest !== this._nearest) {
      this._nearest = nearest;
      this.talkBtn.style.display = nearest ? 'block' : 'none';
    }
  }
}