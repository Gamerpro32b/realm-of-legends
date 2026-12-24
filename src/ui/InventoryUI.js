import { getWeapon } from '../data/weapons.js';
import { getAnyItem } from '../data/traderItems.js';
import { EQUIPMENT_SLOTS } from '../data/equipmentSlots.js';
import { PlayerData } from '../systems/PlayerData.js';

export class InventoryUI {
  constructor(game, playerData) {
    this.game = game;
    this.data = playerData;

    this.open = false;
    this.screen = 'inventory';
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
      position: 'fixed', inset: '0', zIndex: '2100', display: 'none',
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

    const screenTabs = document.createElement('div');
    Object.assign(screenTabs.style, { display: 'flex', gap: '4px' });
    this.screenTabs = {};
    for (const s of [
      { id: 'inventory', label: 'INVENTORY' },
      { id: 'status',    label: 'STATUS' },
      { id: 'skills',    label: 'SKILLS' },
    ]) {
      const b = document.createElement('button');
      b.textContent = s.label;
      Object.assign(b.style, {
        background: '#1f1a14', color: '#B88A38',
        border: '2px solid #70402B', borderRadius: '4px',
        padding: '5px 12px', fontFamily: 'Georgia, serif',
        fontSize: '12px', letterSpacing: '2px', cursor: 'pointer',
        touchAction: 'manipulation',
      });
      b.addEventListener('click', () => { this.screen = s.id; this._refresh(); });
      screenTabs.appendChild(b);
      this.screenTabs[s.id] = b;
    }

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

    header.appendChild(screenTabs);
    header.appendChild(this.goldEl);
    header.appendChild(closeBtn);

    // === INVENTORY SCREEN ===
    this.invScreen = document.createElement('div');
    Object.assign(this.invScreen.style, { display: 'flex', flexDirection: 'column', flex: '1', minHeight: '0' });

    const mid = document.createElement('div');
    Object.assign(mid.style, {
      display: 'flex', flex: '1', gap: '8px',
      padding: '8px 14px 0 14px', minHeight: '0',
    });

    const leftCol = document.createElement('div');
    Object.assign(leftCol.style, {
      flex: '0 0 34%', display: 'flex', flexDirection: 'column', gap: '6px', minHeight: '0',
    });
    const equipTitle = document.createElement('div');
    equipTitle.textContent = 'EQUIPMENT';
    Object.assign(equipTitle.style, { color: '#B88A38', fontSize: '11px', letterSpacing: '2px', textAlign: 'center' });

    this.charCard = document.createElement('div');
    Object.assign(this.charCard.style, {
      background: 'linear-gradient(180deg, #1a1410 0%, #0e0b08 100%)',
      border: '1px solid #70402B', borderRadius: '6px',
      padding: '6px 10px', fontSize: '11px', lineHeight: '1.4',
      display: 'flex', flexWrap: 'wrap', gap: '6px',
    });

    this.slotGrid = document.createElement('div');
    Object.assign(this.slotGrid.style, {
      display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '4px',
      flex: '1', minHeight: '0', overflowY: 'auto',
    });

    leftCol.appendChild(equipTitle);
    leftCol.appendChild(this.charCard);
    leftCol.appendChild(this.slotGrid);

    const rightCol = document.createElement('div');
    Object.assign(rightCol.style, { flex: '1', display: 'flex', flexDirection: 'column', gap: '6px', minHeight: '0' });

    const tabs = document.createElement('div');
    Object.assign(tabs.style, { display: 'flex', gap: '4px', overflowX: 'auto', flexShrink: '0' });
    const tabDefs = [
      { id: 'all', label: 'ALL' },
      { id: 'weapons', label: 'WEAPONS' },
      { id: 'consumables', label: 'CONSUMABLES' },
      { id: 'crafting', label: 'CRAFTING' },
      { id: 'trade', label: 'TRADE' },
      { id: 'loot', label: 'LOOT' },
      { id: 'misc', label: 'MISC' },
    ];
    this.tabButtons = {};
    for (const t of tabDefs) {
      const b = document.createElement('button');
      b.textContent = t.label;
      Object.assign(b.style, {
        flex: '0 0 auto', padding: '5px 10px', background: '#171817',
        color: '#B88A38', border: '2px solid #70402B', borderRadius: '4px',
        fontFamily: 'Georgia, serif', fontSize: '10px', letterSpacing: '1px',
        cursor: 'pointer', touchAction: 'manipulation', whiteSpace: 'nowrap',
      });
      b.addEventListener('click', () => {
        this.tab = t.id; this.selectedId = null; this.selectedSource = 'inventory'; this._refresh();
      });
      tabs.appendChild(b);
      this.tabButtons[t.id] = b;
    }

    this.grid = document.createElement('div');
    Object.assign(this.grid.style, {
      display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px',
      flex: '1', overflowY: 'auto', minHeight: '0', alignContent: 'start',
    });

    rightCol.appendChild(tabs);
    rightCol.appendChild(this.grid);

    mid.appendChild(leftCol);
    mid.appendChild(rightCol);

    this.info = document.createElement('div');
    Object.assign(this.info.style, {
      margin: '6px 14px 0 14px', padding: '8px 14px', background: '#171817',
      border: '2px solid #70402B', borderRadius: '6px', minHeight: '54px',
      fontSize: '12px', lineHeight: '1.45', display: 'flex', gap: '10px',
      alignItems: 'center', flexShrink: '0',
    });

    const actionRow = document.createElement('div');
    Object.assign(actionRow.style, {
      display: 'flex', gap: '6px', padding: '6px 14px 10px 14px',
      justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', flexShrink: '0',
    });

    const mkBtn = (label, bg) => {
      const b = document.createElement('button');
      b.textContent = label;
      Object.assign(b.style, {
        flex: '1', padding: '8px 6px', background: bg, color: '#e9c76a',
        border: '2px solid #B88A38', borderRadius: '6px',
        fontFamily: 'Georgia, serif', fontSize: '12px', letterSpacing: '1px',
        cursor: 'pointer', touchAction: 'manipulation',
      });
      return b;
    };

    this.useBtn   = mkBtn('USE',  '#263D32');
    this.plusBtn  = mkBtn('+',    '#263D32');
    this.minusBtn = mkBtn('−',    '#33304F');
    this.sellBtn  = mkBtn('SELL', '#713D32');
    this.dropBtn  = mkBtn('DROP', '#2a2a2a');

    this.useBtn.addEventListener('click',   () => this._actionUse());
    this.plusBtn.addEventListener('click',  () => this._actionPlus());
    this.minusBtn.addEventListener('click', () => this._actionMinus());
    this.sellBtn.addEventListener('click',  () => this._actionSell());
    this.dropBtn.addEventListener('click',  () => this._actionDrop());

    const hint = document.createElement('div');
    Object.assign(hint.style, {
      flexBasis: '100%', fontSize: '11px', color: '#b89a6a',
      textAlign: 'center', minHeight: '14px',
    });
    this.hintEl = hint;

    actionRow.appendChild(this.useBtn);
    actionRow.appendChild(this.plusBtn);
    actionRow.appendChild(this.minusBtn);
    actionRow.appendChild(this.sellBtn);
    actionRow.appendChild(this.dropBtn);
    actionRow.appendChild(hint);

    this.invScreen.appendChild(mid);
    this.invScreen.appendChild(this.info);
    this.invScreen.appendChild(actionRow);

    // === STATUS SCREEN ===
    this.statusScreen = document.createElement('div');
    Object.assign(this.statusScreen.style, {
      display: 'none', flex: '1', padding: '14px 20px', overflowY: 'auto', minHeight: '0',
    });

    // === SKILLS SCREEN ===
    this.skillsScreen = document.createElement('div');
    Object.assign(this.skillsScreen.style, {
      display: 'none', flex: '1', padding: '14px 20px', overflowY: 'auto', minHeight: '0',
    });

    this.root.appendChild(header);
    this.root.appendChild(this.invScreen);
    this.root.appendChild(this.statusScreen);
    this.root.appendChild(this.skillsScreen);

    document.body.appendChild(this.root);

    this.data.onChange(() => { if (this.open) this._refresh(); });
  }

  show() { this.open = true; this.root.style.display = 'flex'; this._refresh(); }
  close() { this.open = false; this.root.style.display = 'none'; }
  toggle() { if (this.open) this.close(); else this.show(); }

  _showHint(text, color = '#b89a6a') {
    this.hintEl.textContent = text;
    this.hintEl.style.color = color;
    clearTimeout(this._hintTimer);
    this._hintTimer = setTimeout(() => { this.hintEl.textContent = ''; }, 2500);
  }

  _categoryOf(item) {
    if (!item) return 'misc';
    if (item.category === 'loot') return 'loot';
    if (item.category === 'food' || (item.itemType === 'consumable' && item.hunger)) return 'consumables';
    if (item.category === 'survival' || item.category === 'fishing' || item.category === 'potion') return 'consumables';
    if (item.category === 'crafting') return 'crafting';
    if (item.category === 'trade') return 'trade';
    if (item.itemType === 'consumable') return 'consumables';
    if (['sword', 'hammer', 'axe', 'shield'].includes(item.category)) return 'weapons';
    return 'misc';
  }

  _tabMatches(item) {
    if (this.tab === 'all') return true;
    return this._categoryOf(item) === this.tab;
  }

  _items() {
    const counts = {};
    for (const id of this.data.inventory) counts[id] = (counts[id] || 0) + 1;
    const out = [];
    for (const [id, count] of Object.entries(counts)) {
      const item = getAnyItem(id);
      if (!item) continue;
      if (!this._tabMatches(item)) continue;
      out.push({ item, count });
    }
    return out;
  }

  _refresh() {
    for (const [id, btn] of Object.entries(this.screenTabs)) {
      const active = id === this.screen;
      btn.style.background = active ? '#70402B' : '#1f1a14';
      btn.style.color = active ? '#f2e6c8' : '#B88A38';
    }

    this.goldEl.textContent = `${this.data.gold} G`;

    this.invScreen.style.display    = this.screen === 'inventory' ? 'flex' : 'none';
    this.statusScreen.style.display = this.screen === 'status'    ? 'block' : 'none';
    this.skillsScreen.style.display = this.screen === 'skills'    ? 'block' : 'none';

    if (this.screen === 'inventory') this._refreshInventory();
    if (this.screen === 'status')    this._refreshStatus();
    if (this.screen === 'skills')    this._refreshSkills();
  }

  _refreshInventory() {
    const st = this.data.stats;
    this.charCard.innerHTML =
      `<div style="color:#e9c76a;font-weight:bold;flex-basis:100%;">Hero</div>` +
      `<div>Level ${this.data.level}</div>` +
      `<div>ATK ${Math.round(st.attackMin)}–${Math.round(st.attackMax)}</div>` +
      `<div>DEF ${Math.round(st.defence)}</div>` +
      `<div>HP ${st.health}/${st.maxHealth}</div>` +
      `<div>HUNGER ${st.hunger}/${st.maxHunger}</div>`;

    this.slotGrid.innerHTML = '';
    for (const slot of EQUIPMENT_SLOTS) {
      const equippedId = this.data.equipment[slot.id];
      const w = equippedId ? getWeapon(equippedId) : null;
      const selected = this.selectedSource === 'equipment:' + slot.id;

      const cell = document.createElement('div');
      Object.assign(cell.style, {
        background: '#171817',
        border: selected ? '3px solid #ffcc44' : '2px solid #3a2b1c',
        borderRadius: '6px', padding: '4px', textAlign: 'center',
        cursor: 'pointer', minHeight: '56px', position: 'relative',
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

    for (const [id, btn] of Object.entries(this.tabButtons)) {
      const active = id === this.tab;
      btn.style.background = active ? '#70402B' : '#171817';
      btn.style.color = active ? '#f2e6c8' : '#B88A38';
    }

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

    for (const { item, count } of items) {
      const cell = document.createElement('div');
      const selected = this.selectedSource === 'inventory' && item.id === this.selectedId;
      const equippedSlot = this.data.isEquipped(item.id);
      Object.assign(cell.style, {
        background: '#0e0b08',
        border: selected ? '3px solid #ffcc44' : '2px solid #3a2b1c',
        borderRadius: '8px', padding: '6px 4px 4px 4px',
        cursor: 'pointer', textAlign: 'center',
        boxShadow: selected ? '0 0 12px rgba(255,204,68,0.55)' : 'none',
        position: 'relative', minHeight: '86px',
        display: 'flex', flexDirection: 'column', alignItems: 'center',
        justifyContent: 'flex-start', gap: '2px',
      });

      const img = document.createElement('img');
      img.src = item.icon;
      img.alt = item.name;
      if (item.iconFallback) img.onerror = () => { img.src = item.iconFallback; };
      Object.assign(img.style, {
        width: 'clamp(40px, 6vw, 56px)', height: 'clamp(40px, 6vw, 56px)',
        objectFit: 'contain',
      });

      const name = document.createElement('div');
      name.textContent = item.name;
      Object.assign(name.style, {
        fontSize: '9px', color: '#e9c76a',
        whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%',
      });

      cell.appendChild(img); cell.appendChild(name);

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
        this.selectedId = item.id; this.selectedSource = 'inventory'; this._refresh();
      });
      this.grid.appendChild(cell);
    }

    if (this.selectedId) {
      const item = getAnyItem(this.selectedId);
      if (item) {
        const owned = this.data.countOf(item.id);
        const equippedSlot = this.data.isEquipped(item.id);
        const equippedText = equippedSlot ? ` • EQUIPPED (${equippedSlot})` : '';

        const img = document.createElement('img');
        img.src = item.icon;
        img.alt = item.name;
        if (item.iconFallback) img.onerror = () => { img.src = item.iconFallback; };
        Object.assign(img.style, { width: '48px', height: '48px', objectFit: 'contain', flexShrink: '0' });

        const text = document.createElement('div');
        text.style.flex = '1';

        let detailLine = '';
        if (item.category === 'shield') {
          detailLine = `Level ${item.requiredLevel}+ • Defence ${item.defence || 0} • ${item.buyPrice} G`;
        } else if (item.damageMin !== undefined && item.damageMax > 0) {
          detailLine = `Level ${item.requiredLevel}+ • Damage ${item.damageMin}–${item.damageMax} • ${item.buyPrice} G`;
        } else if (item.hunger !== undefined) {
          detailLine = `Hunger +${item.hunger} • Health +${item.health || 0} • ${item.buyPrice} G`;
        } else {
          detailLine = `${item.buyPrice} G`;
        }
        const yor = item.yoruba ? ` <span style="color:#b89a6a;font-size:11px;">(${item.yoruba})</span>` : '';

        text.innerHTML =
          `<div style="color:#e9c76a;font-size:13px;font-weight:bold;">${item.name}${yor}${owned > 0 ? ` • Owned: ${owned}` : ''}${equippedText}</div>` +
          `<div style="margin-top:2px;font-size:11px;">${detailLine}</div>` +
          `<div style="color:#b89a6a;font-size:10px;">${item.description || ''}</div>`;

        this.info.innerHTML = '';
        this.info.appendChild(img);
        this.info.appendChild(text);
      }
    } else {
      this.info.innerHTML = `<div style="color:#b89a6a;">Select an item to see details.</div>`;
    }

    const selItem = this.selectedId ? getAnyItem(this.selectedId) : null;
    const inInv = selItem && this.data.inventory.includes(selItem.id);
    const isEq = selItem && this.data.isEquipped(selItem.id);
    const isEquipable = selItem && ['sword', 'hammer', 'axe', 'shield'].includes(selItem.category);

    this.useBtn.disabled = !inInv || !selItem.usable;
    this.useBtn.style.opacity = (!inInv || !selItem.usable) ? '0.4' : '1';
    this.plusBtn.disabled = !inInv || !isEquipable;
    this.plusBtn.style.opacity = (!inInv || !isEquipable) ? '0.4' : '1';
    this.minusBtn.disabled = !selItem || (!inInv && !isEq);
    this.minusBtn.style.opacity = (!selItem || (!inInv && !isEq)) ? '0.4' : '1';
    this.sellBtn.disabled = !inInv;
    this.sellBtn.style.opacity = inInv ? '1' : '0.4';
    this.dropBtn.disabled = !inInv;
    this.dropBtn.style.opacity = inInv ? '1' : '0.4';
  }

  _refreshStatus() {
    const d = this.data;
    const st = d.stats;
    const xpPct = Math.min(100, Math.round((st.xp / st.xpNext) * 100));
    const hpPct = Math.min(100, Math.round((st.health / st.maxHealth) * 100));
    const huPct = Math.min(100, Math.round((st.hunger / st.maxHunger) * 100));
    const stPct = Math.min(100, Math.round((st.stamina / st.maxStamina) * 100));

    this.statusScreen.innerHTML = `
      <div style="display:flex; gap:16px; align-items:flex-start;">
        <div style="flex:1; display:flex; flex-direction:column; gap:8px;">
          <div style="color:#B88A38; font-size:12px; letter-spacing:2px;">CHARACTER</div>
          <div style="background:#171817; border:2px solid #70402B; border-radius:8px; padding:14px; font-size:13px; line-height:1.7;">
            <div style="color:#e9c76a; font-size:15px; font-weight:bold;">Hero</div>
            <div>Level: ${d.level}</div>
            <div>XP: ${st.xp} / ${st.xpNext} (${xpPct}%)</div>
            <div style="background:#0e0b08; border:1px solid #3a2b1c; border-radius:4px; height:10px; overflow:hidden; margin-top:4px;">
              <div style="background:linear-gradient(90deg,#B88A38,#e9c76a); height:100%; width:${xpPct}%;"></div>
            </div>
            <div>Skill Points: ${st.skillPoints} (spent: ${d.skillsSpent})</div>
            <div>Reputation: ${d.reputation}</div>
          </div>
          <div style="background:#171817; border:2px solid #70402B; border-radius:8px; padding:14px; font-size:13px; line-height:1.7;">
            <div style="color:#B88A38; font-size:11px; letter-spacing:2px; margin-bottom:4px;">VITALS</div>
            <div>Health: ${st.health} / ${st.maxHealth} (${hpPct}%)</div>
            <div>Hunger: ${st.hunger} / ${st.maxHunger} (${huPct}%)</div>
            <div>Stamina: ${st.stamina.toFixed(0)} / ${st.maxStamina} (${stPct}%)</div>
          </div>
        </div>
        <div style="flex:1; display:flex; flex-direction:column; gap:8px;">
          <div style="color:#B88A38; font-size:12px; letter-spacing:2px;">COMBAT</div>
          <div style="background:#171817; border:2px solid #70402B; border-radius:8px; padding:14px; font-size:13px; line-height:1.7;">
            <div>Attack: ${Math.round(st.attackMin)}–${Math.round(st.attackMax)}</div>
            <div>Attack Speed: ${st.attackSpeed.toFixed(2)}</div>
            <div>Defence: ${Math.round(st.defence)}</div>
            <div>Speed: ${st.speed}</div>
          </div>
          <div style="background:#171817; border:2px solid #70402B; border-radius:8px; padding:10px; font-size:12px; color:#b89a6a;">
            Developer test: <button id="dev-xp-btn" style="padding:4px 10px; background:#33304F; color:#e9c76a; border:1px solid #B88A38; border-radius:4px; cursor:pointer;">+100 XP</button>
          </div>
        </div>
      </div>
    `;

    const devBtn = this.statusScreen.querySelector('#dev-xp-btn');
    if (devBtn) {
      devBtn.addEventListener('click', () => {
        const res = this.data.addXP(100);
        this._refresh();
        if (res.leveledUp) console.log('[DEV] Level up! Now level', this.data.level);
      });
    }
  }

  _refreshSkills() {
    const sp = this.data.skillPoints;
    const skills = PlayerData.SKILLS;

    const cards = Object.entries(skills).map(([key, def]) => {
      const lvl = this.data.skillLevels[key] || 0;
      const canSpend = sp > 0 && lvl < 10;
      return `
        <div style="background:#171817; border:2px solid #70402B; border-radius:8px; padding:12px 14px; margin-bottom:8px;">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <div>
              <div style="color:#e9c76a; font-size:14px; font-weight:bold;">${def.name} <span style="color:#b89a6a; font-size:11px;">(Level ${lvl}/10)</span></div>
              <div style="color:#b89a6a; font-size:11px; margin-top:2px;">${def.desc}</div>
            </div>
            <button data-skill="${key}" style="padding:8px 16px; background:${canSpend ? '#263D32' : '#2a2a2a'}; color:#e9c76a; border:2px solid ${canSpend ? '#B88A38' : '#3a2b1c'}; border-radius:6px; font-family:Georgia,serif; font-size:12px; cursor:${canSpend ? 'pointer' : 'not-allowed'}; opacity:${canSpend ? '1' : '0.5'};" ${canSpend ? '' : 'disabled'}>+1 SP</button>
          </div>
        </div>
      `;
    }).join('');

    this.skillsScreen.innerHTML = `
      <div style="color:#B88A38; font-size:12px; letter-spacing:2px; margin-bottom:6px;">SKILLS — Available Skill Points: ${sp}</div>
      <div style="color:#b89a6a; font-size:11px; margin-bottom:10px;">Spend points on permanent stat improvements. Level-ups grant 1 SP each.</div>
      ${cards}
    `;

    this.skillsScreen.querySelectorAll('button[data-skill]').forEach(btn => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-skill');
        const res = this.data.spendSkillPoint(key);
        if (!res.ok) alert(res.reason);
        this._refresh();
      });
    });
  }

  _actionUse() {
    const item = this.selectedId ? getAnyItem(this.selectedId) : null;
    if (!item) return;
    if (!item.usable) { this._showHint('This item cannot be used.', '#e06060'); return; }
    const res = this.data.consumeItem(item.id);
    if (res.ok) {
      const parts = [];
      if (res.gainedHunger > 0) parts.push(`Hunger +${res.gainedHunger}`);
      if (res.gainedHealth > 0) parts.push(`Health +${res.gainedHealth}`);
      if (res.gainedStamina > 0) parts.push(`Stamina +${res.gainedStamina}`);
      this._showHint(`Used ${item.name}${parts.length ? ' — ' + parts.join(', ') : ''}.`, '#8adf8a');
    } else {
      this._showHint(res.reason || 'Cannot use.', '#e06060');
    }
    this._refresh();
  }

  _actionPlus() {
    const item = this.selectedId ? getAnyItem(this.selectedId) : null;
    if (!item) return;
    if (!this.data.inventory.includes(item.id)) { this._showHint('Not in inventory.', '#e06060'); return; }
    const res = this.data.equipWeapon(item.id);
    if (res.ok) {
      this.selectedSource = 'equipment:' + res.slot;
      this._showHint(`Equipped ${item.name}.`, '#8adf8a');
    } else {
      this._showHint(res.reason || 'Cannot equip.', '#e06060');
    }
    this._refresh();
  }

  _actionMinus() {
    const item = this.selectedId ? getAnyItem(this.selectedId) : null;
    if (!item) return;
    const slot = this.data.isEquipped(item.id);
    if (slot) {
      const res = this.data.unequipSlot(slot);
      if (res.ok) {
        this.selectedSource = 'inventory';
        this._showHint(`Unequipped ${item.name}.`, '#8adf8a');
      }
      this._refresh();
      return;
    }
    this._actionDrop(true);
  }

  _actionSell() {
    const item = this.selectedId ? getAnyItem(this.selectedId) : null;
    if (!item) return;
    if (this.data.isEquipped(item.id)) { this._showHint('Unequip first.', '#e06060'); return; }
    const price = item.sellPrice ?? Math.floor(item.buyPrice * 0.5);
    if (!confirm(`Sell ${item.name} for ${price} G?`)) return;
    const res = this.data.sellItem(item, 1);
    if (res.ok) {
      this._showHint(`Sold ${item.name} — ${res.total} G.`, '#8adf8a');
      this.selectedId = null;
      this._refresh();
    } else {
      this._showHint(res.reason || 'Cannot sell.', '#e06060');
    }
  }

  _actionDrop(confirmed = false) {
    const item = this.selectedId ? getAnyItem(this.selectedId) : null;
    if (!item) return;
    if (this.data.isEquipped(item.id)) { this._showHint('Unequip first.', '#e06060'); return; }
    if (!this.data.inventory.includes(item.id)) { this._showHint('Not in inventory.', '#e06060'); return; }
    if (!confirmed && !confirm(`Drop ${item.name}? This is permanent.`)) return;
    const res = this.data.dropWeapon(item.id);
    if (res.ok) {
      this._showHint(`Dropped ${item.name}.`, '#e9c76a');
      this.selectedId = null;
      this._refresh();
    } else {
      this._showHint(res.reason || 'Cannot drop.', '#e06060');
    }
  }

  update() {}
}