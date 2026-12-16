import * as THREE from 'three';

/**
 * CameraSystem — action-RPG follow camera.
 * - Always sits behind the player (yaw is set by PlayerSystem each frame).
 * - Has 3 distance presets (Close / Medium / Far) cycled with an on-screen button.
 */
export class CameraSystem {
  constructor(game, options = {}) {
    this.game = game;
    this.camera = game.camera;

    this.target = new THREE.Vector3(0, 2, 0);

    // Camera view presets: distance from target, height above target
    this.presets = [
      { name: 'Close',  distance: 5.5, height: 3.5 },
      { name: 'Medium', distance: 8.0, height: 5.0 },
      { name: 'Far',    distance: 13.0, height: 8.0 },
    ];
    this.presetIndex = 0;

    this.yaw = 0;
    this.followSpeed = options.followSpeed ?? 5;

    this._desired = new THREE.Vector3();

    this._buildViewButton();
    this._updateCameraPosition(1);
  }

  _buildViewButton() {
    this.viewButton = document.createElement('button');
    this.viewButton.textContent = 'View: ' + this.presets[this.presetIndex].name;
    Object.assign(this.viewButton.style, {
      position: 'fixed',
      top: '20px',
      right: '20px',
      padding: '10px 16px',
      background: 'rgba(0, 0, 0, 0.5)',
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
      this.viewButton.textContent = 'View: ' + this.presets[this.presetIndex].name;
    });

    document.body.appendChild(this.viewButton);
  }

  setTarget(vec3) {
    this.target.copy(vec3);
  }

  getYaw() {
    return this.yaw;
  }

  update(delta, _elapsed) {
    this._updateCameraPosition(Math.min(1, this.followSpeed * delta));
  }

  _updateCameraPosition(lerpT) {
    const preset = this.presets[this.presetIndex];
    const sinY = Math.sin(this.yaw);
    const cosY = Math.cos(this.yaw);

    this._desired.set(
      this.target.x + sinY * preset.distance,
      this.target.y + preset.height,
      this.target.z + cosY * preset.distance
    );

    this.camera.position.lerp(this._desired, lerpT);
    this.camera.lookAt(this.target);
  }
}