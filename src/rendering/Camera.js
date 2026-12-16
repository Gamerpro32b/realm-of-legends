import * as THREE from 'three';

/**
 * CameraSystem — free-orbit follow camera.
 * - Always follows the player (position = target + offset).
 * - Drag on the right half of the screen to orbit (yaw + pitch).
 * - View button cycles Close / Medium / Far.
 * - NOTHING else changes yaw — no fighting with player rotation.
 */
export class CameraSystem {
  constructor(game, options = {}) {
    this.game = game;
    this.camera = game.camera;

    this.target = new THREE.Vector3(0, 2, 0);

    // View presets — distance + height + pitch
    this.presets = [
      { name: 'Close',  distance: 5.5, height: 3.5, pitch: 0.25 },
      { name: 'Medium', distance: 8.0, height: 5.0, pitch: 0.35 },
      { name: 'Far',    distance: 13.0, height: 8.0, pitch: 0.45 },
    ];
    this.presetIndex = 1; // start at Medium

    // Orbit state
    this.yaw = 0;           // around Y axis (radians)
    this.pitch = 0.35;      // elevation angle (radians)
    this.followSpeed = options.followSpeed ?? 6;

    // Drag state
    this._dragTouchId = null;
    this._lastX = 0;
    this._lastY = 0;
    this.rotateSpeedX = 0.008;   // radians per pixel (yaw)
    this.rotateSpeedY = 0.006;   // radians per pixel (pitch)

    this._desired = new THREE.Vector3();

    this._setupInput();
    this._buildViewButton();
    this._updateCameraPosition(1);
  }

  _setupInput() {
    const isRightSide = (x) => x > window.innerWidth * 0.45;

    window.addEventListener('touchstart', (e) => {
      for (const t of e.changedTouches) {
        if (isRightSide(t.clientX) && this._dragTouchId === null) {
          this._dragTouchId = t.identifier;
          this._lastX = t.clientX;
          this._lastY = t.clientY;
          break;
        }
      }
    }, { passive: true });

    window.addEventListener('touchmove', (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === this._dragTouchId) {
          const dx = t.clientX - this._lastX;
          const dy = t.clientY - this._lastY;
          this._lastX = t.clientX;
          this._lastY = t.clientY;
          this.yaw -= dx * this.rotateSpeedX;
          this.pitch += dy * this.rotateSpeedY;
          // Clamp pitch to a sane range
          this.pitch = Math.max(0.05, Math.min(1.2, this.pitch));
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

  _buildViewButton() {
    this.viewButton = document.createElement('button');
    this.viewButton.textContent = 'View: ' + this.presets[this.presetIndex].name;
    Object.assign(this.viewButton.style, {
      position: 'fixed',
      top: '20px',
      right: '20px',
      padding: '10px 16px',
      background: 'rgba(0, 0, 0, 0.55)',
      color: '#d4af37',
      border: '1px solid rgba(212, 175, 55, 0.6)',
      borderRadius: '8px',
      fontFamily: 'Georgia, serif',
      fontSize: '14px',
      zIndex: '100',
      touchAction: 'manipulation',
    });
    this.viewButton.addEventListener('click', () => {
      this.presetIndex = (this.presetIndex + 1) % this.presets.length;
      const p = this.presets[this.presetIndex];
      this.viewButton.textContent = 'View: ' + p.name;
      this.pitch = p.pitch; // also set pitch per preset for consistent feel
    });
    document.body.appendChild(this.viewButton);
  }

  setTarget(vec3) {
    this.target.copy(vec3);
  }

  getYaw() {
    return this.yaw;
  }

  update(delta) {
    this._updateCameraPosition(Math.min(1, this.followSpeed * delta));
  }

  _updateCameraPosition(lerpT) {
    const p = this.presets[this.presetIndex];

    // Position camera around target at (yaw, pitch, distance)
    const horizontalDist = Math.cos(this.pitch) * p.distance;
    const verticalDist = Math.sin(this.pitch) * p.distance;

    const camX = this.target.x + Math.sin(this.yaw) * horizontalDist;
    const camZ = this.target.z + Math.cos(this.yaw) * horizontalDist;
    const camY = this.target.y + verticalDist;

    this._desired.set(camX, camY, camZ);
    this.camera.position.lerp(this._desired, lerpT);
    this.camera.lookAt(this.target);
  }
}