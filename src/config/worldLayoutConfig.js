/**
 * worldLayoutConfig.js — connected-world geography.
 * One source of truth for how the 4 zones link.
 * Future zones (mountains, ruins, swamp) will add entries here.
 */

export const ZONE_CENTERS = {
  starting_village:   { x: 0,    z: 0,   radius: 95 },
  golden_savannah:    { x: -300, z: 0,   radius: 95 },
  ancient_rainforest: { x: 300,  z: 0,   radius: 95 },
  great_riverlands:   { x: 0,    z: 300, radius: 95 },
};

/**
 * Road links. `from`/`to` are zone ids; `width` is road width in metres.
 * The connecting path is drawn through `waypoints` (world coords).
 * `transitionAt` = fraction along the route where zone switches (0.5 = midpoint).
 */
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
    transitionAt: 0.5,
    bridgeAt: 0.35,   // bridge over a small river part-way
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
    transitionAt: 0.5,
  },
  {
    id: 'road_village_riverlands',
    from: 'starting_village', to: 'great_riverlands',
    width: 4.0,
    waypoints: [
      { x: 4, z: 60 },
      { x: 6, z: 160 },
      { x: 2, z: 260 },
    ],
    transitionAt: 0.5,
    bridgeAt: 0.6,
  },
];

/** Rivers — simple polyline strips. Used for water colour + bridge placement. */
export const RIVER_SEGMENTS = [
  {
    id: 'river_west',
    width: 14,
    points: [ { x: -260, z: 25 }, { x: -200, z: 15 }, { x: -160, z: 6 }, { x: -120, z: -10 } ],
  },
  {
    id: 'river_south',
    width: 18,
    points: [ { x: 20, z: 180 }, { x: 6, z: 160 }, { x: 0, z: 130 }, { x: -15, z: 90 } ],
  },
];

/** Bridges — where a road crosses a river. Renders a wooden bridge mesh. */
export const BRIDGES = [
  {
    id: 'bridge_west',
    roadId: 'road_village_savannah',
    position: { x: -160, z: 6 },
    rotationY: 0,          // along Z-axis
    length: 16,
    width: 4,
  },
  {
    id: 'bridge_south',
    roadId: 'road_village_riverlands',
    position: { x: 6, z: 160 },
    rotationY: 0,
    length: 20,
    width: 4.5,
  },
];

/** World map metadata — future in-game map will read from this. */
export const WORLD_MAP_DATA = {
  zones: Object.entries(ZONE_CENTERS).map(([id, c]) => ({ id, ...c })),
  roads: ROAD_LINKS,
  rivers: RIVER_SEGMENTS,
  bridges: BRIDGES,
};