export const RIVERLANDS_CENTER = { x: 0, z: 300 };
export const RIVERLANDS_HALF = 95;

export const WATER_LEVEL_DEFAULT = 2.35;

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

export const ISLANDS = [
  { x: -26, z: 316, r: 9 },
  { x: 28, z: 296, r: 8 },
  { x: 4, z: 346, r: 7 },
];

export const DEEP_POCKETS = [
  { x: 10, z: 330, r: 14, depth: 4.5 },
  { x: -34, z: 344, r: 12, depth: 4.2 },
  { x: 44, z: 326, r: 11, depth: 4.0 },
];

export const SHALLOW_CROSSING = { x: 0, z: 264, width: 12 };

/** Shoreline rocks (instanced river_rock.glb) */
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

/** Underwater rocks (submerged in deep pockets and basin) */
export const UW_ROCK_POSITIONS = [
  { x: 12, z: 330, scale: 1.8, rotationY: 0.6 },
  { x: 16, z: 326, scale: 1.3, rotationY: 2.2 },
  { x: -34, z: 344, scale: 2.0, rotationY: 1.1 },
  { x: -30, z: 348, scale: 1.4, rotationY: 3.0 },
  { x: 46, z: 326, scale: 1.7, rotationY: 0.4 },
  { x: 42, z: 322, scale: 1.2, rotationY: 2.5 },
  { x: 0, z: 310, scale: 1.5, rotationY: 1.7 },
  { x: -20, z: 330, scale: 1.3, rotationY: 0.9 },
  { x: 28, z: 344, scale: 1.4, rotationY: 2.8 },
];

/** Underwater seagrass patches (sparse, open riverbed between) */
export const SEAGRASS_POSITIONS = [
  { x: 22, z: 332, scale: 1.3, rotationY: 0.5 },
  { x: -8, z: 322, scale: 1.1, rotationY: 1.9 },
  { x: -28, z: 338, scale: 1.2, rotationY: 2.7 },
  { x: -42, z: 350, scale: 1.0, rotationY: 0.8 },
  { x: 38, z: 336, scale: 1.3, rotationY: 3.2 },
  { x: 52, z: 324, scale: 1.1, rotationY: 1.4 },
  { x: 18, z: 348, scale: 1.0, rotationY: 2.1 },
  { x: -18, z: 352, scale: 1.2, rotationY: 0.3 },
  { x: 6, z: 366, scale: 1.1, rotationY: 1.6 },
  { x: -46, z: 314, scale: 1.0, rotationY: 2.9 },
];

/** Shoreline reeds (sparse along wet mud banks) */
export const REED_POSITIONS = [
  { x: -70, z: 252, scale: 1.2, rotationY: 0.4 },
  { x: -46, z: 240, scale: 1.1, rotationY: 1.7 },
  { x: -22, z: 232, scale: 1.3, rotationY: 2.5 },
  { x: 8, z: 228, scale: 1.0, rotationY: 0.9 },
  { x: 34, z: 234, scale: 1.2, rotationY: 3.1 },
  { x: 58, z: 246, scale: 1.1, rotationY: 1.3 },
  { x: 82, z: 270, scale: 1.3, rotationY: 2.0 },
  { x: 84, z: 304, scale: 1.1, rotationY: 0.7 },
  { x: 72, z: 344, scale: 1.2, rotationY: 1.9 },
  { x: 50, z: 372, scale: 1.0, rotationY: 2.8 },
  { x: 20, z: 384, scale: 1.2, rotationY: 0.5 },
  { x: -12, z: 386, scale: 1.1, rotationY: 1.5 },
  { x: -44, z: 372, scale: 1.3, rotationY: 2.3 },
  { x: -68, z: 344, scale: 1.1, rotationY: 0.8 },
  { x: -80, z: 310, scale: 1.2, rotationY: 1.6 },
];

/** Small wooden canoes pulled up on the banks */
export const CANOE_POSITIONS = [
  { x: -64, z: 256, rotationY: 0.8, scale: 1.0 },
  { x: 60, z: 362, rotationY: 2.4, scale: 1.0 },
];

/** Underwater treasure chests (deep pocket targets) */
export const TREASURE_SPAWNS = [
  { x: 12, z: 332, yOffset: -3.6, rotationY: 0.4 },
  { x: -34, z: 346, yOffset: -3.4, rotationY: 1.8 },
  { x: 46, z: 328, yOffset: -3.2, rotationY: 2.7 },
];