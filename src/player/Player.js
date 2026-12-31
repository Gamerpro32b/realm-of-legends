import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

// Swim when the water is deeper than this (metres)
const SWIM_DEPTH = 0.9;
// How far below the water surface the model sits while swimming.
// Lower number = character floats higher.
const SWIM_SINK = 0.9;
// Dive / surface speed (metres per second)
const DIVE_SPEED = 2.0;

export class PlayerSystem {
  constructor(game, terrainSystem, cameraSystem, collisionsSystem, options = {}) {
    this.__isPlayerSystem = true;

    this.game = game;
    this.terrain = terrainSystem;
    this.cameraSystem = cameraSystem;
    this.collisions = collisionsSystem;
    this.playerData = options.playerData ?? null;

    this.modelPath = options.modelPath ?? '/models/player.glb';
    this.walkSpeed   = options.walkSpeed   ?? 3;
    this.jogSpeed    = options.jogSpeed    ?? 5;
    this.sprintSpeed = options.sprintSpeed ?? 8;
    this.swimSpeed   = options.swimSpeed   ?? 3.0;
    this.turnSpeed   = options.turnSpeed   ?? 10;
    this.playerRadius = options.playerRadius ?? 0.5;

    this.loader = new GLTFLoader();
    this.loader.setMeshoptDecoder(MeshoptDecoder);

    this.model = null;
    this.mixer = null;
    this.animations = [];
    this.actions = {};
    this.anim = { idle: null, walk: null, jog: null, sprint: null, swim: null };
    this.currentAction = null;
    this.currentActionName = '';

    this._oneShotName = null;
    this._oneShotTimer = 0;

    this.isInvulnerable = false;
    this._dodgeTimer = 0;
    this._dodgeDir = new THREE.Vector3();
    this._dodgeSpeed = 12;

    this.position = new THREE.Vector3(0, 0, 0);
    this.rotationY = 0;
    this.input = { x: 0, y: 0, run: false };

    this.rightHand = null;
    this.leftHand = null;

    this._forward = new THREE.Vector3();
    this._right = new THREE.Vector3();
    this._moveDir = new THREE.Vector3();
    this._placeholder = null;
    this._isSwimming = false;
    this._diveInput = 0;       // 1 = down, -1 = up, 0 = hold depth
    this._isDiving = false;   // read by MoodSystem
    this._diveDepth = 0;      // metres below the normal swim position
    this._createDiveButton();
    this._loadModel();
  }

  _createDiveButton() {
    const box = document.createElement('div');
    box.id = 'dive-buttons';
    Object.assign(box.style, {
      position: 'fixed', right: '170px', bottom: '24px', zIndex: '1050',
      display: 'none', flexDirection: 'column', gap: '10px',
    });

    // hold to move, let go to stay at that depth
    const makeArrow = (label, dir) => {
      const btn = document.createElement('button');
      btn.textContent = label;
      Object.assign(btn.style, {
        width: '56px', height: '56px', borderRadius: '50%',
        background: '#1d4a5c', border: '3px solid #ffe4b5', color: '#fff',
        fontSize: '22px', touchAction: 'none',
        userSelect: 'none', webkitUserSelect: 'none',
      });
      const stop = () => { if (this._diveInput === dir) this._diveInput = 0; };
      btn.addEventListener('pointerdown', (e) => { e.preventDefault(); this._diveInput = dir; });
      for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) btn.addEventListener(ev, stop);
      btn.addEventListener('contextmenu', (e) => e.preventDefault());
      box.appendChild(btn);
    };
    makeArrow('▲', -1);
    makeArrow('▼', 1);

    document.body.appendChild(box);
    this._diveBtn = box;
  }

  _stopDiving() {
    this._diveInput = 0;
    this._isDiving = false;
    this._diveDepth = 0;
  }

  async _loadModel() {
    try {
      const gltf = await this.loader.loadAsync(this.modelPath);
      this.model = gltf.scene;
      this.model.traverse((o) => {
        if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; }
        if (o.isBone) {
          const n = o.name.replace(':', '');
          if (n === 'mixamorigRightHand') this.rightHand = o;
          if (n === 'mixamorigLeftHand') this.leftHand = o;
        }
      });
      this.game.scene.add(this.model);
      console.log('[PlayerSystem] Model loaded:', this.modelPath, '| bones:', !!this.rightHand, !!this.leftHand, '| anims:', gltf.animations.length);

      if (gltf.animations && gltf.animations.length > 0) {
        this.mixer = new THREE.AnimationMixer(this.model);
        this.animations = gltf.animations;
        this.animations.forEach((clip) => { this.actions[clip.name] = this.mixer.clipAction(clip); });
        this.anim.idle   = this._findAnimation('idle')   || this.animations[0].name;
        this.anim.walk   = this._findAnimation('walk')   || this._findAnimation('walking');
        this.anim.jog    = this._findAnimation('jog')    || this._findAnimation('run');
        this.anim.sprint = this._findAnimation('sprint') || this._findAnimation('run');
        this.anim.swim   = this._findAnimation('swim')   || this._findAnimation('swimming');
        this._playAnimation(this.anim.idle);
      }
    } catch (err) {
      console.error('[PlayerSystem] Failed to load model:', this.modelPath, err);
      this._createPlaceholder();
    }
  }

  _findAnimation(keyword) {
    const lower = keyword.toLowerCase();
    const found = this.animations.find((a) => a.name.toLowerCase().includes(lower));
    return found ? found.name : null;
  }

  _createPlaceholder() {
    const geo = new THREE.CapsuleGeometry(0.5, 1.5, 8, 16);
    const mat = new THREE.MeshStandardMaterial({ color: 0x8b5a2b });
    this._placeholder = new THREE.Mesh(geo, mat);
    this._placeholder.castShadow = true;
    this.game.scene.add(this._placeholder);
  }

  _playAnimation(name) {
    if (!name || !this.actions[name] || this.currentActionName === name) return;
    if (this.currentAction) this.currentAction.fadeOut(0.15);
    this.actions[name].reset().fadeIn(0.15).play();
    this.currentAction = this.actions[name];
    this.currentActionName = name;
  }

  playOneShot(name, durationSec = 0.6) {
    if (!name || !this.actions[name]) {
      const found = this._findAnimation(name);
      if (!found) return false;
      name = found;
    }
    // no shield block pose while swimming
    if (this._isSwimming && /block/i.test(name)) return false;
    if (this.currentAction) this.currentAction.fadeOut(0.1);
    const action = this.actions[name];
    action.reset();
    action.setLoop(THREE.LoopOnce, 1);
    action.clampWhenFinished = true;
    action.fadeIn(0.08).play();
    this.currentAction = action;
    this.currentActionName = name;
    this._oneShotName = name;
    this._oneShotTimer = durationSec;
    return true;
  }

  playDeath() {
    const name = this._findAnimation('Death') || this._findAnimation('Die');
    if (name) {
      this.playOneShot(name, 3.0);
    } else {
      if (this.model) this.model.rotation.z = Math.PI / 2;
    }
  }

  resetAfterDeath() {
    this._stopDiving();
    this._isSwimming = false;
    this._diveBtn.style.display = 'none';
    if (this.playerData) {
      this.playerData.breath = this.playerData.maxBreath;
      this.playerData.isUnderwater = false;
    }
    if (this.model) this.model.rotation.z = 0;
    this._oneShotTimer = 0.01;
    if (this.anim.idle) this._playAnimation(this.anim.idle);
  }

  startDodge() {
    if (this._isSwimming) return false;
    const pd = this.playerData;
    if (pd && !pd.startDodge()) return false;

    const x = this.input.x, y = this.input.y;
    const mag = Math.hypot(x, y);
    if (mag > 0.1) {
      const nx = x / Math.max(mag, 1), ny = y / Math.max(mag, 1);
      const yaw = this.cameraSystem ? this.cameraSystem.getYaw() : 0;
      this._forward.set(-Math.sin(yaw), 0, -Math.cos(yaw));
      this._right.set(Math.cos(yaw), 0, -Math.sin(yaw));
      this._dodgeDir.set(0, 0, 0);
      this._dodgeDir.addScaledVector(this._forward, ny);
      this._dodgeDir.addScaledVector(this._right, nx);
      if (this._dodgeDir.lengthSq() > 0.0001) this._dodgeDir.normalize();
      else this._dodgeDir.set(Math.sin(this.rotationY), 0, Math.cos(this.rotationY));
    } else {
      this._dodgeDir.set(Math.sin(this.rotationY), 0, Math.cos(this.rotationY));
    }
    this.rotationY = Math.atan2(this._dodgeDir.x, this._dodgeDir.z);
    this._dodgeTimer = 0.4;
    this.isInvulnerable = true;
    this.playOneShot('Roll', 0.45);
    return true;
  }

  aimAt(targetPos) {
    const dx = targetPos.x - this.position.x;
    const dz = targetPos.z - this.position.z;
    const targetAngle = Math.atan2(dx, dz);
    let diff = targetAngle - this.rotationY;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) < Math.PI * 0.67) this.rotationY += diff * 0.85;
  }

  _chooseLocomotionAnimation(ratio) {
    const a = this.anim;
    if (this._isSwimming && a.swim) return a.swim;
    if (ratio < 0.1) return a.idle;
    if (ratio < 0.45) return a.walk || a.jog || a.idle;
    if (ratio < 0.8) return a.jog || a.walk || a.idle;
    return a.sprint || a.jog || a.walk || a.idle;
  }

  _checkSwimming(x, z, groundY) {
    if (!this.terrain || this.terrain.currentZoneId !== 'great_riverlands') return false;
    return this.terrain.waterLevelAt(x, z) - groundY > SWIM_DEPTH;
  }

  update(delta) {
    if (this.playerData && this.playerData.isDead) {
      if (this.mixer) this.mixer.update(delta);
      return;
    }

    const x = this.input.x, y = this.input.y;
    const mag = Math.hypot(x, y);
    const isMoving = mag > 0.1;

    let newX = this.position.x, newZ = this.position.z;
    let moveMode = isMoving ? 'walking' : 'standing';
    let isSprinting = false;
    // holding the shield plants your feet (no sliding)
    const blocking = !this._isSwimming && !!this.playerData?.isBlocking;
    if (blocking) moveMode = 'standing';

    if (this._oneShotTimer > 0) {
      this._oneShotTimer -= delta;
      if (this._oneShotTimer <= 0) this._oneShotName = null;
    }

    if (this._dodgeTimer > 0) {
      this._dodgeTimer -= delta;
      const step = this._dodgeSpeed * delta;
      newX += this._dodgeDir.x * step;
      newZ += this._dodgeDir.z * step;
      if (this._dodgeTimer <= 0) {
        this.isInvulnerable = false;
        if (this.playerData) this.playerData.endDodge();
      }
    } else if (isMoving && !blocking) {
      const nx = x / Math.max(mag, 1), ny = y / Math.max(mag, 1);
      const yaw = this.cameraSystem ? this.cameraSystem.getYaw() : 0;
      this._forward.set(-Math.sin(yaw), 0, -Math.cos(yaw));
      this._right.set(Math.cos(yaw), 0, -Math.sin(yaw));
      this._moveDir.set(0, 0, 0);
      this._moveDir.addScaledVector(this._forward, ny);
      this._moveDir.addScaledVector(this._right, nx);
      if (this._moveDir.lengthSq() > 0.0001) {
        this._moveDir.normalize();
        const targetAngle = Math.atan2(this._moveDir.x, this._moveDir.z);
        let diff = targetAngle - this.rotationY;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.rotationY += diff * Math.min(1, this.turnSpeed * delta);

        const pd = this.playerData;
        let speed;
        if (this._isSwimming) {
          speed = this.swimSpeed;
          moveMode = 'walking';
        } else if (mag < 0.5) {
          speed = this.walkSpeed;
          moveMode = 'walking';
        } else if (this.input.run && (!pd || pd.canSprint())) {
          speed = this.sprintSpeed;
          moveMode = 'sprinting';
          isSprinting = true;
        } else {
          speed = this.jogSpeed;
          moveMode = 'walking';
        }
        speed *= Math.min(1, mag);
        newX += this._moveDir.x * speed * delta;
        newZ += this._moveDir.z * speed * delta;
      }
    }

    if (this.collisions) {
      const resolved = this.collisions.resolve(
        this.position.x, this.position.z, newX, newZ, this.playerRadius
      );
      newX = resolved.x; newZ = resolved.z;
    }

    this.position.x = newX;
    this.position.z = newZ;
    const groundY = this.terrain.heightAt(newX, newZ);
    this._isSwimming = this._checkSwimming(newX, newZ, groundY);
    if (this._isSwimming) {
      const surfaceY = Math.max(groundY, this.terrain.waterLevelAt(newX, newZ) - SWIM_SINK);
      this._diveDepth += this._diveInput * DIVE_SPEED * delta;
      this._diveDepth = Math.max(0, Math.min(this._diveDepth, surfaceY - groundY));
      this._isDiving = this._diveDepth > 0.05;
      this.position.y = surfaceY - this._diveDepth;
    } else {
      this._stopDiving();
      this.position.y = groundY;
    }
    this._diveBtn.style.display = this._isSwimming ? 'flex' : 'none';
    if (this._isSwimming && this.playerData) this.playerData.isBlocking = false;
    // drop a block pose carried in from the shore
    if (this._isSwimming && /block/i.test(this._oneShotName || '')) {
      this._oneShotName = null;
      this._oneShotTimer = 0;
    }

    if (this.playerData) {
      this.playerData.tickStamina(delta, this._isSwimming ? 'standing' : (isSprinting ? 'sprinting' : moveMode));
      this.playerData.tickDodge(delta);
      this.playerData.hungerDecayMultiplier = isMoving ? 1.3 : 1.0;
      this.playerData.tickHunger(delta);
      this.playerData.tickBreath(delta, this._isDiving && this._diveDepth > 0.6);
      if (this.playerData.isDead) {   // drowned
        this._diveBtn.style.display = 'none';
        this.playDeath();
        window.__death?.show();
        return;
      }
    }

    if (this.mixer) {
      if (this._oneShotTimer <= 0) {
        const ratio = isMoving && !blocking ? Math.min(1, mag * (this.input.run ? 1 : 0.7)) : 0;
        this._playAnimation(this._chooseLocomotionAnimation(ratio));
      }
    }

    if (this.model) {
      this.model.position.copy(this.position);
      this.model.rotation.y = this.rotationY;
    } else if (this._placeholder) {
      this._placeholder.position.set(this.position.x, this.position.y + 1.25, this.position.z);
    }

    if (this.mixer) this.mixer.update(delta);
  }
}
