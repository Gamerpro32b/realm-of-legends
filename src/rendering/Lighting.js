import * as THREE from 'three';

/**
 * LightingSystem — sun + moon + ambient, warm dawn/dusk, readable moonlight.
 * Slightly brighter night ambient so village ground stays visible after sunset.
 */
export class LightingSystem {
  constructor(game, skySystem, options = {}) {
    this.game = game;
    this.sky = skySystem;

    this.ambient = new THREE.AmbientLight(0xffe4b5, 0.25);
    game.scene.add(this.ambient);

    this.hemisphere = new THREE.HemisphereLight(0x9ecfff, 0x5a3a1e, 0.35);
    game.scene.add(this.hemisphere);

    this.sun = new THREE.DirectionalLight(0xfff2cc, 1.6);
    this.sun.position.set(12, 18, 8);
    this.sun.castShadow = true;

    this.sun.shadow.mapSize.width = 512;
    this.sun.shadow.mapSize.height = 512;
    this.sun.shadow.camera.near = 1;
    this.sun.shadow.camera.far = 200;

    this.sun.shadow.camera.left = -15;
    this.sun.shadow.camera.right = 15;
    this.sun.shadow.camera.top = 15;
    this.sun.shadow.camera.bottom = -15;

    this.sun.shadow.bias = -0.0005;
    this.sun.shadow.normalBias = 0.02;

    game.scene.add(this.sun);

    this.moon = new THREE.DirectionalLight(0xa8c0ff, 0.0);
    this.moon.position.set(-10, 15, -8);
    this.moon.castShadow = false;
    game.scene.add(this.moon);

    this._sunWarm = new THREE.Color(0xffaa55);
    this._sunNoon = new THREE.Color(0xfff2cc);
    this._moonColor = new THREE.Color(0xa8c0ff);

    this._hemiDay   = new THREE.Color(0x9ecfff);
    this._hemiDusk  = new THREE.Color(0xff9a66);
    this._hemiNight = new THREE.Color(0x2a3555);

    this._tempColor = new THREE.Color();
  }

  update(_delta, _elapsed) {
    if (!this.sky) return;

    const sunDir = this.sky.sunDir;
    const visibility = this.sky.sunVisibility;

    const player = this.game.systems.find(
      s => s.position && s.input && s.constructor.name === 'PlayerSystem'
    );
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

    const sunHeight = THREE.MathUtils.clamp(sunDir.y, 0, 1);
    const sunCurve = Math.min(1, sunHeight / 0.4);
    this.sun.intensity = 1.6 * visibility * (0.35 + 0.65 * sunCurve);

    const warmth = THREE.MathUtils.clamp(1 - sunHeight * 2.5, 0, 1);
    this.sun.color.copy(this._sunNoon).lerp(this._sunWarm, warmth);

    const nightFactor = 1 - visibility;

    // Slightly brighter night ambient than before
    this.ambient.intensity = 0.28 * (1 - nightFactor * 0.45);

    if (visibility > 0.5) {
      const t = THREE.MathUtils.clamp((visibility - 0.5) / 0.5, 0, 1);
      this._tempColor.copy(this._hemiDusk).lerp(this._hemiDay, t);
      this.hemisphere.color.copy(this._tempColor);
      this.hemisphere.intensity = 0.35 + 0.15 * t;
    } else {
      const t = THREE.MathUtils.clamp(visibility / 0.5, 0, 1);
      this._tempColor.copy(this._hemiNight).lerp(this._hemiDusk, t);
      this.hemisphere.color.copy(this._tempColor);
      this.hemisphere.intensity = 0.30 + 0.10 * t;
    }

    const moonFactor = THREE.MathUtils.clamp((0.5 - visibility) / 0.35, 0, 1);
    this.moon.intensity = 0.65 * moonFactor;
    this.moon.position.set(
      px - sunDir.x * 100,
      py - sunDir.y * 100,
      pz - sunDir.z * 100
    );
  }
}