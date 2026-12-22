import * as THREE from 'three';

/**
 * TrainingDummy — wooden post dummy near spawn for testing attacks.
 * HP 60, flashes red on hit, dies at 0, auto-resets after 3 seconds.
 */
export class TrainingDummy {
  constructor(game, terrainSystem, x, z) {
    this.game = game;
    this.terrain = terrainSystem;
    this.x = x;
    this.z = z;
    this.maxHp = 60;
    this.hp = 60;
    this.alive = true;
    this._flashTimer = 0;
    this._resetTimer = 0;
    this._build();
  }

  _build() {
    const baseY = this.terrain.heightAt(this.x, this.z);

    this.group = new THREE.Group();
    this.group.position.set(this.x, baseY, this.z);

    // Post
    const postGeo = new THREE.CylinderGeometry(0.14, 0.14, 1.6, 10);
    const postMat = new THREE.MeshStandardMaterial({ color: 0x6a4a2a, roughness: 0.9 });
    this.post = new THREE.Mesh(postGeo, postMat);
    this.post.position.y = 0.8;
    this.post.castShadow = true;
    this.post.receiveShadow = true;
    this.group.add(this.post);

    // Crossbar
    const barGeo = new THREE.BoxGeometry(1.2, 0.14, 0.14);
    this.bar = new THREE.Mesh(barGeo, postMat);
    this.bar.position.y = 1.25;
    this.bar.castShadow = true;
    this.group.add(this.bar);

    // Head
    const headGeo = new THREE.SphereGeometry(0.22, 12, 10);
    const headMat = new THREE.MeshStandardMaterial({ color: 0x8a6a3a, roughness: 0.8 });
    this.head = new THREE.Mesh(headGeo, headMat);
    this.head.position.y = 1.75;
    this.head.castShadow = true;
    this.group.add(this.head);

    // Base
    const baseGeo = new THREE.CylinderGeometry(0.4, 0.45, 0.15, 12);
    const baseMat = new THREE.MeshStandardMaterial({ color: 0x3a2b1c, roughness: 1.0 });
    const base = new THREE.Mesh(baseGeo, baseMat);
    base.position.y = 0.075;
    base.receiveShadow = true;
    this.group.add(base);

    this._baseColor = postMat.color.clone();

    this.game.scene.add(this.group);
  }

  get position() { return this.group.position; }

  takeDamage(amount) {
    if (!this.alive) return;
    this.hp = Math.max(0, this.hp - amount);
    this._flashTimer = 0.15;
    if (this.hp <= 0) {
      this.alive = false;
      this.group.visible = false;
      this._resetTimer = 3.0;
    }
  }

  update(delta) {
    if (this._flashTimer > 0) {
      this._flashTimer -= delta;
      const mat = this.post.material;
      if (this._flashTimer > 0) {
        mat.color.setHex(0xff4444);
      } else {
        mat.color.copy(this._baseColor);
      }
    }
    if (!this.alive && this._resetTimer > 0) {
      this._resetTimer -= delta;
      if (this._resetTimer <= 0) this.reset();
    }
  }

  reset() {
    this.hp = this.maxHp;
    this.alive = true;
    this.group.visible = true;
    this.post.material.color.copy(this._baseColor);
  }
}