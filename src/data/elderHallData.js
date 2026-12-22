/**
 * elderHallData.js — Village Records + Quest Board foundation for Elder Hall.
 * One demo quest included to test the quest system end-to-end.
 */

export const VILLAGE_RECORDS = [
  {
    id: 'rec_origin',
    title: 'The Founding of the Village',
    body: 'Long before the roads were named, the first families settled where three paths met. They built the well, raised the hall, and lit the first fire. The village has stood ever since.',
  },
  {
    id: 'rec_guard',
    title: 'The Ọ̀yọ́ Guard',
    body: 'The Ọ̀yọ́ Guard were once the village\'s shield. Their blades are still forged at the blacksmith — old oaths die slowly.',
  },
  {
    id: 'rec_roads',
    title: 'The Old Roads',
    body: 'Four lands lie beyond the gate: the Golden Savannah, the Ancient Rainforest, and the Great Riverlands. Each has its own dangers and its own weather.',
  },
  {
    id: 'rec_spirits',
    title: 'Spirits and Incantations',
    body: 'The elders speak of old words — incantations that once shaped the land. Much has been forgotten. Some of it may yet be remembered.',
  },
  {
    id: 'rec_alchemist',
    title: 'The Alchemist\'s Craft',
    body: 'Amara brews from herbs, roots and dusts. Her potions draw on the old names — Ọ̀ṣun, Yemoja, Ṣàngó, Ògún — and are never to be taken lightly.',
  },
];

export const DEMO_QUESTS = [
  {
    id: 'quest_first_supplies',
    title: 'First Supplies',
    giver: 'Elder Ade',
    description: 'The village needs iron. Bring 2 Iron Ore to Elder Ade so the blacksmith can keep working.',
    objectives: [
      { type: 'have_item', itemId: 'iron_ore', count: 2, label: 'Bring 2 Iron Ore' },
    ],
    rewards: { gold: 50, xp: 40 },
    status: 'available',   // available | active | completed | turned_in
  },
];

export const ELDER_INTRO_LINES = [
  'Welcome to the Elder Hall, traveller.',
  'This is where the village remembers itself.',
  'Read the Records. Take a task if you are ready.',
];