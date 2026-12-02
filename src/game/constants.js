export const MAP_BOUNDS = {
  minX: -34,
  maxX: 36,
  minZ: -26,
  maxZ: 26,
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

export const METIN_SPAWNS = [
  { id: 'metin-1', x: 11, z: -9 },
  { id: 'metin-2', x: 22, z: 10 },
];

export const SKELETON_SPAWNS = [
  { id: 'skel-1', x: 4, z: -6 },
  { id: 'skel-2', x: 7, z: 7 },
  { id: 'skel-3', x: 16, z: -14 },
  { id: 'skel-4', x: 24, z: -3 },
  { id: 'skel-5', x: 14, z: 15 },
  { id: 'skel-6', x: 27, z: 7 },
];

export const PLAYER_CONFIG = {
  maxHp: 250,
  maxMp: 120,
  moveSpeed: 6.6,
  mountedSpeedBonus: 1.48,
  baseAttack: 18,
  baseDefense: 2,
  attackCooldown: 0.68,
  attackRange: 2.45,
  metinAttackRange: 2.95,
  pickupRange: 3.5,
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

export const ENEMY_CONFIG = {
  metin: {
    name: 'Metin Taşı',
    maxHp: 520,
    respawnSeconds: 30,
    thresholds: [0.75, 0.5, 0.25],
    radius: 1.45,
  },
  skeleton: {
    name: 'İskelet',
    maxHp: 95,
    attack: 12,
    attackCooldown: 1.35,
    attackRange: 1.85,
    aggroRange: 7.0,
    leashRange: 14.0,
    moveSpeed: 3.35,
    respawnSeconds: 15,
    scrollDropChance: 0.6,
    radius: 0.65,
  },
};

// Equipment Slots (Metin2 Paperdoll)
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

// Item Templates
export const ITEM_TEMPLATES = {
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
    baseSpeed: 0,
    upgradeable: true,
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
    baseSpeed: 0,
    upgradeable: true,
    sellValue: 40,
    buyPrice: 110,
  },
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
    sellValue: 22,
    buyPrice: 60,
  },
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
    sellValue: 30,
    buyPrice: 85,
  },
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
    sellValue: 18,
    buyPrice: 50,
  },
  leather_boots: {
    templateId: 'leather_boots',
    name: 'Deri Çizme',
    slot: 'boots',
    icon: '🥾',
    baseAtk: 0,
    atkPerLevel: 0,
    baseDef: 2,
    defPerLevel: 1,
    baseHp: 10,
    baseSpeed: 0.7,
    upgradeable: true,
    sellValue: 16,
    buyPrice: 45,
  },
  jade_necklace: {
    templateId: 'jade_necklace',
    name: 'Yeşim Kolye',
    slot: 'necklace',
    icon: '📿',
    baseAtk: 3,
    atkPerLevel: 1,
    baseDef: 1,
    defPerLevel: 0,
    baseHp: 35,
    upgradeable: true,
    sellValue: 20,
    buyPrice: 55,
  },
  ebony_earring: {
    templateId: 'ebony_earring',
    name: 'Abanoz Küpe',
    slot: 'earring',
    icon: '💎',
    baseAtk: 5,
    atkPerLevel: 2,
    baseDef: 0,
    defPerLevel: 0,
    baseHp: 25,
    upgradeable: true,
    sellValue: 24,
    buyPrice: 65,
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
    sellValue: 20,
    buyPrice: 55,
  },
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
};

export const ITEM_SHOP_STOCK = ['hp_potion', 'mp_potion', 'upgrade_scroll', 'war_sword', 'longsword'];
export const ARMOR_SHOP_STOCK = [
  'iron_shield',
  'plate_armor',
  'iron_helmet',
  'leather_boots',
  'jade_necklace',
  'ebony_earring',
  'leather_belt',
];

export const METIN_ARMOR_DROPS = [
  'plate_armor',
  'iron_shield',
  'iron_helmet',
  'leather_boots',
  'jade_necklace',
  'ebony_earring',
  'leather_belt',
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

export function getSwordAttackBonus(level) {
  return 10 + level * 6;
}

export function getUpgradeSpec(currentLevel) {
  if (currentLevel >= 9) return null;
  const targetLevel = currentLevel + 1;
  // +0 -> +3: 100%, +4 -> +6: 70%, +7 -> +9: 40%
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
