import * as THREE from 'three';
import {
  ENEMY_CONFIG,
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

    this.moveDest = null;
    this.targetEnemy = null;
    this.pendingBlacksmith = false;
    this.pendingLoot = null;

    this.attackTimer = 0;
    this.swingAnimTimer = 0;
    this.whirlAnimTimer = 0;

    // Skills state
    this.cooldowns = { aura: 0, whirl: 0, dash: 0 };
    this.auraTimer = 0;
    this.dashState = null; // { startX, startZ, endX, endZ, elapsed, duration, hitTarget }

    // Input keys
    this.keys = new Set();

    const { root, swordPivot, bladeMat, swordLight } = MeshFactory.createWarrior();
    this.mesh = root;
    this.swordPivot = swordPivot;
    this.bladeMat = bladeMat;
    this.swordLight = swordLight;
    this.mesh.position.set(this.x, 0, this.z);
    this.mesh.rotation.y = this.yaw;
    this.scene.add(this.mesh);

    this.updateSwordVisual(0);
  }

  getAttackPower() {
    const base = PLAYER_CONFIG.baseAttack + this.inventory.getEquippedBonus();
    return this.auraTimer > 0 ? Math.round(base * SKILLS.aura.damageMultiplier) : base;
  }

  getBaseAttackPower() {
    return PLAYER_CONFIG.baseAttack + this.inventory.getEquippedBonus();
  }

  setMoveDestination(x, z) {
    this.moveDest = { x, z };
    this.targetEnemy = null;
    this.pendingBlacksmith = false;
    this.pendingLoot = null;
    this.vfx.spawnClickMarker(x, z, 0x52f295);
  }

  setTargetEnemy(enemy) {
    this.targetEnemy = enemy;
    this.moveDest = null;
    this.pendingBlacksmith = false;
    this.pendingLoot = null;
    this.vfx.spawnClickMarker(enemy.x, enemy.z, 0xff5252);
  }

  interactBlacksmith() {
    this.pendingBlacksmith = true;
    this.targetEnemy = null;
    this.moveDest = null;
    this.pendingLoot = null;
    this.vfx.spawnClickMarker(this.world.blacksmith.x, this.world.blacksmith.z, 0x4ba3ff);
  }

  targetLoot(lootItem) {
    this.pendingLoot = lootItem;
    this.pendingBlacksmith = false;
    this.targetEnemy = null;
    this.moveDest = null;
  }

  useSkill(skillId, enemies) {
    if (skillId === 'basic') {
      if (this.targetEnemy && this.targetEnemy.alive) {
        const range =
          this.targetEnemy.type === 'metin'
            ? PLAYER_CONFIG.metinAttackRange
            : PLAYER_CONFIG.attackRange;
        const dist = Math.hypot(this.targetEnemy.x - this.x, this.targetEnemy.z - this.z);
        if (dist <= range && this.attackTimer <= 0) {
          this.performBasicAttack(this.targetEnemy);
        }
      } else {
        // Swing at closest enemy in melee range if any
        const closest = enemies.findClosestInRange(this.x, this.z, PLAYER_CONFIG.metinAttackRange);
        if (closest && this.attackTimer <= 0) {
          this.targetEnemy = closest;
          this.performBasicAttack(closest);
        }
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
        this.applyDamageToEnemy(e, dmg, 'skill-hit');
      }
      if (hits.length === 0) {
        this.vfx.spawnFloatingText(this.x, 2.1, this.z, 'Kılıç Çevirme!', 'skill-hit');
      }
      return;
    }

    if (skillId === 'dash') {
      // Pick targetEnemy if valid & reachable, else closest within maxDistance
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
    this.applyDamageToEnemy(enemy, dmg, this.auraTimer > 0 ? 'aura-hit' : 'basic-hit');
  }

  applyDamageToEnemy(enemy, amount, styleClass) {
    if (!enemy || !enemy.alive) return;
    soundFX.playHit();
    enemy.takeDamage(amount, this);
    const labelY = enemy.type === 'metin' ? 2.8 : 2.1;
    this.vfx.spawnFloatingText(enemy.x, labelY, enemy.z, `-${amount}`, styleClass);
  }

  takeDamage(amount) {
    if (isInsideSafeZone(this.x, this.z)) return;
    this.hp = Math.max(0, this.hp - amount);
    this.vfx.spawnFloatingText(this.x, 2.0, this.z, `-${amount}`, 'player-hit');

    if (this.hp <= 0) {
      // Respawn cleanly in Safe Town without losing gear
      this.hp = PLAYER_CONFIG.maxHp;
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

    // Safe Town perimeter walls (allow gate at x = -8.2, z in [-4.5, 4.5])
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

    const playerRadius = 0.55;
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

  updateSwordVisual(time) {
    const equipped = this.inventory.getEquippedSword();
    const level = equipped ? equipped.level : 0;

    if (this.auraTimer > 0) {
      this.bladeMat.color.setHex(0xb8fcff);
      this.bladeMat.emissive.setHex(0x00e5ff);
      this.bladeMat.emissiveIntensity = 2.1 + Math.sin(time * 10) * 0.25;
      this.swordLight.color.setHex(0x00e5ff);
      this.swordLight.intensity = 2.4;
      return;
    }

    this.bladeMat.color.setHex(0xd9e2ec);

    if (level >= 9) {
      this.bladeMat.emissive.setHex(0xff5500);
      this.bladeMat.emissiveIntensity = 1.85 + Math.sin(time * 7) * 0.35;
      this.swordLight.color.setHex(0xffaa22);
      this.swordLight.intensity = 2.2;
    } else if (level === 8) {
      this.bladeMat.emissive.setHex(0xff6a00);
      this.bladeMat.emissiveIntensity = 1.25;
      this.swordLight.color.setHex(0xff7722);
      this.swordLight.intensity = 1.4;
    } else if (level === 7) {
      this.bladeMat.emissive.setHex(0x5568ff);
      this.bladeMat.emissiveIntensity = 0.9;
      this.swordLight.color.setHex(0x6b7cff);
      this.swordLight.intensity = 1.05;
    } else if (level >= 4) {
      this.bladeMat.emissive.setHex(0x284b72);
      this.bladeMat.emissiveIntensity = 0.25;
      this.swordLight.intensity = 0;
    } else {
      this.bladeMat.emissive.setHex(0x000000);
      this.bladeMat.emissiveIntensity = 0;
      this.swordLight.intensity = 0;
    }
  }

  update(dt, time, enemies, lootSystem, callbacks) {
    // Cooldowns & Buffs
    for (const k of Object.keys(this.cooldowns)) {
      if (this.cooldowns[k] > 0) this.cooldowns[k] = Math.max(0, this.cooldowns[k] - dt);
    }
    if (this.auraTimer > 0) {
      this.auraTimer = Math.max(0, this.auraTimer - dt);
    }
    if (this.attackTimer > 0) {
      this.attackTimer = Math.max(0, this.attackTimer - dt);
    }

    // Passive HP/MP Regeneration
    const inTown = isInsideSafeZone(this.x, this.z);
    this.hp = Math.min(PLAYER_CONFIG.maxHp, this.hp + (inTown ? 18 : 3.5) * dt);
    this.mp = Math.min(PLAYER_CONFIG.maxMp, this.mp + (inTown ? 16 : 6.5) * dt);

    const enemyObs = enemies.getStaticObstacles();

    // Handle Hamle Dash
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
          this.applyDamageToEnemy(hit, dmg, 'stun-hit');
          if (hit.type === 'skeleton') {
            hit.stun(SKILLS.dash.stunDuration);
            this.vfx.spawnFloatingText(hit.x, 2.55, hit.z, 'SERSEMLEDİ!', 'stun-hit');
          }
          this.vfx.spawnShockwave(hit.x, hit.z, 0xffaa2b, 1.9);
        }
      }
      this.syncVisuals(dt, time);
      return;
    }

    // WASD Input Vector (aligned with 45-deg isometric camera at (+X, +Y, +Z))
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
      this.pendingBlacksmith = false;
      this.pendingLoot = null;
      const len = Math.hypot(moveX, moveZ);
      const vx = (moveX / len) * PLAYER_CONFIG.moveSpeed;
      const vz = (moveZ / len) * PLAYER_CONFIG.moveSpeed;
      const resolved = this.resolvePosition(this.x + vx * dt, this.z + vz * dt, enemyObs);
      this.x = resolved.x;
      this.z = resolved.z;
      this.yaw = Math.atan2(vx, vz);
    } else if (this.pendingBlacksmith) {
      const bs = this.world.blacksmith;
      const dx = bs.x - this.x;
      const dz = bs.z - this.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= PLAYER_CONFIG.interactRange) {
        this.pendingBlacksmith = false;
        this.yaw = Math.atan2(dx, dz);
        callbacks.onOpenBlacksmith();
      } else {
        this.stepToward(bs.x, bs.z, dt, enemyObs);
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
      if (Math.hypot(dx, dz) < 0.2) {
        this.moveDest = null;
      } else {
        this.stepToward(this.moveDest.x, this.moveDest.z, dt, enemyObs);
      }
    }

    // Even while moving with WASD, auto-attack if next to selected alive target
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
    const step = Math.min(dist, PLAYER_CONFIG.moveSpeed * dt);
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

    this.updateSwordVisual(time);
  }
}
