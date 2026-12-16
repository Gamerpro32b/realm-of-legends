import * as THREE from 'three';

/**
 * CameraSystem — third-person follow camera with touch-drag orbit.
 * Follows a target from behind, can rotate yaw by dragging on the screen.
 */
export class CameraSystem {
  constructor(game, options = {}) {
    this.game = game;
    this.camera = game.camera;

    this.target = new THREE.Vector3(0, 2, 0);

    // Orbit parameters
    this.distance = options.distance ?? 12;
    this.height   = options.height   ?? 7;
    this.yaw      = options.yaw      ?? 0;   // radians, 0 = behind player (+Z)
    this.followSpeed  = options.followSpeed  ?? 4;
    this.rotateSpeed  = options.rotateSpeed  ?? 0.005; // radians per pixel dragged

    this._desired = new THREE.Vector3();
    this._dragTouchId = null;
    this._lastDragX = 0;

    this._setupInput();
    this._applyInitialPosition();
  }

  _applyInitialPosition() {
    this._updateCameraPosition(1);
  }

  _setupInput() {
    // Touch drag on right half of screen (or anywhere not on the joystick).
    const isRightSide = (x) => x > window.innerWidth * 0.4;

    window.addEventListener('touchstart', (e) => {
      for (const t of e.changedTouches) {
        if (isRightSide(t.clientX) && this._dragTouchId === null) {
          this._dragTouchId = t.identifier;
          this._lastDragX = t.clientX;
          break;
        }
      }
    }, { passive: true });

    window.addEventListener('touchmove', (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === this._dragTouchId) {
          const dx = t.clientX - this._lastDragX;
          this._lastDragX = t.clientX;
          this.yaw -= dx * this.rotateSpeed;
          break;
        }
      }
    }, { passive: true });

    const endDrag = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === this._dragTouchId) {
          this._dragTouchId = null;
          break;
        }
      }
    };
    window.addEventListener('touchend', endDrag, { passive: true });
    window.addEventListener('touchcancel', endDrag, { passive: true });
  }

  setTarget(vec3) {
    this.target.copy(vec3);
  }

  /**
   * Returns the camera's current yaw — used by PlayerSystem to convert
   * joystick input into world-space movement directions.
   */
  getYaw() {
    return this.yaw;
  }

  update(delta, _elapsed) {
    this._updateCameraPosition(Math.min(1, this.followSpeed * delta));
  }

  _updateCameraPosition(lerpT) {
    // Position camera at yaw angle around the target
    const sinY = Math.sin(this.yaw);
    const cosY = Math.cos(this.yaw);
    this._desired.set(
      this.target.x + sinY * this.distance,
      this.target.y + this.height,
      this.target.z + cosY * this.distance
    );

    this.camera.position.lerp(this._desired, lerpT);
    this.camera.lookAt(this.target);
  }
}