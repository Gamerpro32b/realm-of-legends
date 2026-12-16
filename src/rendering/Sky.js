import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';

/**
 * SkySystem — physically-based atmospheric sky.
 * Sun position is controlled by elevation/azimuth (degrees).
 *
 * IMPORTANT: This system must be added AFTER LightingSystem so that
 * the directional sun light already exists in the scene when we align it.
 */
export class SkySystem {
  constructor(game, options = {}) {
    this.game = game;

    // Sun behind and to the right of the default camera →
    // camera looks away from the sun → blue sky, lit ground, no glare.
    this.elevation = options.elevation ?? 35;
    this.azimuth   = options.azimuth   ?? 30;
    this.turbidity = options.turbidity ?? 4;
    this.rayleigh  = options.rayleigh  ?? 2.5;
    this.mieCoeff  = options.mieCoeff  ?? 0.005;
    this.mieG      = options.mieG      ?? 0.8;

    this.sky = new Sky();
    this.sky.scale.setScalar(450000);

    const u = this.sky.material.uniforms;
    u['turbidity'].value       = this.turbidity;
    u['rayleigh'].value        = this.rayleigh;
    u['mieCoefficient'].value  = this.mieCoeff;
    u['mieDirectionalG'].value = this.mieG;

    game.scene.add(this.sky);
    game.scene.background = null;

    this._updateSun();
    this._alignSunLight();
  }

  _updateSun() {
    const phi   = THREE.MathUtils.degToRad(90 - this.elevation);
    const theta = THREE.MathUtils.degToRad(this.azimuth);
    this.sunDir = new THREE.Vector3().setFromSphericalCoords(1, phi, theta);
    this.sky.material.uniforms['sunPosition'].value.copy(this.sunDir);
  }

  _alignSunLight() {
    // Find the directional sun light from LightingSystem and match its direction.
    // If none is found, warn so we notice the ordering mistake early.
    let found = false;
    this.game.scene.traverse((obj) => {
      if (obj.isDirectionalLight) {
        obj.position.copy(this.sunDir.clone().multiplyScalar(100));
        obj.updateMatrixWorld();
        if (obj.shadow && obj.shadow.camera) {
          obj.shadow.camera.updateProjectionMatrix();
        }
        found = true;
      }
    });
    if (!found) {
      console.warn('[SkySystem] No DirectionalLight found. ' +
        'Add LightingSystem to the Game BEFORE SkySystem.');
    }
  }

  update(_delta, _elapsed) {
    // Day/night cycle will go here later.
  }
}