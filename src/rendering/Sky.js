import * as THREE from 'three';

/**
 * SkySystem — day/night gradient sky, driven by TimeSystem.
 * Produces Nigerian savannah palette:
 *   dawn: cool indigo → gold horizon
 *   day: deep blue zenith → dusty amber horizon
 *   sunset: rust-orange horizon
 *   night: deep navy, no sun
 *
 * Also computes sun direction for LightingSystem each frame.
 */
export class SkySystem {
  constructor(game, timeSystem, options = {}) {
    this.game = game;
    this.time = timeSystem;

    // Sun direction vector — updated every frame. LightingSystem reads this.
    this.sunDir = new THREE.Vector3(0, 1, 0);

    // Sun "visibility" 0–1 — how much the sun is above horizon.
    // LightingSystem uses this to scale sun intensity.
    this.sunVisibility = 1;

    // Material with uniforms we drive from update().
    this.material = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      toneMapped: false,
      uniforms: {
        uTopColor:     { value: new THREE.Color(0x1e5fa8) },
        uHorizonColor: { value: new THREE.Color(0xd9b382) },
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

          // Gradient: horizon → top
          vec3 col = mix(uHorizonColor, uTopColor, smoothstep(0.0, 0.55, h));

          // Soft sun glow around the sun direction (only if sun is visible)
          float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
          float glow = pow(sunDot, 32.0) * 0.6 + pow(sunDot, 256.0) * 1.5;
          col += uSunColor * glow * uSunIntensity * smoothstep(0.0, 0.25, h);

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    // Sky dome radius 900 — must be < camera.far (1000)
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), this.material);
    this.dome.frustumCulled = false;
    game.scene.add(this.dome);
    game.scene.background = null;

    // Apply the initial sky state right away
    this.update(0, 0);
  }

  /**
   * Compute the sun direction from the hour.
   * Returns a normalized Vector3 pointing TOWARD the sun.
   */
  _computeSunDirection(hour) {
    // Sun is above horizon from 6:00 to 18:00 (12-hour daylight)
    // Sunrise at 6 → sun at east horizon
    // Noon at 12 → sun directly overhead
    // Sunset at 18 → sun at west horizon
    // Below 6 or above 18 → sun below horizon (night)
    const dayProgress = (hour - 6) / 12;  // 0 at 6 AM, 0.5 at noon, 1 at 6 PM

    // Vertical angle (elevation): -π/2 to π/2, peaks at noon
    // Negative when sun is below horizon
    const elevation = Math.sin(dayProgress * Math.PI);  // -1..1
    const elevationAngle = elevation * (Math.PI / 2);    // radians

    // Horizontal angle: rotates from east (-90°) at dawn to west (+90°) at sunset
    // Azimuth sweeps from 90° at dawn to 270° at dusk
    const azimuth = Math.PI * (0.5 + dayProgress);  // from π/2 (east) to 3π/2 (west)

    const cosEl = Math.cos(elevationAngle);
    return new THREE.Vector3(
      Math.sin(azimuth) * cosEl,
      Math.sin(elevationAngle),
      Math.cos(azimuth) * cosEl
    ).normalize();
  }

  /**
   * Compute the sky palette based on the hour.
   */
  _computeSkyColors(hour) {
    // Key times (hours):
    // 0  = midnight
    // 5  = pre-dawn (dark indigo)
    // 6  = dawn start (indigo → warm)
    // 7  = early morning (light blue)
    // 12 = noon (deep blue)
    // 17 = afternoon (still blue)
    // 18 = sunset start (warm amber)
    // 19 = sunset peak (deep orange/red)
    // 20 = dusk (deep blue)
    // 24 = midnight (dark navy)

    // Palette entries: { h, top, horizon }
    const palette = [
      { h: 0,  top: 0x05081a, horizon: 0x14182e },  // midnight
      { h: 5,  top: 0x0a1030, horizon: 0x2e2438 },  // pre-dawn
      { h: 6,  top: 0x1a2448, horizon: 0xa67050 },  // dawn begins
      { h: 7,  top: 0x3a6a9a, horizon: 0xe8b680 },  // early morning
      { h: 10, top: 0x1e5fa8, horizon: 0xd9b382 },  // morning (savannah blue + amber)
      { h: 14, top: 0x2a6cb0, horizon: 0xdab48a },  // afternoon
      { h: 17, top: 0x2a5a98, horizon: 0xd9a878 },  // late afternoon
      { h: 18, top: 0x2a4878, horizon: 0xc07a48 },  // sunset starts
      { h: 19, top: 0x1a2a58, horizon: 0x8a3a20 },  // sunset peak (rust)
      { h: 20, top: 0x0a1230, horizon: 0x2e2038 },  // dusk
      { h: 21, top: 0x05081a, horizon: 0x14182e },  // night
      { h: 24, top: 0x05081a, horizon: 0x14182e },  // midnight
    ];

    // Find the two palette entries around this hour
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

    // Sun direction from hour
    this.sunDir.copy(this._computeSunDirection(hour));

    // How visible the sun is (0 = below horizon, 1 = fully up)
    // Smooth transition across horizon
    this.sunVisibility = THREE.MathUtils.clamp(this.sunDir.y * 2.5 + 0.2, 0, 1);

    // Sky colors from palette
    const { top, horizon } = this._computeSkyColors(hour);

    // Drive shader uniforms
    this.material.uniforms.uTopColor.value.copy(top);
    this.material.uniforms.uHorizonColor.value.copy(horizon);
    this.material.uniforms.uSunDir.value.copy(this.sunDir);
    this.material.uniforms.uSunIntensity.value = this.sunVisibility;

    // Sun color — warmer at dawn/sunset, whiter at noon
    const sunColor = new THREE.Color();
    if (hour < 7 || hour > 17) {
      sunColor.setHex(0xffaa55);  // warm gold
    } else {
      sunColor.setHex(0xfff2cc);  // whitish warm
    }
    this.material.uniforms.uSunColor.value.copy(sunColor);

    // Follow camera so the sky never gets closer
    if (this.game.camera) {
      this.dome.position.copy(this.game.camera.position);
    }
  }
}