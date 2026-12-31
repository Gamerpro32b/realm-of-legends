export const RIVERLANDS_CENTER = { x: 0, z: 300 };
export const RIVERLANDS_HALF = 95;

/** Constant water surface Y (set after terrain builds; fallback estimate) */
export const WATER_LEVEL_DEFAULT = 2.35;

/** Main water basin defined by overlapping circles (world coords) for natural irregular shoreline */
export const WATER_BASIN = [
  { x: -44, z: 280, r: 42 },
  { x: 44, z: 280, r: 42 },
  { x: -40, z: 334, r: 48 },
  { x: 40, z: 334, r: 48 },
  { x: 0, z: 310, r: 52 },
  { x: 0, z: 352, r: 44 },
  { x: -62, z: 308, r: 30 },
  { x: 62, z: 308, r: 30 },
];

/** Dry islands inside the basin (radius of dry land) */
export const ISLANDS = [
  { x: -26, z: 316, r: 9 },
  { x: 28, z: 296, r: 8 },
  { x: 4, z: 346, r: 7 },
];

/** Deep pockets (approx 4.5 m depth, 15 ft) for diving */
export const DEEP_POCKETS = [
  { x: 10, z: 330, r: 14, depth: 4.5 },
  { x: -34, z: 344, r: 12, depth: 4.2 },
  { x: 44, z: 326, r: 11, depth: 4.0 },
];

/** Shallow wading crossing between north land and first island area */
export const SHALLOW_CROSSING = { x: 0, z: 264, width: 12 };

/** Riverside rocks along shorelines (instanced river_rock.glb, 320 tris) */
export const RIVER_ROCK_POSITIONS = [
  { x: -78, z: 286, scale: 1.4, rotationY: 0.4 },
  { x: -60, z: 270, scale: 1.1, rotationY: 1.8 },
  { x: -38, z: 252, scale: 1.3, rotationY: 2.7 },
  { x: -18, z: 244, scale: 1.5, rotationY: 0.9 },
  { x: 4, z: 242, scale: 1.2, rotationY: 3.4 },
  { x: 24, z: 246, scale: 1.4, rotationY: 1.1 },
  { x: 46, z: 254, scale: 1.2, rotationY: 2.1 },
  { x: 66, z: 272, scale: 1.5, rotationY: 0.6 },
  { x: 78, z: 292, scale: 1.3, rotationY: 1.9 },
  { x: 76, z: 322, scale: 1.2, rotationY: 2.2 },
  { x: 58, z: 350, scale: 1.3, rotationY: 0.7 },
  { x: 34, z: 370, scale: 1.1, rotationY: 1.5 },
  { x: 6, z: 378, scale: 1.4, rotationY: 3.0 },
  { x: -22, z: 374, scale: 1.2, rotationY: 0.5 },
  { x: -50, z: 358, scale: 1.4, rotationY: 2.4 },
  { x: -72, z: 332, scale: 1.2, rotationY: 1.3 },
];

/** Underwater treasure chest spawns (diving targets, deep pockets) */
export const TREASURE_SPAWNS = [
  { x: 14, z: 332, yOffset: -3.8, rotationY: 0.4 },
  { x: -36, z: 346, yOffset: -3.6, rotationY: 1.8 },
  { x: 46, z: 328, yOffset: -3.4, rotationY: 2.7 },
];