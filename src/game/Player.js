import * as THREE from 'three';
import {
  ITEM_TEMPLATES,
  MAP_BOUNDS,
  PLAYER_CONFIG,
  PLAYER_SPAWN,
  SAFE_ZONE,
  SKILLS,
  isInsideSafeZone,
} from './constants.js';
import { MeshFactory } from './MeshFactory.js';
import { soundFX } from './SoundFX.js';

export class Player {
  constructor(scene, world, inventory, vfx, onToast) {
    this.scene = scene;
    this.world = world;
    this.inventory = inventory;
    this.vfx = vfx;
    this.onToast = onToast;

    this.x = PLAYER_SPAWN.x;
    this.z = PLAYER_SPAWN.z;
    this.yaw = Math.PI * 0.5;

    this.hp = PLAYER_CONFIG.maxHp;
    this.mp = PLAYER_CONFIG.maxMp;

    this.mounted = false;

    this.moveDest = null;
    this.targetEnemy = null;
    this.pendingInteract = null;
    this.pendingLoot = null;

    this.attackTimer = 0;
    this.swingAnimTimer = 0;
    this.whirlAnimTimer = 0;

    this.cooldowns = { aura: 0, whirl: 0, dash: 0 };
    this.auraTimer = 0;
    this.dashState = null;

    this.keys = new Set();

    const warrior = MeshFactory.createWarrior();
    this.mesh = warrior.root;
    this.riderGroup = warrior.riderGroup;
    this.horseGroup = warrior.horseGroup;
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

    this.mesh.position.set(this.x, 0, this.z);
    this.mesh.rotation.y = this.yaw;
    this.scene.add(this.mesh);

    this.updateGearVisuals(0);
  }

  getMaxHp() {
    return PLAYER_CONFIG.maxHp + this.inventory.getTotalStats().hp;
  }

  getDefense() {
    return PLAYER_CONFIG.baseDefense + this.inventory.getTotalStats().def;
  }

  getMoveSpeed() {
    const base = PLAYER_CONFIG.moveSpeed + this.inventory.getTotalStats().speed;
    return this.mounted ? base * PLAYER_CONFIG.mountedSpeedBonus : base;
  }

  getAttackPower() {
    const base = PLAYER_CONFIG.baseAttack + this.inventory.getTotalStats().atk;
    const mountedBonus = this.mounted ? 1.12 : 1.0;
    const auraBonus = this.auraTimer > 0 ? SKILLS.aura.damageMultiplier : 1.0;
    return Math.round(base * mountedBonus * auraBonus);
  }

  toggleMount() {
    this.mounted = !this.mounted;
    this.horseGroup.visible = this.mounted;
    this.riderGroup.position.y = this.mounted ? 0.85 : 0;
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
    const maxHp = this.getMaxHp();
    if (hpAmount > 0) {
      this.hp = Math.min(maxHp, this.hp + hpAmount);
      this.vfx.spawnFloatingText(this.x, 2.1, this.z, `+${hpAmount} CAN`, 'info-text');
    }
    if (mpAmount > 0) {
      this.mp = Math.min(PLAYER_CONFIG.maxMp, this.mp + mpAmount);
      this.vfx.spawnFloatingText(this.x, 2.3, this.z, `+${mpAmount} MANA`, 'aura-hit');
    }
    soundFX.playPickup();
  }

  setMoveDestination(x, z, showMarker = true) {
    this.moveDest = { x, z };
    this.targetEnemy = null;
    this.pendingInteract = null;
    this.pendingLoot = null;
    if (showMarker) {
      this.vfx.spawnClickMarker(x, z, 0x52f295);
    }
  }

  setTargetEnemy(enemy) {
    this.targetEnemy = enemy;
    this.moveDest = null;
    this.pendingInteract = null;
    this.pendingLoot = null;
    this.vfx.spawnClickMarker(enemy.x, enemy.z, 0xff5252);
  }

  interactNpc(npcType) {
    this.pendingInteract = npcType;
    this.targetEnemy = null;
    this.moveDest = null;
    this.pendingLoot = null;
    const npc =
      npcType === 'item_shop'
        ? this.world.itemShop
        : npcType === 'armor_shop'
          ? this.world.armorShop
          : this.world.blacksmith;
    this.vfx.spawnClickMarker(npc.x, npc.z, 0x4ba3ff);
  }

  targetLoot(lootItem) {
    this.pendingLoot = lootItem;
    this.pendingInteract = null;
    this.targetEnemy = null;
    this.moveDest = null;
  }

  useSkill(skillId, enemies, isSpaceCleave = false) {
    if (skillId === 'basic') {
      if (this.attackTimer > 0) return;

      // Spacebar performs Metin2-style AoE cleave hitting ALL enemies in melee range!
      if (isSpaceCleave) {
        this.performSpaceCleave(enemies);
        return;
      }

      if (this.targetEnemy && this.targetEnemy.alive) {
        const range =
          this.targetEnemy.type === 'metin'
            ? PLAYER_CONFIG.metinAttackRange
            : PLAYER_CONFIG.attackRange;
        const dist = Math.hypot(this.targetEnemy.x - this.x, this.targetEnemy.z - this.z);
        if (dist <= range) {
          this.performBasicAttack(this.targetEnemy);
          return;
        }
      }

      const closest = enemies.findClosestInRange(this.x, this.z, PLAYER_CONFIG.cleaveRadius);
      if (closest) {
        this.targetEnemy = closest;
        this.performBasicAttack(closest);
      } else {
        this.performEmptySwing();
      }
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
      this.vfx.spawnShockwave(this.x, this.z, 0x00f0ff, 2.2);
      this.vfx.spawnFloatingText(this.x, 2.3, this.z, 'Hava Kılıcı!', 'aura-hit');
      return;
    }

    if (skillId === 'whirl') {
      soundFX.playWhirl();
      this.whirlAnimTimer = 0.34;
      this.vfx.spawnWhirlwind(this.x, this.z, spec.radius, this.auraTimer > 0);
      const dmg = Math.round(this.getAttackPower() * spec.damageMultiplier);
      const hits = enemies.getAliveInRadius(this.x, this.z, spec.radius);
      for (const e of hits) {
        this.applyDamageToEnemy(e, dmg, 'skill-hit', 1.25);
      }
      if (hits.length === 0) {
        this.vfx.spawnFloatingText(this.x, 2.1, this.z, 'Kılıç Çevirme!', 'skill-hit');
      }
      return;
    }

    if (skillId === 'dash') {
      let target =
        this.targetEnemy &&
        this.targetEnemy.alive &&
        Math.hypot(this.targetEnemy.x - this.x, this.targetEnemy.z - this.z) <= spec.maxDistance + 2
          ? this.targetEnemy
          : enemies.findClosestInRange(this.x, this.z, spec.maxDistance);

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

  performSpaceCleave(enemies) {
    this.attackTimer = PLAYER_CONFIG.attackCooldown;
    this.swingAnimTimer = 0.24;

    const hits = enemies.getAliveInRadius(this.x, this.z, PLAYER_CONFIG.cleaveRadius);
    if (hits.length > 0) {
      const primary = hits[0];
      this.yaw = Math.atan2(primary.x - this.x, primary.z - this.z);
      if (!this.targetEnemy || !this.targetEnemy.alive) {
        this.targetEnemy = primary;
      }
    }

    soundFX.playSwing();
    const slashColor = this.auraTimer > 0 ? 0x00f5ff : 0xeef6ff;
    this.vfx.spawnSlashArc(this.x, this.z, this.yaw, slashColor);

    const dmg = this.getAttackPower();
    const style = this.auraTimer > 0 ? 'aura-hit' : 'basic-hit';
    for (const enemy of hits) {
      this.applyDamageToEnemy(enemy, dmg, style, 0.85);
    }
  }

  performEmptySwing() {
    this.attackTimer = PLAYER_CONFIG.attackCooldown;
    this.swingAnimTimer = 0.22;
    soundFX.playSwing();
    const slashColor = this.auraTimer > 0 ? 0x00f5ff : 0xeef6ff;
    this.vfx.spawnSlashArc(this.x, this.z, this.yaw, slashColor);
  }

  performBasicAttack(enemy) {
    this.attackTimer = PLAYER_CONFIG.attackCooldown;
    this.swingAnimTimer = 0.24;

    const dx = enemy.x - this.x;
    const dz = enemy.z - this.z;
    this.yaw = Math.atan2(dx, dz);

    soundFX.playSwing();
    const slashColor = this.auraTimer > 0 ? 0x00f5ff : 0xeef6ff;
    this.vfx.spawnSlashArc(this.x, this.z, this.yaw, slashColor);

    const dmg = this.getAttackPower();
    this.applyDamageToEnemy(enemy, dmg, this.auraTimer > 0 ? 'aura-hit' : 'basic-hit', 0.8);
  }

  applyDamageToEnemy(enemy, amount, styleClass, knockbackStrength = 0.8) {
    if (!enemy || !enemy.alive) return;
    soundFX.playHit();
    enemy.takeDamage(amount, this);
    if (enemy.alive && enemy.type !== 'metin' && knockbackStrength > 0) {
      enemy.applyKnockback(this.x, this.z, knockbackStrength);
    }
    const labelY = enemy.type === 'metin' ? 2.8 : 2.15;
    this.vfx.spawnFloatingText(enemy.x, labelY, enemy.z, `-${amount}`, styleClass);
  }

  takeDamage(amount) {
    if (isInsideSafeZone(this.x, this.z)) return;
    const reduced = Math.max(1, amount - Math.floor(this.getDefense() * 0.45));
    this.hp = Math.max(0, this.hp - reduced);
    this.vfx.spawnFloatingText(this.x, 2.0, this.z, `-${reduced}`, 'player-hit');

    if (this.hp <= 0) {
      this.hp = this.getMaxHp();
      this.mp = PLAYER_CONFIG.maxMp;
      this.x = PLAYER_SPAWN.x;
      this.z = PLAYER_SPAWN.z;
      this.moveDest = null;
      this.targetEnemy = null;
      this.dashState = null;
      this.onToast('Canın tükendi! Güvenli Şehirde yeniden doğdun.');
      this.vfx.spawnShockwave(this.x, this.z, 0x55ff99, 2.4);
    }
  }

  resolvePosition(nx, nz, enemyObstacles) {
    let x = Math.max(MAP_BOUNDS.minX, Math.min(MAP_BOUNDS.maxX, nx));
    let z = Math.max(MAP_BOUNDS.minZ, Math.min(MAP_BOUNDS.maxZ, nz));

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

    const playerRadius = this.mounted ? 0.72 : 0.55;
    const allObstacles = [...this.world.obstacles, ...enemyObstacles];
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

    // Armor visual & +7/+8/+9 glow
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

    // Shield visual & +7/+8/+9 glow
    this.shieldGroup.visible = Boolean(shield);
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

    // Helmet visual & +7/+8/+9 glow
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

    // Weapon visual & +7/+8/+9 glow
    this.swordPivot.visible = Boolean(weapon);
    if (weapon) {
      const tpl = ITEM_TEMPLATES[weapon.templateId];
      const is2H = Boolean(tpl && tpl.twoHanded);
      const isMythic = Boolean(tpl && tpl.mythic);
      this.bladeGroup.scale.set(is2H ? 1.35 : isMythic ? 1.2 : 1, 1, is2H ? 1.48 : isMythic ? 1.25 : 1);
      this.mythicSwordDecor.visible = isMythic;

      if (this.auraTimer > 0) {
        this.bladeMat.color.setHex(0xb8fcff);
        this.bladeMat.emissive.setHex(0x00e5ff);
        this.bladeMat.emissiveIntensity = 2.1 + Math.sin(time * 10) * 0.25;
        this.swordLight.color.setHex(0x00e5ff);
        this.swordLight.intensity = 2.4;
      } else {
        const bladeHex = isMythic ? 0x99f6ff : tpl?.rare ? 0xffd8a8 : 0xd9e2ec;
        this.applyTierGlow(this.bladeMat, weapon.level, bladeHex, isMythic, time);
        if (weapon.level >= 9) {
          this.swordLight.color.setHex(isMythic ? 0x00f0ff : 0xffaa22);
          this.swordLight.intensity = 2.2;
        } else if (weapon.level === 8) {
          this.swordLight.color.setHex(0xff7722);
          this.swordLight.intensity = 1.4;
        } else if (weapon.level === 7) {
          this.swordLight.color.setHex(0x6b7cff);
          this.swordLight.intensity = 1.05;
        } else if (isMythic) {
          this.swordLight.color.setHex(0x3bc9db);
          this.swordLight.intensity = 0.9;
        } else {
          this.swordLight.intensity = 0;
        }
      }
    } else {
      this.swordLight.intensity = 0;
    }
  }

  update(dt, time, enemies, lootSystem, callbacks) {
    for (const k of Object.keys(this.cooldowns)) {
      if (this.cooldowns[k] > 0) this.cooldowns[k] = Math.max(0, this.cooldowns[k] - dt);
    }
    if (this.auraTimer > 0) this.auraTimer = Math.max(0, this.auraTimer - dt);
    if (this.attackTimer > 0) this.attackTimer = Math.max(0, this.attackTimer - dt);

    const maxHp = this.getMaxHp();
    const inTown = isInsideSafeZone(this.x, this.z);
    this.hp = Math.min(maxHp, this.hp + (inTown ? 18 : 3.5) * dt);
    this.mp = Math.min(PLAYER_CONFIG.maxMp, this.mp + (inTown ? 16 : 6.5) * dt);

    const enemyObs = enemies.getStaticObstacles();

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

    // Spacebar held -> AoE Cleave basic attack!
    if (this.keys.has('Space') && this.attackTimer <= 0) {
      this.useSkill('basic', enemies, true);
    }

    let moveX = 0;
    let moveZ = 0;
    const up = this.keys.has('KeyW') || this.keys.has('ArrowUp');
    const down = this.keys.has('KeyS') || this.keys.has('ArrowDown');
    const left = this.keys.has('KeyA') || this.keys.has('ArrowLeft');
    const right = this.keys.has('KeyD') || this.keys.has('ArrowRight');

    if (up) {
      moveX -= 1;
      moveZ -= 1;
    }
    if (down) {
      moveX += 1;
      moveZ += 1;
    }
    if (left) {
      moveX -= 1;
      moveZ += 1;
    }
    if (right) {
      moveX += 1;
      moveZ -= 1;
    }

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
            : this.world.blacksmith;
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
          if (this.attackTimer <= 0) {
            this.performBasicAttack(this.targetEnemy);
          }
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

    this.updateGearVisuals(time);
  }
}
