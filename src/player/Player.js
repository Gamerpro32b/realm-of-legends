import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/**
 * PlayerSystem — loads the player character, moves him relative to the camera,
 * switches between idle/walk animations, and keeps him on the terrain.
 */
export class PlayerSystem {
  constructor(game, terrainSystem, options = {}) {
    this.game = game;
    this.terrain = terrainSystem;

    this.modelPath = options.modelPath ?? '/models/player.glb';
    this.moveSpeed = options.moveSpeed ?? 5;
    this.turnSpeed = options.turnSpeed ?? 10;

    this.loader = new GLTFLoader();
    this.model = null;
    this.mixer = null;
    this.animations = [];
    this.actions = {};
    this.currentAction = null;
    this.currentActionName = '';

    this.position = new THREE.Vector3(0, 0, 0);
    this.rotationY = 0;

    // Input from joystick (-1 to 1)
    this.input = { x: 0, y: 0 };

    // Camera reference (set by main.js so movement can be camera-relative)
    this.camera = game.camera;

    this._placeholder = null;
    this._debugTimer = null;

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

        const names = this.animations.map(a => a.name);
        console.log('[PlayerSystem] Animations:', names);
        this._showDebug('Animations: ' + names.join(', '));

        // Try to find an idle animation first
        const idleName = this._findAnimation('idle');
        if (idleName) {
          this._playAnimation(idleName);
        } else {
          const first = this.animations[0];
          if (first) this._playAnimation(first.name);
        }
      }

      console.log('[PlayerSystem] Model loaded:', this.modelPath);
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

  _showDebug(text) {
    let div = document.getElementById('debug-box');
    if (!div) {
      div = document.createElement('div');
      div.id = 'debug-box';
      Object.assign(div.style, {
        position: 'fixed',
        top: '10px',
        left: '10px',
        right: '10px',
        padding: '8px',
        background: 'rgba(0,0,0,0.8)',
        color: '#ffd966',
        fontFamily: 'monospace',
        fontSize: '11px',
        zIndex: '999',
        borderRadius: '6px',
        pointerEvents: 'none',
        whiteSpace: 'pre-wrap',
        wordBreak: 'break-word',
      });
      document.body.appendChild(div);
    }
    div.textContent = text;
    clearTimeout(this._debugTimer);
    this._debugTimer = setTimeout(() => div.remove(), 15000);
  }

  update(delta, elapsed) {
    const x = this.input.x;
    const y = this.input.y;
    const mag = Math.hypot(x, y);

    // Determine movement state for animation
    const isMoving = mag > 0.1;

    // Switch animations
    if (isMoving) {
      const walkName = this._findAnimation('walk') || this._findAnimation('run');
      if (walkName) this._playAnimation(walkName);
    } else {
      const idleName = this._findAnimation('idle');
      if (idleName) this._playAnimation(idleName);
    }

    if (isMoving) {
      const nx = x / Math.max(mag, 1);
      const ny = y / Math.max(mag, 1);

      // Camera-relative movement:
      // Get camera's forward direction projected onto the ground plane (XZ).
      const camForward = new THREE.Vector3();
      this.camera.getWorldDirection(camForward);
      camForward.y = 0;
      camForward.normalize();

      // Camera's right direction
      const camRight = new THREE.Vector3();
      camRight.crossVectors(camForward, new THREE.Vector3(0, 1, 0)).normalize();

      // The movement direction in world space: push up (ny+) = forward, push right (nx+) = right
      const moveDir = new THREE.Vector3();
      moveDir.addScaledVector(camForward, ny);
      moveDir.addScaledVector(camRight, nx);
      moveDir.normalize();

      // Turn player to face the movement direction
      const targetAngle = Math.atan2(moveDir.x, moveDir.z);
      let diff = targetAngle - this.rotationY;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.rotationY += diff * Math.min(1, this.turnSpeed * delta);

      // Move player
      const speed = this.moveSpeed;
      this.position.x += moveDir.x * speed * delta * mag;
      this.position.z += moveDir.z * speed * delta * mag;
    }

    // Snap to terrain
    this.position.y = this.terrain.heightAt(this.position.x, this.position.z);

    // Apply to model
    if (this.model) {
      this.model.position.copy(this.position);
      this.model.rotation.y = this.rotationY;
    } else if (this._placeholder) {
      this._placeholder.position.copy(this.position);
    }

    if (this.mixer) this.mixer.update(delta);
  }
}