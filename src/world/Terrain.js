import * as THREE from 'three';

/**
 * TerrainSystem — procedural African savannah terrain.
 * Generates rolling hills and valleys using layered sine noise.
 * No textures — uses vertex colors for natural red-earth variation.
 */
export class TerrainSystem {
  constructor(game, options = {}) {
    this.game = game;

    this.size         = options.size         ?? 200;   // terrain width/length (world units)
    this.segments     = options.segments     ?? 128;   // mesh resolution
    this.maxHeight    = options.maxHeight    ?? 12;    // tallest hill
    this.hillScale    = options.hillScale    ?? 0.05;  // large hill frequency
    this.detailScale  = options.detailScale  ?? 0.25;  // small bump frequency

    this._buildMesh();
  }

  /**
   * Height function — returns Y for a given (x, z) coordinate.
   * Also used by other systems (trees, rocks) to place objects on the ground.
   */
  heightAt(x, z) {
    // Layered sine waves — gives smooth, natural-looking rolling hills.
    const h1 = Math.sin(x * this.hillScale) * Math.cos(z * this.hillScale) * this.maxHeight * 0.5;
    const h2 = Math.sin(x * this.hillScale * 2.3 + 1.7) * Math.cos(z * this.hillScale * 2.3 + 0.9) * this.maxHeight * 0.25;
    const h3 = Math.sin(x * this.detailScale * 1.1) * Math.cos(z * this.detailScale * 1.1) * this.maxHeight * 0.08;
    return h1 + h2 + h3;
  }

  _buildMesh() {
    // Build the geometry — a flat grid we then "push up" using heightAt.
    const geo = new THREE.PlaneGeometry(this.size, this.size, this.segments, this.segments);
    geo.rotateX(-Math.PI / 2); // lay it flat on the XZ plane

    const positions = geo.attributes.position;
    const colors = new Float32Array(positions.count * 3);

    // Two earth tones for color variation
    const darkEarth  = new THREE.Color(0x6b3410);
    const lightEarth = new THREE.Color(0xa06a3a);
    const grassPatch = new THREE.Color(0x7a6a3a);

    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i);
      const z = positions.getZ(i);
      const y = this.heightAt(x, z);
      positions.setY(i, y);

      // Color: mix red-earth tones based on height (higher = lighter/grassier)
      const t = THREE.MathUtils.clamp((y / this.maxHeight + 0.5), 0, 1);
      const earth = darkEarth.clone().lerp(lightEarth, t);

      // Occasional grass-tinted patches on high ground
      if (y > this.maxHeight * 0.35) {
        const patch = Math.sin(x * 0.2) * Math.cos(z * 0.2);
        if (patch > 0.5) {
          earth.lerp(grassPatch, 0.4);
        }
      }

      colors[i * 3]     = earth.r;
      colors[i * 3 + 1] = earth.g;
      colors[i * 3 + 2] = earth.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.95,
      metalness: 0.0,
      flatShading: false,
    });

    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.receiveShadow = true;
    this.mesh.castShadow = false;

    this.game.scene.add(this.mesh);
  }

  /**
   * Called every frame by the Game loop.
   * Static terrain — nothing to animate yet.
   */
  update(_delta, _elapsed) {
    // Nothing to update yet.
  }
}