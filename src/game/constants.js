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
export const BLACKSMITH_POS = { x: -21, z: -3 };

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
  baseAttack: 18,
  attackCooldown: 0.72,
  attackRange: 2.35,
  metinAttackRange: 2.85,
  pickupRange: 3.4,
  interactRange: 3.6,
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

export const SWORD_BASE_BONUS = 10;
export const SWORD_BONUS_PER_LEVEL = 6; // +0 => +10, +9 => +64

export function getSwordAttackBonus(level) {
  return SWORD_BASE_BONUS + level * SWORD_BONUS_PER_LEVEL;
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
