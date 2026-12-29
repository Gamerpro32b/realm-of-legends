export const SAVANNAH_CENTER = { x: -300, z: 0 };
export const SAVANNAH_HALF = 95;

export const ROCK_POSITIONS = [
  { x: -230, z: 15, scale: 1.6 }, { x: -215, z: -10, scale: 1.4 },
  { x: -245, z: -30, scale: 1.8 }, { x: -220, z: 35, scale: 1.2 },
  { x: -235, z: -55, scale: 1.7 }, { x: -305, z: -75, scale: 2.2 },
  { x: -325, z: -85, scale: 2.0 }, { x: -290, z: -90, scale: 1.6 },
  { x: -290, z: 30, scale: 1.1 }, { x: -340, z: 55, scale: 1.3 },
  { x: -355, z: -30, scale: 1.5 }, { x: -270, z: -45, scale: 1.2 },
];

export const TERMITE_MOUNDS = [
  { x: -255, z: 55, scale: 1.2, rotationY: 0.4 },
  { x: -335, z: 10, scale: 1.5, rotationY: 1.8 },
  { x: -275, z: -75, scale: 1.3, rotationY: 2.7 },
  { x: -365, z: -10, scale: 1.1, rotationY: 0.9 },
  { x: -240, z: -20, scale: 1.4, rotationY: 3.5 },
  { x: -310, z: 75, scale: 1.2, rotationY: 5.1 },
];

/** Hunter's camp / abandoned tent — near the east entrance road */
export const HUNTER_CAMP = { x: -220, z: 8, rotationY: 0.8 };

/** Natural cave entrance — north ridge */
export const CAVE_ENTRANCE = { x: -305, z: -88, rotationY: 0 };

/** SECTION A — Desert Entrance: giant snake territory beside the east road */
export const SNAKE_SPAWNS = [
  { x: -252, z: 15 },
  { x: -264, z: 18 },
  { x: -246, z: -16 },
  { x: -258, z: -12 },
  { x: -270, z: 14 },
];

/** SECTION B — Desert Exit: giant scorpion territory beside the south exit road */
export const SCORPION_SPAWNS = [
  { x: -274, z: 66 },
  { x: -326, z: 68 },
  { x: -282, z: 74 },
  { x: -318, z: 74 },
  { x: -300, z: 70 },
];

/** Mysterious Stranger — standing outside the front of the tent */
export const STRANGER_POS = { x: -217.5, z: 4.5, rotationY: 2.3 };

/** Scattered desert cacti (sparse, off-road) */
export const CACTUS_POSITIONS = [
  { x: -248, z: 32, scale: 1.4, rotationY: 0.5 },
  { x: -266, z: 44, scale: 1.2, rotationY: 2.1 },
  { x: -232, z: 42, scale: 1.5, rotationY: 1.2 },
  { x: -280, z: 28, scale: 1.3, rotationY: 3.0 },
  { x: -340, z: 22, scale: 1.4, rotationY: 4.2 },
  { x: -356, z: 36, scale: 1.2, rotationY: 1.7 },
  { x: -322, z: 48, scale: 1.5, rotationY: 5.0 },
  { x: -268, z: -58, scale: 1.3, rotationY: 0.8 },
  { x: -348, z: -48, scale: 1.4, rotationY: 2.9 },
  { x: -254, z: -72, scale: 1.1, rotationY: 4.5 },
];

/** Natural rocky cliffs / large boulders along North, East and West boundaries */
export const BOUNDARY_BOULDERS = [
  // North ridge (z ≈ -92 to -98) — reinforced around cave entrance
  { x: -350, z: -92, scale: 4.2, rotationY: 0.3 },
  { x: -330, z: -94, scale: 4.8, rotationY: 1.4 },
  { x: -280, z: -93, scale: 4.5, rotationY: 2.2 },
  { x: -260, z: -91, scale: 4.0, rotationY: 0.9 },
  { x: -240, z: -93, scale: 4.6, rotationY: 3.1 },
  { x: -222, z: -92, scale: 4.1, rotationY: 1.8 },
  
  // East boundary (x ≈ -205) — leaving road gap at z ∈ [-6, 6]
  { x: -206, z: -14, scale: 4.4, rotationY: 0.7 },
  { x: -206, z: -32, scale: 4.8, rotationY: 2.5 },
  { x: -207, z: -52, scale: 4.2, rotationY: 1.1 },
  { x: -206, z: -74, scale: 4.6, rotationY: 3.4 },
  { x: -206, z: 16, scale: 4.3, rotationY: 0.4 },
  { x: -207, z: 38, scale: 4.7, rotationY: 2.0 },
  { x: -206, z: 58, scale: 4.1, rotationY: 1.6 },
  { x: -207, z: 78, scale: 4.5, rotationY: 3.8 },
  
  // West boundary (x ≈ -396)
  { x: -396, z: -78, scale: 5.0, rotationY: 0.6 },
  { x: -396, z: -52, scale: 4.6, rotationY: 2.1 },
  { x: -397, z: -26, scale: 5.2, rotationY: 1.3 },
  { x: -396, z: 0, scale: 4.8, rotationY: 3.0 },
  { x: -396, z: 26, scale: 5.1, rotationY: 0.9 },
  { x: -397, z: 52, scale: 4.7, rotationY: 2.7 },
  { x: -396, z: 76, scale: 4.9, rotationY: 1.5 },
  
  // South-west corner & south-east corner filler (keeping south road at x ∈ [-306, -294] open)
  { x: -382, z: 90, scale: 4.4, rotationY: 0.8 },
  { x: -356, z: 92, scale: 4.2, rotationY: 2.3 },
  { x: -330, z: 92, scale: 4.0, rotationY: 1.9 },
  { x: -268, z: 92, scale: 4.3, rotationY: 3.2 },
  { x: -240, z: 92, scale: 4.5, rotationY: 0.5 },
  { x: -214, z: 90, scale: 4.1, rotationY: 2.8 },
];

/** Distant mountain silhouettes outside the playable area */
export const MOUNTAIN_SILHOUETTES = [
  { x: -300, z: -145, scaleX: 85, scaleY: 34, scaleZ: 45, rotationY: 0 },
  { x: -430, z: -110, scaleX: 75, scaleY: 28, scaleZ: 40, rotationY: 0.6 },
  { x: -175, z: -110, scaleX: 70, scaleY: 26, scaleZ: 38, rotationY: -0.5 },
  { x: -450, z: 20, scaleX: 75, scaleY: 30, scaleZ: 42, rotationY: 1.4 },
  { x: -155, z: 20, scaleX: 70, scaleY: 26, scaleZ: 38, rotationY: -1.2 },
];