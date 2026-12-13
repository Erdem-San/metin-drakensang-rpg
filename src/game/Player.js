import * as THREE from 'three';
import {
  DUNGEONS,
  ITEM_TEMPLATES,
  MAP_BOUNDS,
  PLAYER_CONFIG,
  PLAYER_SPAWN,
  SAFE_ZONE,
  SKILLS,
  getXpForNextLevel,
  isInsideSafeZone,
} from './constants.js';
import { MeshFactory } from './MeshFactory.js';
import { soundFX } from './SoundFX.js';

export class Player {
  constructor(scene, world, inventory, vfx, onToast, onLevelUp = null, onDeath = null) {
    this.scene = scene;
    this.world = world;
    this.inventory = inventory;
    this.vfx = vfx;
    this.onToast = onToast;
    this.onLevelUp = onLevelUp;
    this.onDeath = onDeath;

    this.level = 1;
    this.xp = 0;
    this.currentDungeonId = null;

    this.x = PLAYER_SPAWN.x;
    this.z = PLAYER_SPAWN.z;
    this.yaw = Math.PI * 0.5;

    this.hp = PLAYER_CONFIG.baseMaxHp;
    this.mp = PLAYER_CONFIG.baseMaxMp;
    this.dead = false;
    this.invulnTimer = 0;

    this.mounted = false;
    this.moveDest = null;
    this.targetEnemy = null;
    this.pendingInteract = null;
    this.pendingLoot = null;

    this.attackTimer = 0;
    this.swingAnimTimer = 0;
    this.whirlAnimTimer = 0;

    this.cooldowns = { aura: 0, whirl: 0, dash: 0, earthshatter: 0, dragonroar: 0 };
    this.auraTimer = 0;
    this.dashState = null;

    this.keys = new Set();

    const warrior = MeshFactory.createWarrior();
    this.mesh = warrior.root;
    this.riderGroup = warrior.riderGroup;
    this.horseGroup = warrior.horseGroup;
    this.horseLegs = warrior.horseLegs || [];
    this.gltfInst = warrior.gltfInst;
    this.gltfParts = warrior.gltfParts;
    this.armorMat = warrior.armorMat;
    this.helmetMesh = warrior.helmetMesh;
    this.helmetMat = warrior.helmetMat;
    this.helmHorns = warrior.helmHorns;
    this.shieldGroup = warrior.shieldGroup;
    this.shieldMat = warrior.shieldMat;
    this.swordPivot = warrior.swordPivot;
    this.bladeGroup = warrior.bladeGroup;
    this.bladeMat = warrior.bladeMat;
    this.mythicSwordDecor = warrior.mythicSwordDecor;
    this.swordLight = warrior.swordLight;
    this.weaponAuraSparks = warrior.weaponAuraSparks;
    this.weaponAuraMat = warrior.weaponAuraMat;
    this.lightBeams = warrior.lightBeams;
    this.beamMat = warrior.beamMat;
    this.lightningGroup = warrior.lightningGroup;
    this.isMovingFrame = false;

    this.mesh.position.set(this.x, 0, this.z);
    this.mesh.rotation.y = this.yaw;
    this.scene.add(this.mesh);

    this.updateGearVisuals(0);
  }

  get inDungeon() {
    return Boolean(this.currentDungeonId);
  }

  serialize() {
    return {
      level: this.level,
      xp: this.xp,
      hp: this.hp,
      mp: this.mp,
      x: this.x,
      z: this.z,
      mounted: this.mounted,
      currentDungeonId: this.currentDungeonId,
    };
  }

  deserialize(data) {
    if (!data) return;
    if (typeof data.level === 'number') this.level = Math.max(1, data.level);
    if (typeof data.xp === 'number') this.xp = Math.max(0, data.xp);
    if (typeof data.x === 'number') this.x = data.x;
    if (typeof data.z === 'number') this.z = data.z;
    this.currentDungeonId = data.currentDungeonId && DUNGEONS[data.currentDungeonId] ? data.currentDungeonId : null;
    if (typeof data.hp === 'number') this.hp = Math.min(this.getMaxHp(), Math.max(1, data.hp));
    if (typeof data.mp === 'number') this.mp = Math.min(this.getMaxMp(), Math.max(0, data.mp));
    if (data.mounted) {
      this.mounted = true;
      this.horseGroup.visible = true;
      this.riderGroup.position.y = 0.84;
    }
    this.mesh.position.set(this.x, 0, this.z);
  }

  getMaxHp() {
    return (
      PLAYER_CONFIG.baseMaxHp +
      (this.level - 1) * PLAYER_CONFIG.hpPerLevel +
      this.inventory.getTotalStats().hp
    );
  }

  getMaxMp() {
    return PLAYER_CONFIG.baseMaxMp + (this.level - 1) * PLAYER_CONFIG.mpPerLevel;
  }

  getDefense() {
    return (
      PLAYER_CONFIG.baseDefense +
      (this.level - 1) * PLAYER_CONFIG.defPerLevel +
      this.inventory.getTotalStats().def
    );
  }

  getMoveSpeed() {
    const base = PLAYER_CONFIG.moveSpeed + this.inventory.getTotalStats().speed;
    return this.mounted ? base * PLAYER_CONFIG.mountedSpeedBonus : base;
  }

  getAttackPower() {
    const base =
      PLAYER_CONFIG.baseAttack +
      (this.level - 1) * PLAYER_CONFIG.atkPerLevel +
      this.inventory.getTotalStats().atk;
    const mountedBonus = this.mounted ? 1.12 : 1.0;
    const auraBonus = this.auraTimer > 0 ? SKILLS.aura.damageMultiplier : 1.0;
    return Math.round(base * mountedBonus * auraBonus);
  }

  gainXp(amount) {
    if (!amount || amount <= 0) return;
    this.xp += amount;
    this.vfx.spawnFloatingText(this.x, 2.5, this.z, `+${amount} XP`, 'info-text');

    let leveled = false;
    while (this.xp >= getXpForNextLevel(this.level)) {
      this.xp -= getXpForNextLevel(this.level);
      this.level += 1;
      leveled = true;
      this.hp = this.getMaxHp();
      this.mp = this.getMaxMp();
      soundFX.playLevelUp();
      this.vfx.spawnLevelUp(this.x, this.z);
      this.vfx.spawnFloatingText(this.x, 2.9, this.z, `LEVEL UP! Lv.${this.level}`, 'skill-hit');
      this.onToast(`Tebrikler! Seviye ${this.level} oldun! (+32 HP, +5 ATK, +2 DEF)`);
      if (this.onLevelUp) this.onLevelUp(this.level);
    }
    if (leveled) this.inventory.notify();
  }

  enterDungeon(dungeonId) {
    const dg = DUNGEONS[dungeonId];
    if (!dg) return false;
    if (this.level < dg.reqLevel) {
      this.onToast(`${dg.name} için Seviye ${dg.reqLevel} gerekir! (Sen: Lv.${this.level})`);
      return false;
    }
    this.currentDungeonId = dg.id;
    this.x = dg.spawnPos.x;
    this.z = dg.spawnPos.z;
    this.moveDest = null;
    this.targetEnemy = null;
    this.vfx.spawnShockwave(this.x, this.z, dg.accentColor, 3.0);
    this.onToast(`${dg.name} zindanına girdin! Koridoru takip edip ${dg.bossName}’a ulaş!`);
    return true;
  }

  exitDungeon() {
    this.currentDungeonId = null;
    this.x = PLAYER_SPAWN.x;
    this.z = PLAYER_SPAWN.z;
    this.moveDest = null;
    this.targetEnemy = null;
    this.vfx.spawnShockwave(this.x, this.z, 0x3bc9db, 2.6);
    this.onToast('Güvenli Şehir’e döndün.');
  }

  townTeleport() {
    if (this.dead) return;
    this.currentDungeonId = null;
    this.x = PLAYER_SPAWN.x;
    this.z = PLAYER_SPAWN.z;
    this.moveDest = null;
    this.targetEnemy = null;
    this.dashState = null;
    soundFX.playAura();
    this.vfx.spawnShockwave(this.x, this.z, 0x4ba3ff, 2.8);
    this.onToast('🏰 Town Atıldı! Güvenli Şehir’e ışınlandın.');
  }

  toggleMount() {
    if (this.dead) return;
    this.mounted = !this.mounted;
    this.horseGroup.visible = this.mounted;
    this.riderGroup.position.y = this.mounted ? 0.84 : 0;
    soundFX.playAura();
    this.vfx.spawnShockwave(this.x, this.z, 0xf5c542, 2.0);
    this.vfx.spawnFloatingText(
      this.x,
      this.mounted ? 2.8 : 2.1,
      this.z,
      this.mounted ? 'At Çağrıldı!' : 'Attan İnildi',
      'info-text'
    );
    this.onToast(this.mounted ? 'Ata bindin! (+%48 Hız, At Üstü Savaş Aktif)' : 'Attan indin.');
  }

  heal(hpAmount, mpAmount) {
    if (this.dead) return;
    const maxHp = this.getMaxHp();
    const maxMp = this.getMaxMp();
    if (hpAmount > 0) {
      this.hp = Math.min(maxHp, this.hp + hpAmount);
      this.vfx.spawnFloatingText(this.x, 2.1, this.z, `+${hpAmount} CAN`, 'info-text');
    }
    if (mpAmount > 0) {
      this.mp = Math.min(maxMp, this.mp + mpAmount);
      this.vfx.spawnFloatingText(this.x, 2.3, this.z, `+${mpAmount} MANA`, 'aura-hit');
    }
    soundFX.playPickup();
  }

  reviveHere() {
    this.dead = false;
    this.mesh.rotation.z = 0;
    this.hp = Math.round(this.getMaxHp() * 0.65);
    this.mp = Math.round(this.getMaxMp() * 0.65);
    this.invulnTimer = 2.5;
    this.vfx.spawnShockwave(this.x, this.z, 0x55ff99, 2.5);
    this.onToast('Yerinde dirildin! (2.5 sn koruma)');
  }

  reviveInTown() {
    this.dead = false;
    this.mesh.rotation.z = 0;
    this.currentDungeonId = null;
    this.hp = this.getMaxHp();
    this.mp = this.getMaxMp();
    this.x = PLAYER_SPAWN.x;
    this.z = PLAYER_SPAWN.z;
    this.moveDest = null;
    this.targetEnemy = null;
    this.dashState = null;
    this.vfx.spawnShockwave(this.x, this.z, 0x4ba3ff, 2.8);
    this.onToast('Güvenli Şehir’de yeniden doğdun!');
  }

  setMoveDestination(x, z, showMarker = true) {
    if (this.dead) return;
    this.moveDest = { x, z };
    this.targetEnemy = null;
    this.pendingInteract = null;
    this.pendingLoot = null;
    if (showMarker) this.vfx.spawnClickMarker(x, z, 0x52f295);
  }

  setTargetEnemy(enemy) {
    if (this.dead) return;
    this.targetEnemy = enemy;
    this.moveDest = null;
    this.pendingInteract = null;
    this.pendingLoot = null;
    this.vfx.spawnClickMarker(enemy.x, enemy.z, 0xff5252);
  }

  interactNpc(npcType) {
    if (this.dead) return;
    this.pendingInteract = npcType;
    this.targetEnemy = null;
    this.moveDest = null;
    this.pendingLoot = null;
    const npc =
      npcType === 'item_shop'
        ? this.world.itemShop
        : npcType === 'armor_shop'
          ? this.world.armorShop
          : npcType === 'dungeon_menu'
            ? (this.x > 100 ? this.world.dungeonPortal : this.world.dungeonNpc)
            : npcType === 'dungeon_exit'
              ? this.world.dungeonExitPortals[this.currentDungeonId]
              : this.world.blacksmith;
    if (npc) this.vfx.spawnClickMarker(npc.x, npc.z, 0x4ba3ff);
  }

  targetLoot(lootItem) {
    if (this.dead) return;
    this.pendingLoot = lootItem;
    this.pendingInteract = null;
    this.targetEnemy = null;
    this.moveDest = null;
  }

  useSkill(skillId, enemies, isSpaceCleave = false) {
    if (this.dead) return;

    if (skillId === 'basic') {
      if (this.attackTimer > 0) return;
      if (isSpaceCleave) {
        this.performSpaceCleave(enemies);
        return;
      }
      if (this.targetEnemy && this.targetEnemy.alive) {
        const range =
          this.targetEnemy.type === 'metin'
            ? PLAYER_CONFIG.metinAttackRange
            : PLAYER_CONFIG.attackRange;
        if (Math.hypot(this.targetEnemy.x - this.x, this.targetEnemy.z - this.z) <= range) {
          this.performBasicAttack(this.targetEnemy);
          return;
        }
      }
      const closest = enemies.findClosestInRange(this.x, this.z, PLAYER_CONFIG.cleaveRadius, this.currentDungeonId);
      if (closest) {
        this.targetEnemy = closest;
        this.performBasicAttack(closest);
      } else {
        this.performEmptySwing();
      }
      return;
    }

    // Cannot cast Hava Kilici while mounted!
    if (skillId === 'aura' && this.mounted) {
      this.onToast('At üstündeyken Hava Kılıcı basamazsın! Önce attan in (H).');
      return;
    }

    const spec = SKILLS[skillId];
    if (!spec) return;

    if (this.cooldowns[skillId] > 0) {
      this.onToast(`${spec.name} bekleme süresinde (${this.cooldowns[skillId].toFixed(1)}s)`);
      return;
    }
    if (this.mp < spec.mpCost) {
      this.onToast(`Yetersiz Mana! (${spec.mpCost} MP gerekir)`);
      return;
    }

    this.mp -= spec.mpCost;
    this.cooldowns[skillId] = spec.cooldown;

    if (skillId === 'aura') {
      this.auraTimer = spec.duration;
      soundFX.playAura();
      this.vfx.spawnShockwave(this.x, this.z, 0x00f0ff, 2.4);
      this.vfx.spawnFloatingText(this.x, 2.3, this.z, 'Hava Kılıcı (60s)!', 'aura-hit');
      return;
    }

    if (skillId === 'whirl') {
      soundFX.playWhirl();
      this.whirlAnimTimer = 0.34;
      this.vfx.spawnWhirlwind(this.x, this.z, spec.radius, this.auraTimer > 0);
      const dmg = Math.round(this.getAttackPower() * spec.damageMultiplier);
      const hits = enemies.getAliveInRadius(this.x, this.z, spec.radius, this.currentDungeonId);
      for (const e of hits) {
        this.applyDamageToEnemy(e, dmg, 'skill-hit', 1.25);
      }
      return;
    }

    if (skillId === 'earthshatter') {
      soundFX.playEarthshatter();
      this.swingAnimTimer = 0.28;
      this.vfx.spawnEarthshatter(this.x, this.z, spec.radius);
      this.vfx.spawnFloatingText(this.x, 2.5, this.z, 'Yer Sarsıntısı!', 'stun-hit');
      const dmg = Math.round(this.getAttackPower() * spec.damageMultiplier);
      const hits = enemies.getAliveInRadius(this.x, this.z, spec.radius, this.currentDungeonId);
      for (const e of hits) {
        this.applyDamageToEnemy(e, dmg, 'stun-hit', 1.45);
      }
      return;
    }

    if (skillId === 'dragonroar') {
      soundFX.playDragonRoar();
      this.swingAnimTimer = 0.28;
      this.vfx.spawnDragonRoar(this.x, this.z, spec.radius);
      this.vfx.spawnFloatingText(this.x, 2.5, this.z, 'Ejderha Kükremesi!', 'skill-hit');
      const dmg = Math.round(this.getAttackPower() * spec.damageMultiplier);
      const hits = enemies.getAliveInRadius(this.x, this.z, spec.radius, this.currentDungeonId);
      for (const e of hits) {
        this.applyDamageToEnemy(e, dmg, 'skill-hit', 1.5);
      }
      return;
    }

    if (skillId === 'dash') {
      let target =
        this.targetEnemy &&
        this.targetEnemy.alive &&
        Math.hypot(this.targetEnemy.x - this.x, this.targetEnemy.z - this.z) <= spec.maxDistance + 2
          ? this.targetEnemy
          : enemies.findClosestInRange(this.x, this.z, spec.maxDistance, this.currentDungeonId);

      let endX;
      let endZ;
      if (target) {
        this.targetEnemy = target;
        const dx = target.x - this.x;
        const dz = target.z - this.z;
        const dist = Math.hypot(dx, dz) || 1;
        const stopDist = target.type === 'metin' ? 1.8 : 1.3;
        const travel = Math.max(0, dist - stopDist);
        endX = this.x + (dx / dist) * travel;
        endZ = this.z + (dz / dist) * travel;
        this.yaw = Math.atan2(dx, dz);
      } else {
        endX = this.x + Math.sin(this.yaw) * 4.5;
        endZ = this.z + Math.cos(this.yaw) * 4.5;
      }

      soundFX.playDash();
      this.vfx.spawnShockwave(this.x, this.z, 0xffaa33, 1.8);
      this.dashState = {
        startX: this.x,
        startZ: this.z,
        endX,
        endZ,
        elapsed: 0,
        duration: 0.16,
        hitTarget: target,
      };
    }
  }

  triggerSwingVfxAndSound() {
    if (this.mounted) {
      soundFX.playMountedSwing();
      this.vfx.spawnMountedSlash(this.x, this.z, this.yaw);
    } else {
      soundFX.playSwing();
      this.vfx.spawnSlashArc(this.x, this.z, this.yaw, this.auraTimer > 0 ? 0x00f5ff : 0xeef6ff);
    }
  }

  performSpaceCleave(enemies) {
    this.attackTimer = PLAYER_CONFIG.attackCooldown;
    this.swingAnimTimer = 0.24;

    const hits = enemies.getAliveInRadius(this.x, this.z, PLAYER_CONFIG.cleaveRadius, this.currentDungeonId);
    if (hits.length > 0) {
      const primary = hits[0];
      this.yaw = Math.atan2(primary.x - this.x, primary.z - this.z);
      if (!this.targetEnemy || !this.targetEnemy.alive) this.targetEnemy = primary;
    }

    this.triggerSwingVfxAndSound();
    const dmg = this.getAttackPower();
    const style = this.auraTimer > 0 ? 'aura-hit' : 'basic-hit';
    for (const enemy of hits) {
      this.applyDamageToEnemy(enemy, dmg, style, 0.85);
    }
  }

  performEmptySwing() {
    this.attackTimer = PLAYER_CONFIG.attackCooldown;
    this.swingAnimTimer = 0.22;
    this.triggerSwingVfxAndSound();
  }

  performBasicAttack(enemy) {
    this.attackTimer = PLAYER_CONFIG.attackCooldown;
    this.swingAnimTimer = 0.24;
    this.yaw = Math.atan2(enemy.x - this.x, enemy.z - this.z);
    this.triggerSwingVfxAndSound();
    this.applyDamageToEnemy(enemy, this.getAttackPower(), this.auraTimer > 0 ? 'aura-hit' : 'basic-hit', 0.8);
  }

  applyDamageToEnemy(enemy, rawAmount, styleClass, knockbackStrength = 0.8) {
    if (!enemy || !enemy.alive) return;

    // Level-difference scaling: low-level player struggles against much higher-level Metins/Bosses
    const enemyLevel = enemy.type === 'metin' ? enemy.tierSpec.level : enemy.spec.level;
    const gap = enemyLevel - this.level;
    let finalDmg = rawAmount;
    let suffix = '';
    if (gap > 4) {
      const reduction = Math.min(0.88, (gap - 4) * 0.065);
      finalDmg = Math.max(1, Math.round(rawAmount * (1 - reduction)));
      if (reduction >= 0.45) suffix = ' (Düşük Lv!)';
    }

    soundFX.playHit();
    enemy.takeDamage(finalDmg, this);
    if (enemy.alive && enemy.type !== 'metin' && knockbackStrength > 0) {
      enemy.applyKnockback(this.x, this.z, knockbackStrength);
    }
    const labelY = enemy.type === 'metin' ? 2.8 : 2.15;
    this.vfx.spawnFloatingText(enemy.x, labelY, enemy.z, `-${finalDmg}${suffix}`, styleClass);
  }

  takeDamage(amount, attackerLevel = 1, isBoss = false) {
    if (this.dead || this.invulnTimer > 0) return;
    if (!this.inDungeon && isInsideSafeZone(this.x, this.z)) return;
    const def = this.getDefense();
    // Standard ARPG Defense + Level Difference Scaling:
    // High DEF (475) absorbs ~55-75% damage; stripping gear (90 DEF) leaves you taking ~3x-5x more damage!
    const refScale = 60 + attackerLevel * 6;
    const mitigation = def / (def + refScale);
    const levelDiff = attackerLevel - this.level;
    const levelMult =
      levelDiff > 0
        ? 1 + Math.min(1.5, levelDiff * 0.04)
        : Math.max(0.55, 1 + levelDiff * 0.02);
    const reduced = Math.max(3, Math.round(amount * (1 - mitigation) * levelMult));
    this.hp = Math.max(0, this.hp - reduced);
    this.vfx.spawnFloatingText(this.x, 2.0, this.z, `-${reduced}`, 'player-hit');

    if (this.hp <= 0) {
      this.dead = true;
      this.moveDest = null;
      this.targetEnemy = null;
      this.dashState = null;
      this.mesh.rotation.z = Math.PI / 2;
      soundFX.playDeath();
      if (this.onDeath) this.onDeath();
    }
  }

  resolvePosition(nx, nz, enemyObstacles) {
    const b = this.inDungeon ? DUNGEONS[this.currentDungeonId].bounds : MAP_BOUNDS;
    let x = Math.max(b.minX, Math.min(b.maxX, nx));
    let z = Math.max(b.minZ, Math.min(b.maxZ, nz));

    if (!this.inDungeon) {
      const wallX = -8.2;
      if (Math.abs(x - wallX) < 0.85 && Math.abs(z) > 4.4 && Math.abs(z) < 16.4) {
        x = x < wallX ? wallX - 0.85 : wallX + 0.85;
      }
      if (x < -7.5 && x > -32.5) {
        if (Math.abs(z - SAFE_ZONE.minZ) < 0.85) {
          z = z < SAFE_ZONE.minZ ? SAFE_ZONE.minZ - 0.85 : SAFE_ZONE.minZ + 0.85;
        }
        if (Math.abs(z - SAFE_ZONE.maxZ) < 0.85) {
          z = z < SAFE_ZONE.maxZ ? SAFE_ZONE.maxZ - 0.85 : SAFE_ZONE.maxZ + 0.85;
        }
      }
    }

    const playerRadius = this.mounted ? 0.72 : 0.55;
    const staticObs = this.inDungeon
      ? this.world.dungeonObstacles[this.currentDungeonId] || []
      : this.world.obstacles;
    const allObstacles = [...staticObs, ...enemyObstacles];
    for (const obs of allObstacles) {
      const dx = x - obs.x;
      const dz = z - obs.z;
      const dist = Math.hypot(dx, dz);
      const minD = playerRadius + obs.radius;
      if (dist < minD && dist > 0.0001) {
        const push = (minD - dist) / dist;
        x += dx * push;
        z += dz * push;
      }
    }

    return { x, z };
  }

  applyTierGlow(mat, level, baseHex, isMythic, time) {
    mat.color.setHex(baseHex);
    if (level >= 9) {
      mat.emissive.setHex(isMythic ? 0x00e5ff : 0xff5500);
      mat.emissiveIntensity = 1.65 + Math.sin(time * 7) * 0.3;
    } else if (level === 8) {
      mat.emissive.setHex(0xff6a00);
      mat.emissiveIntensity = 1.15;
    } else if (level === 7) {
      mat.emissive.setHex(0x4c6ef5);
      mat.emissiveIntensity = 0.8;
    } else if (isMythic) {
      mat.emissive.setHex(0x1864ab);
      mat.emissiveIntensity = 0.35;
    } else {
      mat.emissive.setHex(0x000000);
      mat.emissiveIntensity = 0;
    }
  }

  updateGearVisuals(time) {
    const weapon = this.inventory.getEquippedWeapon();
    const shield = this.inventory.equipped.shield;
    const armor = this.inventory.equipped.armor;
    const helmet = this.inventory.equipped.helmet;

    let maxGearLevel = 0;
    let hasMythicHigh = false;
    for (const eq of [weapon, shield, armor, helmet]) {
      if (!eq) continue;
      maxGearLevel = Math.max(maxGearLevel, eq.level || 0);
      if (eq.level >= 7 && ITEM_TEMPLATES[eq.templateId]?.mythic) hasMythicHigh = true;
    }

    this.lightBeams.visible = maxGearLevel >= 7;
    if (this.lightBeams.visible) {
      this.lightBeams.rotation.y = time * 1.1;
      this.beamMat.color.setHex(maxGearLevel >= 9 ? 0xffd43b : maxGearLevel === 8 ? 0xff922b : 0x748ffc);
      this.beamMat.opacity = 0.24 + Math.sin(time * 5) * 0.08;
    }

    this.lightningGroup.visible = hasMythicHigh;
    if (hasMythicHigh) {
      this.lightningGroup.rotation.y = -time * 4.5;
      this.lightningGroup.scale.y = 0.8 + Math.random() * 0.45;
    }

    // Unarmored modest cloth tunic vs Equipped Knight Armor (+7 Blue, +8 Purple, +9 Red-Orange)
    const armorLvl = armor ? armor.level || 0 : 0;
    const applyNodeTierGlow = (node, lvl, fullGlow = false, forceBlueAura = false) => {
      if (!node) return;
      node.traverse((o) => {
        if (o.isMesh && o.material && o.material.emissive) {
          if (forceBlueAura) {
            o.material.emissive.setHex(0x00a8ff);
            o.material.emissiveIntensity = 1.0;
          } else if (lvl >= 9) {
            o.material.emissive.setHex(0xff4500);
            o.material.emissiveIntensity = fullGlow ? 1.0 : 0.22;
          } else if (lvl === 8) {
            o.material.emissive.setHex(0x9333ea);
            o.material.emissiveIntensity = fullGlow ? 0.95 : 0.18;
          } else if (lvl === 7) {
            o.material.emissive.setHex(0x2563eb);
            o.material.emissiveIntensity = fullGlow ? 0.9 : 0.14;
          } else {
            o.material.emissive.setHex(0x000000);
            o.material.emissiveIntensity = 0;
          }
        }
      });
    };

    if (this.gltfParts) {
      if (this.gltfParts.cape) this.gltfParts.cape.visible = Boolean(armor);
      const armorNodes = [
        this.gltfParts.body,
        this.gltfParts.armL,
        this.gltfParts.armR,
        this.gltfParts.legL,
        this.gltfParts.legR,
        this.gltfParts.cape,
      ];
      for (const node of armorNodes) {
        if (!node) continue;
        node.traverse((o) => {
          if (o.isMesh && o.material) {
            if (!armor) {
              // Plain modest cloth tunic when no armor is equipped
              o.material.color.setHex(0x8d6e53);
              o.material.metalness = 0.05;
              o.material.roughness = 0.88;
              if (o.material.emissive) {
                o.material.emissive.setHex(0x000000);
                o.material.emissiveIntensity = 0;
              }
            } else {
              if (o.material.userData.origSaved) {
                o.material.color.setHex(o.material.userData.origColor);
                o.material.metalness = o.material.userData.origMetalness;
                o.material.roughness = o.material.userData.origRoughness;
              }
            }
          }
        });
        if (armor) {
          applyNodeTierGlow(node, armorLvl, false);
        }
      }
    }

    // Orbiting Sparkle Dots color (+7 Blue, +8 Purple, +9 Red-Orange)
    this.lightBeams.visible = maxGearLevel >= 7;
    if (this.lightBeams.visible) {
      this.lightBeams.rotation.y = time * 1.6;
      this.beamMat.color.setHex(maxGearLevel >= 9 ? 0xff4500 : maxGearLevel === 8 ? 0xa855f7 : 0x3b82f6);
      this.beamMat.opacity = 0.85;
    }

    this.lightningGroup.visible = hasMythicHigh;
    if (hasMythicHigh) {
      this.lightningGroup.rotation.y = -time * 2.8;
    }

    let armorBaseHex = 0x9b2226;
    if (armor) {
      if (armor.templateId === 'blue_steel_armor') armorBaseHex = 0x1c7ed6;
      else if (armor.templateId === 'spirit_armor') armorBaseHex = 0x5f3dc4;
      else armorBaseHex = 0x2c6e91;
    }
    this.applyTierGlow(
      this.armorMat,
      armor ? armor.level : 0,
      armorBaseHex,
      Boolean(armor && ITEM_TEMPLATES[armor.templateId]?.mythic),
      time
    );

    // Toggle Knight.glb's own built-in Sword, Shield & Helmet
    const wLvl = weapon ? weapon.level || 0 : 0;
    const wTpl = weapon ? ITEM_TEMPLATES[weapon.templateId] : null;
    const is2H = Boolean(wTpl && wTpl.twoHanded);

    if (this.gltfParts) {
      const isHighShield = Boolean(shield && (shield.templateId === 'falcon_shield' || shield.templateId === 'titan_shield'));
      if (this.gltfParts.shieldRect) this.gltfParts.shieldRect.visible = Boolean(shield && !isHighShield);
      if (this.gltfParts.shieldSpike) this.gltfParts.shieldSpike.visible = Boolean(shield && isHighShield);
      if (this.gltfParts.helmet) this.gltfParts.helmet.visible = Boolean(helmet);
      if (this.gltfParts.sword1H) this.gltfParts.sword1H.visible = Boolean(weapon && !is2H);
      if (this.gltfParts.sword2H) this.gltfParts.sword2H.visible = Boolean(weapon && is2H);
      if (this.gltfParts.swordOffhand) this.gltfParts.swordOffhand.visible = false;

      // Shield & Sword get FULL glow opacity; Helmet & Armor keep subtle glow so character stays visible
      applyNodeTierGlow(isHighShield ? this.gltfParts.shieldSpike : this.gltfParts.shieldRect, shield ? shield.level : 0, true);
      applyNodeTierGlow(this.gltfParts.helmet, helmet ? helmet.level : 0, false);
      const activeGltfSword = is2H ? this.gltfParts.sword2H : this.gltfParts.sword1H;
      applyNodeTierGlow(activeGltfSword, wLvl, true, this.auraTimer > 0);
    }

    this.shieldGroup.visible = Boolean(shield && !this.gltfParts);
    if (shield) {
      const shieldHex =
        shield.templateId === 'titan_shield'
          ? 0x2b8a6e
          : shield.templateId === 'falcon_shield'
            ? 0x9c5a25
            : 0x455a75;
      this.applyTierGlow(
        this.shieldMat,
        shield.level,
        shieldHex,
        Boolean(ITEM_TEMPLATES[shield.templateId]?.mythic),
        time
      );
    }

    this.helmetMesh.visible = Boolean(helmet);
    if (helmet) {
      const helmTpl = ITEM_TEMPLATES[helmet.templateId];
      const helmHex =
        helmet.templateId === 'fear_mask'
          ? 0x3b2a54
          : helmet.templateId === 'ghost_helmet'
            ? 0x8f9bb3
            : 0xb0bac9;
      this.helmHorns.visible = Boolean(helmTpl?.mythic);
      this.applyTierGlow(this.helmetMat, helmet.level, helmHex, Boolean(helmTpl?.mythic), time);
    }

    this.swordPivot.visible = Boolean(weapon);
    if (weapon && !this.gltfParts) {
      this.bladeGroup.scale.set(is2H ? 1.25 : 1, 1, is2H ? 1.38 : 1);
      if (this.auraTimer > 0) {
        this.bladeMat.color.setHex(0x38bdf8);
        this.bladeMat.emissive.setHex(0x0284c7);
        this.bladeMat.emissiveIntensity = 0.95;
      } else if (wLvl >= 9) {
        this.bladeMat.color.setHex(0xdce6f2);
        this.bladeMat.emissive.setHex(0x2563eb);
        this.bladeMat.emissiveIntensity = 0.25;
      } else if (wLvl === 8) {
        this.bladeMat.color.setHex(0xdce6f2);
        this.bladeMat.emissive.setHex(0x7c3aed);
        this.bladeMat.emissiveIntensity = 0.2;
      } else if (wLvl === 7) {
        this.bladeMat.color.setHex(0xdce6f2);
        this.bladeMat.emissive.setHex(0x16a34a);
        this.bladeMat.emissiveIntensity = 0.16;
      } else {
        this.bladeMat.color.setHex(0xdce6f2);
        this.bladeMat.emissive.setHex(0x000000);
        this.bladeMat.emissiveIntensity = 0;
      }
    }

    if (this.weaponAuraSparks && this.weaponAuraMat) {
      this.weaponAuraSparks.visible = Boolean(weapon && wLvl >= 7);
      if (this.weaponAuraSparks.visible) {
        this.weaponAuraSparks.rotation.y = -time * 4.5;
        this.weaponAuraMat.color.setHex(wLvl >= 9 ? 0xff4500 : wLvl === 8 ? 0xa855f7 : 0x3b82f6);
      }
    }
    this.swordLight.intensity = 0;
  }

  update(dt, time, enemies, lootSystem, callbacks) {
    this.isMovingFrame = false;
    for (const k of Object.keys(this.cooldowns)) {
      if (this.cooldowns[k] > 0) this.cooldowns[k] = Math.max(0, this.cooldowns[k] - dt);
    }
    if (this.auraTimer > 0) this.auraTimer = Math.max(0, this.auraTimer - dt);
    if (this.attackTimer > 0) this.attackTimer = Math.max(0, this.attackTimer - dt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);

    if (this.dead) {
      this.mesh.position.set(this.x, 0.35, this.z);
      if (this.gltfInst) {
        this.gltfInst.playAnim('death', true);
        this.gltfInst.mixer.update(dt);
      }
      // Horse Gallop / Walk Leg Animation
    if (this.mounted && this.horseLegs.length === 4) {
      const movingNow =
        this.isMovingFrame ||
        this.keys.has('KeyW') ||
        this.keys.has('KeyA') ||
        this.keys.has('KeyS') ||
        this.keys.has('KeyD') ||
        this.keys.has('ArrowUp') ||
        this.keys.has('ArrowDown') ||
        this.keys.has('ArrowLeft') ||
        this.keys.has('ArrowRight');
      if (movingNow) {
        const swing = Math.sin(time * 15) * 0.65;
        this.horseLegs[0].rotation.x = swing;
        this.horseLegs[1].rotation.x = -swing;
        this.horseLegs[2].rotation.x = -swing;
        this.horseLegs[3].rotation.x = swing;
        this.horseGroup.position.y = Math.abs(Math.sin(time * 15)) * 0.08;
      } else {
        for (const leg of this.horseLegs) leg.rotation.x = 0;
        this.horseGroup.position.y = 0;
      }
    }

    this.updateGearVisuals(time);
      return;
    }

    const maxHp = this.getMaxHp();
    const maxMp = this.getMaxMp();
    const inTown = !this.inDungeon && isInsideSafeZone(this.x, this.z);
    this.hp = Math.min(maxHp, this.hp + (inTown ? 20 : 3.5) * dt);
    this.mp = Math.min(maxMp, this.mp + (inTown ? 18 : 6.5) * dt);

    const enemyObs = enemies.getStaticObstacles(this.currentDungeonId);

    if (this.dashState) {
      this.dashState.elapsed += dt;
      const t = Math.min(1, this.dashState.elapsed / this.dashState.duration);
      const nx = THREE.MathUtils.lerp(this.dashState.startX, this.dashState.endX, t);
      const nz = THREE.MathUtils.lerp(this.dashState.startZ, this.dashState.endZ, t);
      const resolved = this.resolvePosition(nx, nz, enemyObs);
      this.x = resolved.x;
      this.z = resolved.z;

      if (t >= 1) {
        const hit = this.dashState.hitTarget;
        this.dashState = null;
        this.swingAnimTimer = 0.22;
        if (hit && hit.alive) {
          const dmg = Math.round(this.getAttackPower() * SKILLS.dash.damageMultiplier);
          this.applyDamageToEnemy(hit, dmg, 'stun-hit', 1.1);
          if (hit.type !== 'metin') {
            hit.stun(SKILLS.dash.stunDuration);
            this.vfx.spawnFloatingText(hit.x, 2.55, hit.z, 'SERSEMLEDİ!', 'stun-hit');
          }
          this.vfx.spawnShockwave(hit.x, hit.z, 0xffaa2b, 1.9);
        }
      }
      this.syncVisuals(dt, time);
      return;
    }

    if (this.keys.has('Space') && this.attackTimer <= 0) {
      this.useSkill('basic', enemies, true);
    }

    let moveX = 0;
    let moveZ = 0;
    const up = this.keys.has('KeyW') || this.keys.has('ArrowUp');
    const down = this.keys.has('KeyS') || this.keys.has('ArrowDown');
    const left = this.keys.has('KeyA') || this.keys.has('ArrowLeft');
    const right = this.keys.has('KeyD') || this.keys.has('ArrowRight');

    if (up) { moveX -= 1; moveZ -= 1; }
    if (down) { moveX += 1; moveZ += 1; }
    if (left) { moveX -= 1; moveZ += 1; }
    if (right) { moveX += 1; moveZ -= 1; }

    const usingWasd = moveX !== 0 || moveZ !== 0;

    if (usingWasd) {
      this.moveDest = null;
      this.pendingInteract = null;
      this.pendingLoot = null;
      const len = Math.hypot(moveX, moveZ);
      const speed = this.getMoveSpeed();
      const vx = (moveX / len) * speed;
      const vz = (moveZ / len) * speed;
      const resolved = this.resolvePosition(this.x + vx * dt, this.z + vz * dt, enemyObs);
      this.x = resolved.x;
      this.z = resolved.z;
      this.yaw = Math.atan2(vx, vz);
    } else if (this.pendingInteract) {
      const npc =
        this.pendingInteract === 'item_shop'
          ? this.world.itemShop
          : this.pendingInteract === 'armor_shop'
            ? this.world.armorShop
            : this.pendingInteract === 'dungeon_menu'
              ? (this.x > 100 ? this.world.dungeonPortal : this.world.dungeonNpc)
              : this.pendingInteract === 'dungeon_exit'
                ? this.world.dungeonExitPortals[this.currentDungeonId]
                : this.world.blacksmith;
      if (!npc) {
        this.pendingInteract = null;
      } else {
        const dx = npc.x - this.x;
        const dz = npc.z - this.z;
        const dist = Math.hypot(dx, dz);
        if (dist <= PLAYER_CONFIG.interactRange) {
          const type = this.pendingInteract;
          this.pendingInteract = null;
          this.yaw = Math.atan2(dx, dz);
          callbacks.onOpenNpc(type);
        } else {
          this.stepToward(npc.x, npc.z, dt, enemyObs);
        }
      }
    } else if (this.pendingLoot) {
      if (this.pendingLoot.collected) {
        this.pendingLoot = null;
      } else {
        const dx = this.pendingLoot.x - this.x;
        const dz = this.pendingLoot.z - this.z;
        const dist = Math.hypot(dx, dz);
        if (dist <= PLAYER_CONFIG.pickupRange) {
          lootSystem.collectItem(this.pendingLoot);
          this.pendingLoot = null;
        } else {
          this.stepToward(this.pendingLoot.x, this.pendingLoot.z, dt, enemyObs);
        }
      }
    } else if (this.targetEnemy) {
      if (!this.targetEnemy.alive) {
        this.targetEnemy = null;
      } else {
        const range =
          this.targetEnemy.type === 'metin'
            ? PLAYER_CONFIG.metinAttackRange
            : PLAYER_CONFIG.attackRange;
        const dx = this.targetEnemy.x - this.x;
        const dz = this.targetEnemy.z - this.z;
        const dist = Math.hypot(dx, dz);
        if (dist <= range) {
          this.yaw = Math.atan2(dx, dz);
          if (this.attackTimer <= 0) this.performBasicAttack(this.targetEnemy);
        } else {
          this.stepToward(this.targetEnemy.x, this.targetEnemy.z, dt, enemyObs);
        }
      }
    } else if (this.moveDest) {
      const dx = this.moveDest.x - this.x;
      const dz = this.moveDest.z - this.z;
      if (Math.hypot(dx, dz) < 0.22) {
        this.moveDest = null;
      } else {
        this.stepToward(this.moveDest.x, this.moveDest.z, dt, enemyObs);
      }
    }

    if (usingWasd && this.targetEnemy && this.targetEnemy.alive && this.attackTimer <= 0) {
      const range =
        this.targetEnemy.type === 'metin'
          ? PLAYER_CONFIG.metinAttackRange
          : PLAYER_CONFIG.attackRange;
      if (Math.hypot(this.targetEnemy.x - this.x, this.targetEnemy.z - this.z) <= range) {
        this.performBasicAttack(this.targetEnemy);
      }
    }

    this.syncVisuals(dt, time);
  }

  stepToward(tx, tz, dt, enemyObs) {
    const dx = tx - this.x;
    const dz = tz - this.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.01) return;
    this.isMovingFrame = true;
    const step = Math.min(dist, this.getMoveSpeed() * dt);
    const nx = this.x + (dx / dist) * step;
    const nz = this.z + (dz / dist) * step;
    const resolved = this.resolvePosition(nx, nz, enemyObs);
    this.x = resolved.x;
    this.z = resolved.z;
    this.yaw = Math.atan2(dx, dz);
  }

  syncVisuals(dt, time) {
    this.mesh.position.set(this.x, 0, this.z);

    if (this.gltfInst) {
      if (this.swingAnimTimer > 0 || this.whirlAnimTimer > 0) {
        this.gltfInst.playAnim('attack');
      } else if (this.mounted) {
        this.gltfInst.playAnim('idle');
      } else if (this.isMovingFrame || this.keys.has('KeyW') || this.keys.has('KeyA') || this.keys.has('KeyS') || this.keys.has('KeyD') || this.keys.has('ArrowUp') || this.keys.has('ArrowDown') || this.keys.has('ArrowLeft') || this.keys.has('ArrowRight')) {
        this.gltfInst.playAnim('walk');
      } else {
        this.gltfInst.playAnim('idle');
      }
      this.gltfInst.mixer.update(dt);

      // Pose Knight legs seated astride the saddle when mounted
      if (this.mounted && this.gltfParts) {
        if (this.gltfParts.upperLegL) {
          this.gltfParts.upperLegL.rotation.x = -0.95;
          this.gltfParts.upperLegL.rotation.z = -0.45;
        }
        if (this.gltfParts.upperLegR) {
          this.gltfParts.upperLegR.rotation.x = -0.95;
          this.gltfParts.upperLegR.rotation.z = 0.45;
        }
      }
    }

    if (this.whirlAnimTimer > 0) {
      this.whirlAnimTimer = Math.max(0, this.whirlAnimTimer - dt);
      const p = 1 - this.whirlAnimTimer / 0.34;
      this.mesh.rotation.y = this.yaw + p * Math.PI * 2;
      this.swordPivot.rotation.set(0, -0.35, 0);
    } else {
      this.mesh.rotation.y = this.yaw;
      if (this.swingAnimTimer > 0) {
        this.swingAnimTimer = Math.max(0, this.swingAnimTimer - dt);
        const t = 1 - this.swingAnimTimer / 0.24;
        this.swordPivot.rotation.set(0.35 * Math.sin(t * Math.PI), 0.9 - t * 1.9, 0);
      } else {
        this.swordPivot.rotation.set(-0.18 + Math.sin(time * 3.5) * 0.04, 0.25, 0);
      }
    }

    // Horse Gallop / Walk Leg Animation
    if (this.mounted && this.horseLegs.length === 4) {
      const movingNow =
        this.isMovingFrame ||
        this.keys.has('KeyW') ||
        this.keys.has('KeyA') ||
        this.keys.has('KeyS') ||
        this.keys.has('KeyD') ||
        this.keys.has('ArrowUp') ||
        this.keys.has('ArrowDown') ||
        this.keys.has('ArrowLeft') ||
        this.keys.has('ArrowRight');
      if (movingNow) {
        const swing = Math.sin(time * 15) * 0.65;
        this.horseLegs[0].rotation.x = swing;
        this.horseLegs[1].rotation.x = -swing;
        this.horseLegs[2].rotation.x = -swing;
        this.horseLegs[3].rotation.x = swing;
        this.horseGroup.position.y = Math.abs(Math.sin(time * 15)) * 0.08;
      } else {
        for (const leg of this.horseLegs) leg.rotation.x = 0;
        this.horseGroup.position.y = 0;
      }
    }

    this.updateGearVisuals(time);
  }
}
