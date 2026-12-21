/**
 * equipmentSlots.js — defines the equipment slots and which item categories can go in each.
 */
export const EQUIPMENT_SLOTS = [
  { id: 'helmet',  label: 'Helmet',    accepts: ['helmet'] },
  { id: 'amulet',  label: 'Amulet',    accepts: ['amulet'] },
  { id: 'ring',    label: 'Ring',      accepts: ['ring'] },
  { id: 'mainHand',label: 'Main Hand', accepts: ['sword', 'hammer', 'axe'] },
  { id: 'offHand', label: 'Off Hand',  accepts: ['shield'] },
  { id: 'chest',   label: 'Chest',     accepts: ['chest'] },
  { id: 'arms',    label: 'Arms',      accepts: ['arms'] },
  { id: 'legs',    label: 'Legs',      accepts: ['legs'] },
  { id: 'feet',    label: 'Feet',      accepts: ['feet'] },
];

export function emptyEquipment() {
  return {
    helmet: null, amulet: null, ring: null,
    mainHand: null, offHand: null,
    chest: null, arms: null, legs: null, feet: null,
  };
}

/** Which slot an item category belongs to (or null if not equipable). */
export function slotForCategory(category) {
  for (const s of EQUIPMENT_SLOTS) {
    if (s.accepts.includes(category)) return s.id;
  }
  return null;
}