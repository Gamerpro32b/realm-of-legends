import { getLootItem } from './lootItems.js';

/**
 * Roll drops from a weighted table. Enforces max 2 total units per kill.
 * Returns array of item ids (1 or 2 entries, duplicates possible if same id rolled twice).
 */
export function rollDrops(dropTable, maxUnits = 2) {
  if (!dropTable || dropTable.length === 0) return [];
  const totalWeight = dropTable.reduce((s, e) => s + e.weight, 0);
  const rollOnce = () => {
    let r = Math.random() * totalWeight;
    for (const e of dropTable) {
      r -= e.weight;
      if (r <= 0) return e.id;
    }
    return dropTable[0].id;
  };
  // First roll is guaranteed (1 unit minimum)
  const out = [rollOnce()];
  // Second roll: 50% chance to get a second unit (max 2 total)
  if (maxUnits >= 2 && Math.random() < 0.5) {
    out.push(rollOnce());
  }
  return out;
}