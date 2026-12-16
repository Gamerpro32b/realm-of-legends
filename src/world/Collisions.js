/**
 * CollisionsSystem — simple circle-based collisions.
 * Each obstacle (tree, rock) has a circle radius. When the player tries to
 * move inside a circle, they get pushed out to the circle edge.
 *
 * This is fast on mobile and doesn't need a physics engine.
 * Later (Phase F) it can be replaced with Rapier when we need real physics.
 */
export class CollisionsSystem {
  constructor() {
    // List of obstacles: { x, z, radius }
    this.obstacles = [];
  }

  /**
   * Register an obstacle at world position (x, z) with the given radius.
   * Call this after Trees.js and Rocks.js have generated their placements.
   */
  addObstacle(x, z, radius) {
    this.obstacles.push({ x, z, radius });
  }

  /**
   * Clear all obstacles (useful when regenerating the world).
   */
  clear() {
    this.obstacles.length = 0;
  }

  /**
   * Try to move a point from (fromX, fromZ) to (toX, toZ), respecting all obstacles.
   * Returns { x, z } — the safe final position.
   *
   * Algorithm: if the destination is inside an obstacle, push it out to the
   * circle edge. Re-check after pushing (a push can move us into another obstacle).
   */
  resolve(fromX, fromZ, toX, toZ, playerRadius = 0.5) {
    let x = toX;
    let z = toZ;

    // Multiple passes in case one push causes a second collision
    for (let pass = 0; pass < 3; pass++) {
      let hitAnything = false;

      for (const o of this.obstacles) {
        const dx = x - o.x;
        const dz = z - o.z;
        const distSq = dx * dx + dz * dz;
        const minDist = o.radius + playerRadius;

        if (distSq < minDist * minDist) {
          // Player is inside the circle — push out to the nearest edge
          let dist = Math.sqrt(distSq);
          if (dist < 0.0001) {
            // Exactly at the center — pick an arbitrary direction
            x = o.x + minDist;
            z = o.z;
          } else {
            const nx = dx / dist;
            const nz = dz / dist;
            x = o.x + nx * minDist;
            z = o.z + nz * minDist;
          }
          hitAnything = true;
        }
      }

      if (!hitAnything) break;
    }

    return { x, z };
  }
}