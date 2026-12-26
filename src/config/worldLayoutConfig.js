/**
 * worldLayoutConfig.js — 4-zone ring layout.
 * Village ↔ Savannah ↔ Riverlands ↔ Rainforest ↔ Village
 * Each zone has 2 gates (2 roads).
 */

export const ZONE_CENTERS = {
  starting_village:   { x: 0,    z: 0,   radius: 95 },
  golden_savannah:    { x: -300, z: 0,   radius: 95 },
  ancient_rainforest: { x: 300,  z: 0,   radius: 95 },
  great_riverlands:   { x: 0,    z: 300, radius: 95 },
};

export const ROAD_LINKS = [
  {
    id: 'road_village_savannah',
    from: 'starting_village', to: 'golden_savannah',
    width: 3.5,
    waypoints: [
      { x: -60, z: 4 },
      { x: -160, z: 6 },
      { x: -260, z: 2 },
    ],
  },
  {
    id: 'road_village_rainforest',
    from: 'starting_village', to: 'ancient_rainforest',
    width: 3.0,
    waypoints: [
      { x: 60, z: -6 },
      { x: 160, z: -8 },
      { x: 260, z: -2 },
    ],
  },
  {
    id: 'road_savannah_riverlands',
    from: 'golden_savannah', to: 'great_riverlands',
    width: 3.5,
    waypoints: [
      { x: -260, z: 40 },
      { x: -160, z: 160 },
      { x: -40,  z: 260 },
    ],
  },
  {
    id: 'road_rainforest_riverlands',
    from: 'ancient_rainforest', to: 'great_riverlands',
    width: 3.5,
    waypoints: [
      { x: 260, z: 40 },
      { x: 160, z: 160 },
      { x: 40,  z: 260 },
    ],
  },
];

export const WORLD_MAP_DATA = {
  zones: Object.entries(ZONE_CENTERS).map(([id, c]) => ({ id, ...c })),
  roads: ROAD_LINKS,
};