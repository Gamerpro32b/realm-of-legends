import * as THREE from 'three';

/**
 * SkySystem — day/night gradient sky, driven by TimeSystem.
 * Produces Nigerian savannah palette:
 *   dawn: cool indigo → gold horizon
 *   day: deep savannah blue zenith → pale warm horizon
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
    
    // Sun visibility 0–1 — how much the sun is above horizon.
    this.sunVisibility = 1;
    
    this.material = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      toneMapped: false,
      uniforms: {
        uTopColor: { value: new THREE.Color(0x1e5fa8) },
        uHorizonColor: { value: new THREE.Color(0xc9d8e8) },
        uSunDir: { value: new THREE.Vector3(0, 1, 0) },
        uSunColor: { value: new THREE.Color(0xfff2cc) },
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

          // Tighter horizon transition — horizon color only at the bottom 10°
          vec3 col = mix(uHorizonColor, uTopColor, smoothstep(0.0, 0.18, h));

          // Soft sun glow around the sun direction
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
    
    this.update(0, 0);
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
    // Nigerian savannah palette — corrected for realistic daylight
    const palette = [
      { h: 0, top: 0x05081a, horizon: 0x14182e }, // midnight
      { h: 5, top: 0x0a1030, horizon: 0x2e2438 }, // pre-dawn
      { h: 6, top: 0x2a3560, horizon: 0xc98a68 }, // dawn (indigo → warm)
      { h: 7, top: 0x4a78b0, horizon: 0xe0b890 }, // early morning (blue with warm horizon)
      { h: 9, top: 0x3a7cc0, horizon: 0xc8d0d8 }, // mid-morning (clear blue, pale horizon)
      { h: 12, top: 0x2a6cb0, horizon: 0xd9d4c0 }, // noon (deep blue, pale warm horizon)
      { h: 15, top: 0x2a6cb0, horizon: 0xd0c8b0 }, // afternoon
      { h: 17, top: 0x2a5a98, horizon: 0xd0a878 }, // late afternoon (warming)
      { h: 18, top: 0x3a4878, horizon: 0xd07a48 }, // sunset starts (rust horizon)
      { h: 19, top: 0x1a2a58, horizon: 0x9a3a20 }, // sunset peak (deep orange)
      { h: 20, top: 0x0a1230, horizon: 0x2e2038 }, // dusk
      { h: 21, top: 0x05081a, horizon: 0x14182e }, // night
      { h: 24, top: 0x05081a, horizon: 0x14182e }, // midnight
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
    
    if (this.game.camera) {
      this.dome.position.copy(this.game.camera.position);
    }
  }
}