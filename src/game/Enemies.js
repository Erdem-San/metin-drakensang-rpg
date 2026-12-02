import {
  ENEMY_CONFIG,
  MAP_BOUNDS,
  METIN_SPAWNS,
  SAFE_ZONE,
  SKELETON_SPAWNS,
  isInsideSafeZone,
} from './constants.js';
import { MeshFactory } from './MeshFactory.js';

let enemyUid = 1;

class MetinStone {
  constructor(scene, spawn, manager) {
    this.uid = spawn.id;
    this.manager = manager;
    this.type = 'metin';
    this.name = ENEMY_CONFIG.metin.name;
    this.x = spawn.x;
    this.z = spawn.z;
    this.maxHp = ENEMY_CONFIG.metin.maxHp;
    this.hp = this.maxHp;
    this.alive = true;
    this.respawnTimer = 0;
    this.triggeredThresholds = new Set();

    const { root, core, rockMat, glowLight } = MeshFactory.createMetinStone();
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

    // Threshold skeleton spawns at 75%, 50%, 25%
    const ratio = this.hp / this.maxHp;
    for (const threshold of ENEMY_CONFIG.metin.thresholds) {
      if (ratio <= threshold && !this.triggeredThresholds.has(threshold) && this.hp > 0) {
        this.triggeredThresholds.add(threshold);
        this.manager.spawnMetinWave(this);
      }
    }

    if (this.hp <= 0) {
      this.die(this.manager);
    }
  }

  die(manager) {
    this.alive = false;
    this.respawnTimer = ENEMY_CONFIG.metin.respawnSeconds;
    this.mesh.visible = false;
    manager.vfx.spawnShockwave(this.x, this.z, 0xff2b4e, 3.6);
    manager.onToast('Metin Taşı kırıldı! Kılıç, Zırh/Ekipman ve Altın düştü!');
    manager.lootSystem.dropFromMetin(this.x, this.z);
  }

  respawn() {
    this.alive = true;
    this.hp = this.maxHp;
    this.triggeredThresholds.clear();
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
    this.glowLight.intensity = 2.0 + Math.sin(time * 4) * 0.4;
  }
}

class Skeleton {
  constructor(scene, x, z, isMinion = false, manager = null) {
    this.uid = `skel-${enemyUid++}`;
    this.manager = manager;
    this.type = 'skeleton';
    this.name = ENEMY_CONFIG.skeleton.name;
    this.spawnX = x;
    this.spawnZ = z;
    this.x = x;
    this.z = z;
    this.yaw = Math.random() * Math.PI * 2;
    this.isMinion = isMinion;

    this.maxHp = ENEMY_CONFIG.skeleton.maxHp;
    this.hp = this.maxHp;
    this.alive = true;
    this.respawnTimer = 0;
    this.attackTimer = 0;
    this.stunTimer = 0;
    this.swingAnim = 0;

    const { root, armPivot, stunGroup, boneMat } = MeshFactory.createSkeleton();
    this.mesh = root;
    this.armPivot = armPivot;
    this.stunGroup = stunGroup;
    this.boneMat = boneMat;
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

  takeDamage(amount) {
    if (!this.alive) return;
    this.hp = Math.max(0, this.hp - amount);
    if (this.hp <= 0) {
      this.die(this.manager);
    }
  }

  die(manager) {
    this.alive = false;
    this.stunTimer = 0;
    this.stunGroup.visible = false;
    this.mesh.visible = false;
    this.respawnTimer = ENEMY_CONFIG.skeleton.respawnSeconds;
    manager.lootSystem.dropFromSkeleton(this.x, this.z);
  }

  respawn() {
    this.alive = true;
    this.hp = this.maxHp;
    this.x = this.spawnX;
    this.z = this.spawnZ;
    this.stunTimer = 0;
    this.stunGroup.visible = false;
    this.mesh.position.set(this.x, 0, this.z);
    this.mesh.visible = true;
  }

  update(dt, player, manager) {
    if (!this.alive) {
      if (this.isMinion) return; // Metin-spawned minions stay dead once cleared
      this.respawnTimer -= dt;
      if (this.respawnTimer <= 0) {
        this.respawn();
      }
      return;
    }

    if (this.attackTimer > 0) this.attackTimer -= dt;

    if (this.stunTimer > 0) {
      this.stunTimer = Math.max(0, this.stunTimer - dt);
      this.stunGroup.rotation.y += dt * 6;
      if (this.stunTimer <= 0) {
        this.stunGroup.visible = false;
      }
      return;
    }

    const dxP = player.x - this.x;
    const dzP = player.z - this.z;
    const distToPlayer = Math.hypot(dxP, dzP);
    const playerSafe = isInsideSafeZone(player.x, player.z);
    const distFromSpawn = Math.hypot(this.x - this.spawnX, this.z - this.spawnZ);

    const shouldChase =
      !playerSafe &&
      distToPlayer <= ENEMY_CONFIG.skeleton.aggroRange &&
      distFromSpawn <= ENEMY_CONFIG.skeleton.leashRange;

    if (shouldChase) {
      if (distToPlayer <= ENEMY_CONFIG.skeleton.attackRange) {
        this.yaw = Math.atan2(dxP, dzP);
        if (this.attackTimer <= 0) {
          this.attackTimer = ENEMY_CONFIG.skeleton.attackCooldown;
          this.swingAnim = 0.25;
          player.takeDamage(ENEMY_CONFIG.skeleton.attack);
        }
      } else {
        const speed = ENEMY_CONFIG.skeleton.moveSpeed;
        let nx = this.x + (dxP / distToPlayer) * speed * dt;
        let nz = this.z + (dzP / distToPlayer) * speed * dt;

        // Hard boundary: Skeletons cannot enter Safe Town!
        if (nx <= SAFE_ZONE.maxX + 0.6 && nz >= SAFE_ZONE.minZ - 0.5 && nz <= SAFE_ZONE.maxZ + 0.5) {
          nx = SAFE_ZONE.maxX + 0.6;
        }
        nx = Math.max(MAP_BOUNDS.minX, Math.min(MAP_BOUNDS.maxX, nx));
        nz = Math.max(MAP_BOUNDS.minZ, Math.min(MAP_BOUNDS.maxZ, nz));

        this.x = nx;
        this.z = nz;
        this.yaw = Math.atan2(dxP, dzP);
      }
    } else {
      // Return to spawn point
      const dxS = this.spawnX - this.x;
      const dzS = this.spawnZ - this.z;
      const dS = Math.hypot(dxS, dzS);
      if (dS > 0.25) {
        const step = Math.min(dS, ENEMY_CONFIG.skeleton.moveSpeed * 0.85 * dt);
        this.x += (dxS / dS) * step;
        this.z += (dzS / dS) * step;
        this.yaw = Math.atan2(dxS, dzS);
      }
    }

    if (this.swingAnim > 0) {
      this.swingAnim = Math.max(0, this.swingAnim - dt);
      const t = 1 - this.swingAnim / 0.25;
      this.armPivot.rotation.x = Math.sin(t * Math.PI) * 1.1;
    } else {
      this.armPivot.rotation.x = 0;
    }

    this.mesh.position.set(this.x, 0, this.z);
    this.mesh.rotation.y = this.yaw;
  }
}

export class EnemyManager {
  constructor(scene, vfx, lootSystem, onToast) {
    this.scene = scene;
    this.vfx = vfx;
    this.lootSystem = lootSystem;
    this.onToast = onToast;

    this.metins = METIN_SPAWNS.map((s) => new MetinStone(scene, s, this));
    this.skeletons = SKELETON_SPAWNS.map((s) => new Skeleton(scene, s.x, s.z, false, this));
  }

  getAllEnemies() {
    return [...this.metins, ...this.skeletons];
  }

  getStaticObstacles() {
    return this.metins
      .filter((m) => m.alive)
      .map((m) => ({ x: m.x, z: m.z, radius: ENEMY_CONFIG.metin.radius }));
  }

  getAliveInRadius(x, z, radius) {
    return this.getAllEnemies().filter(
      (e) => e.alive && Math.hypot(e.x - x, e.z - z) <= radius + (e.type === 'metin' ? 0.9 : 0.4)
    );
  }

  findClosestInRange(x, z, maxRange) {
    let best = null;
    let bestDist = maxRange;
    for (const e of this.getAllEnemies()) {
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
    this.vfx.spawnShockwave(metin.x, metin.z, 0xff4567, 2.8);
    this.vfx.spawnFloatingText(metin.x, 3.1, metin.z, 'İskeletler Çağrıldı!', 'stun-hit');

    for (let i = 0; i < 2; i++) {
      const angle = Math.random() * Math.PI * 2;
      const sx = Math.max(SAFE_ZONE.maxX + 1.5, metin.x + Math.cos(angle) * 2.8);
      const sz = Math.max(MAP_BOUNDS.minZ + 1, Math.min(MAP_BOUNDS.maxZ - 1, metin.z + Math.sin(angle) * 2.8));
      const minion = new Skeleton(this.scene, sx, sz, true, this);
      this.skeletons.push(minion);
    }
  }

  update(dt, time, player) {
    for (const m of this.metins) {
      m.update(dt, time);
    }
    for (let i = this.skeletons.length - 1; i >= 0; i--) {
      const sk = this.skeletons[i];
      sk.update(dt, player, this);
      if (!sk.alive && sk.isMinion) {
        this.scene.remove(sk.mesh);
        this.skeletons.splice(i, 1);
      }
    }
  }
}
