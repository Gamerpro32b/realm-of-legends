/**
 * CollisionsSystem — circles + rotated box walls, with a spatial grid.
 *  - addObstacle(x, z, r)            tree / rock / pole
 *  - addBox(x, z, halfW, halfD, rot) solid wall (door = gap between boxes)
 *  - addZone(id, ...)                "inside a building" area (roof fade, shop UI)
 * The grid means each move only checks nearby colliders, not all of them.
 */
export class CollisionsSystem {
  constructor(cellSize = 8) {
    this.cellSize = cellSize;
    this.obstacles = [];
    this.zones = [];
    this._grid = new Map();
  }

  _key(cx, cz) {
    return (cx + 1000) * 4000 + (cz + 1000);
  }

  _insert(o, x, z, extent) {
    const cs = this.cellSize;
    const x0 = Math.floor((x - extent) / cs), x1 = Math.floor((x + extent) / cs);
    const z0 = Math.floor((z - extent) / cs), z1 = Math.floor((z + extent) / cs);
    for (let cx = x0; cx <= x1; cx++) {
      for (let cz = z0; cz <= z1; cz++) {
        const k = this._key(cx, cz);
        let cell = this._grid.get(k);
        if (!cell) { cell = []; this._grid.set(k, cell); }
        cell.push(o);
      }
    }
  }

  addObstacle(x, z, radius, group = null) {
    const o = { type: 0, x, z, radius, group };
    this.obstacles.push(o);
    this._insert(o, x, z, radius);
  }

  addBox(x, z, halfW, halfD, rotY = 0, group = null) {
    const o = {
      type: 1, x, z, hw: halfW, hd: halfD,
      cos: Math.cos(rotY), sin: Math.sin(rotY), group,
    };
    this.obstacles.push(o);
    this._insert(o, x, z, Math.hypot(halfW, halfD));
  }

  addZone(id, x, z, halfW, halfD, rotY = 0) {
    this.zones.push({ id, x, z, hw: halfW, hd: halfD, cos: Math.cos(rotY), sin: Math.sin(rotY) });
  }

  /** Returns the id of the zone containing (x, z), or null. */
  zoneAt(x, z) {
    for (const zn of this.zones) {
      const dx = x - zn.x, dz = z - zn.z;
      const lx = dx * zn.cos - dz * zn.sin;
      const lz = dx * zn.sin + dz * zn.cos;
      if (Math.abs(lx) <= zn.hw && Math.abs(lz) <= zn.hd) return zn.id;
    }
    return null;
  }

  removeGroup(group) {
    this.obstacles = this.obstacles.filter((o) => o.group !== group);
    this._grid.clear();
    for (const o of this.obstacles) {
      const e = o.type === 0 ? o.radius : Math.hypot(o.hw, o.hd);
      this._insert(o, o.x, o.z, e);
    }
  }

  clear() {
    this.obstacles.length = 0;
    this.zones.length = 0;
    this._grid.clear();
  }

  /** Safe final position when moving to (toX, toZ). */
  resolve(fromX, fromZ, toX, toZ, pr = 0.5) {
    let x = toX, z = toZ;
    const cs = this.cellSize;

    for (let pass = 0; pass < 3; pass++) {
      let hit = false;
      const x0 = Math.floor((x - pr) / cs), x1 = Math.floor((x + pr) / cs);
      const z0 = Math.floor((z - pr) / cs), z1 = Math.floor((z + pr) / cs);

      for (let cx = x0; cx <= x1; cx++) {
        for (let cz = z0; cz <= z1; cz++) {
          const cell = this._grid.get(this._key(cx, cz));
          if (!cell) continue;

          for (const o of cell) {
            if (o.type === 0) {
              const dx = x - o.x, dz = z - o.z;
              const min = o.radius + pr;
              const d2 = dx * dx + dz * dz;
              if (d2 >= min * min) continue;
              const d = Math.sqrt(d2);
              if (d < 0.0001) { x = o.x + min; z = o.z; }
              else { x = o.x + (dx / d) * min; z = o.z + (dz / d) * min; }
              hit = true;
            } else {
              const dx = x - o.x, dz = z - o.z;
              let lx = dx * o.cos - dz * o.sin;
              let lz = dx * o.sin + dz * o.cos;
              const clx = Math.max(-o.hw, Math.min(o.hw, lx));
              const clz = Math.max(-o.hd, Math.min(o.hd, lz));
              const ex = lx - clx, ez = lz - clz;
              const d2 = ex * ex + ez * ez;
              if (d2 >= pr * pr) continue;

              if (d2 > 1e-8) {
                const d = Math.sqrt(d2);
                lx = clx + (ex / d) * pr;
                lz = clz + (ez / d) * pr;
              } else {
                if (o.hw - Math.abs(lx) < o.hd - Math.abs(lz)) {
                  lx = (lx >= 0 ? 1 : -1) * (o.hw + pr);
                } else {
                  lz = (lz >= 0 ? 1 : -1) * (o.hd + pr);
                }
              }
              x = o.x + lx * o.cos + lz * o.sin;
              z = o.z - lx * o.sin + lz * o.cos;
              hit = true;
            }
          }
        }
      }
      if (!hit) break;
    }
    return { x, z };
  }
}