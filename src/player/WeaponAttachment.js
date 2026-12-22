import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

/**
 * WeaponAttachment — loads real GLB weapon models and attaches them to the
 * player's right hand (mainHand) or left hand (offHand/shield) bones.
 * Loads only the currently equipped weapon; disposes previous model on swap.
 */

// Per-weapon grip config. Adjust after testing if a weapon looks off.
// position: [x, y, z] in hand-bone local space
// rotation: [x, y, z] in radians
// scale: uniform scalar
const GRIP_CONFIG = {
  sword_long:  { position: [0, 0.02, 0], rotation: [Math.PI / 2, 0, 0],       scale: 1.0 },
  axe_battle:  { position: [0, 0.02, 0], rotation: [Math.PI / 2, 0, 0],       scale: 1.0 },
  hammer_war:  { position: [0, 0.02, 0], rotation: [Math.PI / 2, 0, 0],       scale: 1.0 },
  shield_round:{ position: [0, 0, 0],    rotation: [0, Math.PI / 2, 0],       scale: 1.0 },
};

// Maps weapon ID prefix → GLB filename
function modelForWeapon(id) {
  if (!id) return null;
  if (id.startsWith('sword_'))  return 'sword_long';
  if (id.startsWith('axe_'))    return 'axe_battle';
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

    this._cache = new Map();     // modelKey → { group, config }
    this.currentMainId = null;
    this.currentOffId = null;
    this.mainMesh = null;
    this.offMesh = null;
    this._loadingMain = false;
    this._loadingOff = false;

    this.data.onChange(() => this.refresh());
    this.refresh();
  }

  refresh() {
    this._sync('mainHand', this.data.equipment.mainHand, 'main');
    this._sync('offHand',  this.data.equipment.offHand,  'off');
  }

  _sync(slot, equippedId, which) {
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

      // If the equip changed while loading, bail out
      const currentId = which === 'main' ? this.currentMainId : this.currentOffId;
      if (modelForWeapon(currentId) !== modelKey) return;

      const clone = entry.prototype.clone(true);
      const cfg = entry.config;
      clone.position.set(cfg.position[0], cfg.position[1], cfg.position[2]);
      clone.rotation.set(cfg.rotation[0], cfg.rotation[1], cfg.rotation[2]);
      clone.scale.setScalar(cfg.scale);

      if (which === 'main') this.mainMesh = clone;
      else this.offMesh = clone;

      this._attachIfNeeded(which);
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

  update() {
    if (this.mainMesh && this.player.rightHand && this.mainMesh.parent !== this.player.rightHand) {
      this._attachIfNeeded('main');
    }
    if (this.offMesh && this.player.leftHand && this.offMesh.parent !== this.player.leftHand) {
      this._attachIfNeeded('off');
    }
  }
}