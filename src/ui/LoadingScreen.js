/**
 * LoadingScreen — fullscreen overlay shown during zone transitions.
 * Pure DOM, zero GPU load, fades in/out smoothly.
 */
export class LoadingScreen {
  constructor() {
    this._el = document.createElement('div');
    Object.assign(this._el.style, {
      position: 'fixed',
      inset: '0',
      background: 'radial-gradient(circle at center, #1a120a 0%, #000000 100%)',
      color: '#ffe4b5',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      fontFamily: 'monospace',
      zIndex: '9999',
      opacity: '0',
      pointerEvents: 'none',
      transition: 'opacity 0.5s ease',
    });

    this._title = document.createElement('div');
    Object.assign(this._title.style, {
      fontSize: '22px',
      letterSpacing: '3px',
      marginBottom: '14px',
      textTransform: 'uppercase',
      textShadow: '0 0 12px rgba(255,180,80,0.6)',
    });

    this._sub = document.createElement('div');
    Object.assign(this._sub.style, {
      fontSize: '13px',
      color: '#c8a97e',
      marginBottom: '22px',
    });

    this._barOuter = document.createElement('div');
    Object.assign(this._barOuter.style, {
      width: '220px',
      height: '6px',
      background: 'rgba(255,228,181,0.2)',
      borderRadius: '3px',
      overflow: 'hidden',
    });

    this._barInner = document.createElement('div');
    Object.assign(this._barInner.style, {
      width: '0%',
      height: '100%',
      background: 'linear-gradient(90deg, #ffaa55, #ffe4b5)',
      transition: 'width 0.3s ease',
    });

    this._barOuter.appendChild(this._barInner);
    this._el.appendChild(this._title);
    this._el.appendChild(this._sub);
    this._el.appendChild(this._barOuter);
    document.body.appendChild(this._el);
  }

  show(title, subtitle = '') {
    this._title.textContent = title;
    this._sub.textContent = subtitle;
    this._setProgress(0);
    this._el.style.opacity = '1';
    this._el.style.pointerEvents = 'auto';
  }

  _setProgress(p) {
    this._barInner.style.width = `${Math.max(0, Math.min(100, p * 100))}%`;
  }

  /** Animate progress from 0 to 1 over duration ms */
  animateProgress(durationMs, onComplete) {
    const start = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - start) / durationMs);
      this._setProgress(t);
      if (t < 1) {
        requestAnimationFrame(tick);
      } else if (onComplete) {
        onComplete();
      }
    };
    requestAnimationFrame(tick);
  }

  hide() {
    this._el.style.opacity = '0';
    this._el.style.pointerEvents = 'none';
  }
}