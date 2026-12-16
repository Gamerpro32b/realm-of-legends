import * as THREE from 'three';

/**
 * LightingSystem — controls all lights in the scene.
 * Must be added to the Game BEFORE SkySystem so the sun light exists
 * when the sky aligns itself to the same direction.
 */
export class LightingSystem {
  constructor(game) {
    this.game = game;

    // --- Ambient fill light (soft, no shadows) ---
    this.ambient = new THREE.AmbientLight(0xffe4b5, 0.45);
    game.scene.add(this.ambient);

    // --- Sun (directional light with shadows) ---
    this.sun = new THREE.DirectionalLight(0xfff2cc, 1.6);
    this.sun.position.set(12, 18, 8);
    this.sun.castShadow = true;

    // Shadow map settings — tuned for mobile performance.
    this.sun.shadow.mapSize.width = 1024;
    this.sun.shadow.mapSize.height = 1024;
    this.sun.shadow.camera.near = 1;
    this.sun.shadow.camera.far = 200;      // was 60 — must exceed sun distance (100)
    this.sun.shadow.camera.left = -25;
    this.sun.shadow.camera.right = 25;
    this.sun.shadow.camera.top = 25;
    this.sun.shadow.camera.bottom = -25;

    game.scene.add(this.sun);

    // --- Hemisphere light — sky blue from above, earth tone from below ---
    this.hemisphere = new THREE.HemisphereLight(0x9ecfff, 0x5a3a1e, 0.35);
    game.scene.add(this.hemisphere);
  }

  update(_delta, _elapsed) {
    // Reserved for day/night cycle in Phase E.
  }
}