/**
 * ChunkManager — Zone Gate Manager.
 * - Detects when the player reaches a zone's safe boundary.
 * - Only allows zone transition when crossing through the road gate.
 * - Clamps the player back if no zone exists or if not on a gate.
 */
export class ChunkManager {
  constructor(game, systems, options = {}) {
    this.game = game;
    this.systems = systems;

    this.triggerMargin = options.triggerMargin ?? 4;

    this._player = null;
    this._cooldown = 0;
    this._loading = false;

    this.lastDirection = { x: 0, z: 0 };
  }

  update(delta, _elapsed) {
    if (this._cooldown > 0) this._cooldown -= delta;
    if (this._loading) return;

    if (!this._player) {
      this._player = this.game.systems.find(s => s.__isPlayerSystem === true);
      if (!this._player) return;
    }

    const zones = this.systems.zones;
    if (!zones || !zones.currentZone) return;

    const z = zones.currentZone;
    const px = this._player.position.x;
    const pz = this._player.position.z;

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
      const G = 7; // road gate half-width in metres
      const onGate =
        (dirX !== 0 && dirZ === 0 && Math.abs(localZ) <= G) ||
        (dirZ !== 0 && dirX === 0 && Math.abs(localX) <= G);

      const nextZone = this._findNextZone(z, dirX, dirZ);
      if (nextZone && onGate) {
        this.lastDirection = { x: dirX, z: dirZ };
        this._loading = true;
        this._cooldown = 3.0;
        if (this.onZoneBoundary) this.onZoneBoundary(nextZone, z);
      } else if (!nextZone || !onGate) {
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
      const dot = dx * dirX + dz * dirZ;
      if (dot <= 0) continue;
      const dist = Math.abs(dx) + Math.abs(dz);
      if (dist < bestDist) { bestDist = dist; best = c; }
    }
    return best;
  }

  finishLoading() { this._loading = false; }
}