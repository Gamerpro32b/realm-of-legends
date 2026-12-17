import * as THREE from 'three';

/**
 * Create a billboard quad from a texture URL.
 * Billboards are 2-triangle planes that always face the camera — perfect LOD far geometry.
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
 * Create a cheap 3D fallback for far trees:
 * a simple cylinder trunk + billboard leaf canopy.
 */
export function makeCheapTree(color = 0x8b5a2b) {
  const group = new THREE.Group();

  const trunkGeo = new THREE.CylinderGeometry(0.15, 0.25, 2.5, 6);
  const trunkMat = new THREE.MeshStandardMaterial({ color, roughness: 1.0 });
  const trunk = new THREE.Mesh(trunkGeo, trunkMat);
  trunk.position.y = 1.25;
  trunk.castShadow = true;
  group.add(trunk);

  // Canopy — simple flat pyramid (4 triangles) instead of thousands of leaf planes
  const canopyGeo = new THREE.ConeGeometry(1.4, 2.0, 4, 1, true);
  const canopyMat = new THREE.MeshStandardMaterial({
    color: 0x3a5a2a,
    roughness: 1.0,
    side: THREE.DoubleSide,
  });
  const canopy = new THREE.Mesh(canopyGeo, canopyMat);
  canopy.position.y = 3.5;
  canopy.castShadow = true;
  group.add(canopy);

  return group;
}