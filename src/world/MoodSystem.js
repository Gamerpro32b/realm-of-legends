import * as THREE from 'three';

// ---- tune these ----
const BRIGHT = 1.15;          // raise to 1.3 if it's too dark
const FOG_DENSITY = 0.028;   // lower = see further
const FOG_COLOR = 0x10301f;   // dark jungle green
const GROUND_TINT = 0x86c070;
const DROPS = 200;           // lower if FPS drops
const RAIN_SPEED = 18;

/**
 * MoodSystem: permanent night, fog and rain while active.
 * Must be the LAST system added, so it overrides sky, lighting and weather.
 */
export class MoodSystem {
  constructor(game, terrain = null) {
    this.game = game;
    this.terrain = terrain;
    this.active = false;
    this._saved = null;
    this._fog = new THREE.FogExp2(FOG_COLOR, FOG_DENSITY);
    this._bg = new THREE.Color(FOG_COLOR);
    this._player = null;

    const pos = new Float32Array(DROPS * 6);
    for (let i = 0; i < DROPS; i++) {
      const x = (Math.random() - 0.5) * 30;
      const y = Math.random() * 12;
      const z = (Math.random() - 0.5) * 30;
      pos.set([x, y, z, x, y + 0.5, z], i * 6);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.rain = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({
      color: 0x9fb8d0, transparent: true, opacity: 0.45, depthWrite: false,
    }));
    this.rain.frustumCulled = false;
    this.rain.visible = false;
    game.scene.add(this.rain);
  }

  setActive(on) {
    if (on === this.active) return;
    this.active = on;
    this.rain.visible = on;
    if (!on) this._restore();
  }

  _capture() {
    const s = this.game.scene;
    const saved = { fog: s.fog, bg: s.background, lights: [], sky: [] };
    s.traverse((o) => {
      if (o.isAmbientLight || o.isHemisphereLight || o.isDirectionalLight) {
        saved.lights.push({
          l: o, i: o.intensity, c: o.color.clone(),
          g: o.groundColor ? o.groundColor.clone() : null,
        });
      }
      if (o.isMesh && o.material && o.material.isShaderMaterial) {
        saved.sky.push({ o, v: o.visible });
      }
    });
    const mat = this.terrain?.mesh?.material;
    saved.tint = mat ? mat.color.clone() : null;
    this._saved = saved;
  }

  _restore() {
    const k = this._saved;
    if (!k) return;
    this.game.scene.fog = k.fog;
    this.game.scene.background = k.bg;
    for (const e of k.lights) {
      e.l.intensity = e.i;
      e.l.color.copy(e.c);
      if (e.g) e.l.groundColor.copy(e.g);
    }
    for (const e of k.sky) e.o.visible = e.v;
    if (k.tint) this.terrain.mesh.material.color.copy(k.tint);
    this._saved = null;
  }

  update(delta) {
    if (!this.active) return;
    if (!this._saved) this._capture();

    const s = this.game.scene;
    this._fog.color.setHex(FOG_COLOR);
    this._fog.density = FOG_DENSITY;
    s.fog = this._fog;
    s.background = this._bg;
    if (this._saved.tint) this.terrain.mesh.material.color.setHex(GROUND_TINT);
    for (const e of this._saved.sky) e.o.visible = false;

    let moonDone = false;
    for (const e of this._saved.lights) {
      const l = e.l;
      if (l.isAmbientLight) {
        l.color.setHex(0x8fc4a0);
        l.intensity = 0.9 * BRIGHT;
      } else if (l.isHemisphereLight) {
        l.color.setHex(0x7fc890);
        l.groundColor.setHex(0x1f3a18);
        l.intensity = 0.6 * BRIGHT;
      } else {
        l.color.setHex(0xb0e0cc);
        l.intensity = moonDone ? 0 : 0.6 * BRIGHT;
        moonDone = true;
      }
    }

    if (!this._player) {
      this._player = this.game.systems.find(
        (p) => p.position && p.input && p.constructor.name === 'PlayerSystem'
      );
    }
    if (this._player) this.rain.position.copy(this._player.position);

    const a = this.rain.geometry.attributes.position;
    const v = a.array;
    const fall = RAIN_SPEED * Math.min(delta, 0.05);
    for (let i = 0; i < v.length; i += 6) {
      let y = v[i + 1] - fall;
      if (y < 0) y += 12;
      v[i + 1] = y;
      v[i + 4] = y + 0.5;
    }
    a.needsUpdate = true;
  }
}