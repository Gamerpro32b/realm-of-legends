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
    waypoints: [ { x: -88, z: 0 }, { x: -212, z: 0 } ],
  },
  {
    id: 'road_village_rainforest',
    from: 'starting_village', to: 'ancient_rainforest',
    width: 3.0,
    waypoints: [ { x: 88, z: 0 }, { x: 212, z: 0 } ],
  },
  {
    id: 'road_savannah_riverlands',
    from: 'golden_savannah', to: 'great_riverlands',
    width: 3.5,
    waypoints: [ { x: -300, z: 88 }, { x: -300, z: 212 } ],
  },
  {
    id: 'road_rainforest_riverlands',
    from: 'ancient_rainforest', to: 'great_riverlands',
    width: 3.5,
    waypoints: [ { x: 300, z: 88 }, { x: 300, z: 212 } ],
  },
];

export const WORLD_MAP_DATA = {
  zones: Object.entries(ZONE_CENTERS).map(([id, c]) => ({ id, ...c })),
  roads: ROAD_LINKS,
};