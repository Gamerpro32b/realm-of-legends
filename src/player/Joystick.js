/**
 * VirtualJoystick — on-screen touch joystick for mobile.
 * Renders a base circle + movable thumb in the bottom-left corner.
 * Reports normalized (x, y) direction values from -1 to +1.
 */
export class VirtualJoystick {
  constructor(options = {}) {
    this.radius  = options.radius  ?? 60;   // outer circle radius in px
    this.thumbR  = options.thumbR  ?? 26;   // thumb circle radius
    this.margin  = options.margin  ?? 40;   // distance from screen edges

    // Output values — read by the player system
    this.x = 0; // -1 to 1 (left-right)
    this.y = 0; // -1 to 1 (up-down on screen = forward-back)

    this.active = false;
    this._touchId = null;
    this._centerX = 0;
    this._centerY = 0;

    this._build();
  }

  _build() {
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    // Outer base circle
    this.base = document.createElement('div');
    Object.assign(this.base.style, {
      position: 'fixed',
      left: `${this.margin}px`,
      bottom: `${this.margin}px`,
      width: `${this.radius * 2}px`,
      height: `${this.radius * 2}px`,
      borderRadius: '50%',
      background: 'rgba(0, 0, 0, 0.28)',
      border: '2px solid rgba(212, 175, 55, 0.55)',
      boxSizing: 'border-box',
      touchAction: 'none',
      userSelect: 'none',
      zIndex: '100',
    });

    // Movable thumb
    this.thumb = document.createElement('div');
    Object.assign(this.thumb.style, {
      position: 'absolute',
      left: '50%',
      top: '50%',
      width: `${this.thumbR * 2}px`,
      height: `${this.thumbR * 2}px`,
      marginLeft: `-${this.thumbR}px`,
      marginTop: `-${this.thumbR}px`,
      borderRadius: '50%',
      background: 'rgba(212, 175, 55, 0.85)',
      border: '2px solid rgba(255, 255, 255, 0.5)',
      boxSizing: 'border-box',
      pointerEvents: 'none',
    });

    this.base.appendChild(this.thumb);
    document.body.appendChild(this.base);

    // Center coordinates of the base circle (fixed, doesn't move)
    const rect = this.base.getBoundingClientRect();
    this._centerX = rect.left + rect.width / 2;
    this._centerY = rect.top + rect.height / 2;

    // Listen for touches anywhere on the base circle
    this.base.addEventListener('touchstart', (e) => this._onStart(e), { passive: false });
    this.base.addEventListener('touchmove', (e) => this._onMove(e), { passive: false });
    this.base.addEventListener('touchend', (e) => this._onEnd(e), { passive: false });
    this.base.addEventListener('touchcancel', (e) => this._onEnd(e), { passive: false });
  }

  _onStart(e) {
    e.preventDefault();
    const t = e.changedTouches[0];
    this._touchId = t.identifier;
    this.active = true;
    this._update(t.clientX, t.clientY);
  }

  _onMove(e) {
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (t.identifier === this._touchId) {
        this._update(t.clientX, t.clientY);
        break;
      }
    }
  }

  _onEnd(e) {
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (t.identifier === this._touchId) {
        this._touchId = null;
        this.active = false;
        this.x = 0;
        this.y = 0;
        // Reset thumb to center
        this.thumb.style.transform = 'translate(0, 0)';
        break;
      }
    }
  }

  _update(clientX, clientY) {
    const dx = clientX - this._centerX;
    const dy = clientY - this._centerY;

    // Clamp to radius
    const dist = Math.hypot(dx, dy);
    const maxDist = this.radius - this.thumbR;
    let cx = dx, cy = dy;
    if (dist > maxDist) {
      cx = (dx / dist) * maxDist;
      cy = (dy / dist) * maxDist;
    }

    // Move thumb visually
    this.thumb.style.transform = `translate(${cx}px, ${cy}px)`;

    // Output normalized values
    this.x = cx / maxDist;
    this.y = -cy / maxDist; // invert so "up on screen" is +1
  }

  /**
   * Called each frame by the game — safe to call anytime.
   */
  update(_delta, _elapsed) {
    // No per-frame logic needed (values already computed on touch events).
  }
}