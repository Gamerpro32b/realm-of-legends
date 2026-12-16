import * as THREE from 'three';
import { Game } from './core/Game.js';
import { CameraSystem } from './rendering/Camera.js';
import { LightingSystem } from './rendering/Lighting.js';
import { SkySystem } from './rendering/Sky.js';
import { TerrainSystem } from './world/Terrain.js';
import { TreeSystem } from './world/Trees.js';
import { RockSystem } from './world/Rocks.js';

// --- Boot the game ---
const canvas = document.getElementById('game-canvas');
const game = new Game(canvas);

// --- Systems ---
const cameraSystem = new CameraSystem(game);
game.addSystem(cameraSystem);

const lightingSystem = new LightingSystem(game);
game.addSystem(lightingSystem);

const skySystem = new SkySystem(game);
game.addSystem(skySystem);

const terrainSystem = new TerrainSystem(game, {
  size: 200,
  segments: 128,
  maxHeight: 12,
});
game.addSystem(terrainSystem);

// --- Trees (acacia scatter) ---
const treeSystem = new TreeSystem(game, terrainSystem, {
  count: 40,
  areaSize: 180,
  minSpacing: 8,
});
game.addSystem(treeSystem);
treeSystem.load();

// --- Rocks ---
const rockSystem = new RockSystem(game, terrainSystem, {
  count: 60,
  areaSize: 180,
  minSpacing: 4,
});
game.addSystem(rockSystem);
rockSystem.load();

// --- Camera position ---
game.camera.position.set(0, 14, 30);
game.camera.lookAt(0, 4, 0);

// --- Show the scene ---
game.start();