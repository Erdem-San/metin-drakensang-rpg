import * as THREE from 'three';
import { ENEMY_CONFIG, ITEM_TEMPLATES, METIN_ARMOR_DROPS, PLAYER_CONFIG } from './constants.js';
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
  }

  spawnLoot(type, x, z, amount = 1, templateId = null) {
    const jitterX = x + (Math.random() - 0.5) * 1.6;
    const jitterZ = z + (Math.random() - 0.5) * 1.6;
    const mesh = MeshFactory.createLootMesh(type);
    mesh.position.set(jitterX, 0, jitterZ);
    this.scene.add(mesh);

    let labelText = '';
    if (templateId && ITEM_TEMPLATES[templateId]) {
      const tpl = ITEM_TEMPLATES[templateId];
      labelText = tpl.upgradeable ? `+0 ${tpl.name}` : tpl.name;
    } else if (type === 'sword') {
      labelText = '+0 Savaş Kılıcı';
    } else if (type === 'scroll') {
      labelText = 'Basma Kağıdı';
    } else {
      labelText = `${amount} Altın`;
    }

    const el = document.createElement('div');
    el.className = `loot-label ${type}`;
    el.textContent = labelText;

    const item = {
      uid: `loot-${lootUid++}`,
      type,
      templateId,
      amount,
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

  dropFromMetin(x, z) {
    // Drops +0 Savas Kilici, a random Armor/Gear piece, and Gold!
    this.spawnLoot('sword', x, z, 1, 'war_sword');
    const armorId = METIN_ARMOR_DROPS[Math.floor(Math.random() * METIN_ARMOR_DROPS.length)];
    this.spawnLoot('armor', x, z, 1, armorId);
    const gold = 25 + Math.floor(Math.random() * 21);
    this.spawnLoot('gold', x, z, gold);
  }

  dropFromSkeleton(x, z) {
    const gold = 10 + Math.floor(Math.random() * 13);
    this.spawnLoot('gold', x, z, gold);
    if (Math.random() <= ENEMY_CONFIG.skeleton.scrollDropChance) {
      this.spawnLoot('scroll', x, z, 1, 'upgrade_scroll');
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

  collectNearby(playerX, playerZ) {
    let picked = 0;
    for (const item of this.items) {
      if (item.collected) continue;
      const dist = Math.hypot(item.x - playerX, item.z - playerZ);
      if (dist <= PLAYER_CONFIG.pickupRange) {
        if (this.collectItem(item)) picked++;
      }
    }
    this.cleanup();
    return picked;
  }

  cleanup() {
    this.items = this.items.filter((i) => !i.collected);
  }

  update(dt, time) {
    this.cleanup();
    const w = window.innerWidth;
    const h = window.innerHeight;

    for (const item of this.items) {
      item.age += dt;
      item.mesh.rotation.y = time * 1.8;
      item.mesh.position.y = Math.sin(time * 3.5 + item.x) * 0.06;

      this.tmpVec.set(item.x, 0.85, item.z).project(this.camera);
      if (this.tmpVec.z >= 1) {
        item.el.style.display = 'none';
      } else {
        item.el.style.display = 'block';
        item.el.style.left = `${(this.tmpVec.x * 0.5 + 0.5) * w}px`;
        item.el.style.top = `${(-this.tmpVec.y * 0.5 + 0.5) * h}px`;
      }
    }
  }
}
