export const RIVERLANDS_CENTER = { x: 0, z: 300 };
export const RIVERLANDS_HALF = 95;

/** Smooth winding east–west river across the middle of Great Riverlands */
export const RIVER_POINTS = [
  { x: -88, z: 302 },
  { x: -76, z: 294 },
  { x: -64, z: 290 },
  { x: -52, z: 292 },
  { x: -40, z: 297 },
  { x: -28, z: 303 },
  { x: -16, z: 307 },
  { x: -4, z: 306 },
  { x: 8, z: 301 },
  { x: 20, z: 296 },
  { x: 32, z: 295 },
  { x: 44, z: 298 },
  { x: 56, z: 303 },
  { x: 68, z: 306 },
  { x: 80, z: 303 },
  { x: 88, z: 298 },
];

export const RIVER_WIDTHS = [
  6, 8, 10, 11, 12, 13, 14, 13,
  12, 11, 12, 13, 12, 10, 8, 6,
];

/** One shallow crossing where player can walk through */
export const SHALLOW_CROSSING = { x: -4, z: 306, width: 9 };

/** Riverside rocks along both banks */
export const RIVER_ROCK_POSITIONS = [
  { x: -80, z: 290, scale: 1.4, rotationY: 0.4 },
  { x: -62, z: 280, scale: 1.1, rotationY: 1.8 },
  { x: -42, z: 286, scale: 1.3, rotationY: 2.7 },
  { x: -22, z: 294, scale: 1.5, rotationY: 0.9 },
  { x: -2, z: 292, scale: 1.2, rotationY: 3.4 },
  { x: 18, z: 284, scale: 1.4, rotationY: 1.1 },
  { x: 38, z: 286, scale: 1.2, rotationY: 2.1 },
  { x: 60, z: 292, scale: 1.5, rotationY: 0.6 },
  { x: 78, z: 292, scale: 1.3, rotationY: 1.9 },
  // South bank
  { x: -74, z: 312, scale: 1.2, rotationY: 2.2 },
  { x: -50, z: 306, scale: 1.3, rotationY: 0.7 },
  { x: -30, z: 314, scale: 1.1, rotationY: 1.5 },
  { x: -10, z: 318, scale: 1.4, rotationY: 3.0 },
  { x: 12, z: 312, scale: 1.2, rotationY: 0.5 },
  { x: 34, z: 308, scale: 1.4, rotationY: 2.4 },
  { x: 56, z: 314, scale: 1.2, rotationY: 1.3 },
  { x: 76, z: 314, scale: 1.5, rotationY: 2.8 },
];