import * as THREE from 'three';
import { ZONES } from '../config/zonesConfig.js';

/**
 * TerrainSystem — 200x200 procedural terrain.
 * Path mask is BAKED once into a 512x512 canvas texture with wobbly paths,
 * irregular plaza, and soft blurred edges. Shader only samples textures.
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
    this.pads = [];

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
      uMask:        { value: this._bakeMaskTexture() },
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
           uniform sampler2D uMask;
           uniform float uHasTextures;

           float gMask = 0.0;
           vec2 gUvG = vec2(0.0);
           vec2 gUvP = vec2(0.0);
          `)
        .replace('#include <map_fragment>',
          `
           vec2 wuv = vWorldPos.xz;
           if (uHasTextures > 0.5) {
             gUvG = wuv * 0.08;
             gUvP = wuv * 0.14;

             vec2 maskUv = (wuv + 100.0) / 200.0;
             gMask = texture2D(uMask, maskUv).r;

             vec3 grassCol  = texture2D(uGrassColor, gUvG).rgb;
             vec3 pavingCol = texture2D(uPavingColor, gUvP).rgb;

             pavingCol *= vec3(0.88, 0.84, 0.76);

             float border = smoothstep(0.02, 0.30, gMask) * (1.0 - smoothstep(0.50, 0.95, gMask));
             vec3 moss = vec3(0.08, 0.11, 0.04);

             vec3 base = mix(grassCol, pavingCol, gMask);
             base = mix(base, moss, border * 0.78);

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

  /** Bake path mask to a 512x512 canvas texture (once at startup) */
  _bakeMaskTexture() {
    const s = 512;
    const c = document.createElement('canvas');
    c.width = c.height = s;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, s, s);

    const k = s / 200;
    const px = (w) => (w + 100) * k;
    let seed = 1234567;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

    ctx.strokeStyle = '#fff';
    ctx.fillStyle = '#fff';
    ctx.lineCap = 'round';

    const drawPath = (x1, z1, x2, z2, width) => {
      const len = Math.hypot(x2 - x1, z2 - z1);
      const steps = Math.max(2, Math.round(len / 2));
      const nx = -(z2 - z1) / len, nz = (x2 - x1) / len;
      let prevX = x1, prevZ = z1;
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const j = (rnd() - 0.5) * 0.5;
        const bx = x1 + (x2 - x1) * t + nx * j;
        const bz = z1 + (z2 - z1) * t + nz * j;
        ctx.lineWidth = width * (0.85 + rnd() * 0.3) * k;
        ctx.beginPath();
        ctx.moveTo(px(prevX), px(prevZ));
        ctx.lineTo(px(bx), px(bz));
        ctx.stroke();
        prevX = bx; prevZ = bz;
      }
    };

    drawPath(0, -90, 0, 90, 3.2);
    drawPath(0, 0, -58, -48, 2.2);
    drawPath(0, 0,  56, -50, 2.2);
    drawPath(0, 0, -64,   4, 2.2);
    drawPath(0, 0,  64,   8, 2.2);
    drawPath(0, 0, -44,  60, 2.2);
    drawPath(0, 0,  46,  60, 2.2);

    ctx.beginPath();
    for (let i = 0; i <= 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const r = 12 + (rnd() - 0.5) * 1.2;
      const x = px(Math.cos(a) * r), y = px(Math.sin(a) * r);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.fill();

    const out = document.createElement('canvas');
    out.width = out.height = s;
    const octx = out.getContext('2d');
    octx.filter = 'blur(3px)';
    octx.drawImage(c, 0, 0);

    const tex = new THREE.CanvasTexture(out);
    tex.flipY = false;
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    return tex;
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
      console.log('[TerrainSystem] Blended grass + paving loaded (mask texture)');
    });
  }

  addPad(x, z, radius, y, fade = 6) {
    this.pads.push({ x, z, r: radius, y, f: fade });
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
    let h = flat * (1 - blend) + hills * blend;

    for (const p of this.pads) {
      const d = Math.hypot(x - p.x, z - p.z);
      if (d >= p.r + p.f) continue;
      let t = 1;
      if (d > p.r) { t = 1 - (d - p.r) / p.f; t = t * t * (3 - 2 * t); }
      h = h * (1 - t) + p.y * t;
    }
    return h;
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