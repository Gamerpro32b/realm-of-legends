import * as THREE from 'three';

/**
 * LightingSystem — sun + moon + ambient lights.
 * Sun direction and intensity follow SkySystem each frame, so shadows
 * sweep across the terrain as the day progresses.
 *
 * MUST be created AFTER SkySystem (reads skySystem.sunDir + sunVisibility).
 */
export class LightingSystem {
  constructor(game, skySystem, options = {}) {
    this.game = game;
    this.sky = skySystem;

    // ---- Ambient fill (always on — keeps shadows readable at all times) ----
    this.ambient = new THREE.AmbientLight(0xffe4b5, 0.25);
    game.scene.add(this.ambient);

    // ---- Hemisphere (sky blue above, earth brown below) ----
    this.hemisphere = new THREE.HemisphereLight(0x9ecfff, 0x5a3a1e, 0.35);
    game.scene.add(this.hemisphere);

    // ---- Sun (directional, casts shadows) ----
    this.sun = new THREE.DirectionalLight(0xfff2cc, 1.6);
    this.sun.position.set(12, 18, 8);
    this.sun.castShadow = true;

    // Shadow map — mobile-friendly settings
    this.sun.shadow.mapSize.width = 1024;
    this.sun.shadow.mapSize.height = 1024;
    this.sun.shadow.camera.near = 1;
    this.sun.shadow.camera.far = 200;
    this.sun.shadow.camera.left = -25;
    this.sun.shadow.camera.right = 25;
    this.sun.shadow.camera.top = 25;
    this.sun.shadow.camera.bottom = -25;
    game.scene.add(this.sun);

    // ---- Moon (directional, soft, no shadows) ----
    // Cool blue-white light. Only active at night.
    this.moon = new THREE.DirectionalLight(0xa8c0ff, 0.0);
    this.moon.position.set(-10, 15, -8);
    this.moon.castShadow = false;   // no shadows — too expensive at night
    game.scene.add(this.moon);

    // Colors for tuning
    this._sunWarm = new THREE.Color(0xffaa55);   // dawn / sunset
    this._sunNoon = new THREE.Color(0xfff2cc);   // noon
    this._moonColor = new THREE.Color(0xa8c0ff);
  }

  update(_delta, _elapsed) {
    if (!this.sky) return;

    const hour = this.sky.time.getHour();

    // ---- Sun direction ----
    const sunDir = this.sky.sunDir;
    // Directional light should be positioned 100 units along the sun direction
    // (the light shines FROM its position toward origin)
    this.sun.position.copy(sunDir).multiplyScalar(100);

    // ---- Sun intensity ----
    // Peak at noon (~1.6), fall to 0 when sun is below horizon
    const visibility = this.sky.sunVisibility;   // 0..1
    this.sun.intensity = 1.6 * visibility;

    // ---- Sun color ----
    // Warm gold near dawn/sunset, whitish at noon
    // Use visibility to blend: when sun is low (visibility < 0.7), more gold
    const warmth = THREE.MathUtils.clamp(1 - visibility * 1.4, 0, 1);
    this.sun.color.copy(this._sunNoon).lerp(this._sunWarm, warmth);

    // ---- Ambient / Hemisphere ----
    // Reduce ambient at night so the world feels like night
    const nightFactor = 1 - visibility;   // 1 at night, 0 at full day
    this.ambient.intensity = 0.25 * (1 - nightFactor * 0.65);   // 0.25 → 0.0875 at night
    this.hemisphere.intensity = 0.35 * (1 - nightFactor * 0.7); // 0.35 → 0.105 at night

    // ---- Moon ----
    // Sun is below horizon → moon is up (opposite direction)
    // Moon intensity rises as sun drops
    this.moon.intensity = 0.35 * nightFactor;
    this.moon.position.copy(sunDir).multiplyScalar(-100);   // opposite side of sky
  }
}