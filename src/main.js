import * as THREE from 'three';
import { Game } from './core/Game.js';
import { CameraSystem } from './rendering/Camera.js';
import { LightingSystem } from './rendering/Lighting.js';
import { SkySystem } from './rendering/Sky.js';
import { TerrainSystem } from './world/Terrain.js';
import { TreeSystem } from './world/Trees.js';
import { RockSystem } from './world/Rocks.js';
import { GrassSystem } from './world/Grass.js';
import { CollisionsSystem } from './world/Collisions.js';
import { PlayerSystem } from './player/Player.js';
import { VirtualJoystick } from './player/Joystick.js';

// --- Boot the game ---
const canvas = document.getElementById('game-canvas');
const game = new Game(canvas);

// --- Systems ---
const cameraSystem = new CameraSystem(game, {
  followSpeed: 4,
});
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

// --- Collision system (shared between trees, rocks, player) ---
const collisionsSystem = new CollisionsSystem();

// --- Trees ---
const treeSystem = new TreeSystem(game, terrainSystem, {
  count: 40,
  areaSize: 180,
  minSpacing: 8,
  collisionRadius: 1.0,
  collisions: collisionsSystem,
});
game.addSystem(treeSystem);
treeSystem.load();

// --- Rocks ---
const rockSystem = new RockSystem(game, terrainSystem, {
  count: 60,
  areaSize: 180,
  minSpacing: 4,
  collisionRadius: 0.8,
  collisions: collisionsSystem,
});
game.addSystem(rockSystem);
rockSystem.load();

// --- Grass (no collisions — grass is walkable) ---
const grassSystem = new GrassSystem(game, terrainSystem, {
  count: 800,
  areaSize: 180,
  minSpacing: 0.8,
  minHeight: 0.35,
});
game.addSystem(grassSystem);
grassSystem.load();

// --- Player ---
const playerSystem = new PlayerSystem(game, terrainSystem, cameraSystem, collisionsSystem, {
  modelPath: '/models/player.glb',
  playerRadius: 0.5,
});
game.addSystem(playerSystem);

// --- Joystick ---
const joystick = new VirtualJoystick();
game.addSystem(joystick);

// --- Wire joystick → player input, camera → player position ---
const wireSystem = {
  update() {
    playerSystem.input.x = joystick.x;
    playerSystem.input.y = joystick.y;

    cameraSystem.setTarget(
      new THREE.Vector3(
        playerSystem.position.x,
        playerSystem.position.y + 1.6,
        playerSystem.position.z
      )
    );
  },
};
game.addSystem(wireSystem);

// --- Debug panel (top-left corner) ---
const debugDiv = document.createElement('div');
debugDiv.id = 'debug-panel';
Object.assign(debugDiv.style, {
  position: 'fixed',
  top: '10px',
  left: '10px',
  padding: '8px',
  background: 'rgba(0,0,0,0.7)',
  color: '#0f0',
  fontFamily: 'monospace',
  fontSize: '11px',
  zIndex: '999',
  pointerEvents: 'none',
  whiteSpace: 'pre',
});
document.body.appendChild(debugDiv);

const debugSystem = {
  update() {
    debugDiv.textContent =
      `joy: (${joystick.x.toFixed(2)}, ${joystick.y.toFixed(2)})\n` +
      `player: (${playerSystem.position.x.toFixed(1)}, ${playerSystem.position.y.toFixed(1)}, ${playerSystem.position.z.toFixed(1)})\n` +
      `rot: ${playerSystem.rotationY.toFixed(2)}\n` +
      `camYaw: ${cameraSystem.yaw.toFixed(2)}\n` +
      `camPos: (${cameraSystem.camera.position.x.toFixed(1)}, ${cameraSystem.camera.position.y.toFixed(1)}, ${cameraSystem.camera.position.z.toFixed(1)})\n` +
      `obstacles: ${collisionsSystem.obstacles.length}`;
  },
};
game.addSystem(debugSystem);

// --- Show the scene ---
game.start();