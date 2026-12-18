/**
 * ZoneSystem — detects the current zone.
 * IMPORTANT: While we only have one 200x200 terrain patch active at a time,
 * each zone's playable radius is kept at 190x190 (half = 95) so the player
 * crosses the gate BEFORE reaching the terrain edge (no falling into void).
 * Planned world sizes (500/1000/800/800) will be enabled when chunk streaming
 * is added later.
 */
export class ZoneSystem {
  constructor(game, options = {}) {
    this.game = game;

    // Playable size per zone right now = 190x190 (safe inside 200x200 terrain)
    const SAFE = 190;

    this.zones = options.zones ?? [
      {
        id: 'starting_village',
        name: 'Starting Village',
        x: 0, z: 0,
        width: SAFE, depth: SAFE,
        climate: 'village',
        allowedWeather: ['clear', 'fog'],
      },
      {
        id: 'golden_savannah',
        name: 'Golden Savannah',
        x: -300, z: 0,
        width: SAFE, depth: SAFE,
        climate: 'savannah',
        allowedWeather: ['clear', 'rain', 'fog'],
      },
      {
        id: 'ancient_rainforest',
        name: 'Ancient Rainforest',
        x: 300, z: 0,
        width: SAFE, depth: SAFE,
        climate: 'rainforest',
        allowedWeather: ['rain', 'fog', 'clear'],
      },
      {
        id: 'great_riverlands',
        name: 'Great Riverlands',
        x: 0, z: 300,
        width: SAFE, depth: SAFE,
        climate: 'riverlands',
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

    // Zone detection is now driven by ChunkManager (loading gate),
    // but we still keep this for initial assignment + UI display.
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
}