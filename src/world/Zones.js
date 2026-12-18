/**
 * ZoneSystem — defines world zones by rectangular regions and detects
 * which zone the player is currently in.
 *
 * Planned world dimensions:
 *  - Starting Village:    500m × 500m  (centered at 0, 0)
 *  - Golden Savannah:   1,000m × 1,000m (west/north-west)
 *  - Ancient Rainforest:  800m × 800m   (east/north-east)
 *  - Great Riverlands:    800m × 800m   (south)
 *
 * IMPORTANT: Current terrain is 200×200 centered at 0,0 — it sits inside
 * the Starting Village core. Streaming/chunked terrain will expand to these
 * full dimensions in a later phase. These numbers are architecture/design
 * coordinates, not simultaneous full-world rendering.
 */
export class ZoneSystem {
  constructor(game, options = {}) {
    this.game = game;

    // Zones defined as rectangles: x/z is CENTER, width/depth are full sizes.
    // Order matters: first matching wins. Put smaller/overlapping zones first.
    this.zones = options.zones ?? [
      {
        id: 'starting_village',
        name: 'Starting Village',
        x: 0, z: 0,
        width: 500, depth: 500,
        climate: 'village',
        allowedWeather: ['clear', 'fog'],
      },
      {
        id: 'golden_savannah',
        name: 'Golden Savannah',
        x: -750, z: -250,
        width: 1000, depth: 1000,
        climate: 'savannah',
        allowedWeather: ['clear', 'rain', 'fog'],
      },
      {
        id: 'ancient_rainforest',
        name: 'Ancient Rainforest',
        x: 650, z: -400,
        width: 800, depth: 800,
        climate: 'rainforest',
        allowedWeather: ['rain', 'fog', 'clear'],
      },
      {
        id: 'great_riverlands',
        name: 'Great Riverlands',
        x: 0, z: 650,
        width: 800, depth: 800,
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

    const px = this._player.position.x;
    const pz = this._player.position.z;

    let found = null;
    for (const z of this.zones) {
      const halfW = z.width / 2;
      const halfD = z.depth / 2;
      if (
        px >= z.x - halfW && px <= z.x + halfW &&
        pz >= z.z - halfD && pz <= z.z + halfD
      ) {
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

  isWeatherAllowed(weather) {
    if (!this.currentZone) return true;
    return this.currentZone.allowedWeather.includes(weather);
  }

  getAllowedWeather() {
    if (!this.currentZone) return ['clear', 'rain', 'snow', 'fog'];
    return this.currentZone.allowedWeather;
  }
}