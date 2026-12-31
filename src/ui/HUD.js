export class HUD {
  constructor(game, playerData) {
    this.game = game;
    this.data = playerData;
    this._build();
    this._refresh();
    this.data.onChange(() => this._refresh());
    setInterval(() => this._refresh(), 250);
  }

  _build() {
    this.root = document.createElement('div');
    Object.assign(this.root.style, {
      position: 'fixed', top: '10px', left: '300px',
      width: '240px', zIndex: '1200', pointerEvents: 'none',
      fontFamily: 'Georgia, serif',
    });

    const portrait = document.createElement('div');
    Object.assign(portrait.style, {
      width: '48px', height: '48px', borderRadius: '50%',
      background: 'linear-gradient(135deg,#33304F,#171817)',
      border: '3px solid #B88A38', display: 'flex',
      alignItems: 'center', justifyContent: 'center',
      color: '#e9c76a', fontSize: '16px', fontWeight: 'bold',
      position: 'absolute', top: 0, left: 0,
      boxShadow: '0 0 10px rgba(184,138,56,0.5)',
    });
    this.lvlEl = document.createElement('div');
    this.lvlEl.textContent = '1';
    portrait.appendChild(this.lvlEl);

    const bars = document.createElement('div');
    Object.assign(bars.style, {
      marginLeft: '56px', display: 'flex', flexDirection: 'column', gap: '2px',
    });

    this.hpBar = this._makeBar('HP', '#c0392b', '#ff5a4a');
    this.stBar = this._makeBar('ST', '#2a6a2a', '#8adf8a');
    this.mpBar = this._makeBar('MP', '#33304F', '#6ab8ff');
    this.hungerBar = this._makeBar('FOOD', '#70402B', '#d9a44a');
    this.breathBar = this._makeBar('O2', '#1d4a5c', '#6ac8e8');
    this.xpBar = this._makeBar('XP', '#70402B', '#e9c76a', 5);

    bars.appendChild(this.hpBar.el);
    bars.appendChild(this.stBar.el);
    bars.appendChild(this.mpBar.el);
    bars.appendChild(this.hungerBar.el);
    bars.appendChild(this.breathBar.el);
    bars.appendChild(this.xpBar.el);
    this.breathBar.el.style.display = 'none';

    this.goldEl = document.createElement('div');
    Object.assign(this.goldEl.style, {
      position: 'absolute', top: '70px', left: '56px',
      color: '#e9c76a', fontSize: '11px', fontFamily: 'monospace',
      background: 'rgba(0,0,0,0.55)', padding: '1px 6px',
      borderRadius: '4px', border: '1px solid #70402B',
    });

    this.root.appendChild(portrait);
    this.root.appendChild(bars);
    this.root.appendChild(this.goldEl);
    document.body.appendChild(this.root);
  }

  _makeBar(label, col1, col2, height = 11) {
    const el = document.createElement('div');
    Object.assign(el.style, { display: 'flex', alignItems: 'center', gap: '4px' });
    const lbl = document.createElement('div');
    lbl.textContent = label;
    Object.assign(lbl.style, { color: '#b89a6a', fontSize: '8px', width: '28px', letterSpacing: '1px', textAlign: 'right' });
    const outer = document.createElement('div');
    Object.assign(outer.style, { flex: '1', height: height + 'px', background: 'rgba(0,0,0,0.7)', border: '1px solid #3a2b1c', borderRadius: '4px', overflow: 'hidden' });
    const inner = document.createElement('div');
    Object.assign(inner.style, { height: '100%', width: '100%', background: `linear-gradient(90deg, ${col1}, ${col2})`, transition: 'width 0.2s ease-out' });
    outer.appendChild(inner);
    const val = document.createElement('div');
    Object.assign(val.style, { color: '#e9c76a', fontSize: '8px', width: '40px', textAlign: 'right', fontFamily: 'monospace' });
    el.appendChild(lbl); el.appendChild(outer); el.appendChild(val);
    return { el, inner, val };
  }

  _refresh() {
    const d = this.data, st = d.stats;
    this.lvlEl.textContent = d.level;
    const hpPct = Math.max(0, Math.min(100, (st.health / st.maxHealth) * 100));
    this.hpBar.inner.style.width = hpPct + '%';
    this.hpBar.val.textContent = `${Math.round(st.health)}/${st.maxHealth}`;
    const stPct = Math.max(0, Math.min(100, (st.stamina / st.maxStamina) * 100));
    this.stBar.inner.style.width = stPct + '%';
    this.stBar.val.textContent = `${Math.round(st.stamina)}/${st.maxStamina}`;
    this.mpBar.inner.style.width = '100%';
    this.mpBar.val.textContent = '—';
    const huPct = Math.max(0, Math.min(100, (st.hunger / st.maxHunger) * 100));
    this.hungerBar.inner.style.width = huPct + '%';
    this.hungerBar.val.textContent = `${Math.round(st.hunger)}/${st.maxHunger}`;
    const xpPct = Math.max(0, Math.min(100, (st.xp / st.xpNext) * 100));
    this.xpBar.inner.style.width = xpPct + '%';
    this.xpBar.val.textContent = `${Math.round(st.xp)}/${st.xpNext}`;

    const submerged = !!d.isUnderwater;
    this.breathBar.el.style.display = submerged ? 'flex' : 'none';
    if (submerged) {
      const br = typeof d.breath === 'number' ? d.breath : 100;
      const brPct = Math.max(0, Math.min(100, br));
      this.breathBar.inner.style.width = brPct + '%';
      this.breathBar.val.textContent = `${Math.round(brPct)}%`;
    }

    this.goldEl.textContent = `${d.gold} G`;
  }

  update() {}
}