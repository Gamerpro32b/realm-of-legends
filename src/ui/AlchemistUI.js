import { ALCHEMIST_ITEMS, getAlchemistItem } from '../data/alchemistItems.js';

export class AlchemistUI {
  constructor(game, playerData) {
    this.game = game;
    this.data = playerData;
    this.open = false;
    this.mode = 'buy';
    this.selectedId = null;
    this._buyLock = false;
    this._build();
  }

  _build() {
    this.root = document.createElement('div');
    this.root.id = 'alchemist-root';
    Object.assign(this.root.style, {
      position: 'fixed', inset: '0', zIndex: '2000', display: 'none',
      background: 'linear-gradient(180deg, rgba(23,24,23,0.97) 0%, rgba(10,10,9,0.99) 100%)',
      color: '#f2e6c8', fontFamily: 'Georgia, serif',
      overflow: 'hidden', userSelect: 'none', flexDirection: 'column',
    });

    const header = document.createElement('div');
    Object.assign(header.style, {
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      padding: '6px 14px', borderBottom: '2px solid #70402B',
      background: 'linear-gradient(180deg, #1f1a14 0%, #14110d 100%)',
      flexShrink: '0',
    });

    const title = document.createElement('div');
    title.textContent = 'ALCHEMIST — AMARA';
    Object.assign(title.style, { color: '#B88A38', fontSize: '14px', letterSpacing: '2px', fontWeight: 'bold' });

    this.goldEl = document.createElement('div');
    Object.assign(this.goldEl.style, {
      color: '#e9c76a', fontSize: '13px', padding: '3px 10px',
      border: '1px solid #70402B', borderRadius: '4px',
      background: 'rgba(0,0,0,0.35)', minWidth: '90px', textAlign: 'center',
    });

    const closeBtn = document.createElement('button');
    closeBtn.textContent = '✕';
    Object.assign(closeBtn.style, {
      background: '#1f1a14', color: '#e9c76a', border: '2px solid #B88A38',
      borderRadius: '6px', width: '36px', height: '36px', fontSize: '16px',
      cursor: 'pointer', touchAction: 'manipulation',
    });
    closeBtn.addEventListener('click', () => this.close());

    header.appendChild(title);
    header.appendChild(this.goldEl);
    header.appendChild(closeBtn);

    const tabs = document.createElement('div');
    Object.assign(tabs.style, { display: 'flex', gap: '6px', padding: '6px 14px', background: '#0e0b08', flexShrink: '0' });
    const buyTab = document.createElement('button');
    buyTab.textContent = 'BUY';
    const sellTab = document.createElement('button');
    sellTab.textContent = 'SELL';
    for (const b of [buyTab, sellTab]) {
      Object.assign(b.style, {
        flex: '1', padding: '6px 4px', background: '#171817', color: '#B88A38',
        border: '2px solid #70402B', borderRadius: '4px',
        fontFamily: 'Georgia, serif', fontSize: '12px', letterSpacing: '1px',
        cursor: 'pointer', touchAction: 'manipulation',
      });
    }
    buyTab.addEventListener('click', () => { this.mode = 'buy'; this.selectedId = null; this._refresh(); });
    sellTab.addEventListener('click', () => { this.mode = 'sell'; this.selectedId = null; this._refresh(); });
    tabs.appendChild(buyTab);
    tabs.appendChild(sellTab);
    this.buyTab = buyTab;
    this.sellTab = sellTab;

    this.grid = document.createElement('div');
    Object.assign(this.grid.style, {
      display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: '8px',
      padding: '8px 14px', flex: '1', overflowY: 'auto', minHeight: '0', alignContent: 'start',
    });

    this.info = document.createElement('div');
    Object.assign(this.info.style, {
      margin: '0 14px', padding: '8px 14px', background: '#171817',
      border: '2px solid #70402B', borderRadius: '6px', minHeight: '64px',
      fontSize: '12px', lineHeight: '1.4', display: 'flex', gap: '10px',
      alignItems: 'center', flexShrink: '0',
    });

    const actionRow = document.createElement('div');
    Object.assign(actionRow.style, {
      display: 'flex', gap: '8px', padding: '6px 14px 10px 14px',
      justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', flexShrink: '0',
    });

    this.actionBtn = document.createElement('button');
    this.actionBtn.textContent = 'BUY';
    Object.assign(this.actionBtn.style, {
      flex: '1', padding: '10px 8px', background: '#263D32', color: '#e9c76a',
      border: '2px solid #B88A38', borderRadius: '6px',
      fontFamily: 'Georgia, serif', fontSize: '14px', letterSpacing: '2px',
      cursor: 'pointer', touchAction: 'manipulation',
    });
    this.actionBtn.addEventListener('click', () => this._act());

    const hint = document.createElement('div');
    Object.assign(hint.style, { flexBasis: '100%', fontSize: '11px', color: '#e9c76a', textAlign: 'center', minHeight: '14px' });
    this.hintEl = hint;

    actionRow.appendChild(this.actionBtn);
    actionRow.appendChild(hint);

    this.root.appendChild(header);
    this.root.appendChild(tabs);
    this.root.appendChild(this.grid);
    this.root.appendChild(this.info);
    this.root.appendChild(actionRow);

    document.body.appendChild(this.root);
    this.data.onChange(() => { if (this.open) this._refresh(); });
  }

  show() {
    this.open = true;
    this.mode = 'buy';
    this.selectedId = null;
    this.hintEl.textContent = '';
    this.root.style.display = 'flex';
    this._refresh();
  }

  close() {
    this.open = false;
    this.root.style.display = 'none';
  }

  _items() {
    if (this.mode === 'sell') {
      const counts = {};
      for (const id of this.data.inventory) counts[id] = (counts[id] || 0) + 1;
      const out = [];
      for (const [id, count] of Object.entries(counts)) {
        const it = getAlchemistItem(id);
        if (it) out.push({ item: it, count });
      }
      return out;
    }
    return ALCHEMIST_ITEMS.map(item => ({ item, count: 0 }));
  }

  _refresh() {
    this.goldEl.textContent = `${this.data.gold} G`;
    this.buyTab.style.background = this.mode === 'buy' ? '#70402B' : '#171817';
    this.buyTab.style.color = this.mode === 'buy' ? '#f2e6c8' : '#B88A38';
    this.sellTab.style.background = this.mode === 'sell' ? '#713D32' : '#171817';
    this.sellTab.style.color = this.mode === 'sell' ? '#f2e6c8' : '#B88A38';

    this.grid.innerHTML = '';
    const items = this._items();
    if (items.length === 0) {
      const empty = document.createElement('div');
      empty.textContent = this.mode === 'sell' ? 'Nothing to sell yet.' : 'No items.';
      Object.assign(empty.style, { gridColumn: '1 / span 6', textAlign: 'center', padding: '30px 0', color: '#8a7a5a' });
      this.grid.appendChild(empty);
    }

    for (const { item, count } of items) {
      const cell = document.createElement('div');
      const selected = item.id === this.selectedId;
      Object.assign(cell.style, {
        background: '#0e0b08',
        border: selected ? '3px solid #ffcc44' : '2px solid #3a2b1c',
        borderRadius: '8px', padding: '8px 4px 6px 4px',
        cursor: 'pointer', textAlign: 'center',
        boxShadow: selected ? '0 0 14px rgba(255,204,68,0.6)' : 'none',
        position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center',
        justifyContent: 'flex-start', gap: '2px',
      });

      const img = document.createElement('img');
      img.src = item.icon;
      img.alt = item.name;
      Object.assign(img.style, {
        width: 'clamp(56px, 8vw, 92px)', height: 'clamp(56px, 8vw, 92px)',
        objectFit: 'contain', display: 'block', margin: '0 auto 2px auto',
        background: '#1a1410', borderRadius: '6px', padding: '4px', border: '1px solid #3a2b1c',
      });

      const name = document.createElement('div');
      name.textContent = item.name;
      Object.assign(name.style, {
        fontSize: '10px', color: '#e9c76a', marginTop: '2px',
        whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%',
      });

      const meta = document.createElement('div');
      meta.textContent = this.mode === 'sell'
        ? `${item.sellPrice ?? Math.floor(item.buyPrice * 0.5)} G`
        : `${item.buyPrice} G`;
      Object.assign(meta.style, { fontSize: '9px', color: '#b89a6a' });

      cell.appendChild(img); cell.appendChild(name); cell.appendChild(meta);

      const owned = this.data.countInInventory(item.id);
      if (this.mode === 'sell' && count > 1) {
        const badge = document.createElement('div');
        badge.textContent = '×' + count;
        Object.assign(badge.style, {
          position: 'absolute', top: '4px', right: '6px', fontSize: '11px',
          color: '#f2e6c8', background: 'rgba(0,0,0,0.7)', padding: '1px 5px', borderRadius: '3px',
        });
        cell.appendChild(badge);
      } else if (this.mode === 'buy' && owned > 0) {
        const badge = document.createElement('div');
        badge.textContent = 'Own ' + owned;
        Object.assign(badge.style, {
          position: 'absolute', top: '4px', right: '6px', fontSize: '9px',
          color: '#e9c76a', background: 'rgba(0,0,0,0.7)', padding: '1px 5px', borderRadius: '3px',
        });
        cell.appendChild(badge);
      }

      cell.addEventListener('click', () => {
        this.selectedId = item.id; this._refresh();
      });
      this.grid.appendChild(cell);
    }

    if (this.selectedId) {
      const it = getAlchemistItem(this.selectedId);
      if (it) {
        const owned = this.data.countInInventory(it.id);
        const img = document.createElement('img');
        img.src = it.icon;
        img.alt = it.name;
        Object.assign(img.style, {
          width: '56px', height: '56px', objectFit: 'contain', flexShrink: '0',
          background: '#1a1410', border: '1px solid #3a2b1c', borderRadius: '6px', padding: '3px',
        });
        const text = document.createElement('div');
        text.style.flex = '1';
        const effectLine = this._effectText(it);
        const priceLine = this.mode === 'sell'
          ? `Sell: ${it.sellPrice ?? Math.floor(it.buyPrice * 0.5)} G`
          : `Buy: ${it.buyPrice} G`;
        text.innerHTML =
          `<div style="color:#e9c76a;font-size:13px;font-weight:bold;">${it.name}${owned ? ` <span style="color:#8adf8a;font-size:10px;">Owned: ${owned}</span>` : ''}</div>` +
          `<div style="margin-top:2px;font-size:11px;">${effectLine} &nbsp;•&nbsp; ${priceLine}</div>` +
          `<div style="color:#b89a6a;font-size:10px;">${it.description}</div>`;
        this.info.innerHTML = '';
        this.info.appendChild(img);
        this.info.appendChild(text);
      }
    } else {
      this.info.innerHTML = `<div style="color:#b89a6a;">Select a potion to see details.</div>`;
    }

    this.actionBtn.textContent = this.mode === 'buy' ? 'BUY' : 'SELL';
    this.actionBtn.disabled = !this.selectedId;
    this.actionBtn.style.opacity = this.selectedId ? '1' : '0.45';
  }

  _effectText(it) {
    const parts = [];
    if (it.health) parts.push(`Health +${it.health}`);
    if (it.stamina) parts.push(`Stamina +${it.stamina}`);
    if (it.cures) parts.push(`Cures ${it.cures}`);
    if (it.buff) parts.push(`${it.buff.type} +${it.buff.value} (${it.buff.durationSec}s)`);
    return parts.length ? parts.join(' • ') : 'No effect';
  }

  _act() {
    if (!this.selectedId || this._buyLock) return;
    const it = getAlchemistItem(this.selectedId);
    if (!it) return;

    this._buyLock = true;
    this.actionBtn.disabled = true;

    const res = this.mode === 'buy'
      ? this.data.buyItem(it, 1)
      : this.data.sellItem(it, 1);

    if (res.ok) {
      if (this.mode === 'buy') {
        this.hintEl.textContent = `Bought ${it.name} — ${it.buyPrice} G.`;
      } else {
        this.hintEl.textContent = `Sold ${it.name} — ${res.total} G.`;
      }
      this.hintEl.style.color = '#8adf8a';
    } else {
      this.hintEl.textContent = res.reason;
      this.hintEl.style.color = '#e06060';
    }
    this._refresh();
    clearTimeout(this._hintTimer);
    this._hintTimer = setTimeout(() => { this.hintEl.textContent = ''; }, 2500);
    clearTimeout(this._buyTimer);
    this._buyTimer = setTimeout(() => { this._buyLock = false; this._refresh(); }, 400);
  }

  update() {}
}