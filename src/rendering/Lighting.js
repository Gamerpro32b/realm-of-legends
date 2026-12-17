import * as THREE from 'three';

/**
 * LightingSystem — sun + moon + ambient lights.
 * Optimized shadow settings: 512 map, 15-unit frustum (was 1024, 25).
 */
export class LightingSystem {
  constructor(game, skySystem, options = {}) {
    this.game = game;
    this.sky = skySystem;

    // Ambient
    this.ambient = new THREE.AmbientLight(0xffe4b5, 0.25);
    game.scene.add(this.ambient);

    // Hemisphere
    this.hemisphere = new THREE.HemisphereLight(0x9ecfff, 0x5a3a1e, 0.35);
    game.scene.add(this.hemisphere);

    // Sun with optimized shadow settings
    this.sun = new THREE.DirectionalLight(0xfff2cc, 1.6);
    this.sun.position.set(12, 18, 8);
    this.sun.castShadow = true;

    // === OPTIMIZATION: 512×512 shadow map (was 1024) ===
    this.sun.shadow.mapSize.width = 512;
    this.sun.shadow.mapSize.height = 512;
    this.sun.shadow.camera.near = 1;
    this.sun.shadow.camera.far = 200;

    // === OPTIMIZATION: shadow frustum 15 units (was 25) ===
    // Shadows only compute in this radius around the light target — no need for wider
    this.sun.shadow.camera.left = -15;
    this.sun.shadow.camera.right = 15;
    this.sun.shadow.camera.top = 15;
    this.sun.shadow.camera.bottom = -15;

    this.sun.shadow.bias = -0.0005;
    this.sun.shadow.normalBias = 0.02;

    game.scene.add(this.sun);
    // The light's shadow camera follows the player — updated each frame

    // Moon
    this.moon = new THREE.DirectionalLight(0xa8c0ff, 0.0);
    this.moon.position.set(-10, 15, -8);
    this.moon.castShadow = false;
    game.scene.add(this.moon);

    this._sunWarm = new THREE.Color(0xffaa55);
    this._sunNoon = new THREE.Color(0xfff2cc);
    this._moonColor = new THREE.Color(0xa8c0ff);
  }

  update(_delta, _elapsed) {
    if (!this.sky) return;

    const hour = this.sky.time.getHour();
    const sunDir = this.sky.sunDir;

    // === SHADOW FOLLOWS PLAYER ===
    // The shadow camera looks from sun direction → toward the sun target.
    // We position the target (a small offset above player) so shadows always
    // compute around the player, not around world origin.
    const player = this.game.systems.find(s => s.position && s.input && s.constructor.name === 'PlayerSystem');
    const px = player ? player.position.x : 0;
    const py = player ? player.position.y : 0;
    const pz = player ? player.position.z : 0;

    this.sun.target.position.set(px, py, pz);
    this.sun.target.updateMatrixWorld();
    this.sun.position.set(
      px + sunDir.x * 100,
      py + sunDir.y * 100,
      pz + sunDir.z * 100
    );

    const visibility = this.sky.sunVisibility;
    this.sun.intensity = 1.6 * visibility;

    const warmth = THREE.MathUtils.clamp(1 - visibility * 1.4, 0, 1);
    this.sun.color.copy(this._sunNoon).lerp(this._sunWarm, warmth);

    const nightFactor = 1 - visibility;
    this.ambient.intensity = 0.25 * (1 - nightFactor * 0.65);
    this.hemisphere.intensity = 0.35 * (1 - nightFactor * 0.7);

    this.moon.intensity = 0.35 * nightFactor;
    this.moon.position.set(px - sunDir.x * 100, py - sunDir.y * 100, pz - sunDir.z * 100);
  }
}