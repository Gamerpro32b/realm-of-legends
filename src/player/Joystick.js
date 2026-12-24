export class VirtualJoystick {
  constructor() {
    this.x = 0;
    this.y = 0;
    this._build();
  }

  _build() {
    this.outer = document.createElement('div');
    Object.assign(this.outer.style, {
      position: 'fixed', left: '60px', bottom: '140px',
      width: '150px', height: '150px', borderRadius: '50%',
      background: 'rgba(0,0,0,0.25)',
      border: '2px solid rgba(184,138,56,0.6)',
      zIndex: '1040', touchAction: 'none', userSelect: 'none',
    });

    this.inner = document.createElement('div');
    Object.assign(this.inner.style, {
      position: 'absolute', left: '50%', top: '50%',
      width: '60px', height: '60px', borderRadius: '50%',
      background: 'rgba(184,138,56,0.85)',
      transform: 'translate(-50%, -50%)',
      pointerEvents: 'none',
    });
    this.outer.appendChild(this.inner);
    document.body.appendChild(this.outer);

    this._active = false;
    this._id = null;
    this._cx = 0; this._cy = 0;
    this._radius = 75;

    const start = (e) => {
      const t = e.changedTouches ? e.changedTouches[0] : e;
      this._active = true;
      this._id = e.changedTouches ? t.identifier : 'mouse';
      const r = this.outer.getBoundingClientRect();
      this._cx = r.left + r.width / 2;
      this._cy = r.top + r.height / 2;
      this._update(t.clientX, t.clientY);
      e.preventDefault();
    };
    const move = (e) => {
      if (!this._active) return;
      let t;
      if (e.changedTouches) {
        t = Array.from(e.changedTouches).find(x => x.identifier === this._id);
        if (!t) return;
      } else t = e;
      this._update(t.clientX, t.clientY);
      e.preventDefault();
    };
    const end = (e) => {
      if (!this._active) return;
      if (e.changedTouches) {
        const t = Array.from(e.changedTouches).find(x => x.identifier === this._id);
        if (!t) return;
      }
      this._active = false;
      this._id = null;
      this.x = 0; this.y = 0;
      this.inner.style.left = '50%';
      this.inner.style.top = '50%';
    };

    this.outer.addEventListener('touchstart', start, { passive: false });
    window.addEventListener('touchmove', move, { passive: false });
    window.addEventListener('touchend', end);
    window.addEventListener('touchcancel', end);

    this.outer.addEventListener('mousedown', start);
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', end);
  }

  _update(cx, cy) {
    let dx = cx - this._cx;
    let dy = cy - this._cy;
    const dist = Math.hypot(dx, dy);
    const R = this._radius;
    if (dist > R) { dx = dx / dist * R; dy = dy / dist * R; }
    this.inner.style.left = (50 + dx / R * 50) + '%';
    this.inner.style.top = (50 + dy / R * 50) + '%';
    // Immediate response — no smoothing lag
    const gain = 1.15;
    this.x = (dx / R) * gain;
    this.y = -(dy / R) * gain; // Y up in game, down in screen
  }

  update() {}
}