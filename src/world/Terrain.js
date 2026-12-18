import * as THREE from 'three';
import { ZONES } from '../config/zonesConfig.js';

/**
 * TerrainSystem — 200x200 procedural terrain.
 * Single shader material blends grass + paving (roads, branches, plaza)
 * with noisy edges and a wide dark mossy border.
 * - Material color = 0xffffff (no tinting)
 * - SRGBColorSpace on color textures only
 * - pathMask computed ONCE in map_fragment, reused in roughness
 * - Single paving sample
 * - No custom normal blending
 * - Old, wet, mossy cobblestone look
 */
export class TerrainSystem {
  constructor(game, options = {}) {
    this.game = game;
    this.size = options.size ?? 200;
    this.segments = options.segments ?? 128;
    this.maxHeight = options.maxHeight ?? 12;

    this.centerX = options.centerX ?? 0;
    this.centerZ = options.centerZ ?? 0;

    this.currentZoneConfig = ZONES.starting_village.terrain;
    this.villageRadius = 40;
    this.villageFlatY  = 2.5;

    this._loaded = false;
    this._build();
  }

  _build() {
    const geo = new THREE.PlaneGeometry(this.size, this.size, this.segments, this.segments);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      pos.setY(i, this._noiseHeight(pos.getX(i) + this.centerX, pos.getZ(i) + this.centerZ));
    }

    geo.computeVertexNormals();
    geo.computeBoundingBox();
    geo.computeBoundingSphere();

    // White — do not tint textures
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 1.0,
      metalness: 0.0,
    });

    this._uniforms = {
      uGrassColor:  { value: null },
      uGrassRough:  { value: null },
      uPavingColor: { value: null },
      uPavingRough: { value: null },
      uHasTextures: { value: 0.0 },
    };

    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this._uniforms);

      shader.vertexShader = shader.vertexShader
        .replace('#include <common>',
          `#include <common>
           varying vec3 vWorldPos;
          `)
        .replace('#include <worldpos_vertex>',
          `#include <worldpos_vertex>
           vWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
          `);

      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>',
          `#include <common>
           varying vec3 vWorldPos;
           uniform sampler2D uGrassColor;
           uniform sampler2D uGrassRough;
           uniform sampler2D uPavingColor;
           uniform sampler2D uPavingRough;
           uniform float uHasTextures;

           // Fragments reused between stages
           float gMask = 0.0;
           vec2 gUvG = vec2(0.0);
           vec2 gUvP = vec2(0.0);

           float hash21(vec2 p) {
             p = fract(p * vec2(123.34, 456.21));
             p += dot(p, p + 45.32);
             return fract(p.x * p.y);
           }
           float vnoise(vec2 p) {
             vec2 i = floor(p);
             vec2 f = fract(p);
             float a = hash21(i);
             float b = hash21(i + vec2(1.0, 0.0));
             float c = hash21(i + vec2(0.0, 1.0));
             float d = hash21(i + vec2(1.0, 1.0));
             vec2 u = f*f*(3.0-2.0*f);
             return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
           }

           float distToSegment(vec2 p, vec2 a, vec2 b) {
             vec2 pa = p - a, ba = b - a;
             float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
             return length(pa - ba * h);
           }

           // 1 = paving, 0 = grass
           float pathMask(vec2 p) {
             float m = 0.0;

             // Main N-S road (slightly wider so borders are organic)
             m = max(m, 1.0 - smoothstep(1.7, 2.6, abs(p.x)));

             // Central plaza
             m = max(m, 1.0 - smoothstep(10.5, 13.5, length(p)));

             // Branch paths
             float d = 1e9;
             d = min(d, distToSegment(p, vec2(0.0, 0.0), vec2(-58.0, -48.0)));
             d = min(d, distToSegment(p, vec2(0.0, 0.0), vec2( 56.0, -50.0)));
             d = min(d, distToSegment(p, vec2(0.0, 0.0), vec2(-64.0,   4.0)));
             d = min(d, distToSegment(p, vec2(0.0, 0.0), vec2( 64.0,   8.0)));
             d = min(d, distToSegment(p, vec2(0.0, 0.0), vec2(-44.0,  60.0)));
             d = min(d, distToSegment(p, vec2(0.0, 0.0), vec2( 46.0,  60.0)));
             m = max(m, 1.0 - smoothstep(0.9, 1.7, d));

             // Fray edges with noise
             float n = vnoise(p * 0.35) * 0.6 + vnoise(p * 1.2) * 0.4;
             return clamp(m + (n - 0.5) * 0.4, 0.0, 1.0);
           }
          `)
        .replace('#include <map_fragment>',
          `
           vec2 wuv = vWorldPos.xz;
           if (uHasTextures > 0.5) {
             gUvG = wuv * 0.08;
             gUvP = wuv * 0.14;
             gMask = pathMask(wuv);

             vec3 grassCol  = texture2D(uGrassColor, gUvG).rgb;
             vec3 pavingCol = texture2D(uPavingColor, gUvP).rgb;

             // Old, wet, darker cobblestone with light/dark patches
             pavingCol *= mix(0.55, 0.90, vnoise(wuv * 0.06));
             pavingCol *= vec3(0.88, 0.84, 0.76);

             // Wide dark mossy border (transition band)
             float border = smoothstep(0.02, 0.30, gMask) * (1.0 - smoothstep(0.50, 0.95, gMask));
             vec3 moss = vec3(0.08, 0.11, 0.04);

             vec3 base = mix(grassCol, pavingCol, gMask);
             base = mix(base, moss, border * 0.78);

             // Grass pushing into the gaps
             float grassGap = border * smoothstep(0.50, 0.85, vnoise(wuv * 1.8));
             base = mix(base, grassCol * 0.7, grassGap * 0.6);

             diffuseColor.rgb *= base;
           } else {
             diffuseColor.rgb *= vec3(0.55, 0.45, 0.32);
           }
          `)
        .replace('#include <roughnessmap_fragment>',
          `
           float roughnessFactor = roughness;
           if (uHasTextures > 0.5) {
             float gR = texture2D(uGrassRough, gUvG).g;
             float pR = texture2D(uPavingRough, gUvP).g;
             roughnessFactor *= mix(gR, pR, gMask);
           }
          `);
    };
    mat.needsUpdate = true;

    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.position.set(this.centerX, 0, this.centerZ);
    this.mesh.receiveShadow = true;
    this.mesh.castShadow = false;
    this.game.scene.add(this.mesh);

    this._loadTextures();
  }

  _loadTextures() {
    const loader = new THREE.TextureLoader();
    const gBase = '/assets/zones/starting_village/terrain/grass/';
    const pBase = '/assets/zones/starting_village/terrain/paving/';
    const load = (url) => new Promise((res) => loader.load(url, res, undefined, () => res(null)));

    Promise.all([
      load(gBase + 'color.webp'),
      load(gBase + 'rough.webp'),
      load(pBase + 'color.webp'),
      load(pBase + 'rough.webp'),
    ]).then(([gc, gr, pc, pr]) => {
      if (!gc || !gr || !pc || !pr) {
        console.warn('[TerrainSystem] A terrain texture failed to load');
        return;
      }
      const setup = (t, srgb) => {
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.anisotropy = 4;
        if (srgb) t.colorSpace = THREE.SRGBColorSpace;
        t.needsUpdate = true;
      };
      setup(gc, true);  setup(gr, false);
      setup(pc, true);  setup(pr, false);

      this._uniforms.uGrassColor.value = gc;
      this._uniforms.uGrassRough.value = gr;
      this._uniforms.uPavingColor.value = pc;
      this._uniforms.uPavingRough.value = pr;
      this._uniforms.uHasTextures.value = 1.0;
      this._loaded = true;
      console.log('[TerrainSystem] Blended grass + paving loaded');
    });
  }

  _villageBlend(x, z) {
    const d = Math.hypot(x, z);
    if (d <= this.villageRadius) return 0;
    if (d >= this.villageRadius + 25) return 1;
    const t = (d - this.villageRadius) / 25;
    return t * t * (3 - 2 * t);
  }

  _noiseHeight(x, z) {
    const s1 = Math.sin(x * 0.03) * Math.cos(z * 0.03) * 4.0;
    const s2 = Math.sin(x * 0.07 + 1.3) * Math.cos(z * 0.05 + 2.1) * 2.0;
    const s3 = Math.sin(x * 0.15 + 0.7) * Math.cos(z * 0.12 + 0.3) * 0.8;
    const hills = Math.max(0, Math.min(this.maxHeight, (s1 + s2 + s3 + 6.5) * 0.8));

    const micro = Math.sin(x * 0.35) * 0.05 + Math.cos(z * 0.28) * 0.05;
    const flat = this.villageFlatY + micro;

    const blend = this._villageBlend(x, z);
    return flat * (1 - blend) + hills * blend;
  }

  heightAt(worldX, worldZ) {
    return this._noiseHeight(worldX, worldZ);
  }

  setZoneTerrain(zoneConfig) {
    this.currentZoneConfig = zoneConfig;
    this.maxHeight = zoneConfig.maxHeight;
  }

  rebuildAt(cx, cz) {
    this.centerX = cx;
    this.centerZ = cz;

    const geo = this.mesh.geometry;
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      pos.setY(i, this._noiseHeight(pos.getX(i) + cx, pos.getZ(i) + cz));
    }

    pos.needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    this.mesh.position.set(cx, 0, cz);
  }

  update() {}
}