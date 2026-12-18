import * as THREE from 'three';

/**
 * WeatherSystem — controls weather state (clear, rain, fog) with smooth transitions.
 * Step 1: state machine + smooth fog blending only (no particles yet).
 */
export class WeatherSystem {
  constructor(game, options = {}) {
    this.game = game;

    // States: 'clear' | 'rain' | 'fog'
    this.currentState = options.initialState ?? 'clear';
    this.targetState  = this.currentState;

    // Blend values 0..1 for each effect
    this.rainAmount = 0;   // 0 = dry, 1 = full rain
    this.fogAmount  = 0;   // 0 = normal fog, 1 = heavy fog

    // How fast weather blends (per second). Higher = faster transition.
    this.blendSpeed = options.blendSpeed ?? 0.25;

    // Auto-change weather every N seconds (0 = manual only)
    this.autoChange = options.autoChange ?? false;
    this.autoChangeInterval = options.autoChangeInterval ?? 120; // 2 min
    this._autoTimer = 0;

    // Base fog settings for 'clear'
    this._fogClearColor = new THREE.Color(0x9ecfff);
    this._fogClearNear = 30;
    this._fogClearFar  = 160;

    // Heavy fog targets
    this._fogDenseColor = new THREE.Color(0xb8b8b0);
    this._fogDenseNear  = 8;
    this._fogDenseFar   = 55;

    // Ensure scene has fog
    if (!this.game.scene.fog) {
      this.game.scene.fog = new THREE.Fog(
        this._fogClearColor.getHex(),
        this._fogClearNear,
        this._fogClearFar
      );
    }

    // Reusable temp color
    this._tempColor = new THREE.Color();
  }

  /**
   * Manually set a weather state: 'clear' | 'rain' | 'fog'
   */
  setWeather(state) {
    if (!['clear', 'rain', 'fog'].includes(state)) {
      console.warn('[WeatherSystem] Unknown state:', state);
      return;
    }
    this.targetState = state;
  }

  update(delta, _elapsed) {
    // Optional auto weather cycling
    if (this.autoChange) {
      this._autoTimer += delta;
      if (this._autoTimer >= this.autoChangeInterval) {
        this._autoTimer = 0;
        const next = this.targetState === 'clear' ? 'rain' : 'clear';
        this.targetState = next;
      }
    }

    // Target amounts based on targetState
    const targetRain = this.targetState === 'rain' ? 1 : 0;
    const targetFog  = this.targetState === 'fog'  ? 1 : 0;

    const step = this.blendSpeed * delta;
    this.rainAmount = THREE.MathUtils.clamp(
      this.rainAmount + Math.sign(targetRain - this.rainAmount) * Math.min(step, Math.abs(targetRain - this.rainAmount)),
      0, 1
    );
    this.fogAmount = THREE.MathUtils.clamp(
      this.fogAmount + Math.sign(targetFog - this.fogAmount) * Math.min(step, Math.abs(targetFog - this.fogAmount)),
      0, 1
    );

    // Apply fog blend to scene
    const fog = this.game.scene.fog;
    if (fog) {
      // Color: clear blue → dense grey
      this._tempColor.copy(this._fogClearColor).lerp(this._fogDenseColor, this.fogAmount);
      // Rain also slightly thickens fog
      this._tempColor.lerp(new THREE.Color(0x8a96a3), this.rainAmount * 0.35);
      fog.color.copy(this._tempColor);

      fog.near = THREE.MathUtils.lerp(this._fogClearNear, this._fogDenseNear, this.fogAmount)
               + this.rainAmount * 5;
      fog.far  = THREE.MathUtils.lerp(this._fogClearFar,  this._fogDenseFar,  this.fogAmount)
               - this.rainAmount * 30;
    }
  }

  get state() {
    return this.targetState;
  }
}