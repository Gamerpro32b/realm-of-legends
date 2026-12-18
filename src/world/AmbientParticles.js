import * as THREE from 'three';

/**
 * AmbientParticles — lightweight dust motes (day) and fireflies (night).
 * Single THREE.Points object, pooled, zero shadows, zero textures.
 * Controlled by TimeSystem.sunVisibility.
 */
export class AmbientParticles {
  constructor(game, options = {}) {
    this.game = game;

    this.count = options.count ?? 120;
    this.areaSize = options.areaSize ?? 32; // box around player
    this.height = options.height ?? 8;

    this._positions = new Float32Array(this.count * 3);
    this._data = new Float32Array(this.count * 4); // x, y, z, phase
    this._colors = new Float32Array(this.count * 3);

    this._player = null;
    this._sunVis = 1;
    this._tempColorDay = new THREE.Color(0xffddaa);   // warm dust
    this._tempColorNight = new THREE.Color(0xffe066); // warm firefly

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this._positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this._colors, 3));

    const mat = new THREE.PointsMaterial({
      size: 0.18,
      vertexColors: true,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
      sizeAttenuation: true,
    });

    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 998;
    game.scene.add(this.points);

    this._init();
  }

  _init() {
    const half = this.areaSize / 2;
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
    // Find player lazily
    if (!this._player) {
      this._player = this.game.systems.find(
        s => s.position && s.input && s.constructor.name === 'PlayerSystem'
      );
    }
    const px = this._player ? this._player.position.x : 0;
    const py = this._player ? this._player.position.y : 0;
    const pz = this._player ? this._player.position.z : 0;

    // Find sunVisibility from Sky/Time via first system exposing it
    if (this._sunVis === 1) {
      const sky = this.game.systems.find(
        s => s.constructor && s.constructor.name === 'SkySystem'
      );
      if (sky && typeof sky.sunVisibility === 'number') {
        this._sunVis = sky.sunVisibility;
      }
    } else {
      const sky = this.game.systems.find(
        s => s.constructor && s.constructor.name === 'SkySystem'
      );
      if (sky && typeof sky.sunVisibility === 'number') {
        this._sunVis = sky.sunVisibility;
      }
    }

    const nightFactor = 1 - this._sunVis;
    const half = this.areaSize / 2;

    // Colors shift from warm dust (day) to bright firefly yellow (night)
    this._tempColorDay.setRGB(1.0, 0.85, 0.6);
    this._tempColorNight.setRGB(1.0, 0.95, 0.4);

    const t = elapsed;
    for (let i = 0; i < this.count; i++) {
      let x = this._data[i*4+0];
      let y = this._data[i*4+1];
      let z = this._data[i*4+2];
      const phase = this._data[i*4+3];

      // Gentle drift
      x += Math.sin(t * 0.4 + phase) * delta * 0.3;
      y += Math.sin(t * 0.7 + phase * 1.3) * delta * 0.2;
      z += Math.cos(t * 0.35 + phase) * delta * 0.3;

      // Keep near player and above terrain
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

      // Color blend
      this._colors[i*3+0] = this._tempColorDay.r * (1 - nightFactor) + this._tempColorNight.r * nightFactor;
      this._colors[i*3+1] = this._tempColorDay.g * (1 - nightFactor) + this._tempColorNight.g * nightFactor;
      this._colors[i*3+2] = this._tempColorDay.b * (1 - nightFactor) + this._tempColorNight.b * nightFactor;
    }

    // Glow stronger at night (fireflies)
    this.points.material.opacity = 0.45 + nightFactor * 0.45;
    this.points.material.size = 0.16 + nightFactor * 0.12;

    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;
  }
}