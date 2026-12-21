import { getWeapon } from '../data/weapons.js';
import { EQUIPMENT_SLOTS } from '../data/equipmentSlots.js';

/**
 * InventoryUI — landscape fullscreen inventory + equipment.
 * Left: equipment slots + hero card.
 * Right: tabs + wider inventory grid.
 * Bottom: info panel + action buttons (+ / − / SELL / DROP).
 */
export class InventoryUI {
  constructor(game, playerData) {
    this.game = game;
    this.data = playerData;

    this.open = false;
    this.tab = 'all';
    this.selectedId = null;
    this.selectedSource = 'inventory';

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
      display: 'none',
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
    title.textContent = 'INVENTORY';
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

    // Middle row — LEFT equip, RIGHT inventory — side by side
    const mid = document.createElement('div');
    Object.assign(mid.style, {
      display: 'flex',
      flex: '1',
      gap: '8px',
      padding: '8px 14px 0 14px',
      minHeight: '0',
    });

    // === LEFT: Equipment + Hero card ===
    const leftCol = document.createElement('div');
    Object.assign(leftCol.style, {
      flex: '0 0 34%',
      display: 'flex',
      flexDirection: 'column',
      gap: '6px',
      minHeight: '0',
    });

    const equipTitle = document.createElement('div');
    equipTitle.textContent = 'EQUIPMENT';
    Object.assign(equipTitle.style, { color: '#B88A38', fontSize: '11px', letterSpacing: '2px', textAlign: 'center' });

    this.charCard = document.createElement('div');
    Object.assign(this.charCard.style, {
      background: 'linear-gradient(180deg, #1a1410 0%, #0e0b08 100%)',
      border: '1px solid #70402B',
      borderRadius: '6px',
      padding: '6px 10px',
      fontSize: '11px',
      lineHeight: '1.4',
      display: 'flex',
      flexWrap: 'wrap',
      gap: '6px',
    });

    this.slotGrid = document.createElement('div');
    Object.assign(this.slotGrid.style, {
      display: 'grid',
      gridTemplateColumns: 'repeat(3, 1fr)',
      gap: '4px',
      flex: '1',
      minHeight: '0',
      overflowY: 'auto',
    });

    leftCol.appendChild(equipTitle);
    leftCol.appendChild(this.charCard);
    leftCol.appendChild(this.slotGrid);

    // === RIGHT: tabs + inventory grid ===
    const rightCol = document.createElement('div');
    Object.assign(rightCol.style, {
      flex: '1',
      display: 'flex',
      flexDirection: 'column',
      gap: '6px',
      minHeight: '0',
    });

    const tabs = document.createElement('div');
    Object.assign(tabs.style, {
      display: 'flex',
      gap: '4px',
      overflowX: 'auto',
      flexShrink: '0',
    });
    const tabDefs = [
      { id: 'all', label: 'ALL' },
      { id: 'weapons', label: 'WEAPONS' },
      { id: 'armour', label: 'ARMOUR' },
      { id: 'consumables', label: 'CONSUMABLES' },
      { id: 'accessories', label: 'ACCESSORIES' },
      { id: 'misc', label: 'MISC' },
    ];
    this.tabButtons = {};
    for (const t of tabDefs) {
      const b = document.createElement('button');
      b.textContent = t.label;
      Object.assign(b.style, {
        flex: '0 0 auto',
        padding: '5px 10px',
        background: '#171817',
        color: '#B88A38',
        border: '2px solid #70402B',
        borderRadius: '4px',
        fontFamily: 'Georgia, serif',
        fontSize: '10px',
        letterSpacing: '1px',
        cursor: 'pointer',
        touchAction: 'manipulation',
        whiteSpace: 'nowrap',
      });
      b.addEventListener('click', () => {
        this.tab = t.id;
        this.selectedId = null;
        this.selectedSource = 'inventory';
        this._refresh();
      });
      tabs.appendChild(b);
      this.tabButtons[t.id] = b;
    }

    this.grid = document.createElement('div');
    Object.assign(this.grid.style, {
      display: 'grid',
      gridTemplateColumns: 'repeat(4, 1fr)',
      gap: '6px',
      flex: '1',
      overflowY: 'auto',
      minHeight: '0',
      alignContent: 'start',
    });

    rightCol.appendChild(tabs);
    rightCol.appendChild(this.grid);

    mid.appendChild(leftCol);
    mid.appendChild(rightCol);

    // === Info panel ===
    this.info = document.createElement('div');
    Object.assign(this.info.style, {
      margin: '6px 14px 0 14px',
      padding: '8px 14px',
      background: '#171817',
      border: '2px solid #70402B',
      borderRadius: '6px',
      minHeight: '54px',
      fontSize: '12px',
      lineHeight: '1.45',
      display: 'flex',
      gap: '10px',
      alignItems: 'center',
      flexShrink: '0',
    });

    // === Action row ===
    const actionRow = document.createElement('div');
    Object.assign(actionRow.style, {
      display: 'flex',
      gap: '6px',
      padding: '6px 14px 10px 14px',
      justifyContent: 'space-between',
      alignItems: 'center',
      flexWrap: 'wrap',
      flexShrink: '0',
    });

    const mkBtn = (label, bg) => {
      const b = document.createElement('button');
      b.textContent = label;
      Object.assign(b.style, {
        flex: '1',
        padding: '8px 6px',
        background: bg,
        color: '#e9c76a',
        border: '2px solid #B88A38',
        borderRadius: '6px',
        fontFamily: 'Georgia, serif',
        fontSize: '12px',
        letterSpacing: '1px',
        cursor: 'pointer',
        touchAction: 'manipulation',
      });
      return b;
    };

    this.plusBtn  = mkBtn('+',    '#263D32');
    this.minusBtn = mkBtn('−',    '#33304F');
    this.sellBtn  = mkBtn('SELL', '#713D32');
    this.dropBtn  = mkBtn('DROP', '#2a2a2a');

    this.plusBtn.addEventListener('click', () => this._actionPlus());
    this.minusBtn.addEventListener('click', () => this._actionMinus());
    this.sellBtn.addEventListener('click', () => this._actionSell());
    this.dropBtn.addEventListener('click', () => this._actionDrop());

    const hint = document.createElement('div');
    Object.assign(hint.style, {
      flexBasis: '100%',
      fontSize: '11px',
      color: '#b89a6a',
      textAlign: 'center',
      minHeight: '14px',
    });
    this.hintEl = hint;

    actionRow.appendChild(this.plusBtn);
    actionRow.appendChild(this.minusBtn);
    actionRow.appendChild(this.sellBtn);
    actionRow.appendChild(this.dropBtn);
    actionRow.appendChild(hint);

    this.root.appendChild(header);
    this.root.appendChild(mid);
    this.root.appendChild(this.info);
    this.root.appendChild(actionRow);

    document.body.appendChild(this.root);

    this.data.onChange(() => { if (this.open) this._refresh(); });
  }

  show() {
    this.open = true;
    this.root.style.display = 'flex';
    this._refresh();
  }

  close() {
    this.open = false;
    this.root.style.display = 'none';
  }

  toggle() {
    if (this.open) this.close(); else this.show();
  }

  _showHint(text, color = '#b89a6a') {
    this.hintEl.textContent = text;
    this.hintEl.style.color = color;
    clearTimeout(this._hintTimer);
    this._hintTimer = setTimeout(() => { this.hintEl.textContent = ''; }, 2500);
  }

  _tabMatches(weapon) {
    if (this.tab === 'all') return true;
    if (this.tab === 'weapons') return ['sword', 'hammer', 'axe'].includes(weapon.category);
    return false;
  }

  _items() {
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

    const st = this.data.stats;
    this.charCard.innerHTML =
      `<div style="color:#e9c76a;font-weight:bold;flex-basis:100%;">Hero</div>` +
      `<div>Level ${this.data.level}</div>` +
      `<div>ATK ${st.attackMin}–${st.attackMax}</div>` +
      `<div>DEF ${st.defence}</div>`;

    // Slots
    this.slotGrid.innerHTML = '';
    for (const slot of EQUIPMENT_SLOTS) {
      const equippedId = this.data.equipment[slot.id];
      const w = equippedId ? getWeapon(equippedId) : null;
      const selected = this.selectedSource === 'equipment:' + slot.id;

      const cell = document.createElement('div');
      Object.assign(cell.style, {
        background: '#171817',
        border: selected ? '3px solid #ffcc44' : '2px solid #3a2b1c',
        borderRadius: '6px',
        padding: '4px',
        textAlign: 'center',
        cursor: 'pointer',
        minHeight: '56px',
        position: 'relative',
      });

      const label = document.createElement('div');
      label.textContent = slot.label;
      Object.assign(label.style, {
        fontSize: '8px', color: '#8a7a5a', textTransform: 'uppercase',
        letterSpacing: '1px', marginBottom: '2px',
      });
      cell.appendChild(label);

      if (w) {
        const img = document.createElement('img');
        img.src = w.icon;
        img.alt = w.name;
        img.onerror = () => { if (w.iconFallback) img.src = w.iconFallback; };
        Object.assign(img.style, { width: '34px', height: '34px', objectFit: 'contain' });
        cell.appendChild(img);
      } else {
        const e = document.createElement('div');
        e.textContent = '—';
        Object.assign(e.style, { fontSize: '18px', color: '#3a2b1c' });
        cell.appendChild(e);
      }

      cell.addEventListener('click', () => {
        if (equippedId) {
          this.selectedId = equippedId;
          this.selectedSource = 'equipment:' + slot.id;
          this._refresh();
        }
      });

      this.slotGrid.appendChild(cell);
    }

    // Tabs
    for (const [id, btn] of Object.entries(this.tabButtons)) {
      const active = id === this.tab;
      btn.style.background = active ? '#70402B' : '#171817';
      btn.style.color = active ? '#f2e6c8' : '#B88A38';
    }

    // Inventory grid
    this.grid.innerHTML = '';
    const items = this._items();
    if (items.length === 0) {
      const empty = document.createElement('div');
      empty.textContent = 'Your bag is empty.';
      Object.assign(empty.style, {
        gridColumn: '1 / span 4', textAlign: 'center',
        padding: '30px 0', color: '#8a7a5a', fontSize: '12px',
      });
      this.grid.appendChild(empty);
    }

    for (const { weapon, count } of items) {
      const cell = document.createElement('div');
      const selected = this.selectedSource === 'inventory' && weapon.id === this.selectedId;
      const equippedSlot = this.data.isEquipped(weapon.id);
      Object.assign(cell.style, {
        background: '#0e0b08',
        border: selected ? '3px solid #ffcc44' : '2px solid #3a2b1c',
        borderRadius: '8px',
        padding: '6px 4px 4px 4px',
        cursor: 'pointer',
        textAlign: 'center',
        boxShadow: selected ? '0 0 12px rgba(255,204,68,0.55)' : 'none',
        position: 'relative',
        minHeight: '86px',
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
        width: 'clamp(40px, 6vw, 56px)',
        height: 'clamp(40px, 6vw, 56px)',
        objectFit: 'contain',
      });

      const name = document.createElement('div');
      name.textContent = weapon.name;
      Object.assign(name.style, {
        fontSize: '9px', color: '#e9c76a',
        whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%',
      });

      cell.appendChild(img);
      cell.appendChild(name);

      if (count > 1) {
        const badge = document.createElement('div');
        badge.textContent = '×' + count;
        Object.assign(badge.style, {
          position: 'absolute', top: '4px', right: '6px', fontSize: '10px',
          color: '#f2e6c8', background: 'rgba(0,0,0,0.7)',
          padding: '1px 5px', borderRadius: '3px',
        });
        cell.appendChild(badge);
      }
      if (equippedSlot) {
        const eq = document.createElement('div');
        eq.textContent = 'EQ';
        Object.assign(eq.style, {
          position: 'absolute', top: '4px', left: '6px', fontSize: '9px',
          color: '#e9c76a', background: 'rgba(51,48,79,0.9)',
          padding: '1px 5px', borderRadius: '3px', letterSpacing: '1px',
        });
        cell.appendChild(eq);
      }

      cell.addEventListener('click', () => {
        this.selectedId = weapon.id;
        this.selectedSource = 'inventory';
        this._refresh();
      });

      this.grid.appendChild(cell);
    }

    // Info panel
    if (this.selectedId) {
      const w = getWeapon(this.selectedId);
      if (w) {
        const owned = this.data.countOf(w.id);
        const equippedSlot = this.data.isEquipped(w.id);
        const equippedText = equippedSlot ? ` • EQUIPPED (${equippedSlot})` : '';

        const img = document.createElement('img');
        img.src = w.icon;
        img.alt = w.name;
        img.onerror = () => { if (w.iconFallback) img.src = w.iconFallback; };
        Object.assign(img.style, {
          width: '48px', height: '48px', objectFit: 'contain', flexShrink: '0',
        });

        const text = document.createElement('div');
        text.style.flex = '1';
        text.innerHTML =
          `<div style="color:#e9c76a;font-size:13px;font-weight:bold;">${w.name}${owned > 0 ? ` • Owned: ${owned}` : ''}${equippedText}</div>` +
          `<div style="margin-top:2px;font-size:11px;">Level ${w.requiredLevel}+ &nbsp;•&nbsp; Damage ${w.damageMin}–${w.damageMax} &nbsp;•&nbsp; ${w.buyPrice} G</div>` +
          `<div style="color:#b89a6a;font-size:10px;">${w.description}</div>`;

        this.info.innerHTML = '';
        this.info.appendChild(img);
        this.info.appendChild(text);
      }
    } else {
      this.info.innerHTML = `<div style="color:#b89a6a;">Select an item to see details.</div>`;
    }

    // Button states
    const selItem = this.selectedId ? getWeapon(this.selectedId) : null;
    const inInv = selItem && this.data.inventory.includes(selItem.id);
    const isEq = selItem && this.data.isEquipped(selItem.id);

    this.plusBtn.disabled = !inInv;
    this.plusBtn.style.opacity = inInv ? '1' : '0.4';

    this.minusBtn.disabled = !selItem || (!inInv && !isEq);
    this.minusBtn.style.opacity = (!selItem || (!inInv && !isEq)) ? '0.4' : '1';

    this.sellBtn.disabled = !inInv;
    this.sellBtn.style.opacity = inInv ? '1' : '0.4';

    this.dropBtn.disabled = !inInv;
    this.dropBtn.style.opacity = inInv ? '1' : '0.4';
  }

  _actionPlus() {
    const w = this.selectedId ? getWeapon(this.selectedId) : null;
    if (!w) return;
    if (!this.data.inventory.includes(w.id)) { this._showHint('Not in inventory.', '#e06060'); return; }
    const res = this.data.equipWeapon(w.id);
    if (res.ok) {
      this.selectedSource = 'equipment:' + res.slot;
      this._showHint(`Equipped ${w.name}.`, '#8adf8a');
    } else {
      this._showHint(res.reason || 'Cannot equip.', '#e06060');
    }
    this._refresh();
  }

  _actionMinus() {
    const w = this.selectedId ? getWeapon(this.selectedId) : null;
    if (!w) return;
    const slot = this.data.isEquipped(w.id);
    if (slot) {
      const res = this.data.unequipSlot(slot);
      if (res.ok) {
        this.selectedSource = 'inventory';
        this._showHint(`Unequipped ${w.name}.`, '#8adf8a');
      }
      this._refresh();
      return;
    }
    this._actionDrop(true);
  }

  _actionSell() {
    const w = this.selectedId ? getWeapon(this.selectedId) : null;
    if (!w) return;
    if (this.data.isEquipped(w.id)) { this._showHint('Unequip first.', '#e06060'); return; }
    if (!confirm(`Sell ${w.name} for ${w.sellPrice} G?`)) return;
    const res = this.data.sellWeapon(w);
    if (res.ok) {
      this._showHint(`Sold ${w.name} — ${w.sellPrice} G.`, '#8adf8a');
      this.selectedId = null;
      this._refresh();
    } else {
      this._showHint(res.reason || 'Cannot sell.', '#e06060');
    }
  }

  _actionDrop(confirmed = false) {
    const w = this.selectedId ? getWeapon(this.selectedId) : null;
    if (!w) return;
    if (this.data.isEquipped(w.id)) { this._showHint('Unequip first.', '#e06060'); return; }
    if (!this.data.inventory.includes(w.id)) { this._showHint('Not in inventory.', '#e06060'); return; }
    if (!confirmed && !confirm(`Drop ${w.name}? This is permanent.`)) return;
    const res = this.data.dropWeapon(w.id);
    if (res.ok) {
      this._showHint(`Dropped ${w.name}.`, '#e9c76a');
      this.selectedId = null;
      this._refresh();
    } else {
      this._showHint(res.reason || 'Cannot drop.', '#e06060');
    }
  }

  update() {}
}