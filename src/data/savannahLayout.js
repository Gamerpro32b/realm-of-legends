export const SAVANNAH_CENTER = { x: -300, z: 0 };
export const SAVANNAH_HALF = 95;

export const ACACIA_POSITIONS = [
  { x: -260, z: 20 }, { x: -340, z: -25 }, { x: -310, z: 55 },
  { x: -280, z: -55 }, { x: -370, z: 40 }, { x: -230, z: -40 },
  { x: -250, z: 70 }, { x: -360, z: -60 }, { x: -290, z: 88 },
  { x: -330, z: -88 },
];

export const ROCK_POSITIONS = [
  { x: -230, z: 15, scale: 1.6 }, { x: -215, z: -10, scale: 1.4 },
  { x: -245, z: -30, scale: 1.8 }, { x: -220, z: 35, scale: 1.2 },
  { x: -235, z: -55, scale: 1.7 }, { x: -305, z: -75, scale: 2.2 },
  { x: -325, z: -85, scale: 2.0 }, { x: -290, z: -90, scale: 1.6 },
  { x: -290, z: 30, scale: 1.1 }, { x: -340, z: 55, scale: 1.3 },
  { x: -355, z: -30, scale: 1.5 }, { x: -270, z: -45, scale: 1.2 },
];

/** Waterhole moved to a natural low-lying spot, smaller and irregular */
export const WATERHOLE = { x: -350, z: 45, radius: 7, scale: 0.9 };

/** Flowing river winding through the Savannah */
export const RIVER_POINTS = [
  { x: -375, z: 80 },
  { x: -355, z: 50 },
  { x: -335, z: 20 },
  { x: -310, z: -10 },
  { x: -285, z: -40 },
  { x: -255, z: -65 },
  { x: -225, z: -82 },
];

/** River width in world units and shallow crossing position */
export const RIVER_WIDTH = 8.0;
export const RIVER_CROSSING = { x: -310, z: -10, radius: 4.5 };

export const TERMITE_MOUNDS = [
  { x: -255, z: 55, scale: 1.2, rotationY: 0.4 },
  { x: -335, z: 10, scale: 1.5, rotationY: 1.8 },
  { x: -275, z: -75, scale: 1.3, rotationY: 2.7 },
  { x: -365, z: -10, scale: 1.1, rotationY: 0.9 },
  { x: -240, z: -20, scale: 1.4, rotationY: 3.5 },
  { x: -310, z: 75, scale: 1.2, rotationY: 5.1 },
];

/** Hunter's camp — near the east road entrance (toward Rainforest). */
export const HUNTER_CAMP = { x: -220, z: 8, rotationY: 0.8 };

/** Secret cave entrance — north ridge (locked). */
export const CAVE_ENTRANCE = { x: -305, z: -88, rotationY: 0 };