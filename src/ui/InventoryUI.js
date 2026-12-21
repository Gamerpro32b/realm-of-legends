import { WEAPONS, getWeapon } from '../data/weapons.js';

/**
 * InventoryUI — fullscreen player inventory (Phase B).
 * Tabs: All / Weapons / Armour / Consumables / Accessories / Misc
 * Grid of owned items. Click item → info panel shows name, level, damage, price, description.
 * Placeholder buttons for + / − / SELL / DROP / USE (wired in Phase E).
 */
export class InventoryUI {
  constructor(game, playerData) {
    this.game = game;
    this.data = playerData;

    this.open = false;
    this.tab = 'all';       // 'all' | 'weapons' | 'armour' | 'consumables' | 'accessories' | 'misc'
    this.selectedId = null;

    this._build();
    this._refresh();
  }

  _build() {
    this.root = document.createElement('div');
    this.root.id = 'inv-root';
    Object.assign(this.root.style, {
      position: 'fixed',
      inset: '0',
      zIndex: '2100',
      display: 'none',
      background: 'linear-gradient(180deg, rgba(23,24,23,0.97) 0%, rgba(10,10,9,0.99) 100%)',
      color: '#f2e6c8',
      fontFamily: 'Georgia, serif',
      overflow: 'hidden',
      userSelect: 'none',
    });

    // === Header ===
    const header = document.createElement('div');
    Object.assign(header.style, {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '10px 14px',
      borderBottom: '2px solid #70402B',
      background: 'linear-gradient(180deg, #1f1a14 0%, #14110d 100%)',
    });
    const title = document.createElement('div');
    title.textContent = 'INVENTORY';
    Object.assign(title.style, {
      color: '#B88A38',
      fontSize: '14px',
      letterSpacing: '2px',
      fontWeight: 'bold',
    });

    this.goldEl = document.createElement('div');
    Object.assign(this.goldEl.style, {
      color: '#e9c76a',
      fontSize: '13px',
      padding: '4px 10px',
      border: '1px solid #70402B',
      borderRadius: '4px',
      background: 'rgba(0,0,0,0.35)',
      minWidth: '90px',
      textAlign: 'center',
    });

    const closeBtn = document.createElement('button');
    closeBtn.textContent = '✕';
    Object.assign(closeBtn.style, {
      background: '#1f1a14',
      color: '#e9c76a',
      border: '2px solid #B88A38',
      borderRadius: '6px',
      width: '40px',
      height: '40px',
      fontSize: '18px',
      cursor: 'pointer',
      touchAction: 'manipulation',
    });
    closeBtn.addEventListener('click', () => this.close());

    header.appendChild(title);
    header.appendChild(this.goldEl);
    header.appendChild(closeBtn);

    // === Tabs ===
    const tabs = document.createElement('div');
    Object.assign(tabs.style, {
      display: 'flex',
      gap: '4px',
      padding: '8px 10px',
      background: '#0e0b08',
      overflowX: 'auto',
    });
    const tabDefs = [
      { id: 'all',         label: 'ALL' },
      { id: 'weapons',     label: 'WEAPONS' },
      { id: 'armour',      label: 'ARMOUR' },
      { id: 'consumables', label: 'CONSUMABLES' },
      { id: 'accessories', label: 'ACCESSORIES' },
      { id: 'misc',        label: 'MISC' },
    ];
    this.tabButtons = {};
    for (const t of tabDefs) {
      const b = document.createElement('button');
      b.textContent = t.label;
      Object.assign(b.style, {
        flex: '0 0 auto',
        padding: '6px 10px',
        background: '#171817',
        color: '#B88A38',
        border: '2px solid #70402B',
        borderRadius: '4px',
        fontFamily: 'Georgia, serif',
        fontSize: '11px',
        letterSpacing: '1px',
        cursor: 'pointer',
        touchAction: 'manipulation',
        whiteSpace: 'nowrap',
      });
      b.addEventListener('click', () => {
        this.tab = t.id;
        this.selectedId = null;
        this._refresh();
      });
      tabs.appendChild(b);
      this.tabButtons[t.id] = b;
    }

    // === Grid ===
    const content = document.createElement('div');
    Object.assign(content.style, {
      display: 'flex',
      flexDirection: 'column',
      gap: '6px',
      padding: '8px 14px 0 14px',
    });

    this.grid = document.createElement('div');
    Object.assign(this.grid.style, {
      display: 'grid',
      gridTemplateColumns: 'repeat(4, 1fr)',
      gap: '6px',
      maxHeight: '46vh',
      overflowY: 'auto',
      paddingBottom: '4px',
    });

    // === Info panel ===
    this.info = document.createElement('div');
    Object.assign(this.info.style, {
      padding: '10px 14px',
      background: '#171817',
      border: '2px solid #70402B',
      borderRadius: '6px',
      minHeight: '72px',
      fontSize: '13px',
      lineHeight: '1.45',
      display: 'flex',
      gap: '12px',
      alignItems: 'center',
    });

    content.appendChild(this.grid);
    content.appendChild(this.info);

    // === Action row — placeholders for now (Phase E wires them) ===
    const actionRow = document.createElement('div');
    Object.assign(actionRow.style, {
      display: 'flex',
      gap: '6px',
      padding: '10px 14px 16px 14px',
      justifyContent: 'space-between',
      alignItems: 'center',
      flexWrap: 'wrap',
    });

    const mkBtn = (label, bg) => {
      const b = document.createElement('button');
      b.textContent = label;
      Object.assign(b.style, {
        flex: '1',
        padding: '10px 6px',
        background: bg,
        color: '#e9c76a',
        border: '2px solid #B88A38',
        borderRadius: '6px',
        fontFamily: 'Georgia, serif',
        fontSize: '13px',
        letterSpacing: '1px',
        cursor: 'pointer',
        touchAction: 'manipulation',
        opacity: '0.45',
      });
      b.disabled = true;
      return b;
    };

    this.plusBtn  = mkBtn('+',    '#263D32');
    this.minusBtn = mkBtn('−',    '#33304F');
    this.sellBtn  = mkBtn('SELL', '#713D32');
    this.dropBtn  = mkBtn('DROP', '#2a2a2a');
    this.useBtn   = mkBtn('USE',  '#70402B');

    // Wire the placeholder buttons to a "coming in Phase E" message on tap
    for (const b of [this.plusBtn, this.minusBtn, this.sellBtn, this.dropBtn, this.useBtn]) {
      b.addEventListener('click', () => {
        this._showHint('Action coming in the next phase.');
      });
    }

    const hint = document.createElement('div');
    Object.assign(hint.style, {
      flexBasis: '100%',
      fontSize: '11px',
      color: '#b89a6a',
      textAlign: 'center',
      minHeight: '16px',
    });
    this.hintEl = hint;

    actionRow.appendChild(this.plusBtn);
    actionRow.appendChild(this.minusBtn);
    actionRow.appendChild(this.sellBtn);
    actionRow.appendChild(this.dropBtn);
    actionRow.appendChild(this.useBtn);
    actionRow.appendChild(hint);

    this.root.appendChild(header);
    this.root.appendChild(tabs);
    this.root.appendChild(content);
    this.root.appendChild(actionRow);

    document.body.appendChild(this.root);

    this.data.onChange(() => { if (this.open) this._refresh(); });
  }

  _showHint(text) {
    this.hintEl.textContent = text;
    clearTimeout(this._hintTimer);
    this._hintTimer = setTimeout(() => { this.hintEl.textContent = ''; }, 2000);
  }

  show() {
    this.open = true;
    this.root.style.display = 'block';
    this._refresh();
  }

  close() {
    this.open = false;
    this.root.style.display = 'none';
  }

  toggle() {
    if (this.open) this.close(); else this.show();
  }

  _tabMatches(weapon) {
    if (this.tab === 'all') return true;
    if (this.tab === 'weapons') return weapon.category === 'sword' || weapon.category === 'hammer' || weapon.category === 'axe';
    // no armour/consumables/accessories/misc items yet
    return false;
  }

  _items() {
    // Group duplicates by id, keep count
    const counts = {};
    for (const id of this.data.inventory) counts[id] = (counts[id] || 0) + 1;
    const out = [];
    for (const [id, count] of Object.entries(counts)) {
      const w = getWeapon(id);
      if (!w) continue;
      if (!this._tabMatches(w)) continue;
      out.push({ weapon: w, count });
    }
    return out;
  }

  _refresh() {
    this.goldEl.textContent = `${this.data.gold} G`;

    // Tabs highlight
    for (const [id, btn] of Object.entries(this.tabButtons)) {
      const active = id === this.tab;
      btn.style.background = active ? '#70402B' : '#171817';
      btn.style.color = active ? '#f2e6c8' : '#B88A38';
    }

    // Grid
    this.grid.innerHTML = '';
    const items = this._items();
    if (items.length === 0) {
      const empty = document.createElement('div');
      empty.textContent = 'Your bag is empty.';
      Object.assign(empty.style, {
        gridColumn: '1 / span 4',
        textAlign: 'center',
        padding: '30px 0',
        color: '#8a7a5a',
        fontSize: '13px',
      });
      this.grid.appendChild(empty);
    }

    for (const { weapon, count } of items) {
      const cell = document.createElement('div');
      const selected = weapon.id === this.selectedId;
      const isEquipped = this.data.equippedId === weapon.id;
      Object.assign(cell.style, {
        background: '#0e0b08',
        border: selected ? '3px solid #ffcc44' : '2px solid #3a2b1c',
        borderRadius: '8px',
        padding: '8px 4px 6px 4px',
        cursor: 'pointer',
        textAlign: 'center',
        boxShadow: selected ? '0 0 12px rgba(255,204,68,0.55)' : 'none',
        position: 'relative',
        minHeight: '100px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'flex-start',
        gap: '2px',
      });

      const img = document.createElement('img');
      img.src = weapon.icon;
      img.alt = weapon.name;
      img.onerror = () => { if (weapon.iconFallback) img.src = weapon.iconFallback; };
      Object.assign(img.style, {
        width: 'clamp(48px, 16vw, 72px)',
        height: 'clamp(48px, 16vw, 72px)',
        objectFit: 'contain',
        display: 'block',
        margin: '0 auto 2px auto',
      });

      const name = document.createElement('div');
      name.textContent = weapon.name;
      Object.assign(name.style, {
        fontSize: '10px',
        color: '#e9c76a',
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        maxWidth: '100%',
      });

      cell.appendChild(img);
      cell.appendChild(name);

      if (count > 1) {
        const badge = document.createElement('div');
        badge.textContent = '×' + count;
        Object.assign(badge.style, {
          position: 'absolute',
          top: '4px',
          right: '6px',
          fontSize: '11px',
          color: '#f2e6c8',
          background: 'rgba(0,0,0,0.7)',
          padding: '1px 5px',
          borderRadius: '3px',
        });
        cell.appendChild(badge);
      }
      if (isEquipped) {
        const eq = document.createElement('div');
        eq.textContent = 'EQ';
        Object.assign(eq.style, {
          position: 'absolute',
          top: '4px',
          left: '6px',
          fontSize: '10px',
          color: '#e9c76a',
          background: 'rgba(51,48,79,0.9)',
          padding: '1px 5px',
          borderRadius: '3px',
          letterSpacing: '1px',
        });
        cell.appendChild(eq);
      }

      cell.addEventListener('click', () => {
        this.selectedId = weapon.id;
        this._refresh();
      });

      this.grid.appendChild(cell);
    }

    // Info panel
    if (this.selectedId) {
      const w = getWeapon(this.selectedId);
      if (w) {
        const owned = this.data.countOf(w.id);
        const extra = owned > 0 ? ` • Owned: ${owned}` : '';
        const equipped = this.data.equippedId === w.id ? ' • EQUIPPED' : '';

        const img = document.createElement('img');
        img.src = w.icon;
        img.alt = w.name;
        img.onerror = () => { if (w.iconFallback) img.src = w.iconFallback; };
        Object.assign(img.style, {
          width: 'clamp(64px, 18vw, 96px)',
          height: 'clamp(64px, 18vw, 96px)',
          objectFit: 'contain',
          flexShrink: '0',
        });

        const text = document.createElement('div');
        text.style.flex = '1';
        text.innerHTML =
          `<div style="color:#e9c76a;font-size:15px;font-weight:bold;">${w.name}${extra}${equipped}</div>` +
          `<div style="margin-top:3px;font-size:12px;">Level ${w.requiredLevel}+ &nbsp;•&nbsp; Damage ${w.damageMin}–${w.damageMax} &nbsp;•&nbsp; ${w.buyPrice} G</div>` +
          `<div style="color:#b89a6a;margin-top:2px;font-size:11px;">${w.description}</div>`;

        this.info.innerHTML = '';
        this.info.appendChild(img);
        this.info.appendChild(text);
      }
    } else {
      this.info.innerHTML = `<div style="color:#b89a6a;">Select an item to see details.</div>`;
    }
  }

  update() {}
}