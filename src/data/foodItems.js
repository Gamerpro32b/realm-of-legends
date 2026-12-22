/**
 * foodItems.js — Food Market (Stall Bread) catalogue. 12 items.
 * id is permanent (stored in PlayerData.inventory).
 * yoruba = primary display name, name = English subtitle.
 * Icons live in /assets/food/.
 */
const f = (o) => ({
  id: o.id,
  name: o.name,
  yoruba: o.yoruba || '',
  category: 'food',
  description: o.description || '',
  buyPrice: o.buyPrice,
  sellPrice: o.sellPrice ?? Math.floor(o.buyPrice * 0.5),
  stackLimit: o.stackLimit ?? 99,
  rarity: o.rarity || 'common',
  itemType: 'consumable',
  usable: true,
  equipSlot: null,
  progressionTags: ['food', 'survival'],
  hunger: o.hunger || 0,
  health: o.health || 0,
  buffAttack: o.buffAttack || 0,
  icon: `/assets/food/${o.iconFile}`,
});

export const FOOD_ITEMS = [
  f({ id: 'food_agege_bread', name: 'Agege Bread', yoruba: 'Àkàrà Bread',
      description: 'Soft, warm bread baked at dawn.', hunger: 12, health: 0, buyPrice: 8,
      iconFile: '01_agege_bread.png' }),
  f({ id: 'food_akara', name: 'Bean Cakes', yoruba: 'Àkàrà',
      description: 'Fried bean cakes, crisp outside and soft within.', hunger: 18, health: 2, buyPrice: 15,
      iconFile: '02_akara.png' }),
  f({ id: 'food_roasted_yam', name: 'Roasted Yam', yoruba: 'Isu Sisun',
      description: 'Yam roasted over open flame.', hunger: 25, health: 2, buyPrice: 22,
      iconFile: '03_roasted_yam.png' }),
  f({ id: 'food_roasted_plantain', name: 'Roasted Plantain', yoruba: 'Bọ́lí',
      description: 'Sweet plantain, charred at the edges.', hunger: 22, health: 3, buyPrice: 20,
      iconFile: '04_roasted_plantain.png' }),
  f({ id: 'food_jollof_rice', name: 'Jollof Rice', yoruba: 'Ìrẹsì Jollof',
      description: 'Smoky rice simmered in pepper and tomato.', hunger: 40, health: 5, buyPrice: 45,
      iconFile: '05_jollof_rice.png' }),
  f({ id: 'food_pounded_yam_egusi', name: 'Pounded Yam and Soup', yoruba: 'Ìyán àti Ẹ̀fọ́',
      description: 'A full meal. Pounded yam with rich egusi soup.', hunger: 55, health: 8, buyPrice: 70,
      iconFile: '06_pounded_yam_egusi.png' }),
  f({ id: 'food_ewa_agoyin', name: 'Mashed Beans', yoruba: 'Ẹ̀wà Àgòyín',
      description: 'Mashed beans in palm oil sauce.', hunger: 35, health: 5, buyPrice: 35,
      iconFile: '07_ewa_agoyin.png' }),
  f({ id: 'food_suya', name: 'Spiced Grilled Meat', yoruba: 'Sùyà',
      description: 'Spiced grilled meat. Sharpens the arm for a time.',
      hunger: 30, health: 5, buffAttack: 2, buyPrice: 55,
      iconFile: '08_suya.png' }),
  f({ id: 'food_mango', name: 'Mango', yoruba: 'Mángòrò',
      description: 'Ripe and sweet.', hunger: 12, health: 5, buyPrice: 12,
      iconFile: '09_mango.png' }),
  f({ id: 'food_watermelon', name: 'Watermelon', yoruba: 'Ẹ̀gúsí Omi',
      description: 'Cool and wet. Restores a little health.', hunger: 10, health: 4, buyPrice: 10,
      iconFile: '10_watermelon.png' }),
  f({ id: 'food_kunu', name: 'Millet Drink', yoruba: 'Kúnù',
      description: 'A milky drink of millet and spice.', hunger: 8, health: 3, buyPrice: 12,
      iconFile: '11_kunu.png' }),
  f({ id: 'food_palm_wine', name: 'Palm Wine', yoruba: 'Emu',
      description: 'Tapped from the palm. Its deeper effects are not yet known.',
      hunger: 5, health: 0, buyPrice: 18,
      iconFile: '12_palm_wine.png' }),
];

export const FOOD_ITEMS_BY_ID = Object.fromEntries(FOOD_ITEMS.map(i => [i.id, i]));
export function getFoodItem(id) { return FOOD_ITEMS_BY_ID[id] || null; }