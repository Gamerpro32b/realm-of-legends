import * as THREE from 'three';
import { Game } from './core/Game.js';
import { CameraSystem } from './rendering/Camera.js';
import { LightingSystem } from './rendering/Lighting.js';
import { SkySystem } from './rendering/Sky.js';
import { TerrainSystem } from './world/Terrain.js';
import { TreeSystem } from './world/Trees.js';
import { RockSystem } from './world/Rocks.js';
import { GrassSystem } from './world/Grass.js';
import { VillageSystem } from './world/Village.js';
import { NPCSystem } from './world/NPCs.js';
import { BirdSystem } from './world/Birds.js';
import { WeatherSystem } from './world/Weather.js';
import { AmbientParticles } from './world/AmbientParticles.js';
import { ZoneSystem } from './world/Zones.js';
import { ChunkManager } from './world/ChunkManager.js';
import { CollisionsSystem } from './world/Collisions.js';
import { TimeSystem } from './world/Time.js';
import { PlayerSystem } from './player/Player.js';
import { VirtualJoystick } from './player/Joystick.js';
import { assetManager } from './assets/AssetManager.js';
import { LoadingScreen } from './ui/LoadingScreen.js';
import { SaveManager } from './systems/SaveManager.js';
import { PlayerData } from './systems/PlayerData.js';
import { ShopUI } from './ui/ShopUI.js';
import { TraderUI } from './ui/TraderUI.js';
import { FoodMarketUI } from './ui/FoodMarketUI.js';
import { AlchemistUI } from './ui/AlchemistUI.js';
import { ElderHallUI } from './ui/ElderHallUI.js';
import { InventoryUI } from './ui/InventoryUI.js';
import { TrainingDummy } from './world/TrainingDummy.js';
import { CombatSystem } from './systems/CombatSystem.js';
import { WeaponAttachment } from './player/WeaponAttachment.js';
import { Boar } from './world/Boar.js';
import { ENEMY_DEFS } from './data/enemyData.js';
import { DodgeButton } from './ui/DodgeButton.js';
import { HUD } from './ui/HUD.js';
import { AltarSystem } from './systems/AltarSystem.js';
import { DeathScreen } from './ui/DeathScreen.js';
import { VillageNPCs } from './world/VillageNPCs.js';
import { AudioManager } from './systems/AudioManager.js';
import { WorldConnections } from './world/WorldConnections.js';
import { SavannahSystem } from './world/SavannahSystem.js';
import { RainforestSystem } from './world/RainforestSystem.js';
import { MoodSystem } from './world/MoodSystem.js';
import { RainforestCreatures } from './world/RainforestCreatures.js';
import { RiverlandsSystem } from './world/RiverlandsSystem.js';
import { TreasureChests } from './world/TreasureChests.js';

const canvas = document.getElementById('game-canvas');
const game = new Game(canvas);
const loading = new LoadingScreen();
const saveManager = new SaveManager();
const playerData = new PlayerData({ gold: 3000, level: 1 });
window.__player = playerData;

const tryLockLandscape = () => {
  try { if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {}); } catch (e) {}
  window.removeEventListener('touchstart', tryLockLandscape);
  window.removeEventListener('click', tryLockLandscape);
};
window.addEventListener('touchstart', tryLockLandscape, { once: true, passive: true });
window.addEventListener('click', tryLockLandscape, { once: true });

const cameraSystem = new CameraSystem(game, { followSpeed: 4 });
game.addSystem(cameraSystem);
const timeSystem = new TimeSystem({ secondsPerMinute: 0.35, startHour: 8 });
game.addSystem(timeSystem);
const skySystem = new SkySystem(game, timeSystem);
game.addSystem(skySystem);
const lightingSystem = new LightingSystem(game, skySystem);
game.addSystem(lightingSystem);
const terrainSystem = new TerrainSystem(game, { size: 200, segments: 128, maxHeight: 12 });
game.addSystem(terrainSystem);
const collisionsSystem = new CollisionsSystem();

const treeSystem = new TreeSystem(game, terrainSystem, { count: 40, areaSize: 180, minSpacing: 8, collisionRadius: 1.0, collisions: collisionsSystem, lod0Dist: 20, lod1Dist: 40 });
game.addSystem(treeSystem); treeSystem.load();
const rockSystem = new RockSystem(game, terrainSystem, { count: 60, areaSize: 180, minSpacing: 4, collisionRadius: 0.8, collisions: collisionsSystem, cullDistance: 20 });
game.addSystem(rockSystem); rockSystem.load();
const grassSystem = new GrassSystem(game, terrainSystem, { count: 200, areaSize: 180, minSpacing: 0.8, minHeight: 0.35, cullDistance: 15 });
game.addSystem(grassSystem); grassSystem.load();
const birdSystem = new BirdSystem(game, { count: 15, minRadius: 25, maxRadius: 80, minHeight: 15, maxHeight: 40, speed: 6 });
game.addSystem(birdSystem); birdSystem.load();
const weatherSystem = new WeatherSystem(game, { initialState: 'clear', blendSpeed: 0.6 });
game.addSystem(weatherSystem);
const ambientParticles = new AmbientParticles(game, { count: 120, areaSize: 32, height: 8 });
game.addSystem(ambientParticles);
const zoneSystem = new ZoneSystem(game);
game.addSystem(zoneSystem);

const playerSystem = new PlayerSystem(game, terrainSystem, cameraSystem, collisionsSystem, {
  modelPath: '/models/player_combat_final.glb', playerRadius: 0.5, playerData,
});
game.addSystem(playerSystem);

const shopUI = new ShopUI(game, playerData);
const traderUI = new TraderUI(game, playerData);
const foodMarketUI = new FoodMarketUI(game, playerData);
const alchemistUI = new AlchemistUI(game, playerData);
const elderHallUI = new ElderHallUI(game, playerData);
const inventoryUI = new InventoryUI(game, playerData);
window.__shopUI = shopUI; window.__traderUI = traderUI;
window.__foodMarketUI = foodMarketUI; window.__alchemistUI = alchemistUI;
window.__elderHallUI = elderHallUI; window.__inventoryUI = inventoryUI;

const hud = new HUD(game, playerData);
window.__hud = hud;

const audioManager = new AudioManager(game);
game.addSystem(audioManager);
window.__audio = audioManager;

const altarSystem = new AltarSystem(game, terrainSystem, playerSystem, playerData);
game.addSystem(altarSystem);
window.__altar = altarSystem;

const villageNPCs = new VillageNPCs(game, terrainSystem, collisionsSystem);
game.addSystem(villageNPCs);
window.__villageNPCs = villageNPCs;

let villageSystem = null;
let npcSystem = null;
let worldConnections = null;
let savannahSystem = null;
let rainforestSystem = null;
let moodSystem = null;
let rainforestCreatures = null;
let riverlandsSystem = null;
let treasureChests = null;

const weatherBtn = document.createElement('button');
weatherBtn.id = 'weather-toggle'; weatherBtn.textContent = 'Weather: Clear';
Object.assign(weatherBtn.style, { position: 'fixed', top: '52px', right: '10px', padding: '8px 12px', background: 'rgba(0,0,0,0.7)', color: '#fff', border: '1px solid #fff', borderRadius: '6px', fontFamily: 'monospace', fontSize: '12px', zIndex: '1000' });
const fullWeatherOrder = ['clear', 'rain', 'snow', 'fog'];
function nextAllowedWeather(current) {
  const allowed = zoneSystem.getAllowedWeather();
  const filtered = fullWeatherOrder.filter(w => allowed.includes(w));
  if (filtered.length === 0) return 'clear';
  let idx = filtered.indexOf(current);
  idx = (idx + 1) % filtered.length;
  return filtered[idx];
}
weatherBtn.addEventListener('click', () => {
  const next = nextAllowedWeather(weatherSystem.state);
  weatherSystem.setWeather(next);
  weatherBtn.textContent = 'Weather: ' + next.charAt(0).toUpperCase() + next.slice(1);
});
document.body.appendChild(weatherBtn);

const bagBtn = document.createElement('button');
bagBtn.id = 'bag-button'; bagBtn.innerHTML = '🎒';
Object.assign(bagBtn.style, { position: 'fixed', top: '170px', left: '10px', width: '52px', height: '52px', borderRadius: '50%', background: 'radial-gradient(circle at 30% 30%, #8a6a3a, #3a2b1c)', border: '3px solid #ffe4b5', color: '#fff', fontSize: '24px', lineHeight: '44px', textAlign: 'center', cursor: 'pointer', zIndex: '1050', boxShadow: '0 0 10px rgba(0,0,0,0.6)', touchAction: 'manipulation' });
bagBtn.addEventListener('click', () => {
  if (playerData.isDead) return;
  if (shopUI.open || traderUI.open || foodMarketUI.open || alchemistUI.open || elderHallUI.open) return;
  inventoryUI.toggle();
});
document.body.appendChild(bagBtn);

const chunkManager = new ChunkManager(game, {
  terrain: terrainSystem, trees: treeSystem, rocks: rockSystem, grass: grassSystem,
  collisions: collisionsSystem, zones: zoneSystem,
}, { triggerMargin: 4 });

function setGroupVisible(obj, visible) {
  if (!obj) return;
  if (obj.group) obj.group.visible = visible;
  else if (obj.scene) obj.scene.visible = visible;
}

function applyZoneToSystems(zoneId) {
  terrainSystem.setZone(zoneId);
  treeSystem.setZone(zoneId);
  rockSystem.setZone(zoneId);
  grassSystem.setZone(zoneId);

  const inVillage = zoneId === 'starting_village';
  const inSavannah = zoneId === 'golden_savannah';
  const inRainforest = zoneId === 'ancient_rainforest';
  const inRiverlands = zoneId === 'great_riverlands';

  if (worldConnections) worldConnections.updateZone(zoneId);
  if (savannahSystem) savannahSystem.setActive(inSavannah);
  if (rainforestSystem) rainforestSystem.setActive(inRainforest);
  if (moodSystem) moodSystem.setActive(inRainforest);
  if (rainforestCreatures) rainforestCreatures.setActive(inRainforest);
  if (riverlandsSystem) riverlandsSystem.setActive(inRiverlands);

  if (villageSystem) setGroupVisible(villageSystem, inVillage);
  if (villageNPCs) {
    if (villageNPCs.npcs) for (const n of villageNPCs.npcs) if (n.model) n.model.visible = inVillage;
    if (villageNPCs.villagers) for (const v of villageNPCs.villagers) if (v.model) v.model.visible = inVillage;
  }
  if (npcSystem && npcSystem.npcs) for (const n of npcSystem.npcs) if (n.model) n.model.visible = inVillage;
  const dummyObj = trainingDummy && (trainingDummy.group || trainingDummy.mesh || trainingDummy.model);
  if (dummyObj) dummyObj.visible = inVillage;

  treeSystem.meshGroups?.forEach(g => g.visible = inVillage);
  rockSystem.meshGroups?.forEach(g => g.visible = inVillage);
  grassSystem.meshGroups?.forEach(g => g.visible = inVillage);

  for (const b of boars) b.setActive(inVillage);
  for (const s of desertSnakes) s.setActive(inSavannah);
  for (const sc of desertScorpions) sc.setActive(inSavannah);
}

// Load a zone's ground and contents (used when travelling and when respawning)
function loadZone(zone) {
  terrainSystem.setZoneTerrain(zone.config.terrain);
  terrainSystem.rebuildAt(zone.x, zone.z);
  treeSystem.recenterAt(zone.x, zone.z);
  rockSystem.recenterAt(zone.x, zone.z);
  grassSystem.recenterAt(zone.x, zone.z);
  zoneSystem.currentZone = zone;
  audioManager.updateZone(zone.id);
  applyZoneToSystems(zone.id);
  const allowed = zoneSystem.getAllowedWeather();
  if (!allowed.includes(weatherSystem.state)) {
    const fallback = allowed[0] || 'clear';
    weatherSystem.setWeather(fallback);
    weatherBtn.textContent = 'Weather: ' + fallback.charAt(0).toUpperCase() + fallback.slice(1);
  }
}

chunkManager.onZoneBoundary = (nextZone, prevZone) => {
  if (inventoryUI.open) inventoryUI.close();
  if (shopUI.open) shopUI.close();
  if (traderUI.open) traderUI.close();
  if (foodMarketUI.open) foodMarketUI.close();
  if (alchemistUI.open) alchemistUI.close();
  if (elderHallUI.open) elderHallUI.close();
  loading.show(`Entering ${nextZone.name}`, nextZone.climate.toUpperCase() + ' climate');
  playerSystem.input.x = 0; playerSystem.input.y = 0;
  loading.animateProgress(1400, () => {
    const dx = nextZone.x - prevZone.x, dz = nextZone.z - prevZone.z;
    const len = Math.hypot(dx, dz) || 1;
    const nx = dx / len, nz = dz / len;
    const safeHalf = 80;
    const tx = nextZone.x - nx * safeHalf;
    const tz = nextZone.z - nz * safeHalf;

    loadZone(nextZone);
    zoneSystem.showZoneBanner(nextZone);
    playerSystem.position.x = tx; playerSystem.position.z = tz;
    playerSystem.position.y = terrainSystem.heightAt(tx, tz) + 2;
    setTimeout(() => { loading.hide(); chunkManager.finishLoading(); }, 150);
  });
};
game.addSystem(chunkManager);

const joystick = new VirtualJoystick();
game.addSystem(joystick);

const trainingDummy = new TrainingDummy(game, terrainSystem, 10, 6);
const boarDef = ENEMY_DEFS.boar;
const boars = boarDef.spawns.map(s => new Boar(game, terrainSystem, null, boarDef, s.x, s.z));

const snakeDef = ENEMY_DEFS.desert_snake;
const desertSnakes = snakeDef.spawns.map(s => new Boar(game, terrainSystem, null, snakeDef, s.x, s.z));

const scorpionDef = ENEMY_DEFS.desert_scorpion;
const desertScorpions = scorpionDef.spawns.map(s => new Boar(game, terrainSystem, null, scorpionDef, s.x, s.z));

const allEnemies = [...boars, ...desertSnakes, ...desertScorpions];

const deathScreen = new DeathScreen(game, playerData, () => respawnAtAltar());
window.__death = deathScreen;

const combatSystem = new CombatSystem(game, playerSystem, playerData, [trainingDummy], allEnemies, () => {
  deathScreen.show();
});
combatSystem.audio = audioManager;
for (const e of allEnemies) {
  e.combat = combatSystem;
  e.audio = audioManager;
}
const weaponAttachment = new WeaponAttachment(playerSystem, playerData);
const dodgeButton = new DodgeButton(playerSystem);
window.__dummy = trainingDummy;
window.__boars = boars;
window.__snakes = desertSnakes;
window.__scorpions = desertScorpions;
window.__combat = combatSystem;
window.__weapon = weaponAttachment;
window.__dodge = dodgeButton;

function respawnAtAltar() {
  let altar = null;
  if (playerData.boundAltarId) {
    altar = window.__altar?.altars.find(a => a.def.id === playerData.boundAltarId) || null;
  }
  const homeX = altar ? altar.worldX : 0;
  const homeZ = altar ? altar.worldZ : 0;

  // Load the altar's zone first, so the ground under you is the right one
  const homeZone = zoneSystem.getZoneById(altar ? altar.def.zoneId : 'starting_village');
  if (homeZone && homeZone !== zoneSystem.currentZone) loadZone(homeZone);

  playerSystem.position.x = homeX;
  playerSystem.position.z = homeZ;
  playerSystem.position.y = terrainSystem.heightAt(homeX, homeZ) + 2;
  playerSystem.rotationY = 0;
  playerData.isDead = false;
  playerData.health = playerData.maxHealth;
  playerData.stamina = playerData.maxStamina;
  playerData.hunger = Math.max(playerData.hunger, 60);
  playerData.isBlocking = false;
  playerData._emit();

  playerSystem.resetAfterDeath();
  deathScreen.hide();
  loading.show('Returning to altar', 'The spirits restore you');
  loading.animateProgress(1400, () => { loading.hide(); });
}
window.__respawn = respawnAtAltar;

const wireSystem = {
  update(delta, elapsed) {
    playerData.tickBuffs(delta);
    trainingDummy.update(delta);
    combatSystem.update(delta);
    weaponAttachment.update();
    for (const b of boars) b.update(delta, playerSystem.position);
    for (const s of desertSnakes) s.update(delta, playerSystem.position);
    for (const sc of desertScorpions) sc.update(delta, playerSystem.position);
    villageNPCs.update(delta);
    if (savannahSystem) savannahSystem.update(delta, elapsed);
    if (rainforestSystem) rainforestSystem.update(delta, elapsed);
    if (rainforestCreatures) rainforestCreatures.update(delta);
    if (riverlandsSystem) riverlandsSystem.update(delta, elapsed);
    if (treasureChests) treasureChests.update(delta);

    if (playerData.isDead) {
      playerSystem.input.x = 0; playerSystem.input.y = 0;
      return;
    }

    if (shopUI.open || inventoryUI.open || traderUI.open || foodMarketUI.open || alchemistUI.open || elderHallUI.open) {
      playerSystem.input.x = 0; playerSystem.input.y = 0;
      return;
    }
    playerSystem.input.x = joystick.x;
    playerSystem.input.y = joystick.y;
    // While diving, aim lower so the camera follows you under the water
    const lift = 1.6 - Math.min(1.3, playerSystem._diveDepth || 0);
    cameraSystem.setTarget(new THREE.Vector3(
      playerSystem.position.x, playerSystem.position.y + lift, playerSystem.position.z
    ));
  },
};
game.addSystem(wireSystem);

const debugDiv = document.createElement('div');
debugDiv.id = 'debug-panel';
Object.assign(debugDiv.style, { position: 'fixed', top: '10px', left: '10px', padding: '8px', background: 'rgba(0,0,0,0.75)', color: '#0f0', fontFamily: 'monospace', fontSize: '11px', zIndex: '999', pointerEvents: 'none', whiteSpace: 'pre', borderRadius: '4px' });
document.body.appendChild(debugDiv);

const fpsData = { frames: 0, lastTime: performance.now(), fps: 0, avgFps: 0, minFps: 999, history: [] };
let cachedCount = -1, cacheCheckTimer = 0, domUpdateTimer = 0, autosaveTimer = 0;

const debugSystem = {
  update(delta) {
    fpsData.frames++;
    const now = performance.now();
    const elapsed = now - fpsData.lastTime;
    if (elapsed >= 500) {
      fpsData.fps = (fpsData.frames * 1000) / elapsed;
      fpsData.history.push(fpsData.fps);
      if (fpsData.history.length > 30) fpsData.history.shift();
      fpsData.avgFps = fpsData.history.reduce((a, b) => a + b, 0) / fpsData.history.length;
      fpsData.minFps = Math.min(...fpsData.history);
      fpsData.frames = 0; fpsData.lastTime = now;
    }
    cacheCheckTimer += delta;
    if (cacheCheckTimer >= 2) { cacheCheckTimer = 0; assetManager.listCache().then((list) => { cachedCount = list.length; }); }
    autosaveTimer += delta;
    if (autosaveTimer >= 10) {
      autosaveTimer = 0;
      const pd = playerData.toJSON();
      saveManager.save({
        playerX: playerSystem.position.x, playerY: playerSystem.position.y, playerZ: playerSystem.position.z,
        zoneId: zoneSystem.zoneId, weather: weatherSystem.state, hour: timeSystem.getHour(), ...pd,
      });
    }
    domUpdateTimer += delta;
    if (domUpdateTimer < 0.5) return;
    domUpdateTimer = 0;
    const h = timeSystem.getHour();
    const hh = Math.floor(h); const mm = Math.floor((h - hh) * 60);
    const timeStr = `${hh.toString().padStart(2, '0')}:${mm.toString().padStart(2, '0')}`;
    const info = game.renderer.info;
    const fpsColor = fpsData.fps >= 50 ? '#0f0' : fpsData.fps >= 30 ? '#ff0' : '#f44';
    const alive = allEnemies.filter(e => e.alive).length;
    debugDiv.innerHTML =
      `<span style="color:${fpsColor}">FPS: ${fpsData.fps.toFixed(0)} (avg ${fpsData.avgFps.toFixed(0)}, min ${fpsData.minFps.toFixed(0)})</span>\n` +
      `calls: ${info.render.calls}  tris: ${(info.render.triangles/1000).toFixed(0)}k\n` +
      `time: ${timeStr}\n` +
      `zone: ${zoneSystem.zoneId}\n` +
      `player: (${playerSystem.position.x.toFixed(1)}, ${playerSystem.position.z.toFixed(1)})\n` +
      `gold: ${playerData.gold}  lv: ${playerData.level}  hp: ${Math.round(playerData.health)}/${playerData.maxHealth}  sta: ${Math.round(playerData.stamina)}/${playerData.maxStamina}\n` +
      `hunger: ${Math.round(playerData.hunger)}/${playerData.maxHunger}\n` +
      `inv: ${playerData.inventory.length} items\n` +
      `enemies alive: ${alive}/${allEnemies.length}\n` +
      `altar: ${playerData.boundAltarId || 'none'}\n` +
      `<span style="color:#0ff">cached: ${cachedCount}</span>`;
  },
};
game.addSystem(debugSystem);

window.__weather = weatherSystem; window.__zones = zoneSystem; window.__chunks = chunkManager;
window.__save = saveManager; window.__game = game; window.__terrain = terrainSystem;

(async () => {
  try {
    await zoneSystem.init();
    const startZone = zoneSystem.getZoneById('starting_village') || zoneSystem.zones[0];
    if (startZone && startZone.config) {
      terrainSystem.setZoneTerrain(startZone.config.terrain);
      terrainSystem.rebuildAt(startZone.x, startZone.z);
    }
    if (startZone && startZone.config) {
      villageSystem = new VillageSystem(game, terrainSystem, collisionsSystem, startZone.config);
      await villageSystem.load();
      game.addSystem(villageSystem);
      npcSystem = new NPCSystem(game, terrainSystem, collisionsSystem, villageSystem, shopUI, traderUI, foodMarketUI, alchemistUI, elderHallUI);
      game.addSystem(npcSystem);
      window.__npcs = npcSystem;
    }
    worldConnections = new WorldConnections(game, terrainSystem);
    game.addSystem(worldConnections);
    window.__connections = worldConnections;
    if (startZone) worldConnections.updateZone(startZone.id);

    savannahSystem = new SavannahSystem(game, terrainSystem, collisionsSystem);
    game.addSystem(savannahSystem);
    window.__savannah = savannahSystem;
    savannahSystem.setActive(startZone?.id === 'golden_savannah');

    rainforestSystem = new RainforestSystem(game, terrainSystem, collisionsSystem);
    game.addSystem(rainforestSystem);
    window.__rainforest = rainforestSystem;
    rainforestSystem.setActive(startZone?.id === 'ancient_rainforest');

    moodSystem = new MoodSystem(game, terrainSystem);

    rainforestCreatures = new RainforestCreatures(game, terrainSystem, collisionsSystem, combatSystem, audioManager);
    game.addSystem(rainforestCreatures);
    window.__rainforestCreatures = rainforestCreatures;
    rainforestCreatures.setActive(startZone?.id === 'ancient_rainforest');

    riverlandsSystem = new RiverlandsSystem(game, terrainSystem, collisionsSystem);
    game.addSystem(riverlandsSystem);
    window.__riverlands = riverlandsSystem;
    riverlandsSystem.setActive(startZone?.id === 'great_riverlands');

    treasureChests = new TreasureChests(game, terrainSystem, playerData);
    window.__treasureChests = treasureChests;

    applyZoneToSystems(startZone?.id || 'starting_village');

    playerSystem.position.set(6, terrainSystem.heightAt(6, 6) + 2, 6);
    game.addSystem(moodSystem);
  } catch (err) { console.error('[main] Startup failed (continuing anyway):', err); }
  finally {
    game.start();
    loading.hide();
    const bootDiv = document.getElementById('loading');
    if (bootDiv) bootDiv.style.display = 'none';
    const data = await saveManager.load();
    if (data) {
      if (typeof data.gold === 'number' || Array.isArray(data.inventory) || typeof data.level === 'number' || data.equipment) {
        playerData.fromJSON(data);
      }
      if (data.zoneId && data.zoneId !== 'starting_village') {
        const savedZone = zoneSystem.getZoneById(data.zoneId);
        if (savedZone) {
          zoneSystem.currentZone = savedZone;
          terrainSystem.setZoneTerrain(savedZone.config.terrain);
          terrainSystem.rebuildAt(savedZone.x, savedZone.z);
          treeSystem.recenterAt(savedZone.x, savedZone.z);
          rockSystem.recenterAt(savedZone.x, savedZone.z);
          grassSystem.recenterAt(savedZone.x, savedZone.z);
          audioManager.updateZone(savedZone.id);
          applyZoneToSystems(savedZone.id);
          playerSystem.position.x = savedZone.x;
          playerSystem.position.z = savedZone.z;
          playerSystem.position.y = terrainSystem.heightAt(savedZone.x, savedZone.z) + 2;
        }
      } else if (typeof data.playerX === 'number' && Math.abs(data.playerX) < 40 && Math.abs(data.playerZ) < 40) {
        playerSystem.position.x = data.playerX;
        playerSystem.position.z = data.playerZ;
        playerSystem.position.y = terrainSystem.heightAt(data.playerX, data.playerZ) + 2;
      }
      if (data.weather) { weatherSystem.setWeather(data.weather); weatherBtn.textContent = 'Weather: ' + data.weather.charAt(0).toUpperCase() + data.weather.slice(1); }
      if (typeof data.hour === 'number') timeSystem.setHour(data.hour);
    }
    const curZone = zoneSystem.currentZone || zoneSystem.zones[0];
    if (curZone) audioManager.startForZone(curZone.id);
  }
})();
