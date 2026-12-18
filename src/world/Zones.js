import * as THREE from 'three';

/**
 * ZoneSystem — defines world zones by circular regions and detects
 * which zone the player is currently in.
 * Zones define allowed weather and climate rules.
 */
export class ZoneSystem {
  constructor(game, options = {}) {
    this.game = game;

    this.zones = options.zones ?? [
      {
        id: 'starting_savannah',
        name: 'Savannah Frontier',
        x: 0, z: 0, radius: 120,
        climate: 'savannah',
        allowedWeather: ['clear', 'rain', 'fog'],
      },
    ];

    this.currentZone = null;
    this._player = null;
    this._uiEl = null;
    this._uiTimer = 0;
    this._createUI();
  }

  _createUI() {
    this._uiEl = document.createElement('div');
    Object.assign(this._uiEl.style, {
      position: 'fixed',
      top: '10px',
      left: '50%',
      transform: 'translateX(-50%)',
      padding: '6px 14px',
      background: 'rgba(0,0,0,0.55)',
      color: '#ffe4b5',
      fontFamily: 'monospace',
      fontSize: '12px',
      borderRadius: '6px',
      border: '1px solid rgba(255,228,181,0.4)',
      zIndex: '999',
      pointerEvents: 'none',
      opacity: '0',
      transition: 'opacity 0.6s ease',
    });
    document.body.appendChild(this._uiEl);
  }

  _showZoneName(name) {
    this._uiEl.textContent = name;
    this._uiEl.style.opacity = '1';
    this._uiTimer = 3.0;
  }

  update(delta, _elapsed) {
    if (!this._player) {
      this._player = this.game.systems.find(
        s => s.position && s.input && s.constructor.name === 'PlayerSystem'
      );
      if (!this._player) return;
    }

    const px = this._player.position.x;
    const pz = this._player.position.z;

    let found = null;
    for (const z of this.zones) {
      const dx = px - z.x;
      const dz = pz - z.z;
      if (dx * dx + dz * dz <= z.radius * z.radius) {
        found = z;
        break;
      }
    }

    if (found !== this.currentZone) {
      this.currentZone = found;
      if (found) {
        this._showZoneName(found.name);
      } else {
        this._showZoneName('Wilderness');
      }
    }

    if (this._uiTimer > 0) {
      this._uiTimer -= delta;
      if (this._uiTimer <= 0) {
        this._uiEl.style.opacity = '0';
      }
    }
  }

  get zoneId() {
    return this.currentZone ? this.currentZone.id : 'wilderness';
  }

  /** Returns true if the given weather is allowed in the current zone. */
  isWeatherAllowed(weather) {
    if (!this.currentZone) return true;
    return this.currentZone.allowedWeather.includes(weather);
  }

  /** Returns the list of weather types allowed in the current zone. */
  getAllowedWeather() {
    if (!this.currentZone) return ['clear', 'rain', 'snow', 'fog'];
    return this.currentZone.allowedWeather;
  }
}