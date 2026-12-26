/**
 * savannahLayout.js — Golden Savannah zone layout (world coordinates).
 * Zone centre: (-300, 0). Playable half-size: 95 m.
 * Directions: South = +Z (from village), North = -Z (cave ridge),
 *             West = -X (waterhole), East = +X (rocky/hyena area).
 */

export const SAVANNAH_CENTER = { x: -300, z: 0 };
export const SAVANNAH_HALF = 95;

/** Acacia tree cluster positions (scattered). */
export const ACACIA_POSITIONS = [
  { x: -260, z: 20 },   // near centre-east
  { x: -340, z: -25 },  // west
  { x: -310, z: 55 },   // south
  { x: -280, z: -55 },  // north
  { x: -370, z: 40 },   // south-west corner
  { x: -230, z: -40 },  // north-east
  { x: -250, z: 70 },   // south-east
  { x: -360, z: -60 },  // north-west
  { x: -290, z: 88 },   // far south
  { x: -330, z: -88 },  // far north (near cave ridge)
];

/** Rock scatter (larger than the small rocks in Rocks.js). */
export const ROCK_POSITIONS = [
  // east cluster (hyena territory)
  { x: -230, z: 15, scale: 1.6 },
  { x: -215, z: -10, scale: 1.4 },
  { x: -245, z: -30, scale: 1.8 },
  { x: -220, z: 35, scale: 1.2 },
  { x: -235, z: -55, scale: 1.7 },
  // north ridge (near cave)
  { x: -305, z: -75, scale: 2.2 },
  { x: -325, z: -85, scale: 2.0 },
  { x: -290, z: -90, scale: 1.6 },
  // scattered mid-field
  { x: -290, z: 30, scale: 1.1 },
  { x: -340, z: 55, scale: 1.3 },
  { x: -355, z: -30, scale: 1.5 },
  { x: -270, z: -45, scale: 1.2 },
];

/** Waterhole (flat disc + darker texture). West area. */
export const WATERHOLE = { x: -390, z: 25, radius: 9 };

/** Dry riverbed (polyline — flat strip, colour-coded). Runs south→north-east. */
export const DRYBED_POINTS = [
  { x: -360, z: 80 },
  { x: -340, z: 40 },
  { x: -320, z: 10 },
  { x: -295, z: -20 },
  { x: -270, z: -55 },
];
export const DRYBED_WIDTH = 3.2;

/** Abandoned hunter's camp — south-east of centre. */
export const HUNTER_CAMP = { x: -250, z: 65, rotationY: 0.5 };

/** Secret cave entrance — north ridge (locked). */
export const CAVE_ENTRANCE = { x: -305, z: -88, rotationY: 0 };