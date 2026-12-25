export const ALTARS = [
  { id: 'altar_village',    name: 'Village Altar',    zoneId: 'starting_village',   x: 0,   z: -14 },
  { id: 'altar_savannah',   name: 'Savannah Altar',   zoneId: 'golden_savannah',    x: -300, z: 12 },
  { id: 'altar_rainforest', name: 'Rainforest Altar', zoneId: 'ancient_rainforest', x: 300,  z: 12 },
  { id: 'altar_riverlands', name: 'Riverlands Altar', zoneId: 'great_riverlands',   x: 0,    z: 312 },
];

export const ALTAR_BY_ID = Object.fromEntries(ALTARS.map(a => [a.id, a]));
export function getAltar(id) { return ALTAR_BY_ID[id] || null; }
export function getAltarByZone(zoneId) { return ALTARS.find(a => a.zoneId === zoneId) || null; }