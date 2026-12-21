/**
 * PlayerData — gold, level, inventory, and equipment.
 * Persists through SaveManager (gold, level, inventory, equippedId).
 * Equipping does NOT remove the item from inventory — it only sets equippedId.
 * Combat system later will read equippedId → getWeapon(id) → damageMin/damageMax/attackSpeed.
 */
export class PlayerData {
  constructor(options = {}) {
    this.gold = options.gold ?? 500;
    this.level = options.level ?? 1;
    this.inventory = [];     // array of weapon ids (duplicates allowed)
    this.equippedId = null;  // weapon id currently equipped, or null

    this._listeners = new Set();
  }

  onChange(fn) { this._listeners.add(fn); }
  offChange(fn) { this._listeners.delete(fn); }

  _emit() {
    for (const fn of this._listeners) {
      try { fn(); } catch (e) { console.warn('[PlayerData] listener error:', e); }
    }
  }

  buyWeapon(weapon) {
    if (!weapon) return { ok: false, reason: 'Unknown item.' };
    if (this.level < weapon.requiredLevel) {
      return { ok: false, reason: `Requires level ${weapon.requiredLevel}+.` };
    }
    if (this.gold < weapon.buyPrice) {
      return { ok: false, reason: `Not enough gold (need ${weapon.buyPrice} G).` };
    }
    this.gold -= weapon.buyPrice;
    this.inventory.push(weapon.id);
    this._emit();
    return { ok: true };
  }

  sellWeapon(weapon) {
    if (!weapon) return { ok: false, reason: 'Unknown item.' };
    const idx = this.inventory.indexOf(weapon.id);
    if (idx === -1) return { ok: false, reason: 'You do not own this weapon.' };
    this.inventory.splice(idx, 1);
    this.gold += weapon.sellPrice || Math.floor(weapon.buyPrice * 0.5);
    if (this.equippedId === weapon.id) this.equippedId = null;
    this._emit();
    return { ok: true };
  }

  /** Equip an owned weapon by id. Duplicates of the same id are fine. */
  equipWeapon(weaponId) {
    if (!weaponId) return { ok: false, reason: 'Unknown item.' };
    if (!this.inventory.includes(weaponId)) {
      return { ok: false, reason: 'You do not own this weapon.' };
    }
    this.equippedId = weaponId;
    this._emit();
    return { ok: true };
  }

  unequipWeapon() {
    if (!this.equippedId) return { ok: false, reason: 'Nothing equipped.' };
    this.equippedId = null;
    this._emit();
    return { ok: true };
  }

  /** Count how many of a weapon id are owned. */
  countOf(id) {
    let n = 0;
    for (const it of this.inventory) if (it === id) n++;
    return n;
  }

  toJSON() {
    return {
      gold: this.gold,
      level: this.level,
      inventory: this.inventory.slice(),
      equippedId: this.equippedId,
    };
  }

  fromJSON(data) {
    if (!data) return;
    if (typeof data.gold === 'number') this.gold = data.gold;
    if (typeof data.level === 'number') this.level = data.level;
    if (Array.isArray(data.inventory)) this.inventory = data.inventory.slice();
    if (typeof data.equippedId === 'string' || data.equippedId === null) this.equippedId = data.equippedId;
    this._emit();
  }
}