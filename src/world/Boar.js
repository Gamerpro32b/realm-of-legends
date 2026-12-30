import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { rollDrops } from '../data/dropSystem.js';

export class Boar {
  constructor(game, terrainSystem, combatSystem, def, x, z) {
    this.game = game;
    this.terrain = terrainSystem;
    this.combat = combatSystem;
    this.def = def;
    this.audio = null;

    this.spawnX = x; this.spawnZ = z;
    this.homeX = x; this.homeZ = z;

    this.hp = def.maxHp;
    this.alive = true;
    this.state = 'idle';
    this._attackCooldown = 0;
    this._wanderTimer = 2 + Math.random() * 3;
    this._attackTimer = 0;
    this._pendingHit = false;
    this._deathTimer = 0;
    this._respawnTimer = 0;
    this._rewarded = false;
    this._alertTimer = 0;
    this._hitFlash = 0;
    this._cullDistanceSq = 45 * 45;
    this._active = true;

    this.position = new THREE.Vector3(x, terrainSystem.heightAt(x, z), z);
    this.rotationY = Math.random() * Math.PI * 2;
    this.model = null;
    this.mixer = null;
    this.actions = {};
    this._currentAction = null;
    this._currentActionName = '';
    this._materials = [];

    this._loader = new GLTFLoader();
    this._loader.setMeshoptDecoder(MeshoptDecoder);
    this._loadModel();
  }

  async _loadModel() {
    try {
      const gltf = await this._loader.loadAsync(this.def.model);
      this.model = gltf.scene;
      this.model.position.copy(this.position);

      const baseScale = this.def.scale ?? 1.0;
      this.model.scale.setScalar(baseScale);

      this.model.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
          if (o.material) {
            o.material = o.material.clone();
            this._materials.push(o.material);
          }
        }
      });

      if (this.def.yOffset) {
        for (const c of this.model.children) c.position.y += this.def.yOffset;
      }

      this.model.visible = this._active && this.alive;
      this.game.scene.add(this.model);

      if (gltf.animations && gltf.animations.length > 0) {
        this.mixer = new THREE.AnimationMixer(this.model);
        gltf.animations.forEach((clip) => {
          const key = clip.name.toLowerCase();
          this.actions[key] = this.mixer.clipAction(clip);
          if (key.includes('|')) {
            const suffix = key.split('|').pop();
            if (suffix) this.actions[suffix] = this.actions[key];
          }
        });
        this._play('idle');
      }
    } catch (err) { console.error('[Enemy] failed to load', this.def.id, err); }
  }

  _resolveAction(aliases) {
    for (const a of aliases) {
      if (this.actions[a]) return this.actions[a];
    }
    return null;
  }

  _play(role) {
    if (this._currentActionName === role) return;
    const map = {
      idle:   ['idle', 'snake_idle', 'idle.001'],
      walk:   ['walk', 'snake_walk', 'walk.001', 'move'],
      run:    ['run', 'snake_walk', 'walk', 'move'],
      attack: ['attack', 'snake_attack', 'bite', 'roar'],
    };
    const a = this._resolveAction(map[role] || [role]) || this.actions['idle'] || Object.values(this.actions)[0];
    if (!a) return;
    if (this._currentAction) this._currentAction.fadeOut(0.2);
    a.reset().fadeIn(0.2).play();
    this._currentAction = a;
    this._currentActionName = role;
  }

  takeDamage(amount) {
    if (!this.alive || !this._active) return;
    this.hp = Math.max(0, this.hp - amount);
    this._hitFlash = 0.15;
    if (this.audio) this.audio.playSfx('armorHit');
    if (this.state === 'idle' || this.state === 'wander') { this.state = 'alert'; this._alertTimer = 0.35; }
    if (this.hp <= 0) this._die();
  }

  _die() {
    if (!this.alive) return;
    this.alive = false;
    this.state = 'dead';
    this._deathTimer = 0.8;
    if (this.model) this.model.rotation.z = Math.PI / 2;
    if (this.audio) this.audio.playSfx('bodyFall');
    if (!this._rewarded) {
      this._rewarded = true;
      const pd = this.combat && this.combat.data;
      if (pd) {
        pd.addXP(this.def.xpReward);
        let drops;
        if (this.def.singleDrop) {
          drops = this.def.drops && this.def.drops.length > 0 ? [this.def.drops[0].id] : [];
        } else {
          drops = rollDrops(this.def.drops, 2);
        }
        for (const id of drops) pd.inventory.push(id);
        pd._emit();
        if (this.combat) this.combat._showHint(`+${this.def.xpReward} XP · ${drops.length} drop${drops.length > 1 ? 's' : ''}`, '#8adf8a');
      }
    }
  }

  setActive(active) {
    this._active = !!active;
    if (this.model) this.model.visible = this._active && this.alive;
  }

  update(delta, playerPos) {
    if (!this.model) return;
    if (!this._active) { if (this.model.visible) this.model.visible = false; return; }

    const dx = playerPos.x - this.position.x;
    const dz = playerPos.z - this.position.z;
    const distSq = dx * dx + dz * dz;

    if (distSq > this._cullDistanceSq && this.alive && this.state !== 'dead') {
      if (this.model.visible) this.model.visible = false;
      return;
    }
    if (!this.model.visible && this.alive) this.model.visible = true;

    if (this._hitFlash > 0) {
      this._hitFlash -= delta;
      const flash = this._hitFlash > 0 ? 0.7 : 0;
      for (const m of this._materials) if (m.emissive) m.emissive.setRGB(flash, 0, 0);
    }

    if (!this.alive) {
      if (this._deathTimer > 0) {
        this._deathTimer -= delta;
        if (this._deathTimer <= 0) { this.model.visible = false; this._respawnTimer = this.def.respawnSec; }
      } else {
        this._respawnTimer -= delta;
        if (this._respawnTimer <= 0) this._respawn();
      }
      if (this.mixer) this.mixer.update(delta);
      return;
    }

    if (this._attackCooldown > 0) this._attackCooldown -= delta;
    const dist = Math.sqrt(distSq);
    const distFromHome = Math.hypot(this.position.x - this.homeX, this.position.z - this.homeZ);

    switch (this.state) {
      case 'idle': {
        this._wanderTimer -= delta;
        if (dist < this.def.detectRange) { this.state = 'alert'; this._alertTimer = 0.35; break; }
        if (!this.def.stationary && this._wanderTimer <= 0) {
          this.state = 'wander';
          this._wanderTarget = new THREE.Vector3(this.homeX + (Math.random() - 0.5) * 8, 0, this.homeZ + (Math.random() - 0.5) * 8);
          this._wanderTimer = 3 + Math.random() * 3;
        }
        this._play('idle');
        break;
      }
      case 'alert': {
        this._alertTimer -= delta;
        if (dx !== 0 || dz !== 0) this.rotationY = Math.atan2(dx, dz);
        this._play('idle');
        if (this._alertTimer <= 0) this.state = 'chase';
        break;
      }
      case 'wander': {
        const tx = this._wanderTarget.x - this.position.x;
        const tz = this._wanderTarget.z - this.position.z;
        const td = Math.hypot(tx, tz);
        if (td < 0.5) { this.state = 'idle'; break; }
        if (dist < this.def.detectRange) { this.state = 'alert'; this._alertTimer = 0.35; break; }
        this.rotationY = Math.atan2(tx, tz);
        this.position.x += Math.sin(this.rotationY) * this.def.moveSpeed * 0.5 * delta;
        this.position.z += Math.cos(this.rotationY) * this.def.moveSpeed * 0.5 * delta;
        this._play('walk');
        break;
      }
      case 'chase': {
        if (dist > this.def.maxChase || distFromHome > this.def.maxChase) { this.state = 'return'; break; }
        this.rotationY = Math.atan2(dx, dz);
        if (dist > this.def.attackRange) {
          this.position.x += Math.sin(this.rotationY) * this.def.moveSpeed * delta;
          this.position.z += Math.cos(this.rotationY) * this.def.moveSpeed * delta;
          this._play('run');
        } else if (this._attackCooldown <= 0) {
          this.state = 'attack';
          this._attackTimer = this.def.attackWindup;
          this._pendingHit = true;
          this._attackCooldown = this.def.attackCooldown;
          this._play('attack');
        }
        break;
      }
      case 'attack': {
        this._attackTimer -= delta;
        if (this._attackTimer <= 0 && this._pendingHit) {
          this._pendingHit = false;
          if (dist <= this.def.attackRange + 0.6) {
            const base = this.def.damageMin + Math.random() * (this.def.damageMax - this.def.damageMin);
            const dmg = Math.round(this.def.pounceDamage && Math.random() < 0.35 ? this.def.pounceDamage : base);
            if (this.combat) {
              this.combat.enemyHitPlayer(dmg);
              if (this.def.poison && this.combat.applyPoison) {
                this.combat.applyPoison(this.def.poison);
              }
            }
          }
          this._attackTimer = 0.25;
        } else if (this._attackTimer <= 0) this.state = 'chase';
        break;
      }
      case 'return': {
        const hx = this.homeX - this.position.x;
        const hz = this.homeZ - this.position.z;
        const hd = Math.hypot(hx, hz);
        if (hd < 1.5) { this.state = 'idle'; this.hp = Math.min(this.def.maxHp, this.hp + 10); break; }
        this.rotationY = Math.atan2(hx, hz);
        this.position.x += Math.sin(this.rotationY) * this.def.moveSpeed * 0.6 * delta;
        this.position.z += Math.cos(this.rotationY) * this.def.moveSpeed * 0.6 * delta;
        this._play('walk');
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
    this._rewarded = false;
    this._attackCooldown = 0;
    this.position.set(this.spawnX, this.terrain.heightAt(this.spawnX, this.spawnZ), this.spawnZ);
    if (this.model) {
      this.model.visible = this._active;
      this.model.rotation.z = 0;
      this.model.position.copy(this.position);
    }
  }
}