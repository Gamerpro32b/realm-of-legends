/**
 * ChunkManager — now acts as a ZoneGateManager.
 * Does NOT shift terrain silently anymore (that caused the fast-moving bug).
 * Instead, it detects when the player crosses the current zone boundary and
 * exposes a callback so main.js can show a Loading Screen and switch zones.
 */
export class ChunkManager {
  constructor(game, systems, options = {}) {
    this.game = game;
    this.systems = systems; // { terrain, trees, rocks, grass, collisions, zones }
    this.triggerDistance = options.triggerDistance ?? 92; // near edge of 200x200

    this._player = null;
    this._cooldown = 0;
    this._pendingZone = null;
  }

  update(delta, _elapsed) {
    if (this._cooldown > 0) this._cooldown -= delta;

    if (!this._player) {
      this._player = this.game.systems.find(
        s => s.position && s.input && s.constructor.name === 'PlayerSystem'
      );
      if (!this._player) return;
    }

    const px = this._player.position.x;
    const pz = this._player.position.z;

    // If we have zones, check if player left current zone boundary
    const zones = this.systems.zones;
    if (!zones || !zones.currentZone) return;

    const z = zones.currentZone;
    const halfW = z.width / 2;
    const halfD = z.depth / 2;

    // Check if player is outside the current zone rectangle
    const outX = px < z.x - halfW || px > z.x + halfW;
    const outZ = pz < z.z - halfD || pz > z.z + halfD;

    if ((outX || outZ) && this._cooldown <= 0) {
      // Find the zone the player entered
      let nextZone = null;
      for (const candidate of zones.zones) {
        if (candidate === z) continue;
        const cw = candidate.width / 2;
        const cd = candidate.depth / 2;
        if (px >= candidate.x - cw && px <= candidate.x + cw &&
            pz >= candidate.z - cd && pz <= candidate.z + cd) {
          nextZone = candidate;
          break;
        }
      }

      if (nextZone) {
        this._pendingZone = nextZone;
        this._cooldown = 3.0; // prevent immediate re-trigger
        if (this.onZoneBoundary) {
          this.onZoneBoundary(nextZone, z);
        }
      }
    }
  }
}