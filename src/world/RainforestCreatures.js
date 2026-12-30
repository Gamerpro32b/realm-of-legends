import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { RAINFOREST_CREATURES, RAINFOREST_ENCOUNTER } from '../data/rainforestCreatures.js';
import { Boar } from './Boar.js';

export class RainforestCreatures {
  constructor(game, terrainSystem, collisionsSystem, combatSystem, audioManager) {
    this.game = game;
    this.terrain = terrainSystem;
    this.collisions = collisionsSystem;
    this.combat = combatSystem;
    this.audio = audioManager;

    this.group = new THREE.Group();
    this.group.visible = false;
    this.game.scene.add(this.group);

    this._loader = new GLTFLoader();
    this._loader.setMeshoptDecoder(MeshoptDecoder);
    const ktx2 = new KTX2Loader();
    ktx2.setTranscoderPath('/models/ktx2/');
    ktx2.detectSupport(game.renderer);
    this._loader.setKTX2Loader(ktx2);

    this.duikers = [];
    this.panthers = [];
    this.walkingTrees = [];
    this._built = false;
    this._player = null;

    this._load();
  }

  async _load() {
    try {
      const [duikerGltf, pantherGltf, walkingTreeGltf] = await Promise.all([
        this._loader.loadAsync(RAINFOREST_CREATURES.duiker.model),
        this._loader.loadAsync(RAINFOREST_CREATURES.panther.model),
        this._loader.loadAsync(RAINFOREST_CREATURES.walking_tree.model),
      ]);

      // Forest Duikers (non-hostile, flee, huntable)
      for (const s of RAINFOREST_CREATURES.duiker.spawns) {
        const d = new Duiker(this.game, this.terrain, this.combat, duikerGltf, RAINFOREST_CREATURES.duiker, s.x, s.z);
        d.audio = this.audio;
        this.duikers.push(d);
        if (this.combat && this.combat.enemies) this.combat.enemies.push(d);
      }

      // Black Panthers (hostile, uses Boar AI)
      for (const s of RAINFOREST_CREATURES.panther.spawns) {
        const p = new Boar(this.game, this.terrain, this.combat, RAINFOREST_CREATURES.panther, s.x, s.z);
        p.audio = this.audio;
        p.combat = this.combat;
        this.panthers.push(p);
        if (this.combat && this.combat.enemies) this.combat.enemies.push(p);
      }

      // Walking Tree (dormant until hit or quest trigger)
      for (const s of RAINFOREST_CREATURES.walking_tree.spawns) {
        const wt = new WalkingTree(this.game, this.terrain, this.combat, walkingTreeGltf, RAINFOREST_CREATURES.walking_tree, s.x, s.z);
        wt.audio = this.audio;
        wt.combat = this.combat;
        this.walkingTrees.push(wt);
        if (this.combat && this.combat.enemies) this.combat.enemies.push(wt);
      }

      this._built = true;
      this.setActive(this.group.visible);
      console.log('[RainforestCreatures] loaded: duikers=' + this.duikers.length + ', panthers=' + this.panthers.length + ', walkingTrees=' + this.walkingTrees.length);
    } catch (err) {
      console.warn('[RainforestCreatures] load failed', err);
    }
  }

  setActive(active) {
    this.group.visible = !!active;
    for (const d of this.duikers) d.setActive(active);
    for (const p of this.panthers) p.setActive(active);
    for (const wt of this.walkingTrees) wt.setActive(active);
  }

  update(delta) {
    if (!this.group.visible || !this._built) return;

    if (!this._player) {
      this._player = this.game.systems.find(s => s.__isPlayerSystem === true);
    }
    const pp = this._player ? this._player.position : null;
    if (!pp) return;

    for (const d of this.duikers) d.update(delta, pp);

    // Only update panthers within ~40 m to protect FPS
    for (const p of this.panthers) {
      const dx = p.position.x - pp.x, dz = p.position.z - pp.z;
      const d2 = dx * dx + dz * dz;
      if (d2 > 40 * 40 && p.state === 'idle') {
        if (p.model) p.model.visible = false;
        continue;
      }
      p.update(delta, pp);
    }

    for (const wt of this.walkingTrees) {
      const awake = !!RAINFOREST_ENCOUNTER.walkingTreeAwake;
      wt.setAwake(awake);
      wt.update(delta, pp);
    }
  }
}

/** Forest Duiker — harmless, wanders/looks around, flees, can be hunted */
class Duiker {
  constructor(game, terrain, combat, gltf, def, x, z) {
    this.game = game;
    this.terrain = terrain;
    this.combat = combat;
    this.def = def;
    this.audio = null;

    this.spawnX = x; this.spawnZ = z;
    this.homeX = x; this.homeZ = z;
    this.position = new THREE.Vector3(x, terrain.heightAt(x, z), z);
    this.rotationY = Math.random() * Math.PI * 2;

    this.hp = def.maxHp;
    this.alive = true;
    this.state = 'idle';
    this._timer = 2 + Math.random() * 3;
    this._wanderTarget = null;
    this._active = true;
    this._fleeCooldown = 0;
    this._deathTimer = 0;
    this._respawnTimer = 0;
    this._rewarded = false;
    this._hitFlash = 0;
    this._materials = [];

    this.model = cloneSkinned(gltf.scene);
    this.model.position.copy(this.position);
    this.model.scale.setScalar(def.scale ?? 1.0);
    this.model.traverse(o => {
      if (o.isMesh) {
        o.castShadow = false;
        o.receiveShadow = true;
        o.frustumCulled = false;
        if (o.material) {
          o.material = o.material.clone();
          this._materials.push(o.material);
        }
      }
    });
    this.game.scene.add(this.model);

    this.mixer = new THREE.AnimationMixer(this.model);
    this.actions = {};
    for (const clip of gltf.animations || []) {
      this.actions[clip.name.toLowerCase()] = this.mixer.clipAction(clip);
    }
    this._current = null;
    this._play('idle');
  }

  _play(name) {
    const act = this.actions[name] || this.actions['idle'] || Object.values(this.actions)[0];
    if (!act || act === this._current) return;
    if (this._current) this._current.fadeOut(0.2);
    act.reset().fadeIn(0.2).play();
    this._current = act;
  }

  takeDamage(amount) {
    if (!this.alive || !this._active) return;
    this.hp = Math.max(0, this.hp - amount);
    this._hitFlash = 0.15;
    if (this.audio) this.audio.playSfx('armorHit');
    if (this.combat && this.combat._setTarget) this.combat._setTarget(this);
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
        const drops = [this.def.drops[0].id];
        for (const id of drops) pd.inventory.push(id);
        pd._emit();
        if (this.combat) this.combat._showHint(`+${this.def.xpReward} XP · 1 drop`, '#8adf8a');
      }
    }
  }

  setActive(on) {
    this._active = !!on;
    if (this.model) this.model.visible = this._active && this.alive;
  }

  update(delta, pp) {
    if (!this._active || !this.model) return;

    const dx = this.position.x - pp.x;
    const dz = this.position.z - pp.z;
    const distSq = dx * dx + dz * dz;

    if (distSq > 45 * 45 && this.alive && this.state !== 'dead') {
      this.model.visible = false;
      return;
    }
    if (this.alive) this.model.visible = true;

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

    if (this._fleeCooldown > 0) this._fleeCooldown -= delta;

    if (distSq < this.def.detectRange * this.def.detectRange && this.state !== 'flee') {
      this.state = 'flee';
      this._fleeCooldown = 2.5;
      this._fleeTarget = new THREE.Vector3(
        this.position.x + (this.position.x - pp.x) * 2,
        0,
        this.position.z + (this.position.z - pp.z) * 2
      );
      this._play('run');
    }

    if (this.state === 'flee') {
      const tx = this._fleeTarget.x - this.position.x;
      const tz = this._fleeTarget.z - this.position.z;
      const td = Math.hypot(tx, tz);
      if (td < 0.6 || this._fleeCooldown <= 0) {
        this.state = 'idle';
        this._timer = 2 + Math.random() * 3;
        this._play('idle');
      } else {
        const speed = this.def.fleeSpeed ?? 5.4;
        this.rotationY = Math.atan2(tx, tz);
        this.position.x += Math.sin(this.rotationY) * speed * delta;
        this.position.z += Math.cos(this.rotationY) * speed * delta;
        this._play('run');
      }
    } else if (this.state === 'idle') {
      this._timer -= delta;
      if (this._timer <= 0) {
        this.state = 'wander';
        this._wanderTarget = new THREE.Vector3(
          this.homeX + (Math.random() - 0.5) * 10,
          0,
          this.homeZ + (Math.random() - 0.5) * 10
        );
        this._timer = 3 + Math.random() * 3;
      }
      const r = Math.random();
      if (r < 0.02) this._play('lookaround');
      else if (r < 0.04) this._play('idle');
    } else if (this.state === 'wander') {
      const tx = this._wanderTarget.x - this.position.x;
      const tz = this._wanderTarget.z - this.position.z;
      const td = Math.hypot(tx, tz);
      if (td < 0.5 || this._timer <= 0) {
        this.state = 'idle';
        this._timer = 2 + Math.random() * 3;
        this._play('idle');
      } else {
        const speed = this.def.moveSpeed ?? 2.8;
        this.rotationY = Math.atan2(tx, tz);
        this.position.x += Math.sin(this.rotationY) * speed * delta;
        this.position.z += Math.cos(this.rotationY) * speed * delta;
        this._play('walk');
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
    this.position.set(this.spawnX, this.terrain.heightAt(this.spawnX, this.spawnZ), this.spawnZ);
    if (this.model) {
      this.model.visible = this._active;
      this.model.rotation.z = 0;
      this.model.position.copy(this.position);
    }
  }
}

/** Walking Tree — dormant until RAINFOREST_ENCOUNTER.walkingTreeAwake or first hit */
class WalkingTree extends Boar {
  constructor(game, terrainSystem, combatSystem, gltf, def, x, z) {
    super(game, terrainSystem, combatSystem, def, x, z);
    this._awake = false;
  }

  takeDamage(amount) {
    RAINFOREST_ENCOUNTER.walkingTreeAwake = true;
    this.setAwake(true);
    super.takeDamage(amount);
  }

  setAwake(awake) {
    if (this._awake === awake) return;
    this._awake = !!awake;
    if (!this._awake) {
      this.state = 'idle';
      if (this.model) {
        this.model.visible = this._active;
        this.model.rotation.set(0, this.rotationY, 0);
      }
    }
  }

  update(delta, playerPos) {
    if (!this._awake) {
      if (this.model) this.model.visible = this._active;
      return;
    }
    super.update(delta, playerPos);
  }
}