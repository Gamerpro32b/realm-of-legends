import * as THREE from 'three';

/**
 * TerrainSystem — procedural 200x200 terrain with red-earth vertex colors.
 * World-space continuous noise: heightAt(x, z) returns the same height for
 * the same world coords no matter where the chunk center is.
 * rebuildAt(cx, cz) recenters the mesh around (cx, cz) without visual jumps.
 */
export class TerrainSystem {
  constructor(game, options = {}) {
    this.game = game;
    this.size = options.size ?? 200;
    this.segments = options.segments ?? 128;
    this.maxHeight = options.maxHeight ?? 12;

    this.centerX = options.centerX ?? 0;
    this.centerZ = options.centerZ ?? 0;

    this.mesh = null;
    this._build();
  }

  _build() {
    const geo = new THREE.PlaneGeometry(this.size, this.size, this.segments, this.segments);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);

    const lowColor = new THREE.Color(0x6b3410);
    const midColor = new THREE.Color(0x8b4513);
    const highColor = new THREE.Color(0xa0522d);
    const tempColor = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const localX = pos.getX(i);
      const localZ = pos.getZ(i);
      const worldX = localX + this.centerX;
      const worldZ = localZ + this.centerZ;

      const y = this._noiseHeight(worldX, worldZ);
      pos.setY(i, y);

      const t = THREE.MathUtils.clamp(y / this.maxHeight, 0, 1);
      if (t < 0.5) {
        tempColor.copy(lowColor).lerp(midColor, t * 2);
      } else {
        tempColor.copy(midColor).lerp(highColor, (t - 0.5) * 2);
      }
      colors[i * 3 + 0] = tempColor.r;
      colors[i * 3 + 1] = tempColor.g;
      colors[i * 3 + 2] = tempColor.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    geo.computeBoundingBox();
    geo.computeBoundingSphere();

    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.95,
      metalness: 0.0,
    });

    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.position.set(this.centerX, 0, this.centerZ);
    this.mesh.receiveShadow = true;
    this.mesh.castShadow = false;
    this.game.scene.add(this.mesh);
  }

  /** World-space continuous noise: same (x,z) → always same height */
  _noiseHeight(x, z) {
    const s1 = Math.sin(x * 0.03) * Math.cos(z * 0.03) * 4.0;
    const s2 = Math.sin(x * 0.07 + 1.3) * Math.cos(z * 0.05 + 2.1) * 2.0;
    const s3 = Math.sin(x * 0.15 + 0.7) * Math.cos(z * 0.12 + 0.3) * 0.8;
    const h = (s1 + s2 + s3 + 6.5) * 0.8;
    return Math.max(0, Math.min(this.maxHeight, h));
  }

  heightAt(worldX, worldZ) {
    return this._noiseHeight(worldX, worldZ);
  }

  /**
   * Recenter mesh at (cx, cz) in world coords.
   * The mesh geometry stays local (-100..+100), but we recompute heights
   * from world-space noise so the shape matches seamlessly.
   */
  rebuildAt(cx, cz) {
    this.centerX = cx;
    this.centerZ = cz;

    const geo = this.mesh.geometry;
    const pos = geo.attributes.position;
    const colors = geo.attributes.color;

    const lowColor = new THREE.Color(0x6b3410);
    const midColor = new THREE.Color(0x8b4513);
    const highColor = new THREE.Color(0xa0522d);
    const tempColor = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const localX = pos.getX(i);
      const localZ = pos.getZ(i);
      const worldX = localX + cx;
      const worldZ = localZ + cz;

      const y = this._noiseHeight(worldX, worldZ);
      pos.setY(i, y);

      const t = THREE.MathUtils.clamp(y / this.maxHeight, 0, 1);
      if (t < 0.5) {
        tempColor.copy(lowColor).lerp(midColor, t * 2);
      } else {
        tempColor.copy(midColor).lerp(highColor, (t - 0.5) * 2);
      }
      colors.setXYZ(i, tempColor.r, tempColor.g, tempColor.b);
    }

    pos.needsUpdate = true;
    colors.needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingBox();
    geo.computeBoundingSphere();

    this.mesh.position.set(cx, 0, cz);
  }

  update() {}
}