import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';

/**
 * SkySystem — adds a physically-based atmospheric sky to the scene.
 * Handles sun position, atmospheric scattering, and horizon haze.
 * Feels cinematic and "mature" instead of a flat colored background.
 *
 * Later: this system will be connected to the day/night cycle (Phase E).
 */
export class SkySystem {
  constructor(game, options = {}) {
    this.game = game;

    // Default sun elevation/azimuth — tuned for late-morning African light.
    this.elevation = options.elevation ?? 32;   // degrees above horizon
    this.azimuth   = options.azimuth   ?? 145;  // degrees around horizon
    this.turbidity = options.turbidity ?? 6;    // dust/haze in the air
    this.rayleigh  = options.rayleigh  ?? 2.0;  // blue scattering strength
    this.mieCoeff  = options.mieCoeff  ?? 0.005; // haze strength
    this.mieG      = options.mieG      ?? 0.8;  // haze direction focus

    // Create the sky dome mesh.
    this.sky = new Sky();
    this.sky.scale.setScalar(450000); // very large so it's always "far away"

    // Pull out the shader uniforms so we can drive them.
    const uniforms = this.sky.material.uniforms;
    uniforms['turbidity'].value       = this.turbidity;
    uniforms['rayleigh'].value        = this.rayleigh;
    uniforms['mieCoefficient'].value  = this.mieCoeff;
    uniforms['mieDirectionalG'].value = this.mieG;

    game.scene.add(this.sky);

    // The sky replaces the flat scene background — no more dark void.
    game.scene.background = null;

    // Compute the sun position from elevation/azimuth and drive the shader.
    this._updateSun();

    // Wire the directional sun light to match the same direction,
    // so shadows on the ground point away from the visible sun disc.
    this._alignSunLightWithSky(game);
  }

  /**
   * Convert elevation/azimuth (degrees) into a 3D sun direction,
   * and feed it into the sky shader.
   */
  _updateSun() {
    const phi   = THREE.MathUtils.degToRad(90 - this.elevation);
    const theta = THREE.MathUtils.degToRad(this.azimuth);
    const sunDir = new THREE.Vector3().setFromSphericalCoords(1, phi, theta);

    this.sunDir = sunDir.clone();
    this.sky.material.uniforms['sunPosition'].value.copy(sunDir);
  }

  /**
   * Match the existing directional light's direction to the visible sun.
   * (Assumes LightingSystem adds a light called `sun` — it does.)
   */
  _alignSunLightWithSky(game) {
    // Find the sun light in the scene (from LightingSystem).
    game.scene.traverse((obj) => {
      if (obj.isDirectionalLight && obj !== this._sunLightRef) {
        // Position the light far along the same direction as the sky sun.
        const distance = 100;
        obj.position.copy(this.sunDir.clone().multiplyScalar(distance));
      }
    });
  }

  /**
   * Called every frame by Game. Empty for now —
   * day/night cycle will drive changes here in Phase E.
   */
  update(_delta, _elapsed) {
    // Reserved for day/night cycle.
  }
}