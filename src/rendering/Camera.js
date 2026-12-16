import * as THREE from 'three';

/**
 * CameraSystem — third-person follow camera.
 * Follows a target position from behind and above.
 */
export class CameraSystem {
  constructor(game, options = {}) {
    this.game = game;
    this.camera = game.camera;

    // Camera follows this position (set by PlayerSystem each frame)
    this.target = new THREE.Vector3(0, 2, 0);

    // Offset from target — behind (+Z) and above (+Y)
    this.distance = options.distance ?? 12;
    this.height   = options.height   ?? 7;

    // How quickly the camera catches up (higher = snappier)
    this.followSpeed = options.followSpeed ?? 4;

    // Temp vector to avoid allocations
    this._desired = new THREE.Vector3();

    // Initial position
    this._applyInitialPosition();
  }

  _applyInitialPosition() {
    this.camera.position.set(0, this.height, this.distance);
    this.camera.lookAt(this.target);
  }

  /**
   * Set the target the camera should follow (usually the player position).
   */
  setTarget(vec3) {
    this.target.copy(vec3);
  }

  update(delta, _elapsed) {
    // Desired camera position: target + offset
    this._desired.set(this.target.x, this.target.y + this.height, this.target.z + this.distance);

    // Smoothly move camera toward desired position
    const t = Math.min(1, this.followSpeed * delta);
    this.camera.position.lerp(this._desired, t);

    // Always look at the target
    this.camera.lookAt(this.target);
  }
}