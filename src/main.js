import * as THREE from 'three';
import { Game } from './core/Game.js';
import { CameraSystem } from './rendering/Camera.js';
import { LightingSystem } from './rendering/Lighting.js';
import { SkySystem } from './rendering/Sky.js';
import { CloudSystem } from './rendering/CloudSystem.js';

// --- Boot the game ---
const canvas = document.getElementById('game-canvas');
const game = new Game(canvas);

// --- Systems (ORDER: Lighting first, then Sky, then Clouds) ---
const cameraSystem = new CameraSystem(game);
game.addSystem(cameraSystem);

const lightingSystem = new LightingSystem(game);
game.addSystem(lightingSystem);

const skySystem = new SkySystem(game);
game.addSystem(skySystem);

const cloudSystem = new CloudSystem(game, skySystem);
game.addSystem(cloudSystem);

// --- Temporary test ground + cube (replaced in Phase C3+) ---
const groundGeo = new THREE.PlaneGeometry(80, 80);
const groundMat = new THREE.MeshStandardMaterial({
  color: 0xa06a3a,
  roughness: 0.9,
});
const ground = new THREE.Mesh(groundGeo, groundMat);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
game.scene.add(ground);

const cubeGeo = new THREE.BoxGeometry(1.5, 1.5, 1.5);
const cubeMat = new THREE.MeshStandardMaterial({
  color: 0xc9a227,
  metalness: 0.35,
  roughness: 0.45,
});
const cube = new THREE.Mesh(cubeGeo, cubeMat);
cube.position.y = 0.75;
cube.castShadow = true;
game.scene.add(cube);

const spinSystem = {
  update(_delta, elapsed) {
    cube.rotation.x = elapsed * 0.6;
    cube.rotation.y = elapsed * 0.9;
  },
};
game.addSystem(spinSystem);

// --- Show the scene ---
game.start();