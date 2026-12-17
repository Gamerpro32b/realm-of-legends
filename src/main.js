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
import { TimeSystem } from './world/Time.js';
import { PlayerSystem } from './player/Player.js';
import { VirtualJoystick } from './player/Joystick.js';
import { assetManager } from './assets/AssetManager.js';

// --- Boot the game ---
const canvas = document.getElementById('game-canvas');
const game = new Game(canvas);

// --- Camera ---
const cameraSystem = new CameraSystem(game, {
  followSpeed: 4,
});
game.addSystem(cameraSystem);

// --- Time (day/night cycle) ---
const timeSystem = new TimeSystem({
  secondsPerMinute: 1,
  startHour: 8,
});
game.addSystem(timeSystem);

// --- Sky ---
const skySystem = new SkySystem(game, timeSystem);
game.addSystem(skySystem);

// --- Lighting ---
const lightingSystem = new LightingSystem(game, skySystem);
game.addSystem(lightingSystem);

// --- Terrain ---
const terrainSystem = new TerrainSystem(game, {
  size: 200,
  segments: 128,
  maxHeight: 12,
});
game.addSystem(terrainSystem);

// --- Collision system ---
const collisionsSystem = new CollisionsSystem();

// --- Trees (with distance culling + AssetManager cache) ---
const treeSystem = new TreeSystem(game, terrainSystem, {
  count: 40,
  areaSize: 180,
  minSpacing: 8,
  collisionRadius: 1.0,
  collisions: collisionsSystem,
  cullDistance: 50,
});
game.addSystem(treeSystem);
treeSystem.load();

// --- Rocks (with distance culling) ---
const rockSystem = new RockSystem(game, terrainSystem, {
  count: 60,
  areaSize: 180,
  minSpacing: 4,
  collisionRadius: 0.8,
  collisions: collisionsSystem,
  cullDistance: 40,
});
//game.addSystem(rockSystem);
//rockSystem.load();

// --- Grass (with distance culling) ---
const grassSystem = new GrassSystem(game, terrainSystem, {
  count: 800,
  areaSize: 180,
  minSpacing: 0.8,
  minHeight: 0.35,
  cullDistance: 30,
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

// --- Debug panel (top-left) with FPS meter + cache status ---
const debugDiv = document.createElement('div');
debugDiv.id = 'debug-panel';
Object.assign(debugDiv.style, {
  position: 'fixed',
  top: '10px',
  left: '10px',
  padding: '8px',
  background: 'rgba(0,0,0,0.75)',
  color: '#0f0',
  fontFamily: 'monospace',
  fontSize: '11px',
  zIndex: '999',
  pointerEvents: 'none',
  whiteSpace: 'pre',
  borderRadius: '4px',
});
document.body.appendChild(debugDiv);

const fpsData = {
  frames: 0,
  lastTime: performance.now(),
  fps: 0,
  avgFps: 0,
  minFps: 999,
  history: [],
};

// Cache status — refreshed once every 2 seconds
let cachedCount = -1;
let cacheCheckTimer = 0;

const debugSystem = {
  update(delta) {
    // FPS measurement
    fpsData.frames++;
    const now = performance.now();
    const elapsed = now - fpsData.lastTime;
    if (elapsed >= 500) {
      fpsData.fps = (fpsData.frames * 1000) / elapsed;
      fpsData.history.push(fpsData.fps);
      if (fpsData.history.length > 30) fpsData.history.shift();

      fpsData.avgFps = fpsData.history.reduce((a, b) => a + b, 0) / fpsData.history.length;
      fpsData.minFps = Math.min(...fpsData.history);

      fpsData.frames = 0;
      fpsData.lastTime = now;
    }

    // Cache status check every 2 seconds
    cacheCheckTimer += delta;
    if (cacheCheckTimer >= 2) {
      cacheCheckTimer = 0;
      assetManager.listCache().then((list) => { cachedCount = list.length; });
    }

    const h = timeSystem.getHour();
    const hh = Math.floor(h);
    const mm = Math.floor((h - hh) * 60);
    const timeStr = `${hh.toString().padStart(2, '0')}:${mm.toString().padStart(2, '0')}`;

    const info = game.renderer.info;
    const fpsColor = fpsData.fps >= 50 ? '#0f0' : fpsData.fps >= 30 ? '#ff0' : '#f44';

    debugDiv.innerHTML =
      `<span style="color:${fpsColor}">FPS: ${fpsData.fps.toFixed(0)} (avg ${fpsData.avgFps.toFixed(0)}, min ${fpsData.minFps.toFixed(0)})</span>\n` +
      `calls: ${info.render.calls}  tris: ${(info.render.triangles/1000).toFixed(0)}k\n` +
      `time: ${timeStr}\n` +
      `sunVis: ${skySystem.sunVisibility.toFixed(2)}\n` +
      `joy: (${joystick.x.toFixed(2)}, ${joystick.y.toFixed(2)})\n` +
      `player: (${playerSystem.position.x.toFixed(1)}, ${playerSystem.position.y.toFixed(1)}, ${playerSystem.position.z.toFixed(1)})\n` +
      `camYaw: ${cameraSystem.yaw.toFixed(2)}\n` +
      `obstacles: ${collisionsSystem.obstacles.length}\n` +
      `<span style="color:#0ff">cached: ${cachedCount}</span>`;
  },
};
game.addSystem(debugSystem);

// --- Show the scene ---
game.start();