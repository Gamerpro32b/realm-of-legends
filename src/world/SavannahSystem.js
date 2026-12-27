/**
 * SavannahSystem — reset to empty ground.
 * Only terrain + zone textures render in Golden Savannah now.
 * Props will be re-added one at a time.
 */
import * as THREE from 'three';

export class SavannahSystem {
  constructor(game, terrainSystem, collisionsSystem) {
    this.game = game;
    this.terrain = terrainSystem;
    this.collisions = collisionsSystem;
    this.group = new THREE.Group();
    this.group.visible = false;
  }
  setActive() {}
  update() {}
}