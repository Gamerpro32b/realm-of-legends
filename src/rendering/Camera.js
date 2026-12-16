import * as THREE from 'three';

/**
 * CameraSystem — wraps the game's PerspectiveCamera.
 * For now: just sets up the camera position and lookAt.
 * Later: will follow the player, allow touch-drag rotation, zoom, etc.
 */
export class CameraSystem {
  constructor(game) {
    this.game = game;
    this.camera = game.camera;

    // Starting position — looking at the world origin from a slight height.
    this.camera.position.set(0, 4, 10);
    this.camera.lookAt(0, 1, 0);

    // Remember the point the camera is looking at (for follow logic later).
    this.target = new THREE.Vector3(0, 1, 0);
  }

  /**
   * Called every frame by the Game loop.
   * For now: does nothing — the camera stays in place.
   * Later: smoothly follow the player.
   */
  update(_delta, _elapsed) {
    // Reserved for future follow / orbit logic.
  }
}