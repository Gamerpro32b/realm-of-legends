import * as THREE from 'three';

// --- Scene setup ---
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1a1208);

// --- Camera ---
const camera = new THREE.PerspectiveCamera(
  60,
  window.innerWidth / window.innerHeight,
  0.1,
  1000
);
camera.position.set(0, 3, 8);
camera.lookAt(0, 0, 0);

// --- Renderer ---
const canvas = document.getElementById('game-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;

// --- Lighting ---
const ambient = new THREE.AmbientLight(0xffe4b5, 0.5);
scene.add(ambient);

const sun = new THREE.DirectionalLight(0xfff2cc, 1.5);
sun.position.set(5, 10, 5);
sun.castShadow = true;
scene.add(sun);

// --- Test ground (temporary) ---
const groundGeo = new THREE.PlaneGeometry(30, 30);
const groundMat = new THREE.MeshStandardMaterial({
  color: 0x8b4513,
  roughness: 0.9,
});
const ground = new THREE.Mesh(groundGeo, groundMat);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// --- Test cube (temporary - proves 3D rendering) ---
const cubeGeo = new THREE.BoxGeometry(1.5, 1.5, 1.5);
const cubeMat = new THREE.MeshStandardMaterial({
  color: 0xd4af37,
  metalness: 0.3,
  roughness: 0.4,
});
const cube = new THREE.Mesh(cubeGeo, cubeMat);
cube.position.y = 0.75;
cube.castShadow = true;
scene.add(cube);

// --- Hide loading screen ---
const loading = document.getElementById('loading');
if (loading) loading.style.display = 'none';

// --- Resize handling ---
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// --- Render loop ---
const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const elapsed = clock.getElapsedTime();
  cube.rotation.x = elapsed * 0.6;
  cube.rotation.y = elapsed * 0.9;
  renderer.render(scene, camera);
}
animate();