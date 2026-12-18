import * as THREE from 'three';

/**
 * ChunkManager — infinite/streamed chunk shifter for Android performance.
 * Keeps one active 200x200 chunk centered around the player.
 * When player moves > threshold from chunk center, shifts the chunk grid
 * and triggers a rebuild of terrain, vegetation and collisions seamlessly.
 */
export class ChunkManager {
  constructor(game, systems, options = {}) {
    this.game = game;
    this.systems = systems; // { terrain, trees, rocks, grass, collisions }
    this.chunkSize = options.chunkSize ?? 200;
    this.shiftThreshold = options.shiftThreshold ?? 45; // shift when player is 45m from chunk center

    this.currentChunkX = 0;
    this.currentChunkZ = 0;
    this.centerX = 0;
    this.centerZ = 0;
    this._player = null;
    this._shifting = false;
  }

  update(_delta, _elapsed) {
    if (this._shifting) return;

    if (!this._player) {
      this._player = this.game.systems.find(
        s => s.position && s.input && s.constructor.name === 'PlayerSystem'
      );
      if (!this._player) return;
    }

    const px = this._player.position.x;
    const pz = this._player.position.z;

    const dx = px - this.centerX;
    const dz = pz - this.centerZ;

    if (Math.abs(dx) > this.shiftThreshold || Math.abs(dz) > this.shiftThreshold) {
      this._shiftChunk(px, pz);
    }
  }

  async _shiftChunk(px, pz) {
    this._shifting = true;

    // Snap new chunk center to chunkSize grid
    const newCenterX = Math.round(px / this.chunkSize) * this.chunkSize;
    const newCenterZ = Math.round(pz / this.chunkSize) * this.chunkSize;

    this.centerX = newCenterX;
    this.centerZ = newCenterZ;
    this.currentChunkX = newCenterX / this.chunkSize;
    this.currentChunkZ = newCenterZ / this.chunkSize;

    console.log(`[ChunkManager] Shifting to chunk (${this.currentChunkX}, ${this.currentChunkZ}) at world (${newCenterX}, ${newCenterZ})`);

    const { terrain, trees, rocks, grass, collisions } = this.systems;

    // 1. Clear old collision obstacles
    if (collisions && collisions.obstacles) {
      collisions.obstacles.length = 0;
    }

    // 2. Rebuild terrain around new center
    if (terrain && terrain.rebuildAt) {
      terrain.rebuildAt(newCenterX, newCenterZ);
    }

    // 3. Reload/re-center vegetation systems around new center
    if (trees && trees.recenterAt) {
      trees.recenterAt(newCenterX, newCenterZ);
    }
    if (rocks && rocks.recenterAt) {
      rocks.recenterAt(newCenterX, newCenterZ);
    }
    if (grass && grass.recenterAt) {
      grass.recenterAt(newCenterX, newCenterZ);
    }

    // Small delay to let GPU settle, avoids hitch
    this._shifting = false;
  }
}