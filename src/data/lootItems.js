export const LOOT_ITEMS = [
  {
    id: 'loot_boar_meat',
    name: 'Raw Boar Meat',
    category: 'loot',
    description: 'Fresh meat. Can be cooked later.',
    buyPrice: 0,
    sellPrice: 15,
    stackLimit: 50,
    rarity: 'common',
    itemType: 'material',
    usable: false,
    icon: '/assets/items/animal_drops/raw_boar_meat.png',
  },
  {
    id: 'loot_boar_hide',
    name: 'Boar Hide',
    category: 'loot',
    description: 'Tough hide. Useful for crafting.',
    buyPrice: 0,
    sellPrice: 20,
    stackLimit: 50,
    rarity: 'common',
    itemType: 'material',
    usable: false,
    icon: '/assets/items/animal_drops/boar_hide.png',
  },
  {
    id: 'loot_boar_tusk',
    name: 'Boar Tusk',
    category: 'loot',
    description: 'A sharp tusk. Valuable to traders and quests.',
    buyPrice: 0,
    sellPrice: 35,
    stackLimit: 20,
    rarity: 'uncommon',
    itemType: 'material',
    usable: false,
    icon: '/assets/items/animal_drops/boar_tusk.png',
  },
];

export const LOOT_BY_ID = Object.fromEntries(LOOT_ITEMS.map(i => [i.id, i]));
export function getLootItem(id) { return LOOT_BY_ID[id] || null; }