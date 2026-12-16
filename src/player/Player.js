import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/**
 * PlayerSystem — action-RPG style movement.
 * - Joystick up/down: move forward/backward
 * - Joystick left/right: rotate player (turn in place or while moving)
 * - Camera follows behind and can be orbited by dragging on the right side.
 */
export class PlayerSystem {
  constructor(game, terrainSystem, cameraSystem, options = {}) {
    this.game = game;
    this.terrain = terrainSystem;
    this.cameraSystem = cameraSystem;
    
    this.modelPath = options.modelPath ?? '/models/player.glb';
    
    this.walkSpeed = options.walkSpeed ?? 3;
    this.jogSpeed = options.jogSpeed ?? 5;
    this.sprintSpeed = options.sprintSpeed ?? 8;
    this.turnSpeed = options.turnSpeed ?? 3; // radians per second when turning
    
    this.loader = new GLTFLoader();
    this.model = null;
    this.mixer = null;
    this.animations = [];
    this.actions = {};
    this.currentAction = null;
    this.currentActionName = '';
    
    this.position = new THREE.Vector3(0, 0, 0);
    this.rotationY = 0;
    
    // Joystick input: x = -1..1 (left/right = turn), y = -1..1 (up/down = forward/back)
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
    const x = this.input.x; // left/right turn
    const y = this.input.y; // forward/back
    
    // --- Turn ---
    // Deadzone so accidental tiny pushes don't turn him
    if (Math.abs(x) > 0.15) {
      this.rotationY -= x * this.turnSpeed * delta;
    }
    
    // --- Forward/backward movement ---
    let moving = false;
    if (Math.abs(y) > 0.15) {
      moving = true;
      
      // Choose speed based on how far the joystick is pushed
      const pushMag = Math.abs(y);
      let speed;
      if (pushMag < 0.5) speed = this.walkSpeed;
      else if (this.input.run) speed = this.sprintSpeed;
      else speed = this.jogSpeed;
      
      // Backward movement is slower
      if (y < 0) speed *= 0.6;
      
      const dirX = Math.sin(this.rotationY);
      const dirZ = Math.cos(this.rotationY);
      this.position.x += dirX * speed * delta * Math.sign(y) * pushMag;
      this.position.z += dirZ * speed * delta * Math.sign(y) * pushMag;
    }
    
    // --- Terrain snapping ---
    this.position.y = this.terrain.heightAt(this.position.x, this.position.z);
    
    // --- Animation ---
    if (this.mixer) {
      let ratio = 0;
      if (moving) {
        ratio = Math.abs(y) * (this.input.run ? 1 : 0.65);
        if (y < 0) ratio *= 0.6;
      }
      const animName = this._chooseLocomotionAnimation(ratio);
      if (animName) this._playAnimation(animName);
    }
    
    // --- Apply transform ---
    if (this.model) {
      this.model.position.copy(this.position);
      this.model.rotation.y = this.rotationY;
    } else if (this._placeholder) {
      this._placeholder.position.copy(this.position);
    }
    
    // --- Camera sync: camera always sits behind the player at their yaw ---
    if (this.cameraSystem) {
      this.cameraSystem.yaw = this.rotationY;
    }
    
    if (this.mixer) this.mixer.update(delta);
  }
}