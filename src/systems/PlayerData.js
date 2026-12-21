import { emptyEquipment, slotForCategory } from '../data/equipmentSlots.js';
import { getWeapon } from '../data/weapons.js';

/**
 * PlayerData — gold, level, inventory, multi-slot equipment, computed stats.
 * Persists through SaveManager: gold, level, inventory[], equipment{}.
 * Duplicates allowed in inventory (array of ids).
 * Equipment is an object: { helmet, amulet, ring, mainHand, offHand, chest, arms, legs, feet }.
 */
export class PlayerData {
  constructor(options = {}) {
    this.gold = options.gold ?? 500;
    this.level = options.level ?? 1;
    this.inventory = [];
    this.equipment = emptyEquipment();

    this._listeners = new Set();
  }

  onChange(fn) { this._listeners.add(fn); }
  offChange(fn) { this._listeners.delete(fn); }

  _emit() {
    for (const fn of this._listeners) {
      try { fn(); } catch (e) { console.warn('[PlayerData] listener error:', e); }
    }
  }

  // === BUY / SELL ===
  buyWeapon(weapon) {
    if (!weapon) return { ok: false, reason: 'Unknown item.' };
    if (this.level < weapon.requiredLevel) return { ok: false, reason: `Requires level ${weapon.requiredLevel}+.` };
    if (this.gold < weapon.buyPrice) return { ok: false, reason: `Not enough gold (need ${weapon.buyPrice} G).` };
    this.gold -= weapon.buyPrice;
    this.inventory.push(weapon.id);
    this._emit();
    return { ok: true };
  }

  sellWeapon(weapon) {
    if (!weapon) return { ok: false, reason: 'Unknown item.' };
    // Refuse if equipped
    for (const slot of Object.keys(this.equipment)) {
      if (this.equipment[slot] === weapon.id) {
        return { ok: false, reason: 'Unequip first before selling.' };
      }
    }
    const idx = this.inventory.indexOf(weapon.id);
    if (idx === -1) return { ok: false, reason: 'You do not own this weapon.' };
    this.inventory.splice(idx, 1);
    this.gold += weapon.sellPrice || Math.floor(weapon.buyPrice * 0.5);
    this._emit();
    return { ok: true };
  }

  // === EQUIP / UNEQUIP ===
  /** Equip item by id to the correct slot for its category. */
  equipWeapon(weaponId) {
    const item = getWeapon(weaponId);
    if (!item) return { ok: false, reason: 'Unknown item.' };
    if (!this.inventory.includes(weaponId)) return { ok: false, reason: 'You do not own this weapon.' };
    if (this.level < item.requiredLevel) return { ok: false, reason: `Requires level ${item.requiredLevel}+.` };

    const slot = slotForCategory(item.category);
    if (!slot) return { ok: false, reason: 'This item cannot be equipped.' };

    // remove 1 from inventory
    this.inventory.splice(this.inventory.indexOf(weaponId), 1);

    // if slot occupied, put old item back in inventory
    if (this.equipment[slot]) {
      this.inventory.push(this.equipment[slot]);
    }
    this.equipment[slot] = weaponId;

    this._emit();
    return { ok: true, slot };
  }

  /** Unequip a slot back into inventory. */
  unequipSlot(slot) {
    const id = this.equipment[slot];
    if (!id) return { ok: false, reason: 'Slot is empty.' };
    this.equipment[slot] = null;
    this.inventory.push(id);
    this._emit();
    return { ok: true, id };
  }

  /** Drop one item id from inventory (unequipped only). */
  dropWeapon(weaponId) {
    const idx = this.inventory.indexOf(weaponId);
    if (idx === -1) return { ok: false, reason: 'You do not own this item.' };
    this.inventory.splice(idx, 1);
    this._emit();
    return { ok: true };
  }

  // === HELPERS ===
  countOf(id) {
    let n = 0;
    for (const it of this.inventory) if (it === id) n++;
    // also count equipped copies
    for (const slot of Object.keys(this.equipment)) if (this.equipment[slot] === id) n++;
    return n;
  }

  isEquipped(id) {
    for (const slot of Object.keys(this.equipment)) if (this.equipment[slot] === id) return slot;
    return null;
  }

  /** Computed stats from equipment. Base stats go here later. */
  get stats() {
    const base = { attackMin: 1, attackMax: 3, attackSpeed: 1.0, defence: 0 };
    let attackMin = base.attackMin;
    let attackMax = base.attackMax;
    let attackSpeed = base.attackSpeed;
    let defence = base.defence;

    const mh = this.equipment.mainHand ? getWeapon(this.equipment.mainHand) : null;
    if (mh) {
      attackMin += mh.damageMin;
      attackMax += mh.damageMax;
      attackSpeed = mh.attackSpeed || attackSpeed;
    }
    // offHand / armour bonuses can be added later
    return { attackMin, attackMax, attackSpeed, defence };
  }

  toJSON() {
    return {
      gold: this.gold,
      level: this.level,
      inventory: this.inventory.slice(),
      equipment: { ...this.equipment },
    };
  }

  fromJSON(data) {
    if (!data) return;
    if (typeof data.gold === 'number') this.gold = data.gold;
    if (typeof data.level === 'number') this.level = data.level;
    if (Array.isArray(data.inventory)) this.inventory = data.inventory.slice();
    if (data.equipment && typeof data.equipment === 'object') {
      this.equipment = { ...emptyEquipment(), ...data.equipment };
    } else if (typeof data.equippedId === 'string' && data.equippedId) {
      // migrate old save: equippedId → equipment.mainHand
      this.equipment = emptyEquipment();
      this.equipment.mainHand = data.equippedId;
    }
    this._emit();
  }
}