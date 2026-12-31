import * as THREE from 'three';

/**
 * CameraSystem — action-RPG follow camera (closer feel like reference RPG).
 */
export class CameraSystem {
  constructor(game, options = {}) {
    this.__isCameraSystem = true;
    
    this.game = game;
    this.camera = game.camera;
    
    this.target = new THREE.Vector3(0, 2, 0);
    
    this.presets = [
      { name: 'Close', distance: 3.5, pitch: 0.15 },
      { name: 'Medium', distance: 4.5, pitch: 0.22 },
      { name: 'Far', distance: 7.0, pitch: 0.35 },
    ];
    this.presetIndex = 0; // start at Close
    
    this.yaw = 0;
    this.pitch = this.presets[this.presetIndex].pitch;
    this.followSpeed = options.followSpeed ?? 6;
    
    this._dragTouchId = null;
    this._lastX = 0;
    this._lastY = 0;
    this.rotateSpeedX = 0.008;
    this.rotateSpeedY = 0.006;
    
    this._desired = new THREE.Vector3();
    this._tmpPos = new THREE.Vector3();
    this._player = null;
    
    this._focusMode = false;
    this._focusPos = new THREE.Vector3();
    this._focusLook = new THREE.Vector3();
    this._focusLerp = 0;
    this._focusBlendSpeed = 3.5;
    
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
  
  setTarget(vec3) { this.target.copy(vec3); }
  getYaw() { return this.yaw; }
  
  focusOn(position, offset) {
    this._focusMode = true;
    this._focusLook.copy(position);
    this._focusPos.copy(position).add(offset);
  }
  
  release() { this._focusMode = false; }
  
  update(delta) {
    const targetBlend = this._focusMode ? 1 : 0;
    if (this._focusLerp !== targetBlend) {
      this._focusLerp += (targetBlend - this._focusLerp) * Math.min(1, this._focusBlendSpeed * delta);
      if (Math.abs(this._focusLerp - targetBlend) < 0.001) this._focusLerp = targetBlend;
    }
    this._updateCameraPosition(Math.min(1, this.followSpeed * delta));
  }
  
  // While the player dives, keep the camera under the water and above the lake bed
  _keepUnderwater(pos) {
    if (!this._player) {
      this._player = this.game.systems?.find((s) => s.__isPlayerSystem === true);
    }
    const pl = this._player;
    if (!pl || !pl._isDiving || pl._diveDepth <= 0.6) return;
    const water = pl.terrain.waterLevelAt(pos.x, pos.z);
    const floor = pl.terrain.heightAt(pos.x, pos.z) + 0.3;
    pos.y = Math.min(water - 0.3, Math.max(floor, pos.y));
  }
  
  _updateCameraPosition(lerpT) {
    const p = this.presets[this.presetIndex];
    const horizontalDist = Math.cos(this.pitch) * p.distance;
    const verticalDist = Math.sin(this.pitch) * p.distance;
    
    const camX = this.target.x + Math.sin(this.yaw) * horizontalDist;
    const camZ = this.target.z + Math.cos(this.yaw) * horizontalDist;
    const camY = this.target.y + verticalDist;
    
    this._desired.set(camX, camY, camZ);
    this._keepUnderwater(this._desired);
    
    const blend = this._focusLerp;
    const finalX = this._desired.x * (1 - blend) + this._focusPos.x * blend;
    const finalY = this._desired.y * (1 - blend) + this._focusPos.y * blend;
    const finalZ = this._desired.z * (1 - blend) + this._focusPos.z * blend;
    
    const lookX = this.target.x * (1 - blend) + this._focusLook.x * blend;
    const lookY = this.target.y * (1 - blend) + this._focusLook.y * blend;
    const lookZ = this.target.z * (1 - blend) + this._focusLook.z * blend;
    
    if (blend > 0.001) {
      this._tmpPos.set(finalX, finalY, finalZ);
      this.camera.position.lerp(this._tmpPos, Math.min(1, 6 * lerpT));
    } else {
      this.camera.position.lerp(this._desired, lerpT);
    }
    
    this.camera.lookAt(lookX, lookY, lookZ);
  }
}
