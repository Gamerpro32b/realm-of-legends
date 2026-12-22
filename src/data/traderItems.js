/**
 * traderItems.js — the General Trader (Ọjà Oníṣòwò) catalogue.
 * 12 items for the first version. Designed to be extended without rebuilding the shop.
 *
 * Notes:
 * - `id` is permanent and never translated. It is what gets stored in PlayerData.inventory.
 * - `name` is the primary English display name.
 * - `yoruba` is the secondary display name, preserved with its tonal marks.
 *   Yoruba names are proposed display names; they are not linguistically verified.
 * - Icons live in /assets/trader/ (lowercase-hyphenated filenames, matching the ZIP).
 * - `progressionTags` are markers for future systems (fishing, mining, etc.).
 *   No gameplay system reads them yet — they are here so future systems can.
 */

const t = (opts) => ({
  id: opts.id,
  name: opts.name,
  yoruba: opts.yoruba || '',
  category: opts.category,
  description: opts.description || '',
  buyPrice: opts.buyPrice,
  sellPrice: opts.sellPrice ?? Math.floor(opts.buyPrice * 0.5),
  stackLimit: opts.stackLimit ?? 99,
  rarity: opts.rarity || 'common',
  itemType: opts.itemType || 'material',
  usable: !!opts.usable,
  equipSlot: opts.equipSlot ?? null,
  progressionTags: opts.progressionTags || [],
  icon: `/assets/trader/${opts.iconFile}`,
});

export const TRADER_ITEMS = [
  // === TRAVEL AND SURVIVAL ===
  t({
    id: 'spirit_water_flask',
    name: 'Spirit Water Flask',
    yoruba: 'Ìgò Omi Ẹ̀mí',
    category: 'survival',
    description: 'A clay-sealed flask of clear water, said to steady the spirit on long roads.',
    buyPrice: 25, sellPrice: 10, stackLimit: 20, rarity: 'common',
    itemType: 'consumable', usable: true,
    progressionTags: ['survival'],
    iconFile: 'spirit-water-flask.png',
  }),
  t({
    id: 'travellers_torch',
    name: "Traveller's Torch",
    yoruba: 'Ògùṣọ̀ Arìnrìn-àjò',
    category: 'survival',
    description: 'A pitch-soaked torch bound in oiled cloth. Burns steady through the night.',
    buyPrice: 40, sellPrice: 18, stackLimit: 10, rarity: 'common',
    itemType: 'tool', usable: false,
    progressionTags: ['survival', 'exploration'],
    iconFile: 'travellers-torch.png',
  }),
  t({
    id: 'explorers_rope',
    name: "Explorer's Rope",
    yoruba: 'Okùn Arìnrìn-àjò',
    category: 'survival',
    description: 'Coiled hemp rope, waxed against damp. Strong enough to trust your weight to.',
    buyPrice: 55, sellPrice: 22, stackLimit: 5, rarity: 'common',
    itemType: 'tool', usable: false,
    progressionTags: ['exploration', 'crafting'],
    iconFile: 'explorers-rope.png',
  }),
  t({
    id: 'leather_travel_bag',
    name: 'Leather Travel Bag',
    yoruba: 'Àpò Awọ',
    category: 'survival',
    description: 'A worn leather shoulder bag, stitched with copper thread.',
    buyPrice: 120, sellPrice: 50, stackLimit: 1, rarity: 'uncommon',
    itemType: 'tool', usable: false,
    progressionTags: ['exploration'],
    iconFile: 'leather-travel-bag.png',
  }),

  // === FISHING ===
  t({
    id: 'yemojas_line',
    name: "Yemoja's Line",
    yoruba: 'Okùn Yemoja',
    category: 'fishing',
    description: 'A finely braided fishing line blessed at a river crossing.',
    buyPrice: 90, sellPrice: 38, stackLimit: 1, rarity: 'uncommon',
    itemType: 'tool', usable: false,
    progressionTags: ['fishing'],
    iconFile: 'yemojas-line.png',
  }),
  t({
    id: 'river_bait',
    name: 'River Bait',
    yoruba: 'Ìdẹ Odò',
    category: 'fishing',
    description: 'A sour-sweet paste rolled into small balls. Fish rise to it eagerly.',
    buyPrice: 15, sellPrice: 5, stackLimit: 50, rarity: 'common',
    itemType: 'consumable', usable: true,
    progressionTags: ['fishing'],
    iconFile: 'river-bait.png',
  }),

  // === CRAFTING MATERIALS ===
  t({
    id: 'iron_ore',
    name: 'Iron Ore',
    yoruba: 'Òkúta Irin',
    category: 'crafting',
    description: 'Raw iron-bearing stone, dark and heavy. The forge will want this.',
    buyPrice: 30, sellPrice: 12, stackLimit: 99, rarity: 'common',
    itemType: 'material', usable: false,
    progressionTags: ['mining', 'crafting', 'smithing'],
    iconFile: 'iron-ore.png',
  }),
  t({
    id: 'copper_ore',
    name: 'Copper Ore',
    yoruba: 'Òkúta Kọ́pà',
    category: 'crafting',
    description: 'Green-flecked copper stone. Prized by smiths and jewel-cutters alike.',
    buyPrice: 45, sellPrice: 18, stackLimit: 99, rarity: 'common',
    itemType: 'material', usable: false,
    progressionTags: ['mining', 'crafting'],
    iconFile: 'copper-ore.png',
  }),
  t({
    id: 'hardwood',
    name: 'Hardwood',
    yoruba: 'Igi Líle',
    category: 'crafting',
    description: 'A dense cut of heartwood, aged and dry. Holds an edge and takes a nail.',
    buyPrice: 20, sellPrice: 8, stackLimit: 99, rarity: 'common',
    itemType: 'material', usable: false,
    progressionTags: ['woodcutting', 'crafting'],
    iconFile: 'hardwood.png',
  }),
  t({
    id: 'rawhide',
    name: 'Rawhide',
    yoruba: 'Awọ Ẹranko',
    category: 'crafting',
    description: 'Fresh hide scraped clean, ready to be cured into leather.',
    buyPrice: 25, sellPrice: 10, stackLimit: 99, rarity: 'common',
    itemType: 'material', usable: false,
    progressionTags: ['hunting', 'crafting', 'leatherworking'],
    iconFile: 'rawhide.png',
  }),

  // === TRADE GOODS ===
  t({
    id: 'sealed_calabash',
    name: 'Sealed Calabash',
    yoruba: 'Ìgbá Títì',
    category: 'trade',
    description: 'A calabash gourd, wax-sealed and carved with old trading marks. Its contents are not for the curious.',
    buyPrice: 180, sellPrice: 75, stackLimit: 10, rarity: 'uncommon',
    itemType: 'trade_good', usable: false,
    progressionTags: ['trading', 'quests'],
    iconFile: 'sealed-calabash.png',
  }),
  t({
    id: 'ancient_coin',
    name: 'Ancient Coin',
    yoruba: 'Owó Àtijọ́',
    category: 'trade',
    description: 'A bronze coin from an age before the roads were named. Collectors pay well.',
    buyPrice: 350, sellPrice: 160, stackLimit: 20, rarity: 'rare',
    itemType: 'trade_good', usable: false,
    progressionTags: ['trading', 'quests'],
    iconFile: 'ancient-coin.png',
  }),
];

export const TRADER_ITEMS_BY_ID = Object.fromEntries(TRADER_ITEMS.map(i => [i.id, i]));

export function getTraderItem(id) { return TRADER_ITEMS_BY_ID[id] || null; }

export const TRADER_CATEGORIES = [
  { key: 'survival', label: 'Travel & Survival' },
  { key: 'fishing',  label: 'Fishing' },
  { key: 'crafting', label: 'Crafting' },
  { key: 'trade',    label: 'Trade Goods' },
];

export const TRADER_CATEGORY_PAGES = TRADER_CATEGORIES.map(cat => ({
  ...cat,
  items: TRADER_ITEMS.filter(i => i.category === cat.key),
}));

/**
 * Universal item lookup — returns ANY item by id from any data file.
 * Used by TraderUI's SELL tab (Option A): the trader buys any sellable item
 * from the player's inventory, whether it came from the trader or the blacksmith.
 *
 * Currently checks the trader catalogue and the blacksmith weapons catalogue.
 * Future item catalogues should be added here in one place so the whole game
 * sees them through this function.
 */
import { getWeapon } from './weapons.js';

export function getAnyItem(id) {
  return getTraderItem(id) || getWeapon(id) || null;
}