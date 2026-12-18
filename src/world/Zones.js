import { ZONES, ZONE_ORDER } from '../config/zonesConfig.js';

/**
 * ZoneSystem — uses central zonesConfig.js for all zone data.
 * Keeps safe playable patch size (190x190) until chunk streaming is added.
 */
export class ZoneSystem {
  constructor(game, options = {}) {
    this.game = game;

    // Build zone list from config
    this.zones = ZONE_ORDER.map((id) => {
      const z = ZONES[id];
      return {
        id: z.id,
        name: z.name,
        x: z.spawn.x,
        z: z.spawn.z,
        width: z.playablePatch.width,
        depth: z.playablePatch.depth,
        climate: z.climate,
        allowedWeather: z.allowedWeather,
        config: z,
      };
    });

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

    if (!this.currentZone) {
      this.currentZone = this.zones[0];
      this._showZoneName(this.currentZone.name);
    }

    if (this._uiTimer > 0) {
      this._uiTimer -= delta;
      if (this._uiTimer <= 0) {
        this._uiEl.style.opacity = '0';
      }
    }
  }

  showZoneBanner(zone) {
    if (zone) this._showZoneName(zone.name);
  }

  get zoneId() {
    return this.currentZone ? this.currentZone.id : 'wilderness';
  }

  isWeatherAllowed(weather) {
    if (!this.currentZone) return true;
    return this.currentZone.allowedWeather.includes(weather);
  }

  getAllowedWeather() {
    if (!this.currentZone) return ['clear', 'rain', 'snow', 'fog'];
    return this.currentZone.allowedWeather;
  }

  getZoneById(id) {
    return this.zones.find(z => z.id === id) || null;
  }
}