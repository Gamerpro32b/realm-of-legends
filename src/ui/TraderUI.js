import {
  TRADER_CATEGORY_PAGES,
  getTraderItem,
  getAnyItem,
} from '../data/traderItems.js';
import { getWeapon } from '../data/weapons.js';

/**
 * TraderUI — landscape fullscreen General Trader (Ọjà Oníṣòwò).
 * Mirrors ShopUI's visual identity: dark bronze, aged gold, 6-column grid.
 * Buy: 4 category tabs (Travel & Survival, Fishing, Crafting, Trade Goods) + quantity stepper.
 * Sell: any non-equipped item from PlayerData.inventory (Option A).
 */
export class TraderUI {
  constructor(game, playerData) {
    this.game = game;
    this.data = playerData;

    this.open = false;
    this.mode = 'buy';
    this.pageIndex = 0;
    this.selectedId = null;
    this.qty = 1;

    this._build();
  }

  _build() {
    this.root = document.createElement('div');
    this.root.id = 'trader-root';
    Object.assign(this.root.style, {
      position: 'fixed',
      inset: '0',
      zIndex: '2000',
      display: 'none',
      background: 'linear-gradient(180deg, rgba(23,24,23,0.97) 0%, rgba(10,10,9,0.99) 100%)',
      color: '#f2e6c8',
      fontFamily: 'Georgia, serif',
      overflow: 'hidden',
      userSelect: 'none',
      flexDirection: 'column',
    });

    // Header
    const header = document.createElement('div');
    Object.assign(header.style, {
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      padding: '6px 14px', borderBottom: '2px solid #70402B',
      background: 'linear-gradient(180deg, #1f1a14 0%, #14110d 100%)',
      flexShrink: '0',
    });
    const title = document.createElement('div');
    title.textContent = 'ỌJÀ ONÍṢÒWÒ — GENERAL TRADER';
    Object.assign(title.style, {
      color: '#B88A38', fontSize: '14px', letterSpacing: '2px', fontWeight: 'bold',
    });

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

    // Tabs
    const tabs = document.createElement('div');
    Object.assign(tabs.style, {
      display: 'flex', gap: '6px', padding: '6px 14px',
      background: '#0e0b08', flexShrink: '0',
    });
    this.tabButtons = [];
    TRADER_CATEGORY_PAGES.forEach((p, i) => {
      const b = document.createElement('button');
      b.textContent = p.label.toUpperCase();
      Object.assign(b.style, {
        flex: '1', padding: '6px 4px', background: '#171817', color: '#B88A38',
        border: '2px solid #70402B', borderRadius: '4px',
        fontFamily: 'Georgia, serif', fontSize: '11px', letterSpacing: '1px',
        cursor: 'pointer', touchAction: 'manipulation',
      });
      b.addEventListener('click', () => {
        this.mode = 'buy'; this.pageIndex = i; this.selectedId = null; this.qty = 1; this._refresh();
      });
      tabs.appendChild(b);
      this.tabButtons.push(b);
    });
    const sellTab = document.createElement('button');
    sellTab.textContent = 'SELL';
    Object.assign(sellTab.style, {
      flex: '1', padding: '6px 4px', background: '#171817', color: '#B88A38',
      border: '2px solid #70402B', borderRadius: '4px',
      fontFamily: 'Georgia, serif', fontSize: '11px', letterSpacing: '1px',
      cursor: 'pointer', touchAction: 'manipulation',
    });
    sellTab.addEventListener('click', () => {
      this.mode = 'sell'; this.selectedId = null; this.qty = 1; this._refresh();
    });
    tabs.appendChild(sellTab);
    this.sellTabBtn = sellTab;

    // Grid — 6 columns in landscape
    this.grid = document.createElement('div');
    Object.assign(this.grid.style, {
      display: 'grid',
      gridTemplateColumns: 'repeat(6, 1fr)',
      gap: '8px',
      padding: '8px 14px',
      flex: '1',
      overflowY: 'auto',
      minHeight: '0',
      alignContent: 'start',
    });

    // Info panel
    this.info = document.createElement('div');
    Object.assign(this.info.style, {
      margin: '0 14px',
      padding: '8px 14px',
      background: '#171817',
      border: '2px solid #70402B',
      borderRadius: '6px',
      minHeight: '64px',
      fontSize: '12px',
      lineHeight: '1.4',
      display: 'flex',
      gap: '10px',
      alignItems: 'center',
      flexShrink: '0',
    });

    // Action row
    const actionRow = document.createElement('div');
    Object.assign(actionRow.style, {
      display: 'flex', gap: '8px', padding: '6px 14px 10px 14px',
      justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap',
      flexShrink: '0',
    });

    // Quantity stepper
    const stepper = document.createElement('div');
    Object.assign(stepper.style, { display: 'flex', alignItems: 'center', gap: '6px' });
    const qtyLabel = document.createElement('div');
    qtyLabel.textContent = 'QTY';
    Object.assign(qtyLabel.style, { color: '#B88A38', fontSize: '11px', letterSpacing: '1px' });

    const minusBtn = document.createElement('button');
    minusBtn.textContent = '−';
    Object.assign(minusBtn.style, {
      width: '36px', height: '36px', background: '#1f1a14', color: '#e9c76a',
      border: '2px solid #70402B', borderRadius: '6px', fontSize: '18px',
      cursor: 'pointer', touchAction: 'manipulation',
    });
    minusBtn.addEventListener('click', () => {
      this.qty = Math.max(1, this.qty - 1); this._refresh();
    });

    this.qtyEl = document.createElement('div');
    Object.assign(this.qtyEl.style, {
      minWidth: '36px', textAlign: 'center', color: '#f2e6c8', fontSize: '14px',
      background: 'rgba(0,0,0,0.35)', border: '1px solid #70402B',
      borderRadius: '4px', padding: '6px 4px',
    });

    const plusBtn = document.createElement('button');
    plusBtn.textContent = '+';
    Object.assign(plusBtn.style, {
      width: '36px', height: '36px', background: '#1f1a14', color: '#e9c76a',
      border: '2px solid #70402B', borderRadius: '6px', fontSize: '18px',
      cursor: 'pointer', touchAction: 'manipulation',
    });
    plusBtn.addEventListener('click', () => {
      const cap = this._maxQtyForSelection();
      this.qty = Math.min(cap, this.qty + 1); this._refresh();
    });

    stepper.appendChild(qtyLabel);
    stepper.appendChild(minusBtn);
    stepper.appendChild(this.qtyEl);
    stepper.appendChild(plusBtn);

    this.actionBtn = document.createElement('button');
    this.actionBtn.textContent = 'BUY';
    Object.assign(this.actionBtn.style, {
      flex: '1', padding: '10px 8px', background: '#263D32', color: '#e9c76a',
      border: '2px solid #B88A38', borderRadius: '6px',
      fontFamily: 'Georgia, serif', fontSize: '14px', letterSpacing: '2px',
      cursor: 'pointer', touchAction: 'manipulation',
      minWidth: '120px',
    });
    this.actionBtn.addEventListener('click', () => {
      if (this.mode === 'buy') this._buy(); else this._sell();
    });

    const hint = document.createElement('div');
    Object.assign(hint.style, {
      flexBasis: '100%', fontSize: '11px', color: '#e9c76a',
      textAlign: 'center', minHeight: '14px',
    });
    this.hintEl = hint;

    actionRow.appendChild(stepper);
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
    this.pageIndex = 0;
    this.selectedId = null;
    this.qty = 1;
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
      return Object.entries(counts)
        .map(([id, count]) => ({ item: getAnyItem(id), count }))
        .filter(x => x.item && !this.data.isEquipped(x.item.id));
    }
    return TRADER_CATEGORY_PAGES[this.pageIndex].items.map(item => ({ item, count: 0 }));
  }

  _maxQtyForSelection() {
    if (!this.selectedId) return 1;
    const item = getAnyItem(this.selectedId);
    if (!item) return 1;
    const stack = item.stackLimit || 99;
    if (this.mode === 'buy') {
      const affordable = Math.floor(this.data.gold / item.buyPrice);
      return Math.max(1, Math.min(stack, affordable));
    }
    return Math.max(1, Math.min(stack, this.data.countInInventory(item.id)));
  }

  _refresh() {
    this.goldEl.textContent = `${this.data.gold} G`;

    this.tabButtons.forEach((b, i) => {
      const active = this.mode === 'buy' && i === this.pageIndex;
      b.style.background = active ? '#70402B' : '#171817';
      b.style.color = active ? '#f2e6c8' : '#B88A38';
    });
    this.sellTabBtn.style.background = this.mode === 'sell' ? '#713D32' : '#171817';
    this.sellTabBtn.style.color = this.mode === 'sell' ? '#f2e6c8' : '#B88A38';

    // Clamp qty
    this.qty = Math.max(1, Math.min(this.qty, this._maxQtyForSelection()));
    this.qtyEl.textContent = String(this.qty);

    this.grid.innerHTML = '';
    const items = this._items();
    if (items.length === 0) {
      const empty = document.createElement('div');
      empty.textContent = this.mode === 'sell' ? 'Nothing to sell yet.' : 'No items in this category.';
      Object.assign(empty.style, {
        gridColumn: '1 / span 6', textAlign: 'center',
        padding: '30px 0', color: '#8a7a5a',
      });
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
        position: 'relative',
        display: 'flex', flexDirection: 'column', alignItems: 'center',
        justifyContent: 'flex-start', gap: '2px',
      });

      const img = document.createElement('img');
      img.src = item.icon;
      img.alt = item.name;
      Object.assign(img.style, {
        width: 'clamp(56px, 8vw, 92px)',
        height: 'clamp(56px, 8vw, 92px)',
        objectFit: 'contain', display: 'block', margin: '0 auto 2px auto',
        background: '#1a1410', borderRadius: '6px', padding: '4px',
        border: '1px solid #3a2b1c',
      });

      const name = document.createElement('div');
      name.textContent = item.name;
      Object.assign(name.style, {
        fontSize: '10px', color: '#e9c76a', marginTop: '2px',
        whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%',
      });

      const meta = document.createElement('div');
      if (this.mode === 'sell') {
        meta.textContent = `${item.sellPrice ?? Math.floor(item.buyPrice * 0.5)} G each`;
      } else {
        meta.textContent = `${item.buyPrice} G`;
      }
      Object.assign(meta.style, { fontSize: '9px', color: '#b89a6a' });

      cell.appendChild(img);
      cell.appendChild(name);
      cell.appendChild(meta);

      // Owned badge (buy mode) or quantity (sell mode)
      const ownedCount = this.data.countInInventory(item.id);
      if (this.mode === 'sell' && count > 1) {
        const badge = document.createElement('div');
        badge.textContent = '×' + count;
        Object.assign(badge.style, {
          position: 'absolute', top: '4px', right: '6px', fontSize: '11px',
          color: '#f2e6c8', background: 'rgba(0,0,0,0.7)',
          padding: '1px 5px', borderRadius: '3px',
        });
        cell.appendChild(badge);
      } else if (this.mode === 'buy' && ownedCount > 0) {
        const badge = document.createElement('div');
        badge.textContent = 'Own ' + ownedCount;
        Object.assign(badge.style, {
          position: 'absolute', top: '4px', right: '6px', fontSize: '9px',
          color: '#e9c76a', background: 'rgba(0,0,0,0.7)',
          padding: '1px 5px', borderRadius: '3px',
        });
        cell.appendChild(badge);
      }

      cell.addEventListener('click', () => {
        this.selectedId = item.id;
        this.qty = 1;
        this._refresh();
      });
      this.grid.appendChild(cell);
    }

    // Info panel
    if (this.selectedId) {
      const it = getAnyItem(this.selectedId);
      if (it) {
        const owned = this.data.countInInventory(it.id);
        const extra = owned > 0 ? ` • Owned: ${owned}` : '';
        const yor = it.yoruba ? ` <span style="color:#b89a6a;font-size:11px;">(${it.yoruba})</span>` : '';

        const img = document.createElement('img');
        img.src = it.icon;
        img.alt = it.name;
        Object.assign(img.style, {
          width: '52px', height: '52px', objectFit: 'contain', flexShrink: '0',
          background: '#1a1410', border: '1px solid #3a2b1c', borderRadius: '6px', padding: '3px',
        });

        const text = document.createElement('div');
        text.style.flex = '1';
        const priceLine = this.mode === 'sell'
          ? `Sell: ${it.sellPrice ?? Math.floor(it.buyPrice * 0.5)} G each • Total: ${(it.sellPrice ?? Math.floor(it.buyPrice * 0.5)) * this.qty} G`
          : `Buy: ${it.buyPrice} G each • Total: ${it.buyPrice * this.qty} G`;
        text.innerHTML =
          `<div style="color:#e9c76a;font-size:13px;font-weight:bold;">${it.name}${yor}${extra}</div>` +
          `<div style="margin-top:2px;font-size:11px;">${priceLine}</div>` +
          `<div style="color:#b89a6a;font-size:10px;">${it.description || ''}</div>`;

        this.info.innerHTML = '';
        this.info.appendChild(img);
        this.info.appendChild(text);
      }
    } else {
      this.info.innerHTML = `<div style="color:#b89a6a;">Select an item to see details.</div>`;
    }

    this.actionBtn.textContent = this.mode === 'buy' ? 'BUY' : 'SELL';
    this.actionBtn.disabled = !this.selectedId;
    this.actionBtn.style.opacity = this.selectedId ? '1' : '0.45';
  }

  _buy() {
    if (!this.selectedId) return;
    const it = getAnyItem(this.selectedId);
    if (!it) return;
    const res = this.data.buyItem(it, this.qty);
    if (res.ok) {
      this.hintEl.textContent = `Purchased ${this.qty}× ${it.name} — ${res.total} G spent.`;
      this.hintEl.style.color = '#8adf8a';
      this.qty = 1;
    } else {
      this.hintEl.textContent = res.reason;
      this.hintEl.style.color = '#e06060';
    }
    this._refresh();
    clearTimeout(this._hintTimer);
    this._hintTimer = setTimeout(() => { this.hintEl.textContent = ''; }, 2500);
  }

  _sell() {
    if (!this.selectedId) return;
    const it = getAnyItem(this.selectedId);
    if (!it) return;
    if (this.data.isEquipped(it.id)) {
      this.hintEl.textContent = 'Unequip first before selling.';
      this.hintEl.style.color = '#e06060';
      return;
    }
    const res = this.data.sellItem(it, this.qty);
    if (res.ok) {
      this.hintEl.textContent = `Sold ${this.qty}× ${it.name} — ${res.total} G received.`;
      this.hintEl.style.color = '#8adf8a';
      this.qty = 1;
    } else {
      this.hintEl.textContent = res.reason;
      this.hintEl.style.color = '#e06060';
    }
    this._refresh();
    clearTimeout(this._hintTimer);
    this._hintTimer = setTimeout(() => { this.hintEl.textContent = ''; }, 2500);
  }

  update() {}
}