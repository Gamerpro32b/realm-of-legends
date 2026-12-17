import * as THREE from 'three';

/**
 * Create a billboard quad from a texture URL.
 */
export function makeBillboard(textureLoader, url, size = 1, height = null) {
  const h = height ?? size;
  const geo = new THREE.PlaneGeometry(size, h);

  return new Promise((resolve, reject) => {
    textureLoader.load(
      url,
      (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        const mat = new THREE.MeshBasicMaterial({
          map: tex,
          transparent: true,
          alphaTest: 0.4,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const mesh = new THREE.Mesh(geo, mat);
        resolve(mesh);
      },
      undefined,
      (err) => {
        console.warn('[LODHelper] Billboard texture failed:', url, err);
        reject(err);
      }
    );
  });
}

/**
 * Create a cheap low-poly tree for LOD1 (mid distance).
 * ~80 triangles total. Looks like a tree — trunk + 3 stacked canopy layers.
 */
export function makeCheapTree() {
  const group = new THREE.Group();

  // ---- Trunk (cylinder, 8 sides) ----
  const trunkGeo = new THREE.CylinderGeometry(0.12, 0.22, 2.8, 8);
  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x5a3d24,
    roughness: 1.0,
  });
  const trunk = new THREE.Mesh(trunkGeo, trunkMat);
  trunk.position.y = 1.4;
  trunk.castShadow = true;
  group.add(trunk);

  // ---- Canopy: 3 stacked cones (like a layered tree) ----
  const leafMat = new THREE.MeshStandardMaterial({
    color: 0x3a6a2a,
    roughness: 1.0,
    side: THREE.DoubleSide,
  });

  // Bottom canopy — widest
  const c1 = new THREE.Mesh(new THREE.ConeGeometry(1.6, 1.6, 8), leafMat);
  c1.position.y = 3.4;
  c1.castShadow = true;
  group.add(c1);

  // Middle canopy — narrower
  const c2 = new THREE.Mesh(new THREE.ConeGeometry(1.2, 1.4, 8), leafMat);
  c2.position.y = 4.4;
  c2.castShadow = true;
  group.add(c2);

  // Top canopy — smallest, pointed tip
  const c3 = new THREE.Mesh(new THREE.ConeGeometry(0.7, 1.2, 8), leafMat);
  c3.position.y = 5.4;
  c3.castShadow = true;
  group.add(c3);

  return group;
}