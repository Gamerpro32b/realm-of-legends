import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

// For swords/axes/hammers we aim the weapon's local +Y up along the
// character's forward vector (with a small upward tilt). This keeps the
// weapon aligned with the hand no matter what rotation the skeleton bone has.
const GRIP_CONFIG = {
  sword_long: { position: [0, 2, 0], scale: 100, aimAxis: [0, 1, 0], tilt: 0.3 },
  axe_battle: { position: [0, 2, 0], scale: 100, aimAxis: [0, 1, 0], tilt: 0.3 },
  hammer_war: { position: [0, 2, 0], scale: 100, aimAxis: [0, 1, 0], tilt: 0.3 },
  shield_round: { position: [0, 0, 0], scale: 100, aimAxis: [0, 0, 1], tilt: 0.0 },
};

function modelForWeapon(id) {
  if (!id) return null;
  if (id.startsWith('sword_')) return 'sword_long';
  if (id.startsWith('axe_')) return 'axe_battle';
  if (id.startsWith('hammer_')) return 'hammer_war';
  if (id.startsWith('shield_')) return 'shield_round';
  return null;
}

export class WeaponAttachment {
  constructor(playerSystem, playerData) {
    this.player = playerSystem;
    this.data = playerData;
    
    this.loader = new GLTFLoader();
    this.loader.setMeshoptDecoder(MeshoptDecoder);
    
    this._cache = new Map();
    this.currentMainId = null;
    this.currentOffId = null;
    this.mainMesh = null;
    this.offMesh = null;
    this._loadingMain = false;
    this._loadingOff = false;
    
    // reusable temp vectors to avoid allocations every frame
    this._tmpTarget = new THREE.Vector3();
    this._tmpQA = new THREE.Quaternion();
    this._tmpQB = new THREE.Quaternion();
    this._tmpAxis = new THREE.Vector3();
    
    this.data.onChange(() => this.refresh());
    this.refresh();
  }
  
  refresh() {
    this._sync(this.data.equipment.mainHand, 'main');
    this._sync(this.data.equipment.offHand, 'off');
  }
  
  _sync(equippedId, which) {
    const currentField = which === 'main' ? 'currentMainId' : 'currentOffId';
    if (equippedId === this[currentField]) {
      this._attachIfNeeded(which);
      return;
    }
    this[currentField] = equippedId;
    this._removeMesh(which);
    if (equippedId) {
      const key = modelForWeapon(equippedId);
      if (key) this._loadAndAttach(key, which);
    }
  }
  
  async _loadAndAttach(modelKey, which) {
    const flag = which === 'main' ? '_loadingMain' : '_loadingOff';
    if (this[flag]) return;
    this[flag] = true;
    
    try {
      let entry = this._cache.get(modelKey);
      if (!entry) {
        const gltf = await this.loader.loadAsync(`/assets/weapons/models/${modelKey}.glb`);
        const config = GRIP_CONFIG[modelKey] || GRIP_CONFIG.sword_long;
        gltf.scene.traverse((o) => {
          if (o.isMesh) {
            o.castShadow = true;
            o.receiveShadow = false;
            o.frustumCulled = false;
          }
        });
        entry = { prototype: gltf.scene, config };
        this._cache.set(modelKey, entry);
      }
      
      const currentId = which === 'main' ? this.currentMainId : this.currentOffId;
      if (modelForWeapon(currentId) !== modelKey) return;
      
      const clone = entry.prototype.clone(true);
      const cfg = entry.config;
      clone.position.set(cfg.position[0], cfg.position[1], cfg.position[2]);
      clone.scale.setScalar(cfg.scale);
      
      if (which === 'main') this.mainMesh = clone;
      else this.offMesh = clone;
      
      this._attachIfNeeded(which);
      // Aim immediately once attached (also re-applied each frame in update)
      this._aim(this.mainMesh, 'main');
      console.log('[WeaponAttachment] Loaded', modelKey, 'for', which);
    } catch (err) {
      console.error('[WeaponAttachment] Failed to load', modelKey, err);
    } finally {
      this[flag] = false;
    }
  }
  
  _attachIfNeeded(which) {
    const mesh = which === 'main' ? this.mainMesh : this.offMesh;
    const bone = which === 'main' ? this.player.rightHand : this.player.leftHand;
    if (!mesh || !bone) return;
    if (mesh.parent === bone) return;
    
    if (mesh.parent) mesh.parent.remove(mesh);
    bone.add(mesh);
    console.log('[WeaponAttachment] Attached', which, 'to hand bone');
  }
  
  _removeMesh(which) {
    const mesh = which === 'main' ? this.mainMesh : this.offMesh;
    if (!mesh) return;
    if (mesh.parent) mesh.parent.remove(mesh);
    if (which === 'main') this.mainMesh = null;
    else this.offMesh = null;
  }
  
  /**
   * Align the weapon so its local aimAxis points along the player's forward
   * direction (with slight upward tilt). Equivalent to the console aim() helper.
   */
  _aim(mesh, which) {
    if (!mesh || !this.player.rightHand) return;
    const bone = which === 'main' ? this.player.rightHand : this.player.leftHand;
    if (!bone) return;
    
    const cfg = GRIP_CONFIG[which === 'main' ? modelForWeapon(this.currentMainId) : modelForWeapon(this.currentOffId)];
    if (!cfg) return;
    
    const tilt = cfg.tilt ?? 0.3;
    const ax = cfg.aimAxis ?? [0, 1, 0];
    
    // Target direction: player forward + slight upward tilt
    const p = this.player;
    this._tmpTarget.set(
      Math.sin(p.rotationY),
      tilt,
      Math.cos(p.rotationY)
    ).normalize();
    
    // Source axis (the local direction the weapon model extends along)
    this._tmpAxis.set(ax[0], ax[1], ax[2]).normalize();
    
    // qa = rotation that takes source axis → target direction
    this._tmpQA.setFromUnitVectors(this._tmpAxis, this._tmpTarget);
    
    // qb = inverse of hand bone's world rotation
    bone.getWorldQuaternion(this._tmpQB).invert();
    
    // mesh.quaternion = qb * qa  → weapon aligned with world target direction
    mesh.quaternion.copy(this._tmpQB.multiply(this._tmpQA));
  }
  
  update() {
    if (this.mainMesh && this.player.rightHand) {
      if (this.mainMesh.parent !== this.player.rightHand) this._attachIfNeeded('main');
      this._aim(this.mainMesh, 'main');
    }
    if (this.offMesh && this.player.leftHand) {
      if (this.offMesh.parent !== this.player.leftHand) this._attachIfNeeded('off');
      this._aim(this.offMesh, 'off');
    }
  }
}