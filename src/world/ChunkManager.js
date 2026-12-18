/**
 * ChunkManager — Zone Gate Manager (RPG Village layout).
 * Detects when the player reaches the safe edge of the current zone patch
 * and triggers the loading screen to move into the adjacent zone.
 * Keeps the player safely inside the 200x200 terrain patch.
 * No silent chunk shifting — prevents falling into void / fast-moving bug.
 */
export class ChunkManager {
  constructor(game, systems, options = {}) {
    this.game = game;
    this.systems = systems; // { terrain, trees, rocks, grass, collisions, zones }

    // Trigger 4m before the zone boundary so the player never reaches the void edge
    this.triggerMargin = options.triggerMargin ?? 4;

    // Main village entrance & north exit coordinates (scaled to 200x200 patch)
    this.villageEntranceZ = options.villageEntranceZ ?? -88;
    this.villageNorthExitZ = options.villageNorthExitZ ?? 88;

    this._player = null;
    this._cooldown = 0;
    this._loading = false;
  }

  update(delta, _elapsed) {
    if (this._cooldown > 0) this._cooldown -= delta;
    if (this._loading) return;

    if (!this._player) {
      this._player = this.game.systems.find(
        s => s.position && s.input && s.constructor.name === 'PlayerSystem'
      );
      if (!this._player) return;
    }

    const zones = this.systems.zones;
    if (!zones || !zones.currentZone) return;

    const z = zones.currentZone;
    const px = this._player.position.x;
    const pz = this._player.position.z;

    // Local coordinates relative to current zone center
    const localX = px - z.x;
    const localZ = pz - z.z;

    const halfW = z.width / 2 - this.triggerMargin;
    const halfD = z.depth / 2 - this.triggerMargin;

    let dirX = 0;
    let dirZ = 0;

    if (localX > halfW) dirX = 1;
    else if (localX < -halfW) dirX = -1;

    if (localZ > halfD) dirZ = 1;
    else if (localZ < -halfD) dirZ = -1;

    if ((dirX !== 0 || dirZ !== 0) && this._cooldown <= 0) {
      const nextZone = this._findNextZone(z, dirX, dirZ);
      if (nextZone) {
        this._loading = true;
        this._cooldown = 3.0;
        if (this.onZoneBoundary) {
          this.onZoneBoundary(nextZone, z);
        }
      } else {
        // No zone in that direction — gently push player back inside the safe boundary
        this._player.position.x -= dirX * 1.2;
        this._player.position.z -= dirZ * 1.2;
      }
    }
  }

  _findNextZone(current, dirX, dirZ) {
    const zones = this.systems.zones.zones;
    let best = null;
    let bestDist = Infinity;

    for (const c of zones) {
      if (c === current) continue;
      const dx = c.x - current.x;
      const dz = c.z - current.z;

      // Must match direction roughly
      const dot = dx * dirX + dz * dirZ;
      if (dot <= 0) continue;

      const dist = Math.abs(dx) + Math.abs(dz);
      if (dist < bestDist) {
        bestDist = dist;
        best = c;
      }
    }
    return best;
  }

  finishLoading() {
    this._loading = false;
  }
}