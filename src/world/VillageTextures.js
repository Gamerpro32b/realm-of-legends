import * as THREE from 'three';

/**
 * VillageTextures — small procedural canvas textures (no downloads).
 * Gives mud-brick, thatch, and dirt materials a hand-made African village look.
 */
export class VillageTextures {
  static mudBrick() {
    const s = 128;
    const c = document.createElement('canvas');
    c.width = c.height = s;
    const ctx = c.getContext('2d');

    ctx.fillStyle = '#9c6b3e';
    ctx.fillRect(0, 0, s, s);

    // Subtle brick/mud blocks
    ctx.strokeStyle = 'rgba(70,40,18,0.35)';
    ctx.lineWidth = 2;
    for (let y = 0; y < s; y += 16) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(s, y);
      ctx.stroke();
      const offset = (y / 16) % 2 === 0 ? 0 : 16;
      for (let x = offset; x < s; x += 32) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 16);
        ctx.stroke();
      }
    }

    // Texture noise
    for (let i = 0; i < 400; i++) {
      ctx.fillStyle = `rgba(${60 + Math.random()*60}, ${35 + Math.random()*30}, ${15 + Math.random()*15}, 0.15)`;
      ctx.fillRect(Math.random()*s, Math.random()*s, 2, 2);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    tex.needsUpdate = true;
    return tex;
  }

  static thatch() {
    const s = 128;
    const c = document.createElement('canvas');
    c.width = c.height = s;
    const ctx = c.getContext('2d');

    ctx.fillStyle = '#c8a24b';
    ctx.fillRect(0, 0, s, s);

    // Vertical straw strands
    for (let i = 0; i < 200; i++) {
      const x = Math.random() * s;
      const y = Math.random() * s;
      const len = 10 + Math.random() * 25;
      ctx.strokeStyle = `rgba(${150 + Math.random()*70}, ${120 + Math.random()*50}, ${40 + Math.random()*30}, 0.5)`;
      ctx.lineWidth = 1 + Math.random();
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (Math.random() - 0.5) * 4, y + len);
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    tex.needsUpdate = true;
    return tex;
  }

  static dirt() {
    const s = 128;
    const c = document.createElement('canvas');
    c.width = c.height = s;
    const ctx = c.getContext('2d');

    ctx.fillStyle = '#6e411f';
    ctx.fillRect(0, 0, s, s);

    for (let i = 0; i < 800; i++) {
      ctx.fillStyle = `rgba(${40 + Math.random()*50}, ${25 + Math.random()*30}, ${10 + Math.random()*15}, 0.25)`;
      ctx.fillRect(Math.random()*s, Math.random()*s, 2 + Math.random()*3, 2 + Math.random()*3);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(4, 4);
    tex.needsUpdate = true;
    return tex;
  }
}