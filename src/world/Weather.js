import * as THREE from 'three';
import { WeatherParticles } from './WeatherParticles.js';

/**
 * WeatherSystem — controls weather state (clear, rain, fog, snow) with smooth transitions.
 * Step 2: Rain + snow particles + wind, tied to scene fog.
 */
export class WeatherSystem {
  constructor(game, options = {}) {
    this.game = game;

    // States: 'clear' | 'rain' | 'fog' | 'snow'
    this.currentState = options.initialState ?? 'clear';
    this.targetState  = this.currentState;

    // Blend values 0..1
    this.rainAmount = 0;
    this.fogAmount  = 0;
    this.snowAmount = 0;
    this.wind = 0;           // m/s sideways push (positive = +x)
    this.targetWind = 0;

    this.blendSpeed = options.blendSpeed ?? 0.4;
    this.autoChange = options.autoChange ?? false;
    this.autoChangeInterval = options.autoChangeInterval ?? 120;
    this._autoTimer = 0;

    // Fog presets
    this._fogClearColor = new THREE.Color(0x9ecfff);
    this._fogClearNear = 30;
    this._fogClearFar  = 160;
    this._fogDenseColor = new THREE.Color(0xb8b8b0);
    this._fogDenseNear  = 8;
    this._fogDenseFar   = 55;
    this._fogRainColor = new THREE.Color(0x8a96a3);

    if (!this.game.scene.fog) {
      this.game.scene.fog = new THREE.Fog(
        this._fogClearColor.getHex(),
        this._fogClearNear,
        this._fogClearFar
      );
    }

    // Particles controller
    this.particles = new WeatherParticles(game, options.particles ?? {});

    this._tempColor = new THREE.Color();
  }

  setWeather(state) {
    if (!['clear', 'rain', 'fog', 'snow'].includes(state)) {
      console.warn('[WeatherSystem] Unknown state:', state);
      return;
    }
    this.targetState = state;
    // Wind targets per state
    if (state === 'rain') this.targetWind = 1.5;
    else if (state === 'snow') this.targetWind = 0.6;
    else if (state === 'fog') this.targetWind = 0.2;
    else this.targetWind = 0;
  }

  update(delta, _elapsed) {
    if (this.autoChange) {
      this._autoTimer += delta;
      if (this._autoTimer >= this.autoChangeInterval) {
        this._autoTimer = 0;
        const order = ['clear', 'rain', 'fog'];
        const idx = order.indexOf(this.targetState);
        this.setWeather(order[(idx + 1) % order.length]);
      }
    }

    const targetRain = this.targetState === 'rain' ? 1 : 0;
    const targetFog  = this.targetState === 'fog'  ? 1 : 0;
    const targetSnow = this.targetState === 'snow' ? 1 : 0;

    const step = this.blendSpeed * delta;
    this.rainAmount = this._approach(this.rainAmount, targetRain, step);
    this.fogAmount  = this._approach(this.fogAmount,  targetFog,  step);
    this.snowAmount = this._approach(this.snowAmount, targetSnow, step);
    this.wind       = this._approach(this.wind,       this.targetWind, step * 1.5);

    // Fog blend
    const fog = this.game.scene.fog;
    if (fog) {
      this._tempColor.copy(this._fogClearColor).lerp(this._fogDenseColor, this.fogAmount);
      this._tempColor.lerp(this._fogRainColor, this.rainAmount * 0.35);
      // Snow slightly brightens fog (white-out)
      this._tempColor.lerp(new THREE.Color(0xe8eef4), this.snowAmount * 0.5);
      fog.color.copy(this._tempColor);

      fog.near = THREE.MathUtils.lerp(this._fogClearNear, this._fogDenseNear, this.fogAmount)
               + this.rainAmount * 5 - this.snowAmount * 10;
      fog.far  = THREE.MathUtils.lerp(this._fogClearFar,  this._fogDenseFar,  this.fogAmount)
               - this.rainAmount * 30 - this.snowAmount * 35;
    }

    // Particles
    this.particles.update(delta, this.rainAmount, this.snowAmount, this.wind);
  }

  _approach(current, target, step) {
    const diff = target - current;
    if (Math.abs(diff) <= step) return target;
    return current + Math.sign(diff) * step;
  }

  get state() {
    return this.targetState;
  }
}