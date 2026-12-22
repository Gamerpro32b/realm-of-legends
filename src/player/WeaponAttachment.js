import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

// Verified from GLB inspection:
// - Weapon origin sits at the grip (y ≈ 0)
// - Blade/head extends along local +Y (pommel is at y ≈ -0.1)
// - So: no Y offset needed; just rotate so local +Y → character forward
// - Scale 100 because the Mixamo hand bone is in centimetres, weapon is in metres
const GRIP_CONFIG = {
  sword_long: { scale: 100, tilt: 0.3 },
  axe_battle: { scale: 100, tilt: 0.3 },
  hammer_war: { scale: 100, tilt: 0.3 },
  shield_round: { scale: 100, tilt: 0.0 }, // shield faces forward, handled separately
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
    
    this._tmpTarget = new THREE.Vector3();
    this._tmpAxis = new THREE.Vector3();
    this._tmpQA = new THREE.Quaternion();
    this._tmpQB = new THREE.Quaternion();
    
    this.data.onChange(() => this.refresh());
    this.refresh();
  }
  
  refresh() {
    this._sync(this.data.equipment.mainHand, 'main');
    this._sync(this.data.equipment.offHand, 'off');
  }
  
  _sync(equippedId, which) {
    const currentField = which === 'main' ? 'currentMainId' : 'currentOffId';
    if (equippedId === this[currentField]) { this._attachIfNeeded(which); return; }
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
        gltf.scene.traverse((o) => {
          if (o.isMesh) {
            o.castShadow = true;
            o.receiveShadow = false;
            o.frustumCulled = false;
          }
        });
        const cfg = GRIP_CONFIG[modelKey] || GRIP_CONFIG.sword_long;
        entry = { prototype: gltf.scene, config: cfg };
        this._cache.set(modelKey, entry);
      }
      
      const currentId = which === 'main' ? this.currentMainId : this.currentOffId;
      if (modelForWeapon(currentId) !== modelKey) return;
      
      const clone = entry.prototype.clone(true);
      clone.position.set(0, 0, 0);
      clone.scale.setScalar(entry.config.scale);
      
      if (which === 'main') this.mainMesh = clone;
      else this.offMesh = clone;
      
      this._attachIfNeeded(which);
      this._aim(which);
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
  
  /** Rotate weapon so its local +Y points forward (character facing) + small tilt. */
  _aim(which) {
    const mesh = which === 'main' ? this.mainMesh : this.offMesh;
    const bone = which === 'main' ? this.player.rightHand : this.player.leftHand;
    if (!mesh || !bone) return;
    
    const id = which === 'main' ? this.currentMainId : this.currentOffId;
    const modelKey = modelForWeapon(id);
    const cfg = GRIP_CONFIG[modelKey];
    if (!cfg) return;
    
    const p = this.player;
    const tilt = cfg.tilt ?? 0.3;
    
    // World target: character forward + slight upward tilt
    this._tmpTarget.set(
      Math.sin(p.rotationY),
      tilt,
      Math.cos(p.rotationY)
    ).normalize();
    
    // Weapon's local "blade" axis = +Y
    this._tmpAxis.set(0, 1, 0);
    
    // qa: rotate +Y → target
    this._tmpQA.setFromUnitVectors(this._tmpAxis, this._tmpTarget);
    
    // qb: inverse of hand bone world rotation, so we can set local quaternion
    bone.getWorldQuaternion(this._tmpQB).invert();
    
    // mesh local quaternion = (inverse bone world rotation) * (world-space aim)
    mesh.quaternion.copy(this._tmpQB.multiply(this._tmpQA));
  }
  
  update() {
    if (this.mainMesh && this.player.rightHand) {
      if (this.mainMesh.parent !== this.player.rightHand) this._attachIfNeeded('main');
      this._aim('main');
    }
    if (this.offMesh && this.player.leftHand) {
      if (this.offMesh.parent !== this.player.leftHand) this._attachIfNeeded('off');
      this._aim('off');
    }
  }
}