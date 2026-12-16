import * as THREE from 'three';

/**
 * LightingSystem — controls all lights in the scene.
 * For now: ambient fill + a warm directional "sun" with shadows.
 * Later: will hook into the day/night cycle.
 */
export class LightingSystem {
  constructor(game) {
    this.game = game;

    // --- Ambient fill light (soft, no shadows) ---
    // Warm gold tone, low intensity — keeps shadows readable on mobile.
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
    this.sun.shadow.camera.far = 60;
    this.sun.shadow.camera.left = -25;
    this.sun.shadow.camera.right = 25;
    this.sun.shadow.camera.top = 25;
    this.sun.shadow.camera.bottom = -25;

    game.scene.add(this.sun);

    // --- Hemisphere light — sky blue from above, earth tone from below ---
    // Gives the whole scene a subtle natural color gradient.
    this.hemisphere = new THREE.HemisphereLight(0x9ecfff, 0x5a3a1e, 0.35);
    game.scene.add(this.hemisphere);
  }

  /**
   * Called every frame by the Game loop.
   * For now: does nothing — lights are static.
   * Later: the sun will move for the day/night cycle.
   */
  update(_delta, _elapsed) {
    // Reserved for day/night cycle in Phase E.
  }
}