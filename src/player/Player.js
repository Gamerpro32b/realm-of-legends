import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/**
 * PlayerSystem — loads the player character, moves him with input from
 * the virtual joystick, keeps him on the terrain, and updates animations.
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
    
    this.input = { x: 0, y: 0 };
    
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
        
        // Try to find an idle animation first
        const idleName = this._findAnimation('idle');
        if (idleName) {
          this._playAnimation(idleName);
        } else {
          // Otherwise play the first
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
    return this.animations.find(a => a.name.toLowerCase().includes(lower))?.name;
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
  
  update(delta, elapsed) {
    const x = this.input.x;
    const y = this.input.y;
    const mag = Math.hypot(x, y);
    
    if (mag > 0.1) {
      // Direction the joystick is pushing (joystick y+ = up on screen = forward)
      const nx = x / Math.max(mag, 1);
      const ny = y / Math.max(mag, 1);
      
      // The desired facing angle — using atan2(sin, cos) convention:
      // Model forward is +Z. Joystick y+ should map to +Z direction.
      const targetAngle = Math.atan2(nx, ny);
      
      // Smoothly rotate toward target
      let diff = targetAngle - this.rotationY;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.rotationY += diff * Math.min(1, this.turnSpeed * delta);
      
      // Move forward in facing direction
      const speed = this.moveSpeed;
      const fx = Math.sin(this.rotationY);
      const fz = Math.cos(this.rotationY);
      this.position.x += fx * speed * delta * mag;
      this.position.z += fz * speed * delta * mag;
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