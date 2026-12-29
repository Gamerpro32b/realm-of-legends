export const RAINFOREST_CENTER = { x: 300, z: 0 };
export const RAINFOREST_HALF = 95;

/** Rainforest entrance road from Starting Village is West (x = 210, z = 0).
 *  Rainforest exit road to Great Riverlands is South (x = 300, z = 90). */

/** Giant / mature trees — placed in clusters and clearings, leaving roads open */
export const TREE_POSITIONS = [
  // North-west mature cluster
  { x: 232, z: -38, scale: 1.8, rotationY: 0.4 },
  { x: 250, z: -52, scale: 2.1, rotationY: 1.6 },
  { x: 272, z: -40, scale: 1.9, rotationY: 2.7 },
  { x: 228, z: -70, scale: 1.7, rotationY: 0.9 },
  { x: 255, z: -78, scale: 2.0, rotationY: 3.2 },

  // North-east deep forest
  { x: 322, z: -42, scale: 2.2, rotationY: 1.1 },
  { x: 348, z: -58, scale: 2.0, rotationY: 2.4 },
  { x: 370, z: -32, scale: 1.8, rotationY: 0.6 },
  { x: 336, z: -76, scale: 1.9, rotationY: 3.8 },
  { x: 364, z: -68, scale: 2.1, rotationY: 1.9 },

  // West-side along entrance (leaving road at z = 0 open)
  { x: 226, z: 28, scale: 1.8, rotationY: 0.7 },
  { x: 244, z: 46, scale: 2.0, rotationY: 2.1 },
  { x: 262, z: 26, scale: 1.6, rotationY: 3.4 },
  { x: 230, z: 68, scale: 1.9, rotationY: 1.5 },
  { x: 254, z: 80, scale: 1.7, rotationY: 2.8 },

  // Central clearing edges (not blocking center)
  { x: 282, z: 24, scale: 1.6, rotationY: 0.5 },
  { x: 296, z: -26, scale: 1.7, rotationY: 1.8 },
  { x: 318, z: 20, scale: 1.9, rotationY: 3.0 },

  // South / east along exit road sides (leaving x = 300, z = 90 open)
  { x: 272, z: 62, scale: 1.8, rotationY: 2.2 },
  { x: 332, z: 44, scale: 2.0, rotationY: 0.8 },
  { x: 344, z: 68, scale: 1.9, rotationY: 1.4 },
  { x: 362, z: 22, scale: 1.8, rotationY: 3.6 },
  { x: 374, z: 52, scale: 2.0, rotationY: 2.6 },
  { x: 284, z: 78, scale: 1.6, rotationY: 0.3 },
  { x: 324, z: 82, scale: 1.7, rotationY: 1.7 },
];

/** Ferns and undergrowth — scattered in clusters, sparse near roads */
export const FERN_POSITIONS = [
  { x: 238, z: -28, scale: 1.0 }, { x: 246, z: -44, scale: 1.2 }, { x: 260, z: -34, scale: 0.9 },
  { x: 270, z: -58, scale: 1.1 }, { x: 222, z: -54, scale: 0.8 }, { x: 248, z: -68, scale: 1.0 },
  { x: 328, z: -34, scale: 1.1 }, { x: 342, z: -48, scale: 1.0 }, { x: 356, z: -40, scale: 0.9 },
  { x: 330, z: -68, scale: 1.2 }, { x: 354, z: -74, scale: 1.0 }, { x: 376, z: -46, scale: 0.8 },
  { x: 232, z: 18, scale: 1.0 }, { x: 238, z: 36, scale: 0.9 }, { x: 252, z: 32, scale: 1.1 },
  { x: 244, z: 58, scale: 1.0 }, { x: 266, z: 44, scale: 0.8 }, { x: 232, z: 76, scale: 1.1 },
  { x: 286, z: 18, scale: 0.9 }, { x: 294, z: -18, scale: 1.0 }, { x: 312, z: 26, scale: 1.1 },
  { x: 322, z: 36, scale: 0.9 }, { x: 338, z: 28, scale: 1.0 }, { x: 350, z: 54, scale: 1.1 },
  { x: 358, z: 36, scale: 0.9 }, { x: 370, z: 62, scale: 1.0 }, { x: 278, z: 66, scale: 1.0 },
  { x: 286, z: 80, scale: 0.9 }, { x: 332, z: 76, scale: 1.1 }, { x: 346, z: 82, scale: 0.9 },
];

/** Fallen logs — mossy forest floor details */
export const LOG_POSITIONS = [
  { x: 256, z: -42, rotationY: 0.4, scale: 1.0 },
  { x: 342, z: -52, rotationY: 1.2, scale: 1.1 },
  { x: 240, z: 52, rotationY: 2.3, scale: 0.9 },
  { x: 332, z: 30, rotationY: 0.7, scale: 1.0 },
  { x: 290, z: 58, rotationY: 1.9, scale: 1.0 },
  { x: 368, z: 40, rotationY: 2.8, scale: 1.1 },
];

/** Tree stumps */
export const STUMP_POSITIONS = [
  { x: 268, z: -32, rotationY: 0.6, scale: 1.1 },
  { x: 316, z: -56, rotationY: 1.8, scale: 1.0 },
  { x: 252, z: 68, rotationY: 2.4, scale: 1.2 },
  { x: 352, z: 64, rotationY: 0.9, scale: 1.0 },
  { x: 282, z: 28, rotationY: 3.1, scale: 1.1 },
  { x: 324, z: 14, rotationY: 1.3, scale: 0.9 },
];

/** Natural boundary boulders (reusing boulder_lite.glb).
 *  West gap at z ∈ [-6, 6] for entrance road; South gap at x ∈ [294, 306] for exit road. */
export const BOUNDARY_BOULDERS = [
  // North edge
  { x: 224, z: -92, scale: 4.2, rotationY: 0.3 },
  { x: 246, z: -94, scale: 4.6, rotationY: 1.4 },
  { x: 270, z: -92, scale: 4.1, rotationY: 2.2 },
  { x: 294, z: -94, scale: 4.8, rotationY: 0.9 },
  { x: 318, z: -93, scale: 4.3, rotationY: 3.1 },
  { x: 342, z: -94, scale: 4.7, rotationY: 1.8 },
  { x: 368, z: -92, scale: 4.4, rotationY: 2.6 },

  // East edge
  { x: 396, z: -76, scale: 5.0, rotationY: 0.6 },
  { x: 396, z: -50, scale: 4.6, rotationY: 2.1 },
  { x: 397, z: -24, scale: 5.2, rotationY: 1.3 },
  { x: 396, z: 4, scale: 4.8, rotationY: 3.0 },
  { x: 396, z: 30, scale: 5.1, rotationY: 0.9 },
  { x: 397, z: 56, scale: 4.7, rotationY: 2.7 },
  { x: 396, z: 80, scale: 4.9, rotationY: 1.5 },

  // West edge (gap at z ∈ [-6, 6] for entrance road)
  { x: 206, z: -14, scale: 4.4, rotationY: 0.7 },
  { x: 206, z: -34, scale: 4.8, rotationY: 2.5 },
  { x: 207, z: -54, scale: 4.2, rotationY: 1.1 },
  { x: 206, z: -76, scale: 4.6, rotationY: 3.4 },
  { x: 206, z: 14, scale: 4.3, rotationY: 0.4 },
  { x: 207, z: 38, scale: 4.7, rotationY: 2.0 },
  { x: 206, z: 58, scale: 4.1, rotationY: 1.6 },
  { x: 207, z: 78, scale: 4.5, rotationY: 3.8 },

  // South edge (gap at x ∈ [294, 306] for exit road)
  { x: 216, z: 90, scale: 4.4, rotationY: 0.8 },
  { x: 240, z: 92, scale: 4.2, rotationY: 2.3 },
  { x: 264, z: 92, scale: 4.0, rotationY: 1.9 },
  { x: 282, z: 92, scale: 4.0, rotationY: 1.4 },
  { x: 318, z: 92, scale: 4.0, rotationY: 2.9 },
  { x: 342, z: 92, scale: 4.3, rotationY: 3.2 },
  { x: 368, z: 90, scale: 4.5, rotationY: 0.5 },
];

/** Mossy rocks inside the forest (sparse) */
export const ROCK_POSITIONS = [
  { x: 244, z: -22, scale: 1.4 },
  { x: 336, z: -28, scale: 1.6 },
  { x: 260, z: 54, scale: 1.3 },
  { x: 344, z: 48, scale: 1.5 },
  { x: 292, z: 40, scale: 1.2 },
  { x: 308, z: -36, scale: 1.4 },
];