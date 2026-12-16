import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';

/**
 * SkySystem — physically-based atmospheric sky.
 * Sun position is controlled by elevation/azimuth (degrees).
 * The directional light in LightingSystem is aligned to the same sun direction.
 */
export class SkySystem {
  constructor(game, options = {}) {
    this.game = game;

    // Low sun in front-right of the default camera.
    this.elevation = options.elevation ?? 18;
    this.azimuth   = options.azimuth   ?? 220;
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
    this.game.scene.traverse((obj) => {
      if (obj.isDirectionalLight) {
        obj.position.copy(this.sunDir.clone().multiplyScalar(100));
        obj.updateMatrixWorld();
        if (obj.shadow && obj.shadow.camera) {
          obj.shadow.camera.updateProjectionMatrix();
        }
      }
    });
  }

  update(_delta, _elapsed) {
    // Day/night cycle will go here later.
  }
}