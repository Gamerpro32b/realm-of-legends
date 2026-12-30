export const RIVERLANDS_CENTER = { x: 0, z: 300 };
export const RIVERLANDS_HALF = 95;

/** East–west winding river north of the road junction, not blocking entrances */
export const RIVER_POINTS = [
  { x: -85, z: 270 },
  { x: -58, z: 262 },
  { x: -28, z: 268 },
  { x: 0, z: 260 },
  { x: 28, z: 266 },
  { x: 58, z: 258 },
  { x: 85, z: 264 },
];

/** River half-width along the path */
export const RIVER_WIDTHS = [8, 10, 12, 13, 12, 10, 8];

/** One shallow crossing where player can walk through */
export const SHALLOW_CROSSING = { x: 0, z: 260, width: 9 };

/** Riverside rocks along both banks (using river_rock.glb, 320 tris each) */
export const RIVER_ROCK_POSITIONS = [
  // North bank
  { x: -76, z: 258, scale: 1.4, rotationY: 0.4 },
  { x: -48, z: 250, scale: 1.1, rotationY: 1.8 },
  { x: -16, z: 256, scale: 1.3, rotationY: 2.7 },
  { x: 16, z: 248, scale: 1.5, rotationY: 0.9 },
  { x: 48, z: 246, scale: 1.2, rotationY: 3.4 },
  { x: 76, z: 252, scale: 1.4, rotationY: 1.1 },
  // South bank
  { x: -70, z: 280, scale: 1.2, rotationY: 2.2 },
  { x: -40, z: 278, scale: 1.3, rotationY: 0.7 },
  { x: -8, z: 274, scale: 1.1, rotationY: 1.5 },
  { x: 22, z: 278, scale: 1.4, rotationY: 3.0 },
  { x: 54, z: 272, scale: 1.2, rotationY: 0.5 },
  { x: 78, z: 274, scale: 1.5, rotationY: 2.4 },
];