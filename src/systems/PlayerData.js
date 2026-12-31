import { emptyEquipment, slotForCategory } from '../data/equipmentSlots.js';
import { getWeapon } from '../data/weapons.js';
import { getAnyItem } from '../data/traderItems.js';

export class PlayerData {
  constructor(options = {}) {
    this.gold = options.gold ?? 500;
    this.level = options.level ?? 1;
    this.xp = options.xp ?? 0;
    this.health = options.health ?? 100;
    this.maxHealth = options.maxHealth ?? 100;
    this.hunger = options.hunger ?? 100;
    this.maxHunger = options.maxHunger ?? 100;
    this.stamina = options.stamina ?? 100;
    this.maxStamina = options.maxStamina ?? 100;
    this.skillPoints = options.skillPoints ?? 0;
    this.skillsSpent = options.skillsSpent ?? 0;
    this.skillLevels = options.skillLevels ?? {};
    this.inventory = [];
    this.equipment = emptyEquipment();
    this.buffs = [];
    this.poisoned = false;
    this.quests = {};
    this.reputation = 0;

    // Underwater / breath state
    this.breath = 100;
    this.maxBreath = 100;
    this.isUnderwater = false;
    this._breathDrainRate = 100 / 30;
    this._breathRefillRate = 20;
    this._drownDamagePerSec = 2;

    // Opened treasure chests (persisted)
    this.openedChests = {};

    // Combat + dodge state
    this.staminaRegenStanding = 5;
    this.staminaRegenWalking = 3;
    this.sprintDrainPerSec = 8;
    this.staminaRecoverDelay = 2.5;
    this._combatLock = 0;
    this._sprintLock = false;
    this.isBlocking = false;
    this.isDodging = false;
    this.dodgeCooldown = 0;
    this.dodgeCooldownMax = 0.9;
    this.dodgeStaminaCost = 12;

    // Hunger tuning
    this.hungerDecayPerSec = 0.06;
    this.hungerDecayMultiplier = 1;
    this.starveDamagePerSec = 0.3;

    // Altar binding
    this.boundAltarId = null;
    this.boundAltarZoneId = null;

    // Death state
    this.isDead = false;

    this._listeners = new Set();
  }

  onChange(fn) { this._listeners.add(fn); }
  offChange(fn) { this._listeners.delete(fn); }

  _emit() {
    for (const fn of this._listeners) {
      try { fn(); } catch (e) { console.warn('[PlayerData] listener error:', e); }
    }
  }

  get xpNext() { return Math.floor(100 * Math.pow(this.level, 1.5)); }

  // === BREATH / UNDERWATER ===
  tickBreath(delta, underwater) {
    this.isUnderwater = !!underwater;
    if (underwater) {
      if (this.breath > 0) {
        this.breath = Math.max(0, this.breath - this._breathDrainRate * delta);
      } else if (!this.isDead) {
        const dmg = this._drownDamagePerSec * delta;
        this.health = Math.max(0, this.health - dmg);
        if (this.health <= 0 && !this.isDead) {
          this.isDead = true;
          this._emit();
        }
      }
    } else {
      if (this.breath < this.maxBreath) {
        this.breath = Math.min(this.maxBreath, this.breath + this._breathRefillRate * delta);
      }
    }
  }

  // === STAMINA ===
  markCombat() { this._combatLock = this.staminaRecoverDelay; }
  canSprint() { return this.stamina > 0 && !this._sprintLock; }

  tickStamina(delta, mode) {
    if (this._combatLock > 0) { this._combatLock -= delta; return; }
    if (mode === 'sprinting') {
      this.stamina = Math.max(0, this.stamina - this.sprintDrainPerSec * delta);
      if (this.stamina <= 0) this._sprintLock = true;
      return;
    }
    if (mode === 'standing' || mode === 'walking') {
      if (this._sprintLock && this.stamina > 10) this._sprintLock = false;
      const rate = mode === 'standing' ? this.staminaRegenStanding : this.staminaRegenWalking;
      this.stamina = Math.min(this.maxStamina, this.stamina + rate * delta);
    }
  }

  tickDodge(delta) {
    if (this.dodgeCooldown > 0) this.dodgeCooldown = Math.max(0, this.dodgeCooldown - delta);
  }

  canDodge() {
    return this.dodgeCooldown <= 0 && this.stamina >= this.dodgeStaminaCost && !this.isBlocking;
  }

  startDodge() {
    if (!this.canDodge()) return false;
    this.stamina = Math.max(0, this.stamina - this.dodgeStaminaCost);
    this.dodgeCooldown = this.dodgeCooldownMax;
    this.isDodging = true;
    this.markCombat();
    this._emit();
    return true;
  }
  endDodge() { this.isDodging = false; this._emit(); }

  // === HUNGER ===
  tickHunger(delta) {
    if (this.isDead) return;
    if (this.hunger <= 0) {
      this.health = Math.max(0, this.health - this.starveDamagePerSec * delta);
      if (this.health <= 0) {
        this.isDead = true;
        this._emit();
      }
      return;
    }
    this.hunger = Math.max(0, this.hunger - this.hungerDecayPerSec * this.hungerDecayMultiplier * delta);
  }

  hungerRatio() { return this.hunger / this.maxHunger; }

  // === XP / LEVEL ===
  addXP(amount) {
    if (!amount || amount <= 0) return { leveledUp: false };
    this.xp += amount;
    let leveled = false;
    while (this.xp >= this.xpNext) {
      this.xp -= this.xpNext;
      this._applyLevelUp();
      leveled = true;
    }
    this._emit();
    return { leveledUp: leveled };
  }

  _applyLevelUp() {
    this.level += 1;
    this.skillPoints += 1;
    this.maxHealth += 10;
    this.health = this.maxHealth;
    this.stamina = this.maxStamina;
  }

  // === SKILLS ===
  static SKILLS = {
    vitality:  { name: 'Vitality',  desc: '+8 max health per point.',  perPoint: { maxHealth: 8 } },
    strength:  { name: 'Strength',  desc: '+1 attack damage per point.', perPoint: { attackMin: 1, attackMax: 1 } },
    endurance: { name: 'Endurance', desc: '+6 stamina per point.',     perPoint: { maxStamina: 6 } },
  };

  spendSkillPoint(skillKey) {
    const def = PlayerData.SKILLS[skillKey];
    if (!def) return { ok: false, reason: 'Unknown skill.' };
    if (this.skillPoints <= 0) return { ok: false, reason: 'No skill points available.' };
    const cur = this.skillLevels[skillKey] || 0;
    if (cur >= 10) return { ok: false, reason: 'Skill already at maximum.' };
    this.skillPoints -= 1;
    this.skillsSpent += 1;
    this.skillLevels[skillKey] = cur + 1;
    if (def.perPoint.maxHealth) { this.maxHealth += def.perPoint.maxHealth; this.health = Math.min(this.health, this.maxHealth); }
    if (def.perPoint.maxStamina) this.maxStamina += def.perPoint.maxStamina;
    this._emit();
    return { ok: true, skill: skillKey, level: cur + 1 };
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
    for (const slot of Object.keys(this.equipment)) {
      if (this.equipment[slot] === weapon.id) return { ok: false, reason: 'Unequip first before selling.' };
    }
    const idx = this.inventory.indexOf(weapon.id);
    if (idx === -1) return { ok: false, reason: 'You do not own this weapon.' };
    this.inventory.splice(idx, 1);
    this.gold += weapon.sellPrice || Math.floor(weapon.buyPrice * 0.5);
    this._emit();
    return { ok: true };
  }

  buyItem(item, qty = 1) {
    if (!item) return { ok: false, reason: 'Unknown item.' };
    const n = Math.max(1, Math.floor(qty));
    const total = item.buyPrice * n;
    if (this.gold < total) return { ok: false, reason: `Not enough gold (need ${total} G).` };
    this.gold -= total;
    for (let i = 0; i < n; i++) this.inventory.push(item.id);
    this._emit();
    return { ok: true, total };
  }

  sellItem(item, qty = 1) {
    if (!item) return { ok: false, reason: 'Unknown item.' };
    const n = Math.max(1, Math.floor(qty));
    const owned = this.countInInventory(item.id);
    if (owned < n) return { ok: false, reason: `You only own ${owned}.` };
    for (let i = 0; i < n; i++) {
      const idx = this.inventory.indexOf(item.id);
      if (idx === -1) break;
      this.inventory.splice(idx, 1);
    }
    const price = item.sellPrice ?? Math.floor(item.buyPrice * 0.5);
    const total = price * n;
    this.gold += total;
    this._emit();
    return { ok: true, total };
  }

  // === CONSUME ===
  consumeItem(itemId) {
    const item = getAnyItem(itemId);
    if (!item) return { ok: false, reason: 'Unknown item.' };
    if (!item.usable) return { ok: false, reason: 'This item cannot be used.' };
    const idx = this.inventory.indexOf(itemId);
    if (idx === -1) return { ok: false, reason: 'You do not own this item.' };

    this.inventory.splice(idx, 1);

    const beforeHealth = this.health;
    const beforeHunger = this.hunger;
    const beforeStamina = this.stamina;

    if (typeof item.hunger === 'number' && item.hunger > 0) this.hunger = Math.min(this.maxHunger, this.hunger + item.hunger);
    if (typeof item.health === 'number' && item.health > 0) this.health = Math.min(this.maxHealth, this.health + item.health);
    if (typeof item.stamina === 'number' && item.stamina > 0) this.stamina = Math.min(this.maxStamina, this.stamina + item.stamina);
    if (item.cures === 'poison') this.poisoned = false;
    if (item.buff) {
      const existing = this.buffs.find(b => b.type === item.buff.type);
      if (existing) {
        existing.value = Math.max(existing.value, item.buff.value);
        existing.remainingSec = Math.max(existing.remainingSec, item.buff.durationSec);
      } else {
        this.buffs.push({ type: item.buff.type, value: item.buff.value, remainingSec: item.buff.durationSec });
      }
    }

    const gainedH = this.health - beforeHealth;
    const gainedHun = this.hunger - beforeHunger;
    const gainedSt = this.stamina - beforeStamina;

    this._emit();
    return { ok: true, gainedHealth: gainedH, gainedHunger: gainedHun, gainedStamina: gainedSt };
  }

  tickBuffs(delta) {
    if (!this.buffs.length) return;
    let changed = false;
    for (let i = this.buffs.length - 1; i >= 0; i--) {
      this.buffs[i].remainingSec -= delta;
      if (this.buffs[i].remainingSec <= 0) { this.buffs.splice(i, 1); changed = true; }
    }
    if (changed) this._emit();
  }

  buffValue(type) {
    const b = this.buffs.find(x => x.type === type);
    return b ? b.value : 0;
  }

  // === QUESTS ===
  questStatus(questId) { return this.quests[questId] || 'available'; }

  acceptQuest(quest) {
    if (!quest) return { ok: false, reason: 'Unknown quest.' };
    const st = this.questStatus(quest.id);
    if (st !== 'available') return { ok: false, reason: 'Quest already accepted.' };
    this.quests[quest.id] = 'active';
    this._emit();
    return { ok: true };
  }

  completeQuest(quest) {
    if (!quest) return { ok: false, reason: 'Unknown quest.' };
    const st = this.questStatus(quest.id);
    if (st !== 'active') return { ok: false, reason: 'Quest is not active.' };
    for (const obj of quest.objectives || []) {
      if (obj.type === 'have_item' && this.countInInventory(obj.itemId) < obj.count) {
        return { ok: false, reason: `Need ${obj.count}× ${obj.label}` };
      }
    }
    for (const obj of quest.objectives || []) {
      if (obj.type === 'have_item') {
        for (let i = 0; i < obj.count; i++) {
          const idx = this.inventory.indexOf(obj.itemId);
          if (idx !== -1) this.inventory.splice(idx, 1);
        }
      }
    }
    this.quests[quest.id] = 'turned_in';
    const rewards = quest.rewards || {};
    if (rewards.gold) this.gold += rewards.gold;
    if (rewards.xp) this.addXP(rewards.xp);
    if (rewards.reputation) this.reputation += rewards.reputation;
    this._emit();
    return { ok: true, rewards };
  }

  // === EQUIP ===
  equipWeapon(weaponId) {
    const item = getWeapon(weaponId);
    if (!item) return { ok: false, reason: 'Unknown item.' };
    if (!this.inventory.includes(weaponId)) return { ok: false, reason: 'You do not own this weapon.' };
    if (this.level < item.requiredLevel) return { ok: false, reason: `Requires level ${item.requiredLevel}+.` };
    let slot;
    if (item.category === 'shield') slot = 'offHand';
    else slot = slotForCategory(item.category);
    if (!slot) return { ok: false, reason: 'This item cannot be equipped.' };
    this.inventory.splice(this.inventory.indexOf(weaponId), 1);
    if (this.equipment[slot]) this.inventory.push(this.equipment[slot]);
    this.equipment[slot] = weaponId;
    this._emit();
    return { ok: true, slot };
  }

  unequipSlot(slot) {
    const id = this.equipment[slot];
    if (!id) return { ok: false, reason: 'Slot is empty.' };
    this.equipment[slot] = null;
    this.inventory.push(id);
    this._emit();
    return { ok: true, id };
  }

  dropWeapon(weaponId) {
    const idx = this.inventory.indexOf(weaponId);
    if (idx === -1) return { ok: false, reason: 'You do not own this item.' };
    this.inventory.splice(idx, 1);
    this._emit();
    return { ok: true };
  }

  countInInventory(id) {
    let n = 0;
    for (const it of this.inventory) if (it === id) n++;
    return n;
  }

  countOf(id) {
    let n = this.countInInventory(id);
    for (const slot of Object.keys(this.equipment)) if (this.equipment[slot] === id) n++;
    return n;
  }

  isEquipped(id) {
    for (const slot of Object.keys(this.equipment)) if (this.equipment[slot] === id) return slot;
    return null;
  }

  get stats() {
    let attackMin = 1;
    let attackMax = 3;
    let attackSpeed = 1.0;
    let defence = 0;

    const lvlUp = Math.max(0, this.level - 1);
    attackMin += lvlUp * 0.5;
    attackMax += lvlUp * 1.0;

    const strPoints = this.skillLevels.strength || 0;
    attackMin += strPoints;
    attackMax += strPoints;

    const mh = this.equipment.mainHand ? getWeapon(this.equipment.mainHand) : null;
    if (mh) {
      attackMin += mh.damageMin;
      attackMax += mh.damageMax;
      attackSpeed = mh.attackSpeed || attackSpeed;
    }

    const off = this.equipment.offHand ? getWeapon(this.equipment.offHand) : null;
    if (off && off.defence) defence += off.defence;

    const atkBuff = this.buffValue('attack');
    const strBuff = this.buffValue('strength');
    const defBuff = this.buffValue('defence');
    attackMin += atkBuff + strBuff;
    attackMax += atkBuff + strBuff;
    defence += defBuff;

    return {
      attackMin, attackMax, attackSpeed, defence,
      xp: this.xp, xpNext: this.xpNext,
      health: this.health, maxHealth: this.maxHealth,
      hunger: this.hunger, maxHunger: this.maxHunger,
      stamina: this.stamina, maxStamina: this.maxStamina,
      speed: 100,
      skillPoints: this.skillPoints,
    };
  }

  toJSON() {
    return {
      gold: this.gold,
      level: this.level,
      xp: this.xp,
      health: this.health,
      maxHealth: this.maxHealth,
      hunger: this.hunger,
      maxHunger: this.maxHunger,
      stamina: this.stamina,
      maxStamina: this.maxStamina,
      breath: this.breath,
      maxBreath: this.maxBreath,
      skillPoints: this.skillPoints,
      skillsSpent: this.skillsSpent,
      skillLevels: { ...this.skillLevels },
      inventory: this.inventory.slice(),
      equipment: { ...this.equipment },
      buffs: this.buffs.map(b => ({ ...b })),
      poisoned: this.poisoned,
      quests: { ...this.quests },
      reputation: this.reputation,
      openedChests: { ...this.openedChests },
      boundAltarId: this.boundAltarId,
      boundAltarZoneId: this.boundAltarZoneId,
    };
  }

  fromJSON(data) {
    if (!data) return;
    if (typeof data.gold === 'number') this.gold = data.gold;
    if (typeof data.level === 'number') this.level = data.level;
    if (typeof data.xp === 'number') this.xp = data.xp;
    if (typeof data.health === 'number') this.health = data.health;
    if (typeof data.maxHealth === 'number') this.maxHealth = data.maxHealth;
    if (typeof data.hunger === 'number') this.hunger = data.hunger;
    if (typeof data.maxHunger === 'number') this.maxHunger = data.maxHunger;
    if (typeof data.stamina === 'number') this.stamina = data.stamina;
    if (typeof data.maxStamina === 'number') this.maxStamina = data.maxStamina;
    if (typeof data.breath === 'number') this.breath = data.breath;
    if (typeof data.maxBreath === 'number') this.maxBreath = data.maxBreath;
    if (typeof data.skillPoints === 'number') this.skillPoints = data.skillPoints;
    if (typeof data.skillsSpent === 'number') this.skillsSpent = data.skillsSpent;
    if (data.skillLevels && typeof data.skillLevels === 'object') this.skillLevels = { ...data.skillLevels };
    if (Array.isArray(data.inventory)) this.inventory = data.inventory.slice();
    if (Array.isArray(data.buffs)) this.buffs = data.buffs.map(b => ({ ...b }));
    if (typeof data.poisoned === 'boolean') this.poisoned = data.poisoned;
    if (data.quests && typeof data.quests === 'object') this.quests = { ...data.quests };
    if (typeof data.reputation === 'number') this.reputation = data.reputation;
    if (data.openedChests && typeof data.openedChests === 'object') this.openedChests = { ...data.openedChests };
    if (typeof data.boundAltarId === 'string') this.boundAltarId = data.boundAltarId;
    if (typeof data.boundAltarZoneId === 'string') this.boundAltarZoneId = data.boundAltarZoneId;
    if (data.equipment && typeof data.equipment === 'object') {
      this.equipment = { ...emptyEquipment(), ...data.equipment };
    } else if (typeof data.equippedId === 'string' && data.equippedId) {
      this.equipment = emptyEquipment();
      this.equipment.mainHand = data.equippedId;
    }
    this._emit();
  }
}