import * as THREE from 'three';
import {
  ITEM_TEMPLATES,
  PLAYER_CONFIG,
  TIERED_LOOT_POOLS,
} from './constants.js';
import { MeshFactory } from './MeshFactory.js';
import { soundFX } from './SoundFX.js';

let lootUid = 1;

export class LootSystem {
  constructor(scene, camera, overlayEl, inventory, vfx, onToast) {
    this.scene = scene;
    this.camera = camera;
    this.overlayEl = overlayEl;
    this.inventory = inventory;
    this.vfx = vfx;
    this.onToast = onToast;
    this.items = [];
    this.tmpVec = new THREE.Vector3();
    this.onItemClickRequest = null;
    this.autoLootEnabled = false;
  }

  setAutoLoot(enabled) {
    this.autoLootEnabled = enabled;
  }

  getPoolForLevel(level = 1) {
    if (level >= 55) return TIERED_LOOT_POOLS.endgame;
    if (level >= 35) return TIERED_LOOT_POOLS.high;
    if (level >= 18) return TIERED_LOOT_POOLS.mid;
    return TIERED_LOOT_POOLS.low;
  }

  pickRandom(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  spawnLoot(type, x, z, amount = 1, templateId = null, dungeonId = null) {
    const jitterX = x + (Math.random() - 0.5) * 1.8;
    const jitterZ = z + (Math.random() - 0.5) * 1.8;
    const tpl = templateId ? ITEM_TEMPLATES[templateId] : null;
    const visualType = tpl?.rare ? 'rare' : type;

    const mesh = MeshFactory.createLootMesh(visualType);
    mesh.position.set(jitterX, 0, jitterZ);
    this.scene.add(mesh);

    let labelText = '';
    if (tpl) {
      labelText = tpl.upgradeable ? `+0 ${tpl.name}` : tpl.name;
    } else if (type === 'sword') {
      labelText = '+0 Savaş Kılıcı';
    } else if (type === 'scroll') {
      labelText = 'Basma Kağıdı';
    } else {
      labelText = `${amount} Altın`;
    }

    const el = document.createElement('div');
    el.className = `loot-label ${visualType}`;
    el.textContent = labelText;

    const item = {
      uid: `loot-${lootUid++}`,
      type,
      templateId,
      amount,
      dungeonId,
      x: jitterX,
      z: jitterZ,
      mesh,
      el,
      labelText,
      collected: false,
      age: 0,
    };

    mesh.userData.lootRef = item;
    mesh.traverse((c) => {
      c.userData.lootRef = item;
    });

    el.addEventListener('click', (e) => {
      e.stopPropagation();
      if (this.onItemClickRequest) this.onItemClickRequest(item);
    });

    this.overlayEl.appendChild(el);
    this.items.push(item);
  }

  dropFromMetin(metin) {
    const spec = metin.tierSpec;
    const pool = this.getPoolForLevel(spec.level);
    const gold = spec.goldMin + Math.floor(Math.random() * (spec.goldMax - spec.goldMin + 1));
    this.spawnLoot('gold', metin.x, metin.z, gold, null, metin.dungeonId);

    // Level-scaled gear drop from Metin tier
    if (Math.random() <= spec.gearDropChance) {
      const dropId = this.pickRandom(pool.normal);
      const tpl = ITEM_TEMPLATES[dropId];
      this.spawnLoot(tpl?.slot === 'weapon' ? 'sword' : 'armor', metin.x, metin.z, 1, dropId, metin.dungeonId);
    }

    if (Math.random() <= spec.rareChance) {
      const rareId = this.pickRandom(pool.rare);
      this.spawnLoot('rare', metin.x, metin.z, 1, rareId, metin.dungeonId);
    }
    if (spec.level >= 15 && pool.mounts?.length && Math.random() <= 0.08) {
      const mountId = this.pickRandom(pool.mounts);
      this.spawnLoot('rare', metin.x, metin.z, 1, mountId, metin.dungeonId);
    }
    if (Math.random() <= spec.essenceChance) {
      this.spawnLoot('essence', metin.x, metin.z, 1, 'dark_essence', metin.dungeonId);
    }
  }

  dropFromMonster(monster) {
    const spec = monster.spec;
    const pool = this.getPoolForLevel(spec.level);
    const gold = spec.goldMin + Math.floor(Math.random() * (spec.goldMax - spec.goldMin + 1));
    this.spawnLoot('gold', monster.x, monster.z, gold, null, monster.dungeonId);

    if (Math.random() <= spec.scrollDropChance) {
      this.spawnLoot('scroll', monster.x, monster.z, 1, 'upgrade_scroll', monster.dungeonId);
    }
    // Level-appropriate normal gear drop from monsters
    if (!spec.isBoss && Math.random() <= 0.14) {
      const gearId = this.pickRandom(pool.normal);
      const tpl = ITEM_TEMPLATES[gearId];
      this.spawnLoot(tpl?.slot === 'weapon' ? 'sword' : 'armor', monster.x, monster.z, 1, gearId, monster.dungeonId);
    }
    if (Math.random() <= spec.rareChance) {
      const rareId = this.pickRandom(pool.rare);
      this.spawnLoot('rare', monster.x, monster.z, 1, rareId, monster.dungeonId);
    }
    // Wolf mobs can drop Wolf mount; higher mobs & bosses can drop Serpent / Mini Dragon mounts!
    if (monster.kind === 'wolf' && Math.random() <= 0.08) {
      this.spawnLoot('rare', monster.x, monster.z, 1, 'mount_wolf', monster.dungeonId);
    } else if (spec.isBoss && pool.mounts?.length && Math.random() <= (spec.isDungeonBoss ? 0.45 : 0.35)) {
      const mountId = this.pickRandom(pool.mounts);
      this.spawnLoot('rare', monster.x, monster.z, 1, mountId, monster.dungeonId);
    }
    if (spec.isDungeonBoss || spec.isBoss) {
      const dropId = this.pickRandom(pool.rare);
      this.spawnLoot('rare', monster.x, monster.z, 1, dropId, monster.dungeonId);
      if (spec.isDungeonBoss) {
        this.onToast(`${monster.name} yenildi! Efsanevi ganimet düştü!`);
      }
    }
    if (Math.random() <= spec.essenceChance) {
      this.spawnLoot('essence', monster.x, monster.z, 1, 'dark_essence', monster.dungeonId);
    }
  }

  collectItem(item) {
    if (!item || item.collected) return false;
    item.collected = true;
    this.scene.remove(item.mesh);
    item.el.remove();

    soundFX.playPickup();

    if (item.type === 'gold') {
      this.inventory.addGold(item.amount);
      this.vfx.spawnFloatingText(item.x, 1.4, item.z, `+${item.amount} Altın`, 'info-text');
    } else if (item.type === 'scroll') {
      this.inventory.addItem('upgrade_scroll', 0, item.amount);
      this.vfx.spawnFloatingText(item.x, 1.4, item.z, '+1 Basma Kağıdı', 'info-text');
      this.onToast('Envantere eklendi: Basma Kağıdı');
    } else {
      const tplId = item.templateId || 'war_sword';
      this.inventory.addItem(tplId, 0);
      this.vfx.spawnFloatingText(item.x, 1.4, item.z, item.labelText, 'info-text');
      this.onToast(`Envantere eklendi: ${item.labelText}`);
    }
    return true;
  }

  collectNearby(playerX, playerZ, maxRange = PLAYER_CONFIG.pickupRange, dungeonId = null) {
    let picked = 0;
    for (const item of this.items) {
      if (item.collected || item.dungeonId !== dungeonId) continue;
      const dist = Math.hypot(item.x - playerX, item.z - playerZ);
      if (dist <= maxRange) {
        if (this.collectItem(item)) picked++;
      }
    }
    this.cleanup();
    return picked;
  }

  cleanup() {
    this.items = this.items.filter((i) => !i.collected);
  }

  update(dt, time, player) {
    if (this.autoLootEnabled && player && !player.dead) {
      this.collectNearby(player.x, player.z, PLAYER_CONFIG.autoPickupRange, player.currentDungeonId);
    }
    this.cleanup();
    const w = window.innerWidth;
    const h = window.innerHeight;

    for (const item of this.items) {
      if (player && item.dungeonId !== player.currentDungeonId) {
        item.el.style.display = 'none';
        continue;
      }
      item.age += dt;
      item.mesh.rotation.y = time * 1.8;
      item.mesh.position.y = Math.sin(time * 3.5 + item.x) * 0.06;

      this.tmpVec.set(item.x, 0.85, item.z).project(this.camera);
      const px = (this.tmpVec.x * 0.5 + 0.5) * w;
      const py = (-this.tmpVec.y * 0.5 + 0.5) * h;
      if (this.tmpVec.z >= 1 || px < -40 || px > w + 40 || py < -20 || py > h + 20) {
        item.el.style.display = 'none';
      } else {
        item.el.style.display = 'block';
        item.el.style.left = `${px}px`;
        item.el.style.top = `${py}px`;
      }
    }
  }
}
