import * as THREE from 'three';

/**
 * CloudSystem — scattered, drifting clouds on a dome that follows the camera.
 * No textures. Lit by the same sun direction as SkySystem.
 */
export class CloudSystem {
  constructor(game, skySystem, options = {}) {
    this.game = game;

    this.material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.BackSide,
      fog: false,
      toneMapped: false,
      uniforms: {
        uTime:     { value: 0 },
        uSunDir:   { value: skySystem.sunDir.clone() },
        uCoverage: { value: options.coverage ?? 0.52 }, // higher = fewer clouds
        uSoftness: { value: options.softness ?? 0.28 },
        uScale:    { value: options.scale ?? 1.4 },
        uSpeed:    { value: options.speed ?? 0.006 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime, uCoverage, uSoftness, uScale, uSpeed;
        uniform vec3 uSunDir;
        varying vec3 vDir;

        float hash(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }
        float noise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1,0)), f.x),
                     mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y);
        }
        float fbm(vec2 p) {
          float v = 0.0, a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * noise(p);
            p = p * 2.03 + vec2(17.1, 9.7);
            a *= 0.5;
          }
          return v;
        }

        float density(vec2 uv) {
          // domain warp makes shapes billowy instead of blobby
          vec2 w = vec2(fbm(uv * 0.8 + 3.1), fbm(uv * 0.8 + 7.7));
          float n = fbm(uv + w * 0.6);
          return smoothstep(uCoverage, uCoverage + uSoftness, n);
        }

        void main() {
          float h = vDir.y;
          if (h <= 0.0) discard;

          vec2 uv = vDir.xz / (h * 0.9 + 0.12) * uScale;
          uv += vec2(uTime * uSpeed, uTime * uSpeed * 0.4);

          float d = density(uv);
          if (d < 0.01) discard;

          // light: compare density toward the sun with here
          vec2 sunStep = normalize(uSunDir.xz + 0.0001) * 0.08;
          float toward = density(uv + sunStep);
          float shade = clamp(d - toward, 0.0, 1.0);   // more cloud toward sun = darker

          vec3 sunTint = vec3(1.0, 0.95, 0.85);
          vec3 lit     = sunTint * 1.05;
          vec3 shadow  = vec3(0.52, 0.60, 0.72);        // cool grey-blue underside
          vec3 col = mix(lit, shadow, clamp(shade * 1.6 + (d * d) * 0.35, 0.0, 1.0));

          // thin edges glow slightly (silver lining)
          col += sunTint * (1.0 - d) * 0.12;

          float horizonFade = smoothstep(0.02, 0.25, h);
          float alpha = d * horizonFade * 0.95;

          gl_FragColor = vec4(col, alpha);
          #include <colorspace_fragment>
        }
      `,
    });

    this.dome = new THREE.Mesh(new THREE.SphereGeometry(800, 32, 16), this.material);
    this.dome.renderOrder = 1;
    this.dome.frustumCulled = false;
    game.scene.add(this.dome);
  }

  update(_delta, elapsed) {
    this.material.uniforms.uTime.value = elapsed;
    if (this.game.camera) {
      this.dome.position.copy(this.game.camera.position); // dome follows camera
    }
  }
}