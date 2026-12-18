import * as THREE from 'three';

/**
 * AmbientParticles — lightweight dust motes (day) and fireflies (night).
 * Single THREE.Points object, pooled, zero shadows.
 * Uses a small procedural round-glow canvas texture so points are soft circles,
 * not squares. Controlled by SkySystem.sunVisibility.
 */
export class AmbientParticles {
  constructor(game, options = {}) {
    this.game = game;

    this.count = options.count ?? 120;
    this.areaSize = options.areaSize ?? 32;
    this.height = options.height ?? 8;

    this._positions = new Float32Array(this.count * 3);
    this._data = new Float32Array(this.count * 4);
    this._colors = new Float32Array(this.count * 3);

    this._player = null;
    this._sunVis = 1;

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this._positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this._colors, 3));

    const tex = this._makeGlowTexture();

    const mat = new THREE.PointsMaterial({
      size: 0.12,
      map: tex,
      vertexColors: true,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
      sizeAttenuation: true,
      alphaTest: 0.02,
    });

    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 998;
    game.scene.add(this.points);

    this._init();
  }

  _makeGlowTexture() {
    const size = 32;
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d');
    const grad = ctx.createRadialGradient(size/2, size/2, 0, size/2, size/2, size/2);
    grad.addColorStop(0.0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.3, 'rgba(255,255,255,0.85)');
    grad.addColorStop(0.6, 'rgba(255,255,255,0.35)');
    grad.addColorStop(1.0, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(size/2, size/2, size/2, 0, Math.PI * 2);
    ctx.fill();
    const t = new THREE.CanvasTexture(c);
    t.needsUpdate = true;
    return t;
  }

  _init() {
    for (let i = 0; i < this.count; i++) {
      this._data[i*4+0] = (Math.random() - 0.5) * this.areaSize;
      this._data[i*4+1] = Math.random() * this.height;
      this._data[i*4+2] = (Math.random() - 0.5) * this.areaSize;
      this._data[i*4+3] = Math.random() * Math.PI * 2;

      this._positions[i*3+0] = this._data[i*4+0];
      this._positions[i*3+1] = this._data[i*4+1];
      this._positions[i*3+2] = this._data[i*4+2];

      this._colors[i*3+0] = 1;
      this._colors[i*3+1] = 0.85;
      this._colors[i*3+2] = 0.6;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;
  }

  update(delta, elapsed) {
    if (!this._player) {
      this._player = this.game.systems.find(
        s => s.position && s.input && s.constructor.name === 'PlayerSystem'
      );
    }
    const px = this._player ? this._player.position.x : 0;
    const py = this._player ? this._player.position.y : 0;
    const pz = this._player ? this._player.position.z : 0;

    const sky = this.game.systems.find(
      s => s.constructor && s.constructor.name === 'SkySystem'
    );
    if (sky && typeof sky.sunVisibility === 'number') {
      this._sunVis = sky.sunVisibility;
    }

    const nightFactor = 1 - this._sunVis;
    const half = this.areaSize / 2;

    const dayR = 1.0, dayG = 0.85, dayB = 0.6;
    const nightR = 1.0, nightG = 0.95, nightB = 0.4;

    const t = elapsed;
    for (let i = 0; i < this.count; i++) {
      let x = this._data[i*4+0];
      let y = this._data[i*4+1];
      let z = this._data[i*4+2];
      const phase = this._data[i*4+3];

      x += Math.sin(t * 0.4 + phase) * delta * 0.3;
      y += Math.sin(t * 0.7 + phase * 1.3) * delta * 0.2;
      z += Math.cos(t * 0.35 + phase) * delta * 0.3;

      const dx = x - px;
      const dz = z - pz;
      if (dx > half || dx < -half || dz > half || dz < -half || y < py - 1 || y > py + this.height) {
        x = px + (Math.random() - 0.5) * this.areaSize;
        z = pz + (Math.random() - 0.5) * this.areaSize;
        y = py + Math.random() * this.height;
      }

      this._data[i*4+0] = x;
      this._data[i*4+1] = y;
      this._data[i*4+2] = z;

      this._positions[i*3+0] = x;
      this._positions[i*3+1] = y;
      this._positions[i*3+2] = z;

      this._colors[i*3+0] = dayR * (1 - nightFactor) + nightR * nightFactor;
      this._colors[i*3+1] = dayG * (1 - nightFactor) + nightG * nightFactor;
      this._colors[i*3+2] = dayB * (1 - nightFactor) + nightB * nightFactor;
    }

    // Softer, smaller size at night so glows feel like fireflies, not lamps
    this.points.material.opacity = 0.40 + nightFactor * 0.45;
    this.points.material.size = 0.10 + nightFactor * 0.06;

    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;
  }
}