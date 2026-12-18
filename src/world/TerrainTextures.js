import * as THREE from 'three';

/**
 * TerrainTextures — procedural canvas textures for the village ground.
 * Generates:
 *  - Laterite soil: color map, normal map, roughness map
 *  - Irregular stone paving: color map, normal map, roughness map
 *  - 0 KB download, generated once, shared across meshes
 */
export class TerrainTextures {
  static _seed() {
    let s = 1234567;
    return () => {
      s = (s * 9301 + 49297) % 233280;
      return s / 233280;
    };
  }

  static laterite() {
    const s = 512;
    const c = document.createElement('canvas');
    c.width = c.height = s;
    const ctx = c.getContext('2d');
    const rnd = this._seed();

    ctx.fillStyle = '#8a5430';
    ctx.fillRect(0, 0, s, s);

    for (let i = 0; i < 80; i++) {
      const x = rnd() * s, y = rnd() * s;
      const r = 30 + rnd() * 90;
      const dark = rnd() < 0.4;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, dark ? 'rgba(80,42,18,0.25)' : 'rgba(195,140,88,0.22)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 500; i++) {
      ctx.fillStyle = `rgba(${110+rnd()*60}, ${70+rnd()*40}, ${35+rnd()*25}, 0.13)`;
      ctx.fillRect(rnd()*s, rnd()*s, 15 + rnd()*45, 1 + rnd()*2);
    }
    for (let i = 0; i < 4000; i++) {
      const r = rnd() * 1.4;
      ctx.fillStyle = rnd() < 0.5
        ? `rgba(${200+rnd()*40}, ${150+rnd()*40}, ${90+rnd()*30}, 0.5)`
        : `rgba(${40+rnd()*30}, ${20+rnd()*20}, ${10+rnd()*10}, 0.55)`;
      ctx.beginPath(); ctx.arc(rnd()*s, rnd()*s, r, 0, Math.PI*2); ctx.fill();
    }
    for (let i = 0; i < 14; i++) {
      const x = rnd() * s, y = rnd() * s, r = 25 + rnd() * 60;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(50,28,12,0.32)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI*2); ctx.fill();
    }

    const color = new THREE.CanvasTexture(c);
    color.wrapS = color.wrapT = THREE.RepeatWrapping;
    color.repeat.set(20, 20);
    color.anisotropy = 4;
    color.needsUpdate = true;

    return {
      color,
      normal: this._soilNormalMap(),
      roughness: this._soilRoughnessMap(),
    };
  }

  static _soilNormalMap() {
    const s = 256;
    const c = document.createElement('canvas');
    c.width = c.height = s;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(s, s);
    const rnd = this._seed();

    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const n = (Math.sin(x * 0.15) * Math.cos(y * 0.13) + Math.sin(x * 0.5 + y * 0.4)) * 0.5;
        const v = Math.floor(128 + n * 40 + (rnd() - 0.5) * 18);
        const i = (y * s + x) * 4;
        img.data[i + 0] = 128;
        img.data[i + 1] = 128 + Math.floor(n * 25);
        img.data[i + 2] = v;
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(20, 20);
    tex.needsUpdate = true;
    return tex;
  }

  static _soilRoughnessMap() {
    const s = 256;
    const c = document.createElement('canvas');
    c.width = c.height = s;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(s, s);
    const rnd = this._seed();
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const n = (Math.sin(x * 0.07) + Math.cos(y * 0.09) + rnd() * 0.5) * 0.25;
        const v = Math.floor(200 + n * 55);
        const i = (y * s + x) * 4;
        img.data[i + 0] = v;
        img.data[i + 1] = v;
        img.data[i + 2] = v;
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(20, 20);
    tex.needsUpdate = true;
    return tex;
  }

  static stone() {
    const s = 512;
    const c = document.createElement('canvas');
    c.width = c.height = s;
    const ctx = c.getContext('2d');
    const rnd = this._seed();

    ctx.fillStyle = '#6e5a45';
    ctx.fillRect(0, 0, s, s);

    // Irregular polygonal stones across the tile
    const cell = 64;
    const points = [];
    for (let gy = 0; gy < s; gy += cell) {
      for (let gx = 0; gx < s; gx += cell) {
        const jx = gx + cell / 2 + (rnd() - 0.5) * 22;
        const jy = gy + cell / 2 + (rnd() - 0.5) * 22;
        points.push({ x: jx, y: jy });
      }
    }

    for (const p of points) {
      const w = 50 + rnd() * 30;
      const h = 42 + rnd() * 26;
      const rot = (rnd() - 0.5) * 0.6;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(rot);

      // drop shadow
      ctx.fillStyle = 'rgba(30,20,10,0.65)';
      ctx.fillRect(-w/2 + 3, -h/2 + 3, w, h);

      // stone colour (variation)
      const base = 70 + rnd() * 50;
      const r = base + rnd() * 30;
      const g = base + rnd() * 25;
      const b = base + rnd() * 15;
      ctx.fillStyle = `rgb(${Math.floor(r)}, ${Math.floor(g)}, ${Math.floor(b)})`;
      ctx.fillRect(-w/2, -h/2, w, h);

      // lighter top edge
      ctx.fillStyle = `rgba(220,210,200,0.35)`;
      ctx.fillRect(-w/2, -h/2, w, 3);

      // moss speckles
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = `rgba(${70 + rnd()*30}, ${110 + rnd()*40}, ${50 + rnd()*20}, 0.35)`;
        ctx.fillRect(-w/2 + rnd()*w, -h/2 + rnd()*h, 4, 4);
      }
      ctx.restore();
    }

    const color = new THREE.CanvasTexture(c);
    color.wrapS = color.wrapT = THREE.RepeatWrapping;
    color.repeat.set(6, 6);
    color.anisotropy = 4;
    color.needsUpdate = true;

    return {
      color,
      normal: this._stoneNormalMap(),
      roughness: this._stoneRoughnessMap(),
    };
  }

  static _stoneNormalMap() {
    const s = 256;
    const c = document.createElement('canvas');
    c.width = c.height = s;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(s, s);
    const rnd = this._seed();
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const n = Math.sin(x * 0.4) * Math.cos(y * 0.35) + Math.sin((x+y) * 0.8) * 0.3;
        const v = 128 + Math.floor(n * 30 + (rnd() - 0.5) * 16);
        const i = (y * s + x) * 4;
        img.data[i + 0] = 128;
        img.data[i + 1] = 128 + Math.floor(n * 20);
        img.data[i + 2] = v;
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(6, 6);
    tex.needsUpdate = true;
    return tex;
  }

  static _stoneRoughnessMap() {
    const s = 256;
    const c = document.createElement('canvas');
    c.width = c.height = s;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(s, s);
    const rnd = this._seed();
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const v = 140 + Math.floor(rnd() * 90);
        const i = (y * s + x) * 4;
        img.data[i + 0] = v;
        img.data[i + 1] = v;
        img.data[i + 2] = v;
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(6, 6);
    tex.needsUpdate = true;
    return tex;
  }
}