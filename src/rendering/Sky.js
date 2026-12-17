import * as THREE from 'three';

/**
 * SkySystem — day/night gradient sky, driven by TimeSystem.
 * Includes: gradient sky, sun glow, stars (at night), moon (at night).
 */
export class SkySystem {
  constructor(game, timeSystem, options = {}) {
    this.game = game;
    this.time = timeSystem;

    this.sunDir = new THREE.Vector3(0, 1, 0);
    this.sunVisibility = 1;

    // ================================================================
    // 1. GRADIENT SKY DOME (existing)
    // ================================================================
    this.material = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      toneMapped: false,
      uniforms: {
        uTopColor:     { value: new THREE.Color(0x1e5fa8) },
        uHorizonColor: { value: new THREE.Color(0xc9d8e8) },
        uSunDir:       { value: new THREE.Vector3(0, 1, 0) },
        uSunColor:     { value: new THREE.Color(0xfff2cc) },
        uSunIntensity: { value: 1.0 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vWorldDir;
        void main() {
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uTopColor, uHorizonColor, uSunDir, uSunColor;
        uniform float uSunIntensity;
        varying vec3 vWorldDir;

        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = clamp(dir.y, 0.0, 1.0);
          vec3 col = mix(uHorizonColor, uTopColor, smoothstep(0.0, 0.18, h));

          float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
          float glow = pow(sunDot, 32.0) * 0.6 + pow(sunDot, 256.0) * 1.5;
          col += uSunColor * glow * uSunIntensity * smoothstep(0.0, 0.25, h);

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    this.dome = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), this.material);
    this.dome.frustumCulled = false;
    game.scene.add(this.dome);
    game.scene.background = null;

    // ================================================================
    // 2. STARS — fixed points on a sphere
    // ================================================================
    this.stars = this._createStars();
    game.scene.add(this.stars);

    // ================================================================
    // 3. MOON — bright disc opposite the sun
    // ================================================================
    this.moon = this._createMoon();
    game.scene.add(this.moon);

    this.update(0, 0);
  }

  /**
   * Create a field of stars on a large sphere.
   * Uses BufferGeometry + Points — very cheap (1500 points = 1500 vertices).
   */
  _createStars() {
    const starCount = 1500;
    const radius = 850;

    const positions = new Float32Array(starCount * 3);
    const colors = new Float32Array(starCount * 3);

    for (let i = 0; i < starCount; i++) {
      // Random direction on upper hemisphere only (y > 0.1)
      const theta = Math.random() * Math.PI * 2;
      const u = Math.random();                  // 0..1
      const y = 0.05 + u * 0.95;                // hemisphere
      const r = Math.sqrt(Math.max(0, 1 - y * y));
      const x = Math.cos(theta) * r;
      const z = Math.sin(theta) * r;

      positions[i * 3]     = x * radius;
      positions[i * 3 + 1] = y * radius;
      positions[i * 3 + 2] = z * radius;

      // Slight color variation — cool white / blue-white / warm white
      const tint = Math.random();
      let cr, cg, cb;
      if (tint < 0.5)      { cr = 1.0; cg = 1.0; cb = 1.0; }       // white
      else if (tint < 0.8) { cr = 0.85; cg = 0.95; cb = 1.0; }     // blue-white
      else                 { cr = 1.0; cg = 0.95; cb = 0.8; }      // warm white

      // Brightness variation
      const b = 0.6 + Math.random() * 0.4;
      colors[i * 3]     = cr * b;
      colors[i * 3 + 1] = cg * b;
      colors[i * 3 + 2] = cb * b;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.PointsMaterial({
      size: 2.2,
      sizeAttenuation: false,
      vertexColors: true,
      transparent: true,
      opacity: 0.0,           // starts invisible (day) — fades in at night
      depthWrite: false,
      fog: false,
      toneMapped: false,
    });

    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    return points;
  }

  /**
   * Create a moon disc — a bright sphere placed opposite the sun.
   */
  _createMoon() {
    const geo = new THREE.SphereGeometry(30, 16, 16);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xfff8e0,
      transparent: true,
      opacity: 0.0,           // starts invisible (day) — fades in at night
      fog: false,
      toneMapped: false,
    });
    const moon = new THREE.Mesh(geo, mat);
    moon.frustumCulled = false;
    return moon;
  }

  _computeSunDirection(hour) {
    const dayProgress = (hour - 6) / 12;
    const elevation = Math.sin(dayProgress * Math.PI);
    const elevationAngle = elevation * (Math.PI / 2);
    const azimuth = Math.PI * (0.5 + dayProgress);

    const cosEl = Math.cos(elevationAngle);
    return new THREE.Vector3(
      Math.sin(azimuth) * cosEl,
      Math.sin(elevationAngle),
      Math.cos(azimuth) * cosEl
    ).normalize();
  }

  _computeSkyColors(hour) {
    const palette = [
      { h: 0,  top: 0x05081a, horizon: 0x14182e },
      { h: 5,  top: 0x0a1030, horizon: 0x2e2438 },
      { h: 6,  top: 0x2a3560, horizon: 0xc98a68 },
      { h: 7,  top: 0x4a78b0, horizon: 0xe0b890 },
      { h: 9,  top: 0x3a7cc0, horizon: 0xc8d0d8 },
      { h: 12, top: 0x2a6cb0, horizon: 0xd9d4c0 },
      { h: 15, top: 0x2a6cb0, horizon: 0xd0c8b0 },
      { h: 17, top: 0x2a5a98, horizon: 0xd0a878 },
      { h: 18, top: 0x3a4878, horizon: 0xd07a48 },
      { h: 19, top: 0x1a2a58, horizon: 0x9a3a20 },
      { h: 20, top: 0x0a1230, horizon: 0x2e2038 },
      { h: 21, top: 0x05081a, horizon: 0x14182e },
      { h: 24, top: 0x05081a, horizon: 0x14182e },
    ];
    let a = palette[0];
    let b = palette[palette.length - 1];
    for (let i = 0; i < palette.length - 1; i++) {
      if (hour >= palette[i].h && hour <= palette[i + 1].h) {
        a = palette[i];
        b = palette[i + 1];
        break;
      }
    }
    const t = (b.h === a.h) ? 0 : (hour - a.h) / (b.h - a.h);
    const top = new THREE.Color(a.top).lerp(new THREE.Color(b.top), t);
    const horizon = new THREE.Color(a.horizon).lerp(new THREE.Color(b.horizon), t);
    return { top, horizon };
  }

  update(_delta, _elapsed) {
    const hour = this.time.getHour();

    this.sunDir.copy(this._computeSunDirection(hour));
    this.sunVisibility = THREE.MathUtils.clamp(this.sunDir.y * 2.5 + 0.2, 0, 1);

    const { top, horizon } = this._computeSkyColors(hour);
    this.material.uniforms.uTopColor.value.copy(top);
    this.material.uniforms.uHorizonColor.value.copy(horizon);
    this.material.uniforms.uSunDir.value.copy(this.sunDir);
    this.material.uniforms.uSunIntensity.value = this.sunVisibility;

    const sunColor = new THREE.Color();
    if (hour < 7 || hour > 17) {
      sunColor.setHex(0xffaa55);
    } else {
      sunColor.setHex(0xfff2cc);
    }
    this.material.uniforms.uSunColor.value.copy(sunColor);

    // --- STARS fade in at night ---
    // Full night when sunVisibility < 0.3
    const nightFactor = 1 - this.sunVisibility;
    const starOpacity = Math.max(0, (nightFactor - 0.5) * 2);   // 0 → 1 when nightFactor crosses 0.5
    this.stars.material.opacity = starOpacity;

    // --- MOON visible when sun is below horizon ---
    // Moon is opposite the sun (antipode on the sphere)
    const moonDir = this.sunDir.clone().multiplyScalar(-1);
    this.moon.position.copy(moonDir).multiplyScalar(800);

    // Moon only visible when sun is down (nightFactor > 0.5)
    const moonOpacity = Math.max(0, (nightFactor - 0.5) * 2);
    this.moon.material.opacity = moonOpacity;

    // Follow camera so sky never gets closer
    if (this.game.camera) {
      this.dome.position.copy(this.game.camera.position);
      this.stars.position.copy(this.game.camera.position);
      // Moon position is relative to world center — it's fine as is
    }
  }
}