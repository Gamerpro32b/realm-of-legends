import * as THREE from 'three';

/**
 * SkySystem — reliable atmospheric gradient dome.
 * Replaces the buggy Three.js physical Sky addon.
 * Renders a clean African savannah sky: deep blue zenith, warm dusty horizon.
 */
export class SkySystem {
  constructor(game, options = {}) {
    this.game = game;

    // Sun direction (kept for CloudSystem and Lighting alignment)
    const elevation = options.elevation ?? 30;
    const azimuth   = options.azimuth   ?? 60;
    const phi   = THREE.MathUtils.degToRad(90 - elevation);
    const theta = THREE.MathUtils.degToRad(azimuth);
    this.sunDir = new THREE.Vector3().setFromSphericalCoords(1, phi, theta);

    // Colors
    const zenithColor  = new THREE.Color(options.zenithColor  ?? 0x1e5fa8); // deep blue top
    const midSkyColor  = new THREE.Color(options.midSkyColor  ?? 0x6fa8dc); // mid blue
    const horizonColor = new THREE.Color(options.horizonColor ?? 0xd9b382); // warm dusty horizon

    this.material = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      toneMapped: false,
      uniforms: {
        uZenith:  { value: zenithColor },
        uMid:     { value: midSkyColor },
        uHorizon: { value: horizonColor },
        uSunDir:  { value: this.sunDir.clone() },
      },
      vertexShader: /* glsl */ `
        varying vec3 vWorldDir;
        void main() {
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uZenith, uMid, uHorizon, uSunDir;
        varying vec3 vWorldDir;

        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = clamp(dir.y, 0.0, 1.0);

          // Two-stage gradient: horizon -> mid -> zenith
          vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.25, h));
          col = mix(col, uZenith, smoothstep(0.25, 0.85, h));

          // Subtle warm sun glow near the sun direction
          float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
          float glow = pow(sunDot, 16.0) * 0.35 + pow(sunDot, 128.0) * 0.8;
          col += vec3(1.0, 0.85, 0.6) * glow * smoothstep(0.0, 0.3, h);

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 16), this.material);
    this.dome.frustumCulled = false;
    game.scene.add(this.dome);
    game.scene.background = null;

    this._alignSunLight();
  }

  _alignSunLight() {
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
    // Follow camera so the sky never gets closer/farther
    if (this.game.camera) {
      this.dome.position.copy(this.game.camera.position);
    }
  }
}