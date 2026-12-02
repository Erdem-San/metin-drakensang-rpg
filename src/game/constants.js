export const MAP_BOUNDS = {
  minX: -34,
  maxX: 96,
  minZ: -38,
  maxZ: 38,
};

// Safe Town (Stone plaza on the west side; enemies cannot enter)
export const SAFE_ZONE = {
  minX: -32,
  maxX: -8,
  minZ: -16,
  maxZ: 16,
};

export const PLAYER_SPAWN = { x: -18, z: 4 };
export const BLACKSMITH_POS = { x: -21, z: -4 };
export const ITEM_SHOP_POS = { x: -15, z: -8 };
export const ARMOR_SHOP_POS = { x: -24, z: 4 };

// Tiered Metin Stones across the expanded world
export const METIN_SPAWNS = [
  { id: 'metin-1', tier: 'metin_low', x: 11, z: -9 },
  { id: 'metin-2', tier: 'metin_low', x: 22, z: 10 },
  { id: 'metin-3', tier: 'metin_mid', x: 45, z: -14 },
  { id: 'metin-4', tier: 'metin_mid', x: 52, z: 16 },
  { id: 'metin-5', tier: 'metin_high', x: 78, z: -12 },
];

// Tiered Monsters & Boss
export const MONSTER_SPAWNS = [
  // Low zone (Lv. 8 Skeletons)
  { id: 'skel-1', kind: 'skeleton', x: 4, z: -6 },
  { id: 'skel-2', kind: 'skeleton', x: 7, z: 7 },
  { id: 'skel-3', kind: 'skeleton', x: 16, z: -14 },
  { id: 'skel-4', kind: 'skeleton', x: 24, z: -3 },
  { id: 'skel-5', kind: 'skeleton', x: 14, z: 15 },
  { id: 'skel-6', kind: 'skeleton', x: 27, z: 7 },
  // Mid zone (Lv. 28 Wild Orcs)
  { id: 'orc-1', kind: 'orc', x: 38, z: -8 },
  { id: 'orc-2', kind: 'orc', x: 44, z: 6 },
  { id: 'orc-3', kind: 'orc', x: 54, z: -18 },
  { id: 'orc-4', kind: 'orc', x: 58, z: 9 },
  // High zone (Lv. 50 Dark Knights + Lv. 65 Dark Lord Boss)
  { id: 'knight-1', kind: 'dark_knight', x: 70, z: -6 },
  { id: 'knight-2', kind: 'dark_knight', x: 74, z: 12 },
  { id: 'knight-3', kind: 'dark_knight', x: 84, z: 4 },
  { id: 'boss-1', kind: 'boss_lord', x: 86, z: -10 },
];

export const PLAYER_CONFIG = {
  maxHp: 250,
  maxMp: 120,
  moveSpeed: 6.8,
  mountedSpeedBonus: 1.48,
  baseAttack: 18,
  baseDefense: 2,
  attackCooldown: 0.65,
  attackRange: 2.55,
  cleaveRadius: 2.95,
  metinAttackRange: 3.05,
  pickupRange: 3.6,
  autoPickupRange: 4.5,
  interactRange: 3.7,
};

export const SKILLS = {
  aura: {
    id: 'aura',
    name: 'Hava Kılıcı',
    cooldown: 20,
    duration: 15,
    mpCost: 20,
    damageMultiplier: 1.4,
  },
  whirl: {
    id: 'whirl',
    name: 'Kılıç Çevirme',
    cooldown: 6,
    mpCost: 25,
    radius: 3.5,
    damageMultiplier: 2.15,
  },
  dash: {
    id: 'dash',
    name: 'Hamle',
    cooldown: 8,
    mpCost: 20,
    maxDistance: 8.5,
    stunDuration: 1.5,
    damageMultiplier: 1.65,
  },
};

export const METIN_TIERS = {
  metin_low: {
    name: 'Metin Taşı (Lv.10)',
    maxHp: 520,
    respawnSeconds: 30,
    thresholds: [0.75, 0.5, 0.25],
    spawnKind: 'skeleton',
    radius: 1.45,
    coreColor: 0x261822,
    emissiveColor: 0xc91e3b,
    minimapColor: '#ff4444',
    goldMin: 25,
    goldMax: 45,
    rareChance: 0.15,
    essenceChance: 0.25,
  },
  metin_mid: {
    name: 'Kıskançlık Metini (Lv.30)',
    maxHp: 1350,
    respawnSeconds: 35,
    thresholds: [0.75, 0.5, 0.25],
    spawnKind: 'orc',
    radius: 1.6,
    coreColor: 0x241638,
    emissiveColor: 0x9b30ff,
    minimapColor: '#c066ff',
    goldMin: 60,
    goldMax: 100,
    rareChance: 0.55,
    essenceChance: 0.65,
  },
  metin_high: {
    name: 'Karanlık Metin (Lv.55)',
    maxHp: 2600,
    respawnSeconds: 45,
    thresholds: [0.75, 0.5, 0.25],
    spawnKind: 'dark_knight',
    radius: 1.75,
    coreColor: 0x2b1f10,
    emissiveColor: 0xff8c00,
    minimapColor: '#ffbb33',
    goldMin: 120,
    goldMax: 200,
    rareChance: 1.0,
    essenceChance: 1.0,
  },
};

export const MONSTER_TYPES = {
  skeleton: {
    name: 'İskelet (Lv.8)',
    maxHp: 95,
    attack: 12,
    attackCooldown: 1.35,
    attackRange: 1.85,
    aggroRange: 7.0,
    leashRange: 15.0,
    moveSpeed: 3.35,
    respawnSeconds: 15,
    scrollDropChance: 0.6,
    essenceChance: 0.08,
    rareChance: 0.05,
    goldMin: 10,
    goldMax: 22,
    radius: 0.65,
    scale: 1.0,
    minimapColor: '#ff9f2e',
  },
  orc: {
    name: 'Vahşi Ork (Lv.28)',
    maxHp: 320,
    attack: 24,
    attackCooldown: 1.45,
    attackRange: 2.05,
    aggroRange: 7.5,
    leashRange: 16.0,
    moveSpeed: 3.6,
    respawnSeconds: 18,
    scrollDropChance: 0.7,
    essenceChance: 0.3,
    rareChance: 0.22,
    goldMin: 26,
    goldMax: 48,
    radius: 0.8,
    scale: 1.24,
    minimapColor: '#76d94c',
  },
  dark_knight: {
    name: 'Karanlık Şövalye (Lv.50)',
    maxHp: 740,
    attack: 42,
    attackCooldown: 1.3,
    attackRange: 2.2,
    aggroRange: 8.0,
    leashRange: 18.0,
    moveSpeed: 4.1,
    respawnSeconds: 22,
    scrollDropChance: 0.8,
    essenceChance: 0.55,
    rareChance: 0.45,
    goldMin: 55,
    goldMax: 95,
    radius: 0.9,
    scale: 1.35,
    minimapColor: '#c47dff',
  },
  boss_lord: {
    name: 'Karanlık Lord [BOSS] (Lv.65)',
    isBoss: true,
    maxHp: 3200,
    attack: 68,
    attackCooldown: 1.5,
    attackRange: 2.75,
    aggroRange: 9.5,
    leashRange: 22.0,
    moveSpeed: 3.85,
    respawnSeconds: 50,
    scrollDropChance: 1.0,
    essenceChance: 1.0,
    rareChance: 1.0,
    goldMin: 220,
    goldMax: 360,
    radius: 1.25,
    scale: 1.85,
    minimapColor: '#ff2b70',
  },
};

export const EQUIP_SLOTS = [
  { id: 'helmet', label: 'Kafalık', icon: '🪖' },
  { id: 'weapon', label: 'Silah', icon: '🗡️' },
  { id: 'shield', label: 'Kalkan', icon: '🛡️' },
  { id: 'armor', label: 'Zırh', icon: '🥋' },
  { id: 'boots', label: 'Ayakkabı', icon: '🥾' },
  { id: 'necklace', label: 'Kolye', icon: '📿' },
  { id: 'earring', label: 'Küpe', icon: '💎' },
  { id: 'belt', label: 'Kemer', icon: '🎗️' },
];

export const ITEM_TEMPLATES = {
  // Base Weapons
  war_sword: {
    templateId: 'war_sword',
    name: 'Savaş Kılıcı',
    slot: 'weapon',
    twoHanded: false,
    icon: '🗡️',
    baseAtk: 10,
    atkPerLevel: 6,
    baseDef: 0,
    defPerLevel: 0,
    baseHp: 0,
    upgradeable: true,
    evolvesTo: 'holy_dragon_sword',
    sellValue: 18,
    buyPrice: 45,
  },
  longsword: {
    templateId: 'longsword',
    name: 'Uzun Kılıç',
    slot: 'weapon',
    twoHanded: true,
    icon: '⚔️',
    baseAtk: 19,
    atkPerLevel: 8,
    baseDef: 0,
    defPerLevel: 0,
    baseHp: 0,
    upgradeable: true,
    evolvesTo: 'holy_dragon_sword',
    sellValue: 40,
    buyPrice: 110,
  },
  // Rare Orange Drop Weapons
  exorcism_sword: {
    templateId: 'exorcism_sword',
    name: 'Şeytan Çıkarma Kılıcı',
    slot: 'weapon',
    twoHanded: false,
    rare: true,
    icon: '🗡️',
    baseAtk: 26,
    atkPerLevel: 9,
    baseDef: 2,
    defPerLevel: 1,
    baseHp: 30,
    upgradeable: true,
    evolvesTo: 'holy_dragon_sword',
    sellValue: 95,
  },
  // Mythic Evolved Weapon (+9 -> +0)
  holy_dragon_sword: {
    templateId: 'holy_dragon_sword',
    name: 'Kutsal Ejder Kılıcı',
    slot: 'weapon',
    twoHanded: false,
    mythic: true,
    rare: true,
    icon: '🔱',
    baseAtk: 58,
    atkPerLevel: 14,
    baseDef: 6,
    defPerLevel: 2,
    baseHp: 80,
    upgradeable: true,
    sellValue: 260,
  },

  // Shields
  iron_shield: {
    templateId: 'iron_shield',
    name: 'Beşgen Kalkan',
    slot: 'shield',
    icon: '🛡️',
    baseAtk: 0,
    atkPerLevel: 0,
    baseDef: 6,
    defPerLevel: 2,
    baseHp: 20,
    upgradeable: true,
    evolvesTo: 'titan_shield',
    sellValue: 22,
    buyPrice: 60,
  },
  falcon_shield: {
    templateId: 'falcon_shield',
    name: 'Şahin Kalkan',
    slot: 'shield',
    rare: true,
    icon: '🛡️',
    baseAtk: 4,
    atkPerLevel: 1,
    baseDef: 14,
    defPerLevel: 3,
    baseHp: 55,
    upgradeable: true,
    evolvesTo: 'titan_shield',
    sellValue: 85,
  },
  titan_shield: {
    templateId: 'titan_shield',
    name: 'Titan Kalkanı',
    slot: 'shield',
    mythic: true,
    rare: true,
    icon: '🔰',
    baseAtk: 10,
    atkPerLevel: 2,
    baseDef: 28,
    defPerLevel: 5,
    baseHp: 130,
    upgradeable: true,
    sellValue: 220,
  },

  // Armors
  plate_armor: {
    templateId: 'plate_armor',
    name: 'Ejderha Plaka Zırh',
    slot: 'armor',
    icon: '🥋',
    baseAtk: 0,
    atkPerLevel: 0,
    baseDef: 8,
    defPerLevel: 3,
    baseHp: 45,
    upgradeable: true,
    evolvesTo: 'blue_steel_armor',
    sellValue: 30,
    buyPrice: 85,
  },
  spirit_armor: {
    templateId: 'spirit_armor',
    name: 'Ruh Plaka Zırh',
    slot: 'armor',
    rare: true,
    icon: '🥋',
    baseAtk: 4,
    atkPerLevel: 1,
    baseDef: 18,
    defPerLevel: 4,
    baseHp: 95,
    upgradeable: true,
    evolvesTo: 'blue_steel_armor',
    sellValue: 110,
  },
  blue_steel_armor: {
    templateId: 'blue_steel_armor',
    name: 'Mavi Çelik Zırh',
    slot: 'armor',
    mythic: true,
    rare: true,
    icon: '💠',
    baseAtk: 12,
    atkPerLevel: 3,
    baseDef: 34,
    defPerLevel: 6,
    baseHp: 210,
    upgradeable: true,
    sellValue: 280,
  },

  // Helmets
  iron_helmet: {
    templateId: 'iron_helmet',
    name: 'Demir Kask',
    slot: 'helmet',
    icon: '🪖',
    baseAtk: 0,
    atkPerLevel: 0,
    baseDef: 4,
    defPerLevel: 2,
    baseHp: 15,
    upgradeable: true,
    evolvesTo: 'fear_mask',
    sellValue: 18,
    buyPrice: 50,
  },
  ghost_helmet: {
    templateId: 'ghost_helmet',
    name: 'Hayalet Maske Başlık',
    slot: 'helmet',
    rare: true,
    icon: '🪖',
    baseAtk: 3,
    atkPerLevel: 1,
    baseDef: 10,
    defPerLevel: 3,
    baseHp: 45,
    upgradeable: true,
    evolvesTo: 'fear_mask',
    sellValue: 75,
  },
  fear_mask: {
    templateId: 'fear_mask',
    name: 'Korku Maskesi',
    slot: 'helmet',
    mythic: true,
    rare: true,
    icon: '👑',
    baseAtk: 10,
    atkPerLevel: 2,
    baseDef: 20,
    defPerLevel: 4,
    baseHp: 110,
    upgradeable: true,
    sellValue: 200,
  },

  // Boots, Necklace, Earring, Belt + Evolved Versions
  leather_boots: {
    templateId: 'leather_boots',
    name: 'Deri Çizme',
    slot: 'boots',
    icon: '🥾',
    baseDef: 2,
    defPerLevel: 1,
    baseHp: 10,
    baseSpeed: 0.7,
    upgradeable: true,
    evolvesTo: 'qilin_boots',
    sellValue: 16,
    buyPrice: 45,
  },
  qilin_boots: {
    templateId: 'qilin_boots',
    name: 'Kirin Ayakkabı',
    slot: 'boots',
    mythic: true,
    rare: true,
    icon: '🥾',
    baseDef: 12,
    defPerLevel: 2,
    baseHp: 90,
    baseSpeed: 1.5,
    upgradeable: true,
    sellValue: 180,
  },

  jade_necklace: {
    templateId: 'jade_necklace',
    name: 'Yeşim Kolye',
    slot: 'necklace',
    icon: '📿',
    baseAtk: 3,
    atkPerLevel: 1,
    baseDef: 1,
    baseHp: 35,
    upgradeable: true,
    evolvesTo: 'heaven_tear_necklace',
    sellValue: 20,
    buyPrice: 55,
  },
  heaven_tear_necklace: {
    templateId: 'heaven_tear_necklace',
    name: 'Cennetin Gözü Kolye',
    slot: 'necklace',
    mythic: true,
    rare: true,
    icon: '📿',
    baseAtk: 14,
    atkPerLevel: 3,
    baseDef: 6,
    baseHp: 120,
    upgradeable: true,
    sellValue: 190,
  },

  ebony_earring: {
    templateId: 'ebony_earring',
    name: 'Abanoz Küpe',
    slot: 'earring',
    icon: '💎',
    baseAtk: 5,
    atkPerLevel: 2,
    baseHp: 25,
    upgradeable: true,
    evolvesTo: 'heaven_tear_earring',
    sellValue: 24,
    buyPrice: 65,
  },
  heaven_tear_earring: {
    templateId: 'heaven_tear_earring',
    name: 'Cennetin Gözü Küpe',
    slot: 'earring',
    mythic: true,
    rare: true,
    icon: '💎',
    baseAtk: 18,
    atkPerLevel: 4,
    baseHp: 100,
    upgradeable: true,
    sellValue: 195,
  },

  leather_belt: {
    templateId: 'leather_belt',
    name: 'Keten Kemer',
    slot: 'belt',
    icon: '🎗️',
    baseAtk: 2,
    atkPerLevel: 1,
    baseDef: 3,
    defPerLevel: 1,
    baseHp: 30,
    upgradeable: true,
    evolvesTo: 'soul_belt',
    sellValue: 20,
    buyPrice: 55,
  },
  soul_belt: {
    templateId: 'soul_belt',
    name: 'Ruh Kemeri',
    slot: 'belt',
    mythic: true,
    rare: true,
    icon: '🎗️',
    baseAtk: 12,
    atkPerLevel: 2,
    baseDef: 14,
    defPerLevel: 3,
    baseHp: 130,
    upgradeable: true,
    sellValue: 195,
  },

  // Consumables & Upgrade/Evolution Materials
  hp_potion: {
    templateId: 'hp_potion',
    name: 'Kırmızı İksir',
    slot: 'consumable',
    icon: '🧪',
    healHp: 110,
    upgradeable: false,
    sellValue: 6,
    buyPrice: 15,
  },
  mp_potion: {
    templateId: 'mp_potion',
    name: 'Mavi İksir',
    slot: 'consumable',
    icon: '⚗️',
    healMp: 75,
    upgradeable: false,
    sellValue: 6,
    buyPrice: 15,
  },
  upgrade_scroll: {
    templateId: 'upgrade_scroll',
    name: 'Basma Kağıdı',
    slot: 'material',
    icon: '📜',
    upgradeable: false,
    sellValue: 12,
    buyPrice: 35,
  },
  dark_essence: {
    templateId: 'dark_essence',
    name: 'Karanlık Öz',
    slot: 'material',
    rare: true,
    icon: '🔮',
    upgradeable: false,
    sellValue: 55,
    buyPrice: 180,
  },
};

export const ITEM_SHOP_STOCK = [
  'hp_potion',
  'mp_potion',
  'upgrade_scroll',
  'dark_essence',
  'war_sword',
  'longsword',
];

export const ARMOR_SHOP_STOCK = [
  'iron_shield',
  'plate_armor',
  'iron_helmet',
  'leather_boots',
  'jade_necklace',
  'ebony_earring',
  'leather_belt',
];

export const METIN_LOW_ARMOR_DROPS = [
  'plate_armor',
  'iron_shield',
  'iron_helmet',
  'leather_boots',
  'jade_necklace',
  'ebony_earring',
  'leather_belt',
];

export const RARE_GEAR_DROPS = [
  'exorcism_sword',
  'spirit_armor',
  'falcon_shield',
  'ghost_helmet',
];

export const EVOLUTION_COST = {
  essenceCost: 2,
  goldCost: 150,
};

export const QUEST_DEFINITIONS = [
  {
    id: 'q_skeletons',
    title: 'İlk Av: İskelet Temizliği',
    desc: 'Farm alanında 3 İskelet kes.',
    targetType: 'kill_skeleton',
    required: 3,
    rewards: { gold: 100, scrolls: 2, essence: 0 },
  },
  {
    id: 'q_metin',
    title: 'Metin Avcısı',
    desc: '1 adet Metin Taşı kır.',
    targetType: 'kill_metin',
    required: 1,
    rewards: { gold: 160, scrolls: 3, essence: 0 },
  },
  {
    id: 'q_upgrade',
    title: 'Demircinin Çırağı',
    desc: 'Herhangi bir eşyayı +4 veya üstüne bas.',
    targetType: 'upgrade_4',
    required: 1,
    rewards: { gold: 240, scrolls: 3, essence: 1 },
  },
  {
    id: 'q_orcs',
    title: 'Ork Vadisi Seferi',
    desc: 'Orta Vadide 3 Vahşi Ork kes.',
    targetType: 'kill_orc',
    required: 3,
    rewards: { gold: 420, scrolls: 4, essence: 1 },
  },
  {
    id: 'q_boss',
    title: 'Karanlık Lord',
    desc: 'Doğu Zirvesinde Karanlık Lord [BOSS] kes.',
    targetType: 'kill_boss',
    required: 1,
    rewards: { gold: 1000, scrolls: 5, essence: 3 },
  },
];

export function getItemStats(item) {
  const tpl = ITEM_TEMPLATES[item.templateId];
  if (!tpl) return { atk: 0, def: 0, hp: 0, speed: 0 };
  const lvl = item.level || 0;
  return {
    atk: (tpl.baseAtk || 0) + (tpl.atkPerLevel || 0) * lvl,
    def: (tpl.baseDef || 0) + (tpl.defPerLevel || 0) * lvl,
    hp: (tpl.baseHp || 0) + (tpl.baseHp ? lvl * 5 : 0),
    speed: tpl.baseSpeed || 0,
  };
}

export function getItemDisplayName(item) {
  const tpl = ITEM_TEMPLATES[item.templateId];
  if (!tpl) return 'Eşya';
  return tpl.upgradeable ? `+${item.level || 0} ${tpl.name}` : tpl.name;
}

export function getUpgradeSpec(currentLevel) {
  if (currentLevel >= 9) return null;
  const targetLevel = currentLevel + 1;
  let successRate = 1.0;
  if (targetLevel >= 4 && targetLevel <= 6) successRate = 0.7;
  else if (targetLevel >= 7) successRate = 0.4;

  const goldCost = 20 + currentLevel * 20;
  return {
    currentLevel,
    targetLevel,
    successRate,
    scrollCost: 1,
    goldCost,
  };
}

export function isInsideSafeZone(x, z) {
  return (
    x >= SAFE_ZONE.minX &&
    x <= SAFE_ZONE.maxX &&
    z >= SAFE_ZONE.minZ &&
    z <= SAFE_ZONE.maxZ
  );
}
