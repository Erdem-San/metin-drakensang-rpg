import {
  DUNGEONS,
  MAP_BOUNDS,
  METIN_SPAWNS,
  METIN_TIERS,
  MONSTER_SPAWNS,
  MONSTER_TYPES,
  SAFE_ZONE,
  isInsideSafeZone,
} from './constants.js';
import { MeshFactory } from './MeshFactory.js';

let enemyUid = 1;

class MetinStone {
  constructor(scene, spawn, manager) {
    this.uid = spawn.id;
    this.manager = manager;
    this.type = 'metin';
    this.dungeonId = spawn.dungeonId || null;
    this.tier = spawn.tier || 'metin_1';
    this.tierSpec = METIN_TIERS[this.tier];
    this.name = this.tierSpec.name;
    this.x = spawn.x;
    this.z = spawn.z;
    this.maxHp = this.tierSpec.maxHp;
    this.hp = this.maxHp;
    this.alive = true;
    this.respawnTimer = 0;
    this.hitShakeTimer = 0;
    this.triggeredThresholds = new Set();

    const { root, core, rockMat, glowLight } = MeshFactory.createMetinStone(this.tierSpec);
    this.mesh = root;
    this.core = core;
    this.rockMat = rockMat;
    this.glowLight = glowLight;
    this.mesh.position.set(this.x, 0, this.z);
    this.tagMesh(this.mesh);
    scene.add(this.mesh);
  }

  tagMesh(obj) {
    obj.userData.enemyRef = this;
    obj.traverse((child) => {
      child.userData.enemyRef = this;
    });
  }

  takeDamage(amount) {
    if (!this.alive) return;
    this.hp = Math.max(0, this.hp - amount);
    this.hitShakeTimer = 0.22;

    const ratio = this.hp / this.maxHp;
    for (const threshold of this.tierSpec.thresholds) {
      if (ratio <= threshold && !this.triggeredThresholds.has(threshold) && this.hp > 0) {
        this.triggeredThresholds.add(threshold);
        this.manager.spawnMetinWave(this);
      }
    }

    if (this.hp <= 0) {
      this.die();
    }
  }

  die() {
    this.alive = false;
    this.hitShakeTimer = 0;
    this.respawnTimer = this.tierSpec.respawnSeconds;
    this.mesh.visible = false;
    this.manager.vfx.spawnShockwave(this.x, this.z, this.tierSpec.emissiveColor, 3.8);
    this.manager.onToast(`${this.name} kırıldı!`);
    this.manager.lootSystem.dropFromMetin(this);
    if (this.manager.onKillCallback) {
      this.manager.onKillCallback('metin', this.tier, this.tierSpec.xp);
    }
  }

  respawn() {
    this.alive = true;
    this.hp = this.maxHp;
    this.triggeredThresholds.clear();
    this.mesh.position.set(this.x, 0, this.z);
    this.mesh.visible = true;
  }

  update(dt, time) {
    if (!this.alive) {
      this.respawnTimer -= dt;
      if (this.respawnTimer <= 0) {
        this.respawn();
      }
      return;
    }

    this.core.rotation.y += dt * 0.45;
    if (this.hitShakeTimer > 0) {
      this.hitShakeTimer = Math.max(0, this.hitShakeTimer - dt);
      const mag = (this.hitShakeTimer / 0.22) * 0.14;
      this.mesh.position.set(
        this.x + (Math.random() - 0.5) * mag * 2,
        0,
        this.z + (Math.random() - 0.5) * mag * 2
      );
      this.rockMat.emissiveIntensity = 1.8;
      this.glowLight.intensity = 3.8;
    } else {
      this.mesh.position.set(this.x, 0, this.z);
      this.rockMat.emissiveIntensity = 0.72;
      this.glowLight.intensity = 2.2 + Math.sin(time * 4) * 0.4;
    }
  }
}

class Monster {
  constructor(scene, kind, x, z, isMinion = false, manager = null, dungeonId = null) {
    this.uid = `mob-${enemyUid++}`;
    this.manager = manager;
    this.type = 'monster';
    this.dungeonId = dungeonId;
    this.kind = kind;
    this.spec = MONSTER_TYPES[kind];
    this.name = this.spec.name;
    this.spawnX = x;
    this.spawnZ = z;
    this.x = x;
    this.z = z;
    this.yaw = Math.random() * Math.PI * 2;
    this.isMinion = isMinion;

    this.maxHp = this.spec.maxHp;
    this.hp = this.maxHp;
    this.alive = true;
    this.respawnTimer = 0;
    this.attackTimer = 0;
    this.stunTimer = 0;
    this.swingAnim = 0;

    this.kbVx = 0;
    this.kbVz = 0;
    this.kbTimer = 0;
    this.summonTimer = 5.5;

    const { root, gltfInst, stunGroup } = MeshFactory.createMonster(kind, this.spec.scale);
    this.mesh = root;
    this.gltfInst = gltfInst;
    this.stunGroup = stunGroup;
    this.mesh.position.set(this.x, 0, this.z);
    this.tagMesh(this.mesh);
    scene.add(this.mesh);
  }

  tagMesh(obj) {
    obj.userData.enemyRef = this;
    obj.traverse((child) => {
      child.userData.enemyRef = this;
    });
  }

  stun(seconds) {
    this.stunTimer = Math.max(this.stunTimer, seconds);
    this.stunGroup.visible = true;
  }

  applyKnockback(fromX, fromZ, strength = 0.85) {
    const dx = this.x - fromX;
    const dz = this.z - fromZ;
    const dist = Math.hypot(dx, dz) || 1;
    const scaleFactor = this.spec.isBoss ? 0.32 : 1.0;
    this.kbVx = (dx / dist) * strength * 7.5 * scaleFactor;
    this.kbVz = (dz / dist) * strength * 7.5 * scaleFactor;
    this.kbTimer = 0.14;
  }

  takeDamage(amount) {
    if (!this.alive) return;
    this.hp = Math.max(0, this.hp - amount);
    if (this.hp <= 0) {
      this.die();
    }
  }

  die() {
    this.alive = false;
    this.stunTimer = 0;
    this.kbTimer = 0;
    this.stunGroup.visible = false;
    this.mesh.visible = false;
    this.respawnTimer = this.spec.respawnSeconds;
    this.manager.lootSystem.dropFromMonster(this);
    if (this.manager.onKillCallback) {
      this.manager.onKillCallback(this.kind, null, this.spec.xp);
    }
  }

  respawn() {
    this.alive = true;
    this.hp = this.maxHp;
    this.x = this.spawnX;
    this.z = this.spawnZ;
    this.stunTimer = 0;
    this.kbTimer = 0;
    this.stunGroup.visible = false;
    this.mesh.position.set(this.x, 0, this.z);
    this.mesh.visible = true;
  }

  clampSafeAndBounds(nx, nz) {
    const b = this.dungeonId ? DUNGEONS[this.dungeonId].bounds : MAP_BOUNDS;
    let x = nx;
    let z = nz;
    if (!this.dungeonId && x <= SAFE_ZONE.maxX + 0.6 && z >= SAFE_ZONE.minZ - 0.5 && z <= SAFE_ZONE.maxZ + 0.5) {
      x = SAFE_ZONE.maxX + 0.6;
    }
    x = Math.max(b.minX + 1, Math.min(b.maxX - 1, x));
    z = Math.max(b.minZ + 1, Math.min(b.maxZ - 1, z));
    return { x, z };
  }

  update(dt, player) {
    if (!this.alive) {
      if (this.isMinion) return;
      this.respawnTimer -= dt;
      if (this.respawnTimer <= 0) {
        this.respawn();
      }
      return;
    }

    // Strict isolation: only update/aggro if player is in the same instance (Open World vs specific Dungeon)
    if (player.currentDungeonId !== this.dungeonId) {
      return;
    }

    if (this.attackTimer > 0) this.attackTimer -= dt;

    if (this.kbTimer > 0) {
      this.kbTimer = Math.max(0, this.kbTimer - dt);
      const next = this.clampSafeAndBounds(this.x + this.kbVx * dt, this.z + this.kbVz * dt);
      this.x = next.x;
      this.z = next.z;
      this.kbVx *= 0.85;
      this.kbVz *= 0.85;
    }

    if (this.stunTimer > 0) {
      this.stunTimer = Math.max(0, this.stunTimer - dt);
      this.stunGroup.rotation.y += dt * 6;
      if (this.stunTimer <= 0) {
        this.stunGroup.visible = false;
      }
      this.mesh.position.set(this.x, 0, this.z);
      return;
    }

    const dxP = player.x - this.x;
    const dzP = player.z - this.z;
    const distToPlayer = Math.hypot(dxP, dzP);
    const playerSafe = !player.inDungeon && isInsideSafeZone(player.x, player.z);
    const distFromSpawn = Math.hypot(this.x - this.spawnX, this.z - this.spawnZ);

    const shouldChase =
      !player.dead &&
      (player.inDungeon || !playerSafe) &&
      distToPlayer <= this.spec.aggroRange &&
      distFromSpawn <= this.spec.leashRange;

    if (this.spec.isFinalBoss && shouldChase) {
      this.summonTimer -= dt;
      if (this.summonTimer <= 0) {
        this.summonTimer = 7.0;
        this.manager.spawnBossMinions(this);
      }
    }

    let isMoving = false;
    if (shouldChase) {
      if (distToPlayer <= this.spec.attackRange) {
        this.yaw = Math.atan2(dxP, dzP);
        if (this.attackTimer <= 0) {
          this.attackTimer = this.spec.attackCooldown;
          this.swingAnim = 0.25;
          player.takeDamage(this.spec.attack, this.spec.level, Boolean(this.spec.isBoss));
        }
      } else {
        isMoving = true;
        const speed = this.spec.moveSpeed;
        const next = this.clampSafeAndBounds(
          this.x + (dxP / distToPlayer) * speed * dt,
          this.z + (dzP / distToPlayer) * speed * dt
        );
        this.x = next.x;
        this.z = next.z;
        this.yaw = Math.atan2(dxP, dzP);
      }
    } else {
      const dxS = this.spawnX - this.x;
      const dzS = this.spawnZ - this.z;
      const dS = Math.hypot(dxS, dzS);
      if (dS > 0.25) {
        isMoving = true;
        const step = Math.min(dS, this.spec.moveSpeed * 0.85 * dt);
        this.x += (dxS / dS) * step;
        this.z += (dzS / dS) * step;
        this.yaw = Math.atan2(dxS, dzS);
      }
    }

    if (this.swingAnim > 0) {
      this.swingAnim = Math.max(0, this.swingAnim - dt);
    }

    if (this.gltfInst) {
      if (this.swingAnim > 0) this.gltfInst.playAnim('attack');
      else if (isMoving) this.gltfInst.playAnim('walk');
      else this.gltfInst.playAnim('idle');
      this.gltfInst.mixer.update(dt);
    }

    this.mesh.position.set(this.x, 0, this.z);
    this.mesh.rotation.y = this.yaw;
  }
}

export class EnemyManager {
  constructor(scene, vfx, lootSystem, onToast, onKillCallback = null) {
    this.scene = scene;
    this.vfx = vfx;
    this.lootSystem = lootSystem;
    this.onToast = onToast;
    this.onKillCallback = onKillCallback;

    this.metins = METIN_SPAWNS.map((s) => new MetinStone(scene, s, this));
    this.monsters = MONSTER_SPAWNS.map(
      (s) => new Monster(scene, s.kind, s.x, s.z, false, this, s.dungeonId || null)
    );
  }

  getAllEnemies(dungeonId = undefined) {
    const all = [...this.metins, ...this.monsters];
    if (dungeonId === undefined) return all;
    return all.filter((e) => e.dungeonId === dungeonId);
  }

  getStaticObstacles(dungeonId = null) {
    return this.metins
      .filter((m) => m.alive && m.dungeonId === dungeonId)
      .map((m) => ({ x: m.x, z: m.z, radius: m.tierSpec.radius }));
  }

  getAliveInRadius(x, z, radius, dungeonId = null) {
    return this.getAllEnemies(dungeonId).filter(
      (e) =>
        e.alive &&
        Math.hypot(e.x - x, e.z - z) <=
          radius + (e.type === 'metin' ? e.tierSpec.radius * 0.7 : e.spec.radius * 0.5)
    );
  }

  findClosestInRange(x, z, maxRange, dungeonId = null) {
    let best = null;
    let bestDist = maxRange;
    for (const e of this.getAllEnemies(dungeonId)) {
      if (!e.alive) continue;
      const d = Math.hypot(e.x - x, e.z - z);
      if (d <= bestDist) {
        bestDist = d;
        best = e;
      }
    }
    return best;
  }

  spawnMetinWave(metin) {
    this.vfx.spawnShockwave(metin.x, metin.z, metin.tierSpec.emissiveColor, 2.8);
    this.vfx.spawnFloatingText(metin.x, 3.1, metin.z, 'Muhafızlar Çağrıldı!', 'stun-hit');

    const kind = metin.tierSpec.spawnKind || 'skeleton';
    for (let i = 0; i < 2; i++) {
      const angle = Math.random() * Math.PI * 2;
      const sx = metin.dungeonId
        ? metin.x + Math.cos(angle) * 2.5
        : Math.max(SAFE_ZONE.maxX + 1.5, metin.x + Math.cos(angle) * 2.8);
      const sz = metin.z + Math.sin(angle) * 2.5;
      const minion = new Monster(this.scene, kind, sx, sz, true, this, metin.dungeonId);
      this.monsters.push(minion);
    }
  }

  spawnBossMinions(boss) {
    this.vfx.spawnShockwave(boss.x, boss.z, 0xff0055, 3.2);
    this.vfx.spawnFloatingText(boss.x, 4.0, boss.z, 'Zindan Muhafızları Çağrıldı!', 'stun-hit');
    for (let i = 0; i < 2; i++) {
      const a = Math.random() * Math.PI * 2;
      const sx = boss.x + Math.cos(a) * 2.6;
      const sz = boss.z + Math.sin(a) * 2.6;
      const minion = new Monster(this.scene, 'skeleton', sx, sz, true, this, boss.dungeonId);
      this.monsters.push(minion);
    }
  }

  update(dt, time, player) {
    for (const m of this.metins) {
      m.update(dt, time);
    }
    for (let i = this.monsters.length - 1; i >= 0; i--) {
      const mob = this.monsters[i];
      mob.update(dt, player);
      if (!mob.alive && mob.isMinion) {
        this.scene.remove(mob.mesh);
        this.monsters.splice(i, 1);
      }
    }
  }
}
