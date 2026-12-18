/**
 * zonesConfig.js — central configuration for all world zones.
 * Each zone defines its name, climate, allowed weather, loading screen info,
 * terrain style, vegetation multipliers, spawn point and future POIs.
 */
export const ZONES = {
  starting_village: {
    id: 'starting_village',
    name: 'Starting Village',
    description: 'A quiet settlement on the edge of the frontier. Red-earth paths, thatched huts, and the smell of woodsmoke.',
    lore: 'The elders say this village was founded beside the old baobab tree generations ago, where travellers rested before entering the wild lands.',
    tip: 'Talk to villagers to learn where the wildlife hides and how to survive the frontier.',
    artworkColor: '#c77b3a',
    climate: 'village',
    allowedWeather: ['clear', 'fog'],
    terrain: {
      lowColor: 0x6b3410,
      midColor: 0x8b4513,
      highColor: 0xa0522d,
      maxHeight: 12,
    },
    vegetation: {
      treeCount: 30,
      rockCount: 40,
      grassCount: 150,
    },
    spawn: { x: 0, z: 0 },
    size: { width: 500, depth: 500 }, // planned world size
    playablePatch: { width: 190, depth: 190 }, // active safe patch until chunk streaming
  },
  golden_savannah: {
    id: 'golden_savannah',
    name: 'Golden Savannah',
    description: 'Endless dry grass under a burning sky. Tall acacia trees cast long shadows across rolling plains.',
    lore: 'In the dry season the savannah turns gold. Herds of antelope and prides of lions roam this land.',
    tip: 'Watch for wildlife tracks near waterholes. Dry grass rustles when predators move.',
    artworkColor: '#d4a017',
    climate: 'savannah',
    allowedWeather: ['clear', 'rain', 'fog'],
    terrain: {
      lowColor: 0x8b6f1c,
      midColor: 0xb08d2c,
      highColor: 0xd4a017,
      maxHeight: 14,
    },
    vegetation: {
      treeCount: 20,
      rockCount: 30,
      grassCount: 300,
    },
    spawn: { x: -300, z: 0 },
    size: { width: 1000, depth: 1000 },
    playablePatch: { width: 190, depth: 190 },
  },
  ancient_rainforest: {
    id: 'ancient_rainforest',
    name: 'Ancient Rainforest',
    description: 'Dense green canopy, towering trunks, and the constant drip of tropical rain.',
    lore: 'Older than any kingdom, the rainforest hides ruins swallowed by roots and vines.',
    tip: 'Stay near clearings. Shadows move in the canopy.',
    artworkColor: '#1f5c2e',
    climate: 'rainforest',
    allowedWeather: ['rain', 'fog', 'clear'],
    terrain: {
      lowColor: 0x1f3d1f,
      midColor: 0x2f5c2f,
      highColor: 0x3f7c3f,
      maxHeight: 18,
    },
    vegetation: {
      treeCount: 80,
      rockCount: 25,
      grassCount: 250,
    },
    spawn: { x: 300, z: 0 },
    size: { width: 800, depth: 800 },
    playablePatch: { width: 190, depth: 190 },
  },
  great_riverlands: {
    id: 'great_riverlands',
    name: 'Great Riverlands',
    description: 'Wide brown waters winding past reeds and mudbanks, alive with crocodiles and fishing birds.',
    lore: 'The river feeds every village downstream. Travel along its banks to reach the old crossing.',
    tip: 'Wade carefully — riverbanks hide deep mud and sharp reeds.',
    artworkColor: '#2a6f8f',
    climate: 'riverlands',
    allowedWeather: ['clear', 'rain', 'fog'],
    terrain: {
      lowColor: 0x3d2a16,
      midColor: 0x5c4124,
      highColor: 0x7a5a32,
      maxHeight: 10,
    },
    vegetation: {
      treeCount: 35,
      rockCount: 45,
      grassCount: 350,
    },
    spawn: { x: 0, z: 300 },
    size: { width: 800, depth: 800 },
    playablePatch: { width: 190, depth: 190 },
  },
};

export const ZONE_ORDER = [
  'starting_village',
  'golden_savannah',
  'ancient_rainforest',
  'great_riverlands',
];