import * as THREE from 'three';

/**
 * CameraSystem — action-RPG follow camera.
 * - Always follows the player (position = target + offset).
 * - Drag on the right half of the screen to orbit (yaw + pitch).
 * - View button cycles Close / Medium / Far.
 * - focusOn(pos, offset) — smoothly move camera to a close-up of a point (NPC face).
 * - release() — smoothly return to follow mode.
 */
export class CameraSystem {
  constructor(game, options = {}) {
    this.game = game;
    this.camera = game.camera;
    
    this.target = new THREE.Vector3(0, 2, 0);
    
    this.presets = [
      { name: 'Close', distance: 4.0, pitch: 0.20 },
      { name: 'Medium', distance: 5.5, pitch: 0.28 },
      { name: 'Far', distance: 9.0, pitch: 0.42 },
    ];
    this.presetIndex = 1;
    
    this.yaw = 0;
    this.pitch = this.presets[this.presetIndex].pitch;
    this.followSpeed = options.followSpeed ?? 6;
    
    this._dragTouchId = null;
    this._lastX = 0;
    this._lastY = 0;
    this.rotateSpeedX = 0.008;
    this.rotateSpeedY = 0.006;
    
    this._desired = new THREE.Vector3();
    
    // Focus mode (dialogue close-up)
    this._focusMode = false;
    this._focusPos = new THREE.Vector3();
    this._focusLook = new THREE.Vector3();
    this._focusLerp = 0; // 0 = follow, 1 = fully focused
    this._focusBlendSpeed = 3.5; // ~0.3s to reach 1
    
    this._setupInput();
    this._buildViewButton();
    this._updateCameraPosition(1);
  }
  
  _setupInput() {
    const isRightSide = (x) => x > window.innerWidth * 0.45;
    
    window.addEventListener('touchstart', (e) => {
      if (this._focusMode) return;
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
      if (this._focusMode) return;
      for (const t of e.changedTouches) {
        if (t.identifier === this._dragTouchId) {
          const dx = t.clientX - this._lastX;
          const dy = t.clientY - this._lastY;
          this._lastX = t.clientX;
          this._lastY = t.clientY;
          this.yaw -= dx * this.rotateSpeedX;
          this.pitch += dy * this.rotateSpeedY;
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
      this.pitch = p.pitch;
    });
    document.body.appendChild(this.viewButton);
  }
  
  setTarget(vec3) {
    this.target.copy(vec3);
  }
  
  getYaw() {
    return this.yaw;
  }
  
  /** Close-up on a point (NPC face). offset = camera position relative to point. */
  focusOn(position, offset) {
    this._focusMode = true;
    this._focusLook.copy(position);
    this._focusPos.copy(position).add(offset);
  }
  
  /** Return to normal follow mode. */
  release() {
    this._focusMode = false;
  }
  
  update(delta) {
    const speed = this._focusMode ? this._focusBlendSpeed : this._focusBlendSpeed;
    const targetBlend = this._focusMode ? 1 : 0;
    if (this._focusLerp !== targetBlend) {
      this._focusLerp += (targetBlend - this._focusLerp) * Math.min(1, speed * delta);
      if (Math.abs(this._focusLerp - targetBlend) < 0.001) this._focusLerp = targetBlend;
    }
    
    this._updateCameraPosition(Math.min(1, this.followSpeed * delta));
  }
  
  _updateCameraPosition(lerpT) {
    // Follow-mode desired position
    const p = this.presets[this.presetIndex];
    const horizontalDist = Math.cos(this.pitch) * p.distance;
    const verticalDist = Math.sin(this.pitch) * p.distance;
    
    const camX = this.target.x + Math.sin(this.yaw) * horizontalDist;
    const camZ = this.target.z + Math.cos(this.yaw) * horizontalDist;
    const camY = this.target.y + verticalDist;
    
    this._desired.set(camX, camY, camZ);
    
    // Blend toward focus position when in dialogue
    const blend = this._focusLerp;
    const finalX = this._desired.x * (1 - blend) + this._focusPos.x * blend;
    const finalY = this._desired.y * (1 - blend) + this._focusPos.y * blend;
    const finalZ = this._desired.z * (1 - blend) + this._focusPos.z * blend;
    
    const lookX = this.target.x * (1 - blend) + this._focusLook.x * blend;
    const lookY = this.target.y * (1 - blend) + this._focusLook.y * blend;
    const lookZ = this.target.z * (1 - blend) + this._focusLook.z * blend;
    
    if (blend > 0.001) {
      // In focus mode, lerp toward exact position for smooth move
      this.camera.position.lerp(new THREE.Vector3(finalX, finalY, finalZ), Math.min(1, 6 * lerpT));
    } else {
      this.camera.position.lerp(this._desired, lerpT);
    }
    
    this.camera.lookAt(lookX, lookY, lookZ);
  }
}