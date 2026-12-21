import { WEAPON_PAGES, getWeapon } from '../data/weapons.js';

/**
 * ShopUI — fullscreen Blacksmith shop.
 * - 3 tabs: Swords / Hammers / Axes — 6 weapons per page.
 * - BUY: PlayerData.buyWeapon() (level + gold checks).
 * - SELL: owned weapons; click SELL → 50% value.
 * - EQUIP / UNEQUIP: only in SELL tab when an owned weapon is selected.
 *   Equipping does NOT remove the item from inventory — it only sets equippedId.
 * - Icons use PNG with SVG onerror fallback.
 */
export class ShopUI {
  constructor(game, playerData) {
    this.game = game;
    this.data = playerData;

    this.open = false;
    this.mode = 'buy';
    this.pageIndex = 0;
    this.selectedId = null;

    this._build();
    this._refresh();
  }

  _build() {
    this.root = document.createElement('div');
    this.root.id = 'shop-root';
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
    });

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
    title.textContent = 'ALÁGBẸ̀DẸ — BLACKSMITH';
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

    const tabs = document.createElement('div');
    Object.assign(tabs.style, {
      display: 'flex',
      gap: '6px',
      padding: '8px 14px',
      background: '#0e0b08',
    });
    this.tabButtons = [];
    WEAPON_PAGES.forEach((p, i) => {
      const b = document.createElement('button');
      b.textContent = p.label.toUpperCase();
      Object.assign(b.style, {
        flex: '1',
        padding: '8px 4px',
        background: '#171817',
        color: '#B88A38',
        border: '2px solid #70402B',
        borderRadius: '4px',
        fontFamily: 'Georgia, serif',
        fontSize: '13px',
        letterSpacing: '1px',
        cursor: 'pointer',
        touchAction: 'manipulation',
      });
      b.addEventListener('click', () => {
        this.mode = 'buy';
        this.pageIndex = i;
        this.selectedId = null;
        this._refresh();
      });
      tabs.appendChild(b);
      this.tabButtons.push(b);
    });
    const sellTab = document.createElement('button');
    sellTab.textContent = 'SELL';
    Object.assign(sellTab.style, {
      flex: '1',
      padding: '8px 4px',
      background: '#171817',
      color: '#B88A38',
      border: '2px solid #70402B',
      borderRadius: '4px',
      fontFamily: 'Georgia, serif',
      fontSize: '13px',
      letterSpacing: '1px',
      cursor: 'pointer',
      touchAction: 'manipulation',
    });
    sellTab.addEventListener('click', () => {
      this.mode = 'sell';
      this.selectedId = null;
      this._refresh();
    });
    tabs.appendChild(sellTab);
    this.sellTabBtn = sellTab;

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
      gridTemplateColumns: 'repeat(3, 1fr)',
      gap: '8px',
      maxHeight: '48vh',
      overflowY: 'auto',
    });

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

    const actionRow = document.createElement('div');
    Object.assign(actionRow.style, {
      display: 'flex',
      gap: '8px',
      padding: '10px 14px 16px 14px',
      justifyContent: 'space-between',
      alignItems: 'center',
      flexWrap: 'wrap',
    });

    this.buyBtn = document.createElement('button');
    this.buyBtn.textContent = 'BUY';
    Object.assign(this.buyBtn.style, {
      flex: '1',
      padding: '12px 8px',
      background: '#263D32',
      color: '#e9c76a',
      border: '2px solid #B88A38',
      borderRadius: '6px',
      fontFamily: 'Georgia, serif',
      fontSize: '15px',
      letterSpacing: '2px',
      cursor: 'pointer',
      touchAction: 'manipulation',
    });
    this.buyBtn.addEventListener('click', () => {
      if (this.mode === 'buy') this._buy(); else this._sell();
    });

    // EQUIP / UNEQUIP button (hidden unless SELL mode + owned weapon selected)
    this.equipBtn = document.createElement('button');
    this.equipBtn.textContent = 'EQUIP';
    Object.assign(this.equipBtn.style, {
      flex: '1',
      padding: '12px 8px',
      background: '#33304F',
      color: '#e9c76a',
      border: '2px solid #B88A38',
      borderRadius: '6px',
      fontFamily: 'Georgia, serif',
      fontSize: '15px',
      letterSpacing: '2px',
      cursor: 'pointer',
      touchAction: 'manipulation',
      display: 'none',
    });
    this.equipBtn.addEventListener('click', () => this._equipToggle());

    const hint = document.createElement('div');
    hint.id = 'shop-hint';
    Object.assign(hint.style, {
      flexBasis: '100%',
      fontSize: '12px',
      color: '#e9c76a',
      textAlign: 'center',
      minHeight: '20px',
    });
    this.hintEl = hint;

    actionRow.appendChild(this.buyBtn);
    actionRow.appendChild(this.equipBtn);
    actionRow.appendChild(hint);

    this.root.appendChild(header);
    this.root.appendChild(tabs);
    this.root.appendChild(content);
    this.root.appendChild(actionRow);

    document.body.appendChild(this.root);

    this.data.onChange(() => { if (this.open) this._refresh(); });
  }

  show() {
    this.open = true;
    this.mode = 'buy';
    this.pageIndex = 0;
    this.selectedId = null;
    this.root.style.display = 'block';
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
      return Object.entries(counts).map(([id, count]) => ({ weapon: getWeapon(id), count }))
        .filter(x => x.weapon);
    }
    return WEAPON_PAGES[this.pageIndex].items.map(weapon => ({ weapon, count: 0 }));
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

    this.grid.innerHTML = '';
    const items = this._items();
    if (items.length === 0) {
      const empty = document.createElement('div');
      empty.textContent = 'Nothing to sell yet.';
      Object.assign(empty.style, {
        gridColumn: '1 / span 3',
        textAlign: 'center',
        padding: '30px 0',
        color: '#8a7a5a',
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
        padding: '10px 6px 8px 6px',
        cursor: 'pointer',
        textAlign: 'center',
        boxShadow: selected ? '0 0 14px rgba(255,204,68,0.6)' : 'none',
        transition: 'border-color 0.1s, box-shadow 0.1s',
        position: 'relative',
        minHeight: '140px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'flex-start',
        gap: '4px',
      });

      const img = document.createElement('img');
      img.src = weapon.icon;
      img.alt = weapon.name;
      img.onerror = () => { if (weapon.iconFallback) img.src = weapon.iconFallback; };
      Object.assign(img.style, {
        width: 'clamp(90px, 26vw, 120px)',
        height: 'clamp(90px, 26vw, 120px)',
        objectFit: 'contain',
        display: 'block',
        margin: '0 auto 2px auto',
      });

      const name = document.createElement('div');
      name.textContent = weapon.name;
      Object.assign(name.style, {
        fontSize: '12px',
        color: '#e9c76a',
        marginTop: '2px',
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        maxWidth: '100%',
      });

      const meta = document.createElement('div');
      meta.textContent = `Lv ${weapon.requiredLevel}+ · ${weapon.buyPrice} G`;
      Object.assign(meta.style, { fontSize: '10px', color: '#b89a6a' });

      cell.appendChild(img);
      cell.appendChild(name);
      cell.appendChild(meta);

      if (count > 1) {
        const badge = document.createElement('div');
        badge.textContent = '×' + count;
        Object.assign(badge.style, {
          position: 'absolute',
          top: '6px',
          right: '8px',
          fontSize: '12px',
          color: '#f2e6c8',
          background: 'rgba(0,0,0,0.7)',
          padding: '1px 6px',
          borderRadius: '3px',
        });
        cell.appendChild(badge);
      }
      if (isEquipped) {
        const eq = document.createElement('div');
        eq.textContent = 'EQUIPPED';
        Object.assign(eq.style, {
          position: 'absolute',
          top: '6px',
          left: '8px',
          fontSize: '10px',
          color: '#e9c76a',
          background: 'rgba(51,48,79,0.9)',
          padding: '1px 6px',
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
          width: 'clamp(80px, 22vw, 110px)',
          height: 'clamp(80px, 22vw, 110px)',
          objectFit: 'contain',
          flexShrink: '0',
        });

        const text = document.createElement('div');
        text.style.flex = '1';
        text.innerHTML =
          `<div style="color:#e9c76a;font-size:16px;font-weight:bold;">${w.name}${extra}${equipped}</div>` +
          `<div style="margin-top:4px;font-size:13px;">Level ${w.requiredLevel}+ &nbsp;•&nbsp; Damage ${w.damageMin}–${w.damageMax} &nbsp;•&nbsp; ${w.buyPrice} G</div>` +
          `<div style="color:#b89a6a;margin-top:3px;font-size:12px;">${w.description}</div>`;

        this.info.innerHTML = '';
        this.info.appendChild(img);
        this.info.appendChild(text);
      }
    } else {
      this.info.innerHTML = `<div style="color:#b89a6a;">Select a weapon to see details.</div>`;
    }

    if (this.mode === 'buy') {
      this.buyBtn.textContent = 'BUY';
      this.buyBtn.disabled = !this.selectedId;
      this.buyBtn.style.opacity = this.selectedId ? '1' : '0.45';
      this.equipBtn.style.display = 'none';
    } else {
      this.buyBtn.textContent = 'SELL';
      this.buyBtn.disabled = !this.selectedId;
      this.buyBtn.style.opacity = this.selectedId ? '1' : '0.45';
      // Show equip button only in sell tab when selected weapon is owned
      const w = this.selectedId ? getWeapon(this.selectedId) : null;
      const owned = w && this.data.countOf(w.id) > 0;
      if (owned) {
        this.equipBtn.style.display = 'block';
        this.equipBtn.textContent = (this.data.equippedId === w.id) ? 'UNEQUIP' : 'EQUIP';
      } else {
        this.equipBtn.style.display = 'none';
      }
    }
  }

  _buy() {
    if (!this.selectedId) return;
    const w = getWeapon(this.selectedId);
    if (!w) return;
    const res = this.data.buyWeapon(w);
    if (res.ok) {
      this.hintEl.textContent = `Purchased ${w.name} — ${w.buyPrice} G spent.`;
      this.hintEl.style.color = '#8adf8a';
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
    const w = getWeapon(this.selectedId);
    if (!w) return;
    const res = this.data.sellWeapon(w);
    if (res.ok) {
      this.hintEl.textContent = `Sold ${w.name} — ${w.sellPrice} G received.`;
      this.hintEl.style.color = '#8adf8a';
    } else {
      this.hintEl.textContent = res.reason;
      this.hintEl.style.color = '#e06060';
    }
    this._refresh();
    clearTimeout(this._hintTimer);
    this._hintTimer = setTimeout(() => { this.hintEl.textContent = ''; }, 2500);
  }

  _equipToggle() {
    if (!this.selectedId) return;
    const w = getWeapon(this.selectedId);
    if (!w) return;
    if (this.data.equippedId === w.id) {
      const res = this.data.unequipWeapon();
      if (res.ok) {
        this.hintEl.textContent = `Unequipped ${w.name}.`;
        this.hintEl.style.color = '#e9c76a';
      }
    } else {
      const res = this.data.equipWeapon(w.id);
      if (res.ok) {
        this.hintEl.textContent = `Equipped ${w.name}.`;
        this.hintEl.style.color = '#8adf8a';
      } else {
        this.hintEl.textContent = res.reason;
        this.hintEl.style.color = '#e06060';
      }
    }
    this._refresh();
    clearTimeout(this._hintTimer);
    this._hintTimer = setTimeout(() => { this.hintEl.textContent = ''; }, 2500);
  }

  update() {}
}