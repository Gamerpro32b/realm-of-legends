import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/**
 * PlayerSystem — camera-relative movement with simple circle collisions.
 * - Joystick direction is relative to camera facing.
 * - Player smoothly rotates to face the direction of motion.
 * - Collisions push the player out of tree/rock circles.
 */
export class PlayerSystem {
  constructor(game, terrainSystem, cameraSystem, collisionsSystem, options = {}) {
    this.game = game;
    this.terrain = terrainSystem;
    this.cameraSystem = cameraSystem;
    this.collisions = collisionsSystem;

    this.modelPath = options.modelPath ?? '/models/player.glb';

    this.walkSpeed   = options.walkSpeed   ?? 3;
    this.jogSpeed    = options.jogSpeed    ?? 5;
    this.sprintSpeed = options.sprintSpeed ?? 8;
    this.turnSpeed   = options.turnSpeed   ?? 10;

    this.playerRadius = options.playerRadius ?? 0.5;

    this.loader = new GLTFLoader();
    this.model = null;
    this.mixer = null;
    this.animations = [];
    this.actions = {};
    this.currentAction = null;
    this.currentActionName = '';

    this.position = new THREE.Vector3(0, 0, 0);
    this.rotationY = 0;

    this.input = { x: 0, y: 0, run: false };

    this._placeholder = null;
    this._loadModel();
  }

  async _loadModel() {
    try {
      const gltf = await this.loader.loadAsync(this.modelPath);
      this.model = gltf.scene;

      this.model.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
        }
      });

      this.game.scene.add(this.model);

      if (gltf.animations && gltf.animations.length > 0) {
        this.mixer = new THREE.AnimationMixer(this.model);
        this.animations = gltf.animations;
        this.animations.forEach((clip) => {
          this.actions[clip.name] = this.mixer.clipAction(clip);
        });
        console.log('[PlayerSystem] Animations:', this.animations.map(a => a.name));

        const idle = this._findAnimation('idle');
        if (idle) this._playAnimation(idle);
        else if (this.animations[0]) this._playAnimation(this.animations[0].name);
      }
    } catch (err) {
      console.error('[PlayerSystem] Failed to load model:', err);
      this._createPlaceholder();
    }
  }

  _findAnimation(keyword) {
    const lower = keyword.toLowerCase();
    const found = this.animations.find(a => a.name.toLowerCase().includes(lower));
    return found ? found.name : null;
  }

  _createPlaceholder() {
    const geo = new THREE.CapsuleGeometry(0.5, 1.5, 8, 16);
    const mat = new THREE.MeshStandardMaterial({ color: 0x8b5a2b });
    this._placeholder = new THREE.Mesh(geo, mat);
    this._placeholder.position.y = 1.5;
    this._placeholder.castShadow = true;
    this.game.scene.add(this._placeholder);
  }

  _playAnimation(name) {
    if (!this.actions[name] || this.currentActionName === name) return;
    if (this.currentAction) this.currentAction.fadeOut(0.15);
    this.actions[name].reset().fadeIn(0.15).play();
    this.currentAction = this.actions[name];
    this.currentActionName = name;
  }

  _chooseLocomotionAnimation(speedRatio) {
    if (speedRatio < 0.1) return this._findAnimation('idle');
    if (speedRatio < 0.45) return this._findAnimation('walk');
    if (speedRatio < 0.8) return this._findAnimation('jog');
    return this._findAnimation('sprint') || this._findAnimation('run') || this._findAnimation('jog');
  }

  update(delta) {
    const x = this.input.x;
    const y = this.input.y;
    const mag = Math.hypot(x, y);
    const isMoving = mag > 0.1;

    // Start from current position; we'll update x/z below
    let newX = this.position.x;
    let newZ = this.position.z;

    if (isMoving) {
      const nx = x / Math.max(mag, 1);
      const ny = y / Math.max(mag, 1);

      const yaw = this.cameraSystem ? this.cameraSystem.getYaw() : 0;
      const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
      const right   = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));

      const moveDir = new THREE.Vector3();
      moveDir.addScaledVector(forward, ny);
      moveDir.addScaledVector(right, nx);

      if (moveDir.lengthSq() > 0.0001) {
        moveDir.normalize();

        // Rotate player to face movement direction
        const targetAngle = Math.atan2(moveDir.x, moveDir.z);
        let diff = targetAngle - this.rotationY;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.rotationY += diff * Math.min(1, this.turnSpeed * delta);

        // Speed based on joystick push + run toggle
        let speed;
        if (mag < 0.5) speed = this.walkSpeed;
        else if (this.input.run) speed = this.sprintSpeed;
        else speed = this.jogSpeed;
        speed *= Math.min(1, mag);

        newX += moveDir.x * speed * delta;
        newZ += moveDir.z * speed * delta;
      }
    }

    // --- Apply collisions ---
    if (this.collisions) {
      const resolved = this.collisions.resolve(
        this.position.x, this.position.z,
        newX, newZ,
        this.playerRadius
      );
      newX = resolved.x;
      newZ = resolved.z;
    }

    this.position.x = newX;
    this.position.z = newZ;

    // Terrain snap
    this.position.y = this.terrain.heightAt(this.position.x, this.position.z);

    // Animation
    if (this.mixer) {
      const ratio = isMoving ? Math.min(1, mag * (this.input.run ? 1 : 0.7)) : 0;
      const animName = this._chooseLocomotionAnimation(ratio);
      if (animName) this._playAnimation(animName);
    }

    // Apply transform to model
    if (this.model) {
      this.model.position.copy(this.position);
      this.model.rotation.y = this.rotationY;
    } else if (this._placeholder) {
      this._placeholder.position.copy(this.position);
    }

    if (this.mixer) this.mixer.update(delta);
  }
}