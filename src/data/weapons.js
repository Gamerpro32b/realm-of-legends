/**
 * weapons.js — 18 Blacksmith weapons + 4 off-hand shields.
 * Shields equip to offHand and give defence.
 */

const SVG_HEADER = 'data:image/svg+xml;utf8,';

function svgSword() {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'>
    <rect width='64' height='64' fill='#171817'/>
    <g fill='none' stroke='#B88A38' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'>
      <path d='M32 6 L32 44'/><path d='M24 20 L32 6 L40 20'/>
      <path d='M22 46 L42 46'/><path d='M29 46 L29 58'/><path d='M35 46 L35 58'/>
      <circle cx='32' cy='52' r='2' fill='#B88A38'/>
    </g></svg>`;
  return SVG_HEADER + encodeURIComponent(svg);
}

function svgHammer() {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'>
    <rect width='64' height='64' fill='#171817'/>
    <g fill='none' stroke='#B88A38' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'>
      <rect x='22' y='8' width='20' height='14' rx='2'/>
      <path d='M32 22 L32 56'/><path d='M26 40 L38 40'/>
      <circle cx='32' cy='56' r='2' fill='#B88A38'/>
    </g></svg>`;
  return SVG_HEADER + encodeURIComponent(svg);
}

function svgAxe() {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'>
    <rect width='64' height='64' fill='#171817'/>
    <g fill='none' stroke='#B88A38' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'>
      <path d='M24 54 L40 10'/>
      <path d='M34 16 C48 16, 52 28, 46 38 C40 34, 32 30, 30 26 Z'/>
    </g></svg>`;
  return SVG_HEADER + encodeURIComponent(svg);
}

function svgShield() {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'>
    <rect width='64' height='64' fill='#171817'/>
    <g fill='none' stroke='#B88A38' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'>
      <circle cx='32' cy='32' r='22'/>
      <circle cx='32' cy='32' r='6'/>
      <path d='M32 10 L32 54'/><path d='M10 32 L54 32'/>
    </g></svg>`;
  return SVG_HEADER + encodeURIComponent(svg);
}

const SVG_FALLBACK = {
  sword: svgSword(),
  hammer: svgHammer(),
  axe: svgAxe(),
  shield: svgShield(),
};

const w = (id, name, category, requiredLevel, damageMin, damageMax, buyPrice, rarity, description) => ({
  id, name, category, requiredLevel, damageMin, damageMax, buyPrice,
  sellPrice: Math.floor(buyPrice * 0.5),
  rarity: rarity || 'common',
  attackSpeed: 1.0,
  durability: 100,
  description: description || '',
  icon: `/assets/weapons/${category}s/${id}.png`,
  iconFallback: SVG_FALLBACK[category],
});

const s = (id, name, requiredLevel, defence, buyPrice, rarity, description) => ({
  id, name, category: 'shield', requiredLevel,
  damageMin: 0, damageMax: 0,
  defence,
  buyPrice, sellPrice: Math.floor(buyPrice * 0.5),
  rarity: rarity || 'common',
  attackSpeed: 1.0,
  durability: 100,
  description: description || '',
  icon: `/assets/weapons/shields/${id}.png`,
  iconFallback: SVG_FALLBACK.shield,
});

export const WEAPONS = [
  // SWORDS
  w('sword_first_blade', 'First Blade', 'sword', 1, 3, 5, 40, 'common', 'A plain iron sword. A humble start.'),
  w('sword_savannah', 'Blade of the Savannah', 'sword', 3, 5, 8, 100, 'common', 'Weighted for cleaving through dry brush.'),
  w('sword_oyo_guard', 'Sword of the Ọ̀yọ́ Guard', 'sword', 6, 8, 12, 220, 'uncommon', 'The Ọ̀yọ́ Guard carry the weight of an old oath.'),
  w('sword_amadioha_edge', "Amadioha's Edge", 'sword', 10, 12, 16, 450, 'uncommon', 'Lightning-veined steel forged beneath the storm.'),
  w('sword_lion_king', 'Sword of the Lion King', 'sword', 15, 16, 21, 850, 'rare', 'Worn only by the one who has tamed the plains.'),
  w('sword_oshun_royal', "Ọ̀ṣun's Royal Blade", 'sword', 25, 27, 33, 2050, 'epic', 'A ceremonial blade said to hum near sweet water.'),

  // HAMMERS
  w('hammer_apprentice', "Apprentice's Forge Hammer", 'hammer', 1, 2, 5, 35, 'common', 'Scorched from many novice mistakes.'),
  w('hammer_iron_clan', 'Hammer of the Iron Clan', 'hammer', 3, 5, 9, 110, 'common', 'The Iron Clan strikes hard.'),
  w('hammer_ogun_war', "Ògún's War Hammer", 'hammer', 6, 8, 13, 250, 'uncommon', 'Iron-heavy and brutal in close quarters.'),
  w('hammer_amadioha_thunder', "Amadioha's Thunder Hammer", 'hammer', 10, 12, 18, 500, 'uncommon', 'The thud of this hammer echoes for miles.'),
  w('hammer_earth_keeper', 'Hammer of the Earth Keeper', 'hammer', 15, 17, 23, 950, 'rare', 'Said to have split the first mountain.'),
  w('hammer_ala_judgement', "Ala's Judgement", 'hammer', 20, 19, 23, 1730, 'epic', 'A heavy verdict on any foe.'),

  // AXES
  w('axe_hunter', "Hunter's Hatchet", 'axe', 1, 3, 6, 45, 'common', 'Balanced for one-handed swings.'),
  w('axe_northern_guard', 'Axe of the Northern Guard', 'axe', 3, 6, 9, 120, 'common', 'Issued to the northern watch.'),
  w('axe_warrior_clan', 'Blade of the Warrior Clan', 'axe', 6, 9, 13, 280, 'uncommon', 'The clan mark is engraved on its cheek.'),
  w('axe_sarki_battle', "Sarki's Battle Axe", 'axe', 10, 13, 18, 550, 'uncommon', 'Sarki wielded this axe across the open field.'),
  w('axe_seven_kingdoms', 'Axe of the Seven Kingdoms', 'axe', 15, 18, 24, 1100, 'rare', 'Carvings on the haft tell of seven old kings.'),
  w('axe_king_executioner', "The King's Executioner", 'axe', 20, 22, 29, 1800, 'epic', 'A single, decisive cut.'),

  // SHIELDS
  s('shield_round_wood',    'Round Wooden Shield',  1,  2, 30,  'common',   'A simple wooden shield. Better than nothing.'),
  s('shield_iron_rim',      'Iron-Rimmed Shield',   4,  4, 90,  'common',   'Wood reinforced with iron.'),
  s('shield_guard_oy',      'Ọ̀yọ́ Guard Shield',    8,  7, 220, 'uncommon', 'The mark of the Ọ̀yọ́ Guard is carved across its face.'),
  s('shield_ancestral',     'Ancestral War Shield', 15, 12, 600, 'rare', 'Old bronze, old scars, old protection.'),
];

export const WEAPONS_BY_ID = Object.fromEntries(WEAPONS.map(w => [w.id, w]));

export function getWeapon(id) { return WEAPONS_BY_ID[id] || null; }

export const WEAPON_PAGES = [
  { label: 'Swords',  category: 'sword',  items: WEAPONS.filter(w => w.category === 'sword') },
  { label: 'Hammers', category: 'hammer', items: WEAPONS.filter(w => w.category === 'hammer') },
  { label: 'Axes',    category: 'axe',    items: WEAPONS.filter(w => w.category === 'axe') },
  { label: 'Shields', category: 'shield', items: WEAPONS.filter(w => w.category === 'shield') },
];