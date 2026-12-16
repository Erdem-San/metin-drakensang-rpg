import * as THREE from 'three';
import {
  CLASSES,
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
  constructor(scene, world, inventory, vfx, onToast, onLevelUp = null, onDeath = null, classId = 'warrior') {
    this.scene = scene;
    this.world = world;
    this.inventory = inventory;
    this.vfx = vfx;
    this.onToast = onToast;
    this.onLevelUp = onLevelUp;
    this.onDeath = onDeath;

    this.classId = CLASSES[classId] ? classId : 'warrior';
    this.level = 1;
    this.xp = 0;
    this.currentDungeonId = null;
    this.partyId = null;
    this.clanName = null;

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

    this.cooldowns = {};
    this.auraTimer = 0;
    this.stealthTimer = 0;
    this.shadowStepTimer = 0;
    this.shadowStepRegenTick = 0;
    this.arcaneShieldTimer = 0;
    this.dashState = null;
    this.mouseWorld = null;

    this.onEnemyDamageCallback = null;
    this.onActionVfxCallback = null;

    this.keys = new Set();
    this.isMovingFrame = false;

    this.mesh = null;
    this.buildCharacterRig(this.classId);
  }

  buildCharacterRig(classId) {
    if (this.mesh) {
      this.scene.remove(this.mesh);
    }
    this.classId = CLASSES[classId] ? classId : 'warrior';
    const rig = MeshFactory.createClassCharacter(this.classId);
    this.mesh = rig.root;
    this.riderGroup = rig.riderGroup;
    this.horseGroup = rig.horseGroup;
    this.horseLegs = rig.horseLegs || [];
    this.mountRig = rig.mountRig;
    this.gltfInst = rig.gltfInst;
    this.gltfParts = rig.gltfParts;
    this.armorMat = rig.armorMat;
    this.helmetMesh = rig.helmetMesh;
    this.helmetMat = rig.helmetMat;
    this.helmHorns = rig.helmHorns;
    this.shieldGroup = rig.shieldGroup;
    this.shieldMat = rig.shieldMat;
    this.swordPivot = rig.swordPivot;
    this.bladeGroup = rig.bladeGroup;
    this.bladeMat = rig.bladeMat;
    this.mythicSwordDecor = rig.mythicSwordDecor;
    this.swordLight = rig.swordLight;
    this.arcaneShieldMesh = rig.arcaneShieldMesh;
    this.weaponAuraSparks = rig.weaponAuraSparks;
    this.weaponAuraMat = rig.weaponAuraMat;
    this.lightBeams = rig.lightBeams;
    this.beamMat = rig.beamMat;
    this.lightningGroup = rig.lightningGroup;

    this.horseGroup.visible = this.mounted;
    this.riderGroup.position.y = this.mounted ? 0.84 : 0;
    this.mesh.position.set(this.x, 0, this.z);
    this.mesh.rotation.y = this.yaw;
    this.scene.add(this.mesh);
    this.updateGearVisuals(0);
  }

  setClass(classId) {
    const next = CLASSES[classId] ? classId : 'warrior';
    if (next !== this.classId) {
      this.buildCharacterRig(next);
    }
    this.cooldowns = {};
    this.auraTimer = 0;
    this.stealthTimer = 0;
    this.arcaneShieldTimer = 0;
  }

  getClassSpec() {
    return CLASSES[this.classId] || CLASSES.warrior;
  }

  get inDungeon() {
    return Boolean(this.currentDungeonId);
  }

  serialize() {
    return {
      classId: this.classId,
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
    if (data.classId && CLASSES[data.classId]) {
      this.setClass(data.classId);
    }
    this.level = typeof data.level === 'number' ? Math.max(1, data.level) : 1;
    this.xp = typeof data.xp === 'number' ? Math.max(0, data.xp) : 0;
    this.x = typeof data.x === 'number' ? data.x : PLAYER_SPAWN.x;
    this.z = typeof data.z === 'number' ? data.z : PLAYER_SPAWN.z;
    this.currentDungeonId = data.currentDungeonId && DUNGEONS[data.currentDungeonId] ? data.currentDungeonId : null;
    this.hp = typeof data.hp === 'number' ? Math.min(this.getMaxHp(), Math.max(1, data.hp)) : this.getMaxHp();
    this.mp = typeof data.mp === 'number' ? Math.min(this.getMaxMp(), Math.max(0, data.mp)) : this.getMaxMp();
    this.mounted = Boolean(data.mounted);
    this.horseGroup.visible = this.mounted;
    this.riderGroup.position.y = this.mounted ? 0.84 : 0;
    this.mesh.position.set(this.x, 0, this.z);
    this.updateGearVisuals(0);
  }

  getMaxHp() {
    const raw =
      PLAYER_CONFIG.baseMaxHp +
      (this.level - 1) * PLAYER_CONFIG.hpPerLevel +
      this.inventory.getTotalStats().hp;
    return Math.round(raw * this.getClassSpec().hpMult);
  }

  getMaxMp() {
    const raw = PLAYER_CONFIG.baseMaxMp + (this.level - 1) * PLAYER_CONFIG.mpPerLevel;
    return Math.round(raw * this.getClassSpec().mpMult);
  }

  getDefense() {
    const raw =
      PLAYER_CONFIG.baseDefense +
      (this.level - 1) * PLAYER_CONFIG.defPerLevel +
      this.inventory.getTotalStats().def;
    return Math.round(raw * this.getClassSpec().defMult);
  }

  getMoveSpeed() {
    const base = PLAYER_CONFIG.moveSpeed + this.getClassSpec().speedBonus + this.inventory.getTotalStats().speed;
    const stealthBoost = this.stealthTimer > 0 ? 1.15 : 1.0;
    const shadowStepBoost = this.shadowStepTimer > 0 ? SKILLS.shadow_step.speedMultiplier : 1.0;
    return (this.mounted ? base * PLAYER_CONFIG.mountedSpeedBonus : base) * stealthBoost * shadowStepBoost;
  }

  getAttackCooldown() {
    return this.getClassSpec().attackCooldown || PLAYER_CONFIG.attackCooldown;
  }

  getAttackRange(enemy = null) {
    const spec = this.getClassSpec();
    if (spec.isRanged) return spec.attackRange;
    if (enemy && enemy.type === 'metin') return PLAYER_CONFIG.metinAttackRange;
    return spec.attackRange || PLAYER_CONFIG.attackRange;
  }

  getAttackPower() {
    const base =
      (PLAYER_CONFIG.baseAttack +
        (this.level - 1) * PLAYER_CONFIG.atkPerLevel +
        this.inventory.getTotalStats().atk) *
      this.getClassSpec().atkMult;
    const mountedBonus = this.mounted ? 1.12 : 1.0;
    const auraBonus = this.auraTimer > 0 ? SKILLS.aura.damageMultiplier : 1.0;
    const shieldBonus = this.arcaneShieldTimer > 0 ? SKILLS.arcane_shield.damageMultiplier : 1.0;
    return Math.round(base * mountedBonus * auraBonus * shieldBonus);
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

  emitActionVfx(kind, payload = {}) {
    if (this.onActionVfxCallback) {
      this.onActionVfxCallback(kind, payload);
    }
  }

  consumeStealthBonus() {
    if (this.stealthTimer > 0) {
      this.stealthTimer = 0;
      this.vfx.spawnStealthSmoke(this.x, this.z);
      this.vfx.spawnFloatingText(this.x, 2.5, this.z, 'Suikast Sürprizi! (+%55)', 'skill-hit');
      this.emitActionVfx('stealth_smoke', { x: this.x, z: this.z });
      return 1.55;
    }
    return 1.0;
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
        const range = this.getAttackRange(this.targetEnemy);
        if (Math.hypot(this.targetEnemy.x - this.x, this.targetEnemy.z - this.z) <= range) {
          this.performBasicAttack(this.targetEnemy);
          return;
        }
      }
      const searchR = this.getClassSpec().isRanged ? this.getAttackRange() : PLAYER_CONFIG.cleaveRadius;
      const closest = enemies.findClosestInRange(this.x, this.z, searchR, this.currentDungeonId);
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
      if (skillId !== 'chain_lightning') {
        this.onToast(`${spec.name} bekleme süresinde (${this.cooldowns[skillId].toFixed(1)}s)`);
      }
      return;
    }
    if (this.mp < spec.mpCost) {
      this.onToast(`Yetersiz Mana! (${spec.mpCost} MP gerekir)`);
      return;
    }

    this.mp -= spec.mpCost;
    this.cooldowns[skillId] = spec.cooldown;

    // --- WARRIOR SKILLS ---
    if (skillId === 'aura') {
      this.auraTimer = spec.duration;
      soundFX.playAura();
      this.vfx.spawnShockwave(this.x, this.z, 0x00f0ff, 2.4);
      this.vfx.spawnFloatingText(this.x, 2.3, this.z, 'Hava Kılıcı (60s)!', 'aura-hit');
      this.emitActionVfx('shockwave', { x: this.x, z: this.z, color: 0x00f0ff, scale: 2.4 });
      return;
    }

    if (skillId === 'whirl') {
      soundFX.playWhirl();
      this.whirlAnimTimer = 0.34;
      this.vfx.spawnWhirlwind(this.x, this.z, spec.radius, this.auraTimer > 0);
      this.emitActionVfx('whirlwind', { x: this.x, z: this.z, radius: spec.radius, isAura: this.auraTimer > 0 });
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
      this.emitActionVfx('earthshatter', { x: this.x, z: this.z, radius: spec.radius });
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
      this.emitActionVfx('dragonroar', { x: this.x, z: this.z, radius: spec.radius });
      const dmg = Math.round(this.getAttackPower() * spec.damageMultiplier);
      const hits = enemies.getAliveInRadius(this.x, this.z, spec.radius, this.currentDungeonId);
      for (const e of hits) {
        this.applyDamageToEnemy(e, dmg, 'skill-hit', 1.5);
      }
      return;
    }

    if (skillId === 'dash' || skillId === 'warrior_hook') {
      if (skillId === 'warrior_hook' && this.classId !== 'warrior') {
        this.onToast('Kanca Atışı sadece Savaşçı sınıfına özeldir!');
        return;
      }
      const target =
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
        if (skillId === 'warrior_hook') {
          this.vfx.spawnChainLightning([{ x: this.x, z: this.z }, { x: target.x, z: target.z }]);
          this.emitActionVfx('lightning', { points: [{ x: this.x, z: this.z }, { x: target.x, z: target.z }] });
        }
      } else {
        endX = this.x + Math.sin(this.yaw) * 4.5;
        endZ = this.z + Math.cos(this.yaw) * 4.5;
      }

      soundFX.playDash();
      this.vfx.spawnShockwave(this.x, this.z, skillId === 'warrior_hook' ? 0x38bdf8 : 0xffaa33, 1.8);
      this.dashState = {
        kind: skillId,
        startX: this.x,
        startZ: this.z,
        endX,
        endZ,
        elapsed: 0,
        duration: skillId === 'warrior_hook' ? 0.14 : 0.16,
        hitTarget: target,
      };
      return;
    }

    // --- NINJA SKILLS (METIN2) ---
    if (skillId === 'ninja_evade') {
      const targetPt = this.mouseWorld || {
        x: this.x + Math.sin(this.yaw) * spec.maxDistance,
        z: this.z + Math.cos(this.yaw) * spec.maxDistance,
      };
      const dx = targetPt.x - this.x;
      const dz = targetPt.z - this.z;
      const dist = Math.hypot(dx, dz) || 1;
      const travel = Math.min(dist, spec.maxDistance);
      const endX = this.x + (dx / dist) * travel;
      const endZ = this.z + (dz / dist) * travel;
      this.yaw = Math.atan2(dx, dz);
      this.invulnTimer = Math.max(this.invulnTimer, spec.invulnDuration);
      this.targetEnemy = null;
      this.moveDest = null;

      soundFX.playDash();
      this.vfx.spawnStealthSmoke(this.x, this.z);
      this.vfx.spawnFloatingText(this.x, 2.35, this.z, '🤸 Sıyrıldı!', 'aura-hit');
      this.emitActionVfx('stealth_smoke', { x: this.x, z: this.z });
      this.dashState = {
        kind: 'ninja_evade',
        startX: this.x,
        startZ: this.z,
        endX,
        endZ,
        elapsed: 0,
        duration: 0.14,
        hitTarget: null,
      };
      return;
    }
    if (skillId === 'stealth') {
      this.stealthTimer = spec.duration;
      soundFX.playAura();
      this.vfx.spawnStealthSmoke(this.x, this.z);
      this.vfx.spawnFloatingText(this.x, 2.4, this.z, `Kamuflaj (${spec.duration}s)`, 'aura-hit');
      this.emitActionVfx('stealth_smoke', { x: this.x, z: this.z });
      return;
    }

    if (skillId === 'shadow_step') {
      this.shadowStepTimer = spec.duration;
      this.shadowStepRegenTick = 0.25;
      soundFX.playAura();
      this.vfx.spawnShockwave(this.x, this.z, 0x22c55e, 2.4);
      this.vfx.spawnFloatingText(this.x, 2.4, this.z, `Hafif Adım (+Hız & Can Yenileme ${spec.duration}s)!`, 'aura-hit');
      this.emitActionVfx('shockwave', { x: this.x, z: this.z, color: 0x22c55e, scale: 2.4 });
      return;
    }

    if (skillId === 'rolling_dagger') {
      const stealthMult = this.consumeStealthBonus();
      soundFX.playWhirl();
      this.whirlAnimTimer = 0.34;
      this.vfx.spawnWhirlwind(this.x, this.z, spec.radius, true);
      this.emitActionVfx('whirlwind', { x: this.x, z: this.z, radius: spec.radius, isAura: true });
      const dmg = Math.round(this.getAttackPower() * spec.damageMultiplier * stealthMult);
      const hits = enemies.getAliveInRadius(this.x, this.z, spec.radius, this.currentDungeonId);
      for (const e of hits) {
        this.applyDamageToEnemy(e, dmg, 'skill-hit', 1.6);
      }
      return;
    }

    if (skillId === 'poison_cloud') {
      const stealthMult = this.consumeStealthBonus();
      const target =
        this.targetEnemy &&
        this.targetEnemy.alive &&
        Math.hypot(this.targetEnemy.x - this.x, this.targetEnemy.z - this.z) <= spec.range + 2
          ? this.targetEnemy
          : enemies.findClosestInRange(this.x, this.z, spec.range, this.currentDungeonId);
      const tx = target ? target.x : this.x + Math.sin(this.yaw) * 5.0;
      const tz = target ? target.z : this.z + Math.cos(this.yaw) * 5.0;
      if (target) this.yaw = Math.atan2(tx - this.x, tz - this.z);
      this.swingAnimTimer = 0.25;
      soundFX.playEarthshatter();
      this.vfx.spawnPoisonCloud(tx, tz, spec.radius);
      this.emitActionVfx('poison_cloud', { x: tx, z: tz, radius: spec.radius });
      const dmg = Math.round(this.getAttackPower() * spec.damageMultiplier * stealthMult);
      const tickDmg = Math.max(10, Math.round(this.getAttackPower() * 0.42));
      const hits = enemies.getAliveInRadius(tx, tz, spec.radius, this.currentDungeonId);
      for (const e of hits) {
        const poisoned = Math.random() <= (spec.poisonChance || 0.65);
        this.applyDamageToEnemy(
          e,
          dmg,
          'poison-hit',
          0.3,
          poisoned ? { poison: spec.poisonDuration, poisonDmg: tickDmg } : {}
        );
        if (poisoned && e.alive && e.type !== 'metin') {
          e.applyPoison(spec.poisonDuration, tickDmg);
          this.vfx.spawnFloatingText(e.x, 2.75, e.z, `☠️ ZEHİRLENDİ (${spec.poisonDuration}s)!`, 'poison-hit');
        }
      }
      return;
    }

    if (skillId === 'ambush' || skillId === 'fast_attack') {
      const target =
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
        // Ambush blinks right behind target if monster, fast_attack dashes right into it
        const offset = skillId === 'ambush' && target.type !== 'metin' ? dist + 1.1 : Math.max(0, dist - 1.25);
        endX = this.x + (dx / dist) * offset;
        endZ = this.z + (dz / dist) * offset;
        this.yaw = Math.atan2(dx, dz);
      } else {
        endX = this.x + Math.sin(this.yaw) * 5.0;
        endZ = this.z + Math.cos(this.yaw) * 5.0;
      }

      soundFX.playDash();
      this.vfx.spawnStealthSmoke(this.x, this.z);
      this.dashState = {
        kind: skillId,
        startX: this.x,
        startZ: this.z,
        endX,
        endZ,
        elapsed: 0,
        duration: 0.13,
        hitTarget: target,
        enemiesRef: enemies,
      };
      return;
    }

    // --- MAGE SKILLS (KNIGHT ONLINE) ---
    if (skillId === 'arcane_shield') {
      this.arcaneShieldTimer = spec.duration;
      soundFX.playAura();
      this.vfx.spawnShockwave(this.x, this.z, 0x38bdf8, 2.8);
      this.vfx.spawnFloatingText(this.x, 2.4, this.z, `Büyü Kalkanı (${spec.duration}s)!`, 'aura-hit');
      this.emitActionVfx('shockwave', { x: this.x, z: this.z, color: 0x38bdf8, scale: 2.8 });
      return;
    }

    if (skillId === 'fireball') {
      const target =
        this.targetEnemy &&
        this.targetEnemy.alive &&
        Math.hypot(this.targetEnemy.x - this.x, this.targetEnemy.z - this.z) <= spec.range + 2
          ? this.targetEnemy
          : enemies.findClosestInRange(this.x, this.z, spec.range, this.currentDungeonId);
      const tx = target ? target.x : this.x + Math.sin(this.yaw) * 10;
      const tz = target ? target.z : this.z + Math.cos(this.yaw) * 10;
      this.yaw = Math.atan2(tx - this.x, tz - this.z);
      this.swingAnimTimer = 0.25;
      soundFX.playDragonRoar();
      const dmg = Math.round(this.getAttackPower() * spec.damageMultiplier);
      this.vfx.spawnProjectile(this.x, this.z, tx, tz, 0xff5500, 0.36, 0.24, () => {
        this.vfx.spawnShockwave(tx, tz, 0xff4500, 2.6);
        const hits = enemies.getAliveInRadius(tx, tz, spec.radius, this.currentDungeonId);
        for (const e of hits) {
          this.applyDamageToEnemy(e, dmg, 'skill-hit', 0.55);
        }
      });
      this.emitActionVfx('projectile', { fromX: this.x, fromZ: this.z, toX: tx, toZ: tz, color: 0xff5500, size: 0.36 });
      return;
    }

    if (skillId === 'super_nova' || skillId === 'frost_nova') {
      const isFrost = skillId === 'frost_nova';
      const target =
        this.targetEnemy &&
        this.targetEnemy.alive &&
        Math.hypot(this.targetEnemy.x - this.x, this.targetEnemy.z - this.z) <= spec.range + 2
          ? this.targetEnemy
          : enemies.findClosestInRange(this.x, this.z, spec.range, this.currentDungeonId);
      const tx = target ? target.x : this.x + Math.sin(this.yaw) * 8.5;
      const tz = target ? target.z : this.z + Math.cos(this.yaw) * 8.5;
      this.yaw = Math.atan2(tx - this.x, tz - this.z);
      this.swingAnimTimer = 0.32;
      if (isFrost) soundFX.playEarthshatter();
      else soundFX.playDragonRoar();

      this.vfx.spawnNova(tx, tz, spec.radius, isFrost ? 'frost' : 'flame');
      this.vfx.spawnFloatingText(
        tx,
        3.0,
        tz,
        isFrost ? '❄️ BUZ NOVASI!' : '☄️ SÜPER NOVA!',
        isFrost ? 'aura-hit' : 'skill-hit'
      );
      this.emitActionVfx('nova', { x: tx, z: tz, radius: spec.radius, kind: isFrost ? 'frost' : 'flame' });

      const dmg = Math.round(this.getAttackPower() * spec.damageMultiplier);
      const hits = enemies.getAliveInRadius(tx, tz, spec.radius, this.currentDungeonId);
      for (const e of hits) {
        this.applyDamageToEnemy(
          e,
          dmg,
          isFrost ? 'aura-hit' : 'skill-hit',
          0.9,
          isFrost ? { chill: spec.chillDuration } : {}
        );
        if (isFrost && e.alive && e.type !== 'metin') {
          e.applyChill(spec.chillDuration);
        }
      }
      return;
    }

    if (skillId === 'mage_teleport') {
      const targetPt = this.mouseWorld || {
        x: this.x + Math.sin(this.yaw) * 6.5,
        z: this.z + Math.cos(this.yaw) * 6.5,
      };
      const dx = targetPt.x - this.x;
      const dz = targetPt.z - this.z;
      const dist = Math.hypot(dx, dz) || 1;
      const travel = Math.min(dist, spec.maxDistance);
      const nx = this.x + (dx / dist) * travel;
      const nz = this.z + (dz / dist) * travel;
      const enemyObs = enemies.getStaticObstacles(this.currentDungeonId);
      const resolved = this.resolvePosition(nx, nz, enemyObs);

      soundFX.playDash();
      this.vfx.spawnShockwave(this.x, this.z, 0x38bdf8, 2.0);
      this.emitActionVfx('shockwave', { x: this.x, z: this.z, color: 0x38bdf8, scale: 2.0 });
      this.x = resolved.x;
      this.z = resolved.z;
      this.yaw = Math.atan2(dx, dz);
      this.targetEnemy = null;
      this.moveDest = null;
      this.vfx.spawnShockwave(this.x, this.z, 0x7dd3fc, 2.4);
      this.emitActionVfx('shockwave', { x: this.x, z: this.z, color: 0x7dd3fc, scale: 2.4 });
      this.vfx.spawnFloatingText(this.x, 2.3, this.z, '✨ Işınlandı!', 'aura-hit');
      return;
    }

    if (skillId === 'chain_lightning') {
      const primary =
        this.targetEnemy &&
        this.targetEnemy.alive &&
        Math.hypot(this.targetEnemy.x - this.x, this.targetEnemy.z - this.z) <= spec.range + 2
          ? this.targetEnemy
          : enemies.findClosestInRange(this.x, this.z, spec.range, this.currentDungeonId);

      this.swingAnimTimer = 0.18;
      soundFX.playDash();

      if (!primary) {
        const px = this.mouseWorld?.x ?? this.x + Math.sin(this.yaw) * 9;
        const pz = this.mouseWorld?.z ?? this.z + Math.cos(this.yaw) * 9;
        this.yaw = Math.atan2(px - this.x, pz - this.z);
        this.vfx.spawnChainLightning([{ x: this.x, z: this.z }, { x: px, z: pz }]);
        return;
      }

      this.yaw = Math.atan2(primary.x - this.x, primary.z - this.z);
      const chainPool = enemies
        .getAliveInRadius(primary.x, primary.z, spec.chainRadius || 7.5, this.currentDungeonId)
        .filter((e) => e.uid !== primary.uid)
        .slice(0, (spec.maxTargets || 5) - 1);
      const targets = [primary, ...chainPool];

      const pts = [{ x: this.x, z: this.z }, ...targets.map((t) => ({ x: t.x, z: t.z }))];
      this.vfx.spawnChainLightning(pts);
      this.emitActionVfx('lightning', { points: pts });

      const dmg = Math.round(this.getAttackPower() * spec.damageMultiplier);
      for (const e of targets) {
        this.applyDamageToEnemy(e, dmg, 'stun-hit', 0.3, { stun: spec.stunDuration });
        if (e.alive && e.type !== 'metin') e.stun(spec.stunDuration);
      }
    }
  }

  triggerSwingVfxAndSound() {
    if (this.getClassSpec().isRanged) {
      soundFX.playSwing();
      return;
    }
    if (this.mounted) {
      soundFX.playMountedSwing();
      this.vfx.spawnMountedSlash(this.x, this.z, this.yaw);
    } else {
      soundFX.playSwing();
      const slashColor =
        this.classId === 'ninja' ? 0xc084fc : this.auraTimer > 0 ? 0x00f5ff : 0xeef6ff;
      this.vfx.spawnSlashArc(this.x, this.z, this.yaw, slashColor);
    }
  }

  performSpaceCleave(enemies) {
    this.attackTimer = this.getAttackCooldown();
    this.swingAnimTimer = 0.24;

    if (this.getClassSpec().isRanged) {
      // Mage Space fires arcane bolts at up to 3 targets within 11m
      const hits = enemies.getAliveInRadius(this.x, this.z, 11.0, this.currentDungeonId).slice(0, 3);
      if (hits.length > 0) {
        this.yaw = Math.atan2(hits[0].x - this.x, hits[0].z - this.z);
        if (!this.targetEnemy || !this.targetEnemy.alive) this.targetEnemy = hits[0];
        soundFX.playSwing();
        const dmg = this.getAttackPower();
        for (const e of hits) {
          this.vfx.spawnProjectile(this.x, this.z, e.x, e.z, 0x38bdf8, 0.24, 0.18, () => {
            this.applyDamageToEnemy(e, dmg, 'aura-hit', 0.4);
          });
          this.emitActionVfx('projectile', { fromX: this.x, fromZ: this.z, toX: e.x, toZ: e.z, color: 0x38bdf8, size: 0.24 });
        }
      } else {
        this.performEmptySwing();
      }
      return;
    }

    const stealthMult = this.consumeStealthBonus();
    const hits = enemies.getAliveInRadius(this.x, this.z, PLAYER_CONFIG.cleaveRadius, this.currentDungeonId);
    if (hits.length > 0) {
      const primary = hits[0];
      this.yaw = Math.atan2(primary.x - this.x, primary.z - this.z);
      if (!this.targetEnemy || !this.targetEnemy.alive) this.targetEnemy = primary;
    }

    this.triggerSwingVfxAndSound();
    const dmg = Math.round(this.getAttackPower() * stealthMult);
    const style = this.auraTimer > 0 || stealthMult > 1 ? 'aura-hit' : 'basic-hit';
    for (const enemy of hits) {
      this.applyDamageToEnemy(enemy, dmg, style, 0.85);
    }
  }

  performEmptySwing() {
    this.attackTimer = this.getAttackCooldown();
    this.swingAnimTimer = 0.22;
    this.triggerSwingVfxAndSound();
    if (this.getClassSpec().isRanged) {
      const tx = this.x + Math.sin(this.yaw) * 10;
      const tz = this.z + Math.cos(this.yaw) * 10;
      this.vfx.spawnProjectile(this.x, this.z, tx, tz, 0x38bdf8, 0.22, 0.22);
      this.emitActionVfx('projectile', { fromX: this.x, fromZ: this.z, toX: tx, toZ: tz, color: 0x38bdf8, size: 0.22 });
    }
  }

  performBasicAttack(enemy) {
    this.attackTimer = this.getAttackCooldown();
    this.swingAnimTimer = 0.24;
    this.yaw = Math.atan2(enemy.x - this.x, enemy.z - this.z);
    this.triggerSwingVfxAndSound();

    if (this.getClassSpec().isRanged) {
      const dmg = this.getAttackPower();
      this.vfx.spawnProjectile(this.x, this.z, enemy.x, enemy.z, 0x38bdf8, 0.24, 0.18, () => {
        this.applyDamageToEnemy(enemy, dmg, 'aura-hit', 0.35);
      });
      this.emitActionVfx('projectile', { fromX: this.x, fromZ: this.z, toX: enemy.x, toZ: enemy.z, color: 0x38bdf8, size: 0.24 });
      return;
    }

    const stealthMult = this.consumeStealthBonus();
    const dmg = Math.round(this.getAttackPower() * stealthMult);
    this.applyDamageToEnemy(
      enemy,
      dmg,
      this.auraTimer > 0 || stealthMult > 1 ? 'aura-hit' : 'basic-hit',
      0.8
    );
  }

  applyDamageToEnemy(enemy, rawAmount, styleClass, knockbackStrength = 0.8, netExtras = {}) {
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

    if (this.onEnemyDamageCallback) {
      this.onEnemyDamageCallback({
        uid: enemy.uid,
        damage: finalDmg,
        fromX: this.x,
        fromZ: this.z,
        knockback: knockbackStrength,
        ...netExtras,
      });
    }
  }

  takeDamage(amount, attackerLevel = 1, isBoss = false) {
    if (this.dead || this.invulnTimer > 0) return;
    if (!this.inDungeon && isInsideSafeZone(this.x, this.z)) return;
    const def = this.getDefense();
    const refScale = 60 + attackerLevel * 6;
    const mitigation = def / (def + refScale);
    const levelDiff = attackerLevel - this.level;
    const levelMult =
      levelDiff > 0
        ? 1 + Math.min(1.5, levelDiff * 0.04)
        : Math.max(0.55, 1 + levelDiff * 0.02);
    const arcaneMult = this.arcaneShieldTimer > 0 ? 1 - SKILLS.arcane_shield.damageReduction : 1.0;
    const reduced = Math.max(3, Math.round(amount * (1 - mitigation) * levelMult * arcaneMult));
    this.hp = Math.max(0, this.hp - reduced);
    this.vfx.spawnFloatingText(this.x, 2.0, this.z, `-${reduced}`, 'player-hit');

    if (this.hp <= 0) {
      this.dead = true;
      this.moveDest = null;
      this.targetEnemy = null;
      this.dashState = null;
      this.stealthTimer = 0;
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

    // Toggle Class GLB Weapons, Shield & Helmet + Apply Stealth Opacity
    const wLvl = weapon ? weapon.level || 0 : 0;
    const wTpl = weapon ? ITEM_TEMPLATES[weapon.templateId] : null;
    const is2H = Boolean(wTpl && wTpl.twoHanded);

    if (this.arcaneShieldMesh) {
      this.arcaneShieldMesh.visible = this.arcaneShieldTimer > 0;
      if (this.arcaneShieldMesh.visible) {
        this.arcaneShieldMesh.rotation.y = time * 1.4;
      }
    }

    if (this.gltfParts) {
      if (this.classId === 'ninja') {
        if (this.gltfParts.mainWeapon) this.gltfParts.mainWeapon.visible = Boolean(weapon);
        if (this.gltfParts.offWeapon) this.gltfParts.offWeapon.visible = Boolean(weapon);
        applyNodeTierGlow(this.gltfParts.mainWeapon, wLvl, true);
        applyNodeTierGlow(this.gltfParts.offWeapon, wLvl, true);
        applyNodeTierGlow(this.gltfParts.head, helmet ? helmet.level : 0, false);
      } else if (this.classId === 'mage') {
        // Mage always holds 2H Staff; Shield stats apply, but Shield stays visually hidden (only Warrior displays 3D shields)
        if (this.gltfParts.staff2H) this.gltfParts.staff2H.visible = Boolean(weapon);
        if (this.gltfParts.wand1H) this.gltfParts.wand1H.visible = false;
        if (this.gltfParts.spellbookOpen) this.gltfParts.spellbookOpen.visible = false;
        if (this.gltfParts.helmet) this.gltfParts.helmet.visible = Boolean(helmet);
        applyNodeTierGlow(this.gltfParts.staff2H, wLvl, true, this.arcaneShieldTimer > 0);
        applyNodeTierGlow(this.gltfParts.helmet, helmet ? helmet.level : 0, false);
      } else {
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
    }

    // Apply Ninja Stealth (Kamuflaj) transparency across rider meshes
    const stealthed = this.stealthTimer > 0;
    this.riderGroup.traverse((o) => {
      if (o.isMesh && o.material) {
        if (stealthed) {
          o.material.transparent = true;
          o.material.opacity = 0.28;
        } else if (o.material !== this.beamMat && o.material !== this.arcaneShieldMesh?.material) {
          o.material.transparent = false;
          o.material.opacity = 1.0;
        }
      }
    });

    // Toggle active Mount shape (Horse / Wolf / Serpent / Mini Dragon)
    if (this.mountRig && this.mountRig.models) {
      const mKind = this.inventory.getEquippedMountKind();
      for (const [k, grp] of Object.entries(this.mountRig.models)) {
        grp.visible = k === mKind;
      }
    }

    this.shieldGroup.visible = Boolean(shield && !this.gltfParts && this.classId === 'warrior');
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
    if (this.stealthTimer > 0) this.stealthTimer = Math.max(0, this.stealthTimer - dt);
    if (this.shadowStepTimer > 0) {
      this.shadowStepTimer = Math.max(0, this.shadowStepTimer - dt);
      this.shadowStepRegenTick -= dt;
      if (this.shadowStepRegenTick <= 0 && !this.dead) {
        this.shadowStepRegenTick = 1.0;
        const maxHpNow = this.getMaxHp();
        const healAmt = Math.max(15, Math.round(maxHpNow * SKILLS.shadow_step.regenPctPerSec));
        if (this.hp < maxHpNow) {
          this.hp = Math.min(maxHpNow, this.hp + healAmt);
          this.vfx.spawnFloatingText(this.x, 2.25, this.z, `+${healAmt} HP`, 'heal-hit');
        }
      }
    }
    if (this.arcaneShieldTimer > 0) this.arcaneShieldTimer = Math.max(0, this.arcaneShieldTimer - dt);
    if (this.attackTimer > 0) this.attackTimer = Math.max(0, this.attackTimer - dt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);

    if (this.dead) {
      this.mesh.position.set(this.x, 0.35, this.z);
      if (this.gltfInst) {
        this.gltfInst.playAnim('death', true);
        this.gltfInst.mixer.update(dt);
      }
      // Active Mount Animation (Horse / Wolf legs, Serpent slither, Mini Dragon wings)
    if (this.mounted && this.mountRig) {
      const mKind = this.inventory.getEquippedMountKind();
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

      const legs = mKind === 'wolf' ? this.mountRig.wolfLegs : mKind === 'horse' ? this.horseLegs : [];
      if (legs.length === 4) {
        if (movingNow) {
          const swing = Math.sin(time * 15) * 0.65;
          legs[0].rotation.x = swing;
          legs[1].rotation.x = -swing;
          legs[2].rotation.x = -swing;
          legs[3].rotation.x = swing;
          this.horseGroup.position.y = Math.abs(Math.sin(time * 15)) * 0.08;
        } else {
          for (const leg of legs) leg.rotation.x = 0;
          this.horseGroup.position.y = 0;
        }
      } else if (mKind === 'serpent' && this.mountRig.serpentSegments) {
        const speed = movingNow ? 10 : 3;
        this.mountRig.serpentSegments.forEach((seg, i) => {
          seg.position.x = Math.sin(time * speed - i * 0.7) * (movingNow ? 0.22 : 0.08);
        });
        this.horseGroup.position.y = 0;
      } else if (mKind === 'dragon' && this.mountRig.dragonWings) {
        const flap = Math.sin(time * (movingNow ? 12 : 6)) * 0.48;
        this.mountRig.dragonWings[0].rotation.z = flap;
        this.mountRig.dragonWings[1].rotation.z = -flap;
        this.horseGroup.position.y = 0.22 + Math.sin(time * 5) * 0.09;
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
        const dashInfo = this.dashState;
        const hit = dashInfo.hitTarget;
        this.dashState = null;
        this.swingAnimTimer = 0.24;

        if (dashInfo.kind === 'ambush') {
          const stealthMult = this.consumeStealthBonus();
          if (hit && hit.alive) {
            this.yaw = Math.atan2(hit.x - this.x, hit.z - this.z);
            const bonus = stealthMult > 1 ? SKILLS.ambush.stealthBonusMultiplier : 1.0;
            const dmg = Math.round(this.getAttackPower() * SKILLS.ambush.damageMultiplier * bonus);
            this.applyDamageToEnemy(hit, dmg, 'skill-hit', 1.0);
            this.vfx.spawnSlashArc(this.x, this.z, this.yaw, 0xc084fc);
            this.vfx.spawnShockwave(hit.x, hit.z, 0xa855f7, 2.2);
          }
        } else if (dashInfo.kind === 'fast_attack') {
          const stealthMult = this.consumeStealthBonus();
          const dmg = Math.round(this.getAttackPower() * SKILLS.fast_attack.damageMultiplier * stealthMult);
          const hits = dashInfo.enemiesRef
            ? dashInfo.enemiesRef.getAliveInRadius(this.x, this.z, SKILLS.fast_attack.radius, this.currentDungeonId)
            : hit && hit.alive
              ? [hit]
              : [];
          this.vfx.spawnSlashArc(this.x, this.z, this.yaw, 0xc084fc);
          for (const e of hits) {
            this.applyDamageToEnemy(e, dmg, 'skill-hit', 0.9);
          }
        } else if (dashInfo.kind === 'ninja_evade') {
          this.vfx.spawnStealthSmoke(this.x, this.z);
        } else if (dashInfo.kind === 'warrior_hook') {
          if (hit && hit.alive) {
            const dmg = Math.round(this.getAttackPower() * SKILLS.warrior_hook.damageMultiplier);
            this.applyDamageToEnemy(hit, dmg, 'stun-hit', 0.4, { stun: SKILLS.warrior_hook.stunDuration });
            if (hit.type !== 'metin') {
              hit.stun(SKILLS.warrior_hook.stunDuration);
              this.vfx.spawnFloatingText(hit.x, 2.65, hit.z, '🧊 DONDU (2s)!', 'stun-hit');
            }
            this.vfx.spawnShockwave(hit.x, hit.z, 0x38bdf8, 2.2);
          }
        } else if (hit && hit.alive) {
          const dmg = Math.round(this.getAttackPower() * SKILLS.dash.damageMultiplier);
          this.applyDamageToEnemy(hit, dmg, 'stun-hit', 1.1, { stun: SKILLS.dash.stunDuration });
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
        const range = this.getAttackRange(this.targetEnemy);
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
      const range = this.getAttackRange(this.targetEnemy);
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

    // Active Mount Animation (Horse / Wolf legs, Serpent slither, Mini Dragon wings)
    if (this.mounted && this.mountRig) {
      const mKind = this.inventory.getEquippedMountKind();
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

      const legs = mKind === 'wolf' ? this.mountRig.wolfLegs : mKind === 'horse' ? this.horseLegs : [];
      if (legs.length === 4) {
        if (movingNow) {
          const swing = Math.sin(time * 15) * 0.65;
          legs[0].rotation.x = swing;
          legs[1].rotation.x = -swing;
          legs[2].rotation.x = -swing;
          legs[3].rotation.x = swing;
          this.horseGroup.position.y = Math.abs(Math.sin(time * 15)) * 0.08;
        } else {
          for (const leg of legs) leg.rotation.x = 0;
          this.horseGroup.position.y = 0;
        }
      } else if (mKind === 'serpent' && this.mountRig.serpentSegments) {
        const speed = movingNow ? 10 : 3;
        this.mountRig.serpentSegments.forEach((seg, i) => {
          seg.position.x = Math.sin(time * speed - i * 0.7) * (movingNow ? 0.22 : 0.08);
        });
        this.horseGroup.position.y = 0;
      } else if (mKind === 'dragon' && this.mountRig.dragonWings) {
        const flap = Math.sin(time * (movingNow ? 12 : 6)) * 0.48;
        this.mountRig.dragonWings[0].rotation.z = flap;
        this.mountRig.dragonWings[1].rotation.z = -flap;
        this.horseGroup.position.y = 0.22 + Math.sin(time * 5) * 0.09;
      }
    }

    this.updateGearVisuals(time);
  }
}
