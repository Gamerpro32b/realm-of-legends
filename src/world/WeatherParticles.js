import * as THREE from 'three';

/**
 * WeatherParticles — lightweight rain and snow particle effect.
 * Uses a single BufferGeometry of points/lines recycled around the player.
 * Zero external assets. No heavy shaders.
 */
export class WeatherParticles {
  constructor(game, options = {}) {
    this.game = game;
    this.maxCount = options.maxCount ?? 1200;
    this.areaSize = options.areaSize ?? 40;      // box radius around player
    this.height   = options.height   ?? 30;      // spawn height above player
    this.fallSpeed = options.fallSpeed ?? 28;    // rain fall speed

    this.player = null;
    this._tempVec = new THREE.Vector3();

    // === RAIN ===
    // Simple line segments for streaks
    this.rainCount = this.maxCount;
    this.rainPositions = new Float32Array(this.rainCount * 2 * 3); // 2 verts per drop
    this.rainData = new Float32Array(this.rainCount * 4);          // x,y,z,life

    // Geometry
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    const rainMat = new THREE.LineBasicMaterial({
      color: 0xaaddff,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    this.rain = new THREE.LineSegments(rainGeo, rainMat);
    this.rain.frustumCulled = false;
    this.rain.visible = false;
    this.rain.renderOrder = 999;
    game.scene.add(this.rain);

    // === SNOW ===
    // Small points (discs) — cheap
    this.snowCount = Math.floor(this.maxCount / 1.5);
    this.snowPositions = new Float32Array(this.snowCount * 3);
    this.snowData = new Float32Array(this.snowCount * 4); // x,y,z,drift

    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute('position', new THREE.BufferAttribute(this.snowPositions, 3));

    // Simple circular sprite texture made on canvas (no external asset)
    const tex = this._makeSnowTexture();
    const snowMat = new THREE.PointsMaterial({
      size: 0.35,
      map: tex,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      sizeAttenuation: true,
    });
    this.snow = new THREE.Points(snowGeo, snowMat);
    this.snow.frustumCulled = false;
    this.snow.visible = false;
    this.snow.renderOrder = 999;
    game.scene.add(this.snow);

    this._initParticles();
  }

  _makeSnowTexture() {
    const size = 32;
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d');
    const grad = ctx.createRadialGradient(size/2, size/2, 1, size/2, size/2, size/2);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.6, 'rgba(255,255,255,0.8)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(size/2, size/2, size/2, 0, Math.PI*2);
    ctx.fill();
    const texture = new THREE.CanvasTexture(c);
    texture.needsUpdate = true;
    return texture;
  }

  _initParticles() {
    const cx = 0, cy = 10, cz = 0;
    const half = this.areaSize / 2;

    // Rain
    for (let i = 0; i < this.rainCount; i++) {
      const x = cx + (Math.random() - 0.5) * this.areaSize;
      const y = cy + Math.random() * this.height;
      const z = cz + (Math.random() - 0.5) * this.areaSize;
      this.rainData[i*4+0] = x;
      this.rainData[i*4+1] = y;
      this.rainData[i*4+2] = z;
      this.rainData[i*4+3] = Math.random() * this.fallSpeed; // "phase"
      this._setRainSegment(i, x, y, z);
    }
    this.rain.geometry.attributes.position.needsUpdate = true;

    // Snow
    for (let i = 0; i < this.snowCount; i++) {
      const x = cx + (Math.random() - 0.5) * this.areaSize;
      const y = cy + Math.random() * this.height;
      const z = cz + (Math.random() - 0.5) * this.areaSize;
      this.snowData[i*4+0] = x;
      this.snowData[i*4+1] = y;
      this.snowData[i*4+2] = z;
      this.snowData[i*4+3] = Math.random() * Math.PI * 2; // drift phase
      this.snowPositions[i*3+0] = x;
      this.snowPositions[i*3+1] = y;
      this.snowPositions[i*3+2] = z;
    }
    this.snow.geometry.attributes.position.needsUpdate = true;
  }

  _setRainSegment(i, x, y, z) {
    // 2 vertices per drop: top and bottom (streak length ~0.9)
    const idx = i * 6;
    const streak = 0.9;
    this.rainPositions[idx+0] = x;
    this.rainPositions[idx+1] = y;
    this.rainPositions[idx+2] = z;

    this.rainPositions[idx+3] = x;
    this.rainPositions[idx+4] = y - streak;
    this.rainPositions[idx+5] = z;
  }

  update(delta, rainAmount, snowAmount, wind = 0) {
    // Find player once lazily
    if (!this.player) {
      this.player = this.game.systems.find(
        s => s.position && s.input && s.constructor.name === 'PlayerSystem'
      );
    }
    const px = this.player ? this.player.position.x : 0;
    const py = this.player ? this.player.position.y : 0;
    const pz = this.player ? this.player.position.z : 0;

    const half = this.areaSize / 2;

    // === RAIN ===
    const showRain = rainAmount > 0.01;
    this.rain.visible = showRain;
    if (showRain) {
      const activeCount = Math.floor(this.rainCount * rainAmount);
      const data = this.rainData;
      const pos = this.rainPositions;
      const fall = this.fallSpeed * delta;

      for (let i = 0; i < this.rainCount; i++) {
        let x = data[i*4+0];
        let y = data[i*4+1];
        let z = data[i*4+2];

        // Move downward
        y -= fall;

        // Wind drift on x
        x += wind * delta * 3;

        // Recycle when below player-5 OR too far away
        const dx = x - px;
        const dz = z - pz;
        if (y < py - 6 || dx > half || dx < -half || dz > half || dz < -half) {
          x = px + (Math.random() - 0.5) * this.areaSize;
          z = pz + (Math.random() - 0.5) * this.areaSize;
          y = py + this.height * (0.6 + Math.random() * 0.4);
        }

        data[i*4+0] = x;
        data[i*4+1] = y;
        data[i*4+2] = z;

        if (i < activeCount) {
          this._setRainSegment(i, x, y, z);
        } else {
          // Collapse unused drops to zero length
          const idx = i * 6;
          pos[idx+0] = x; pos[idx+1] = y; pos[idx+2] = z;
          pos[idx+3] = x; pos[idx+4] = y; pos[idx+5] = z;
        }
      }
      this.rain.geometry.attributes.position.needsUpdate = true;
    }

    // === SNOW ===
    const showSnow = snowAmount > 0.01;
    this.snow.visible = showSnow;
    if (showSnow) {
      const activeCount = Math.floor(this.snowCount * snowAmount);
      const data = this.snowData;
      const pos = this.snowPositions;
      const t = performance.now() * 0.001;
      const fall = 3.0 * delta;
      const drift = wind * delta * 2;

      for (let i = 0; i < this.snowCount; i++) {
        let x = data[i*4+0];
        let y = data[i*4+1];
        let z = data[i*4+2];
        const phase = data[i*4+3];

        y -= fall;
        x += drift + Math.sin(t + phase) * delta * 0.6;
        z += Math.cos(t * 0.7 + phase) * delta * 0.6;

        const dx = x - px;
        const dz = z - pz;
        if (y < py - 6 || dx > half || dx < -half || dz > half || dz < -half) {
          x = px + (Math.random() - 0.5) * this.areaSize;
          z = pz + (Math.random() - 0.5) * this.areaSize;
          y = py + this.height * (0.7 + Math.random() * 0.3);
        }

        data[i*4+0] = x;
        data[i*4+1] = y;
        data[i*4+2] = z;

        if (i < activeCount) {
          pos[i*3+0] = x;
          pos[i*3+1] = y;
          pos[i*3+2] = z;
        } else {
          // Hide inactive snow below ground
          pos[i*3+0] = 0;
          pos[i*3+1] = -9999;
          pos[i*3+2] = 0;
        }
      }
      this.snow.geometry.attributes.position.needsUpdate = true;
    }
  }

  dispose() {
    this.game.scene.remove(this.rain);
    this.game.scene.remove(this.snow);
    this.rain.geometry.dispose();
    this.rain.material.dispose();
    this.snow.geometry.dispose();
    this.snow.material.dispose();
  }
}