import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

/**
 * Boar — first real enemy.
 * Uses the animundo wild_boar.glb which has built-in clips: idle, walk, run, eat, sleep.
 * Attack = short lunge animation (procedural — no dedicated clip in the file).
 */
export class Boar {
  constructor(game, terrainSystem, combatSystem, def, x, z) {
    this.game = game;
    this.terrain = terrainSystem;
    this.combat = combatSystem;
    this.def = def;
    
    this.spawnX = x;
    this.spawnZ = z;
    this.homeX = x;
    this.homeZ = z;
    
    this.hp = def.maxHp;
    this.alive = true;
    this.state = 'idle'; // idle | wander | chase | attack | dead
    this._attackCooldown = 0;
    this._wanderTimer = 2 + Math.random() * 3;
    this._attackTimer = 0;
    this._hitFlash = 0;
    this._deathTimer = 0;
    this._respawnTimer = 0;
    
    this.position = new THREE.Vector3(x, terrainSystem.heightAt(x, z), z);
    this.rotationY = Math.random() * Math.PI * 2;
    this.model = null;
    this.mixer = null;
    this.actions = {};
    this._currentAction = null;
    this._currentActionName = '';
    
    this._loader = new GLTFLoader();
    this._loader.setMeshoptDecoder(MeshoptDecoder);
    this._loadModel();
  }
  
  async _loadModel() {
    try {
      const gltf = await this._loader.loadAsync(this.def.model);
      this.model = gltf.scene;
      this.model.position.copy(this.position);
      this.model.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
          o.frustumCulled = false;
        }
      });
      this.game.scene.add(this.model);
      
      if (gltf.animations && gltf.animations.length > 0) {
        this.mixer = new THREE.AnimationMixer(this.model);
        gltf.animations.forEach((clip) => {
          this.actions[clip.name.toLowerCase()] = this.mixer.clipAction(clip);
        });
        this._play('idle');
      }
      console.log('[Boar] loaded', this.def.model, 'anims:', gltf.animations.map(a => a.name));
    } catch (err) {
      console.error('[Boar] failed to load', err);
    }
  }
  
  _play(name) {
    if (this._currentActionName === name) return;
    const a = this.actions[name] || this.actions['idle'];
    if (!a) return;
    if (this._currentAction) this._currentAction.fadeOut(0.2);
    a.reset().fadeIn(0.2).play();
    this._currentAction = a;
    this._currentActionName = name;
  }
  
  takeDamage(amount) {
    if (!this.alive) return;
    this.hp = Math.max(0, this.hp - amount);
    this._hitFlash = 0.15;
    if (this.hp <= 0) this._die();
  }
  
  _die() {
    this.alive = false;
    this.state = 'dead';
    this._deathTimer = 0.6;
    // Reward XP
    const pd = this.combat && this.combat.data;
    if (pd) pd.addXP(this.def.xpReward);
    // Sink and hide
    if (this.model) this.model.rotation.z = Math.PI / 2;
  }
  
  update(delta, playerPos) {
    if (!this.model) return;
    
    if (!this.alive) {
      this._deathTimer -= delta;
      if (this._deathTimer <= 0) {
        if (this.model.visible) {
          this.model.visible = false;
          this._respawnTimer = this.def.respawnSec;
        } else {
          this._respawnTimer -= delta;
          if (this._respawnTimer <= 0) this._respawn();
        }
      }
      if (this.mixer) this.mixer.update(delta);
      return;
    }
    
    if (this._attackCooldown > 0) this._attackCooldown -= delta;
    if (this._hitFlash > 0) this._hitFlash -= delta;
    
    const dx = playerPos.x - this.position.x;
    const dz = playerPos.z - this.position.z;
    const dist = Math.hypot(dx, dz);
    
    if (this.state === 'attack') {
      this._attackTimer -= delta;
      if (this._attackTimer <= 0) this.state = 'chase';
    } else if (dist < this.def.detectRange) {
      this.state = 'chase';
      this._wanderTimer = 0;
    } else if (this.state === 'chase') {
      this.state = 'idle';
      this._wanderTimer = 2 + Math.random() * 3;
    }
    
    switch (this.state) {
      case 'idle': {
        this._wanderTimer -= delta;
        if (this._wanderTimer <= 0) {
          this.state = 'wander';
          this._wanderTarget = new THREE.Vector3(
            this.homeX + (Math.random() - 0.5) * 8,
            0,
            this.homeZ + (Math.random() - 0.5) * 8
          );
          this._wanderTimer = 3 + Math.random() * 3;
        }
        this._play('idle');
        break;
      }
      case 'wander': {
        const tx = this._wanderTarget.x - this.position.x;
        const tz = this._wanderTarget.z - this.position.z;
        const td = Math.hypot(tx, tz);
        if (td < 0.5) { this.state = 'idle'; break; }
        this.rotationY = Math.atan2(tx, tz);
        this.position.x += Math.sin(this.rotationY) * this.def.moveSpeed * 0.5 * delta;
        this.position.z += Math.cos(this.rotationY) * this.def.moveSpeed * 0.5 * delta;
        this._play('walk');
        break;
      }
      case 'chase': {
        this.rotationY = Math.atan2(dx, dz);
        if (dist > this.def.attackRange) {
          this.position.x += Math.sin(this.rotationY) * this.def.moveSpeed * delta;
          this.position.z += Math.cos(this.rotationY) * this.def.moveSpeed * delta;
          this._play('run');
        } else if (this._attackCooldown <= 0) {
          this.state = 'attack';
          this._attackTimer = 0.35;
          this._attackCooldown = this.def.attackCooldown;
          // Deal damage to player
          const dmg = Math.round(this.def.damageMin + Math.random() * (this.def.damageMax - this.def.damageMin));
          if (this.combat) this.combat.enemyHitPlayer(dmg);
        }
        break;
      }
      case 'attack': {
        // lunge forward a little
        this.position.x += Math.sin(this.rotationY) * 1.6 * delta;
        this.position.z += Math.cos(this.rotationY) * 1.6 * delta;
        this._play('run');
        break;
      }
    }
    
    this.position.y = this.terrain.heightAt(this.position.x, this.position.z);
    this.model.position.copy(this.position);
    this.model.rotation.y = this.rotationY;
    
    if (this.mixer) this.mixer.update(delta);
  }
  
  _respawn() {
    this.hp = this.def.maxHp;
    this.alive = true;
    this.state = 'idle';
    this.position.set(this.spawnX, this.terrain.heightAt(this.spawnX, this.spawnZ), this.spawnZ);
    if (this.model) {
      this.model.visible = true;
      this.model.rotation.z = 0;
      this.model.position.copy(this.position);
    }
  }
  
  get position2D() { return this.position; }
}