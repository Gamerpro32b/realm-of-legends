import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';

/**
 * SkySystem — physically-based atmospheric sky.
 * Sun position is controlled by elevation/azimuth (degrees).
 *
 * IMPORTANT:
 * - Must be added AFTER LightingSystem (needs the DirectionalLight to align).
 * - Sky shader outputs HDR colors → we disable toneMapping on its material
 *   so ACES doesn't crush the whole dome into white.
 */
export class SkySystem {
  constructor(game, options = {}) {
    this.game = game;

    // Sun position — tuned so the visible sky is blue with a warm horizon.
    this.elevation = options.elevation ?? 45;
    this.azimuth   = options.azimuth   ?? 60;
    this.turbidity = options.turbidity ?? 3;
    this.rayleigh  = options.rayleigh  ?? 1.5;
    this.mieCoeff  = options.mieCoeff  ?? 0.004;
    this.mieG      = options.mieG      ?? 0.75;

    this.sky = new Sky();
    this.sky.scale.setScalar(450000);

    const u = this.sky.material.uniforms;
    u['turbidity'].value       = this.turbidity;
    u['rayleigh'].value        = this.rayleigh;
    u['mieCoefficient'].value  = this.mieCoeff;
    u['mieDirectionalG'].value = this.mieG;

    // KEY FIX: let the sky shader render its own colors, don't tone-map it.
    this.sky.material.toneMapped = false;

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