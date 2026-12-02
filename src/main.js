import * as THREE from 'three';
import {
  ARMOR_SHOP_STOCK,
  EQUIP_SLOTS,
  ITEM_SHOP_STOCK,
  ITEM_TEMPLATES,
  PLAYER_CONFIG,
  getItemDisplayName,
  getItemStats,
  getUpgradeSpec,
  isInsideSafeZone,
} from './game/constants.js';
import { World } from './game/World.js';
import { InventorySystem } from './game/InventorySystem.js';
import { VFXManager } from './game/VFXManager.js';
import { LootSystem } from './game/LootSystem.js';
import { EnemyManager } from './game/Enemies.js';
import { Player } from './game/Player.js';
import { Minimap } from './game/Minimap.js';
import { soundFX } from './game/SoundFX.js';

const canvas = document.getElementById('game-canvas');
const overlayEl = document.getElementById('world-overlay');

// Renderer
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

// Scene
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x13161f);
scene.fog = new THREE.Fog(0x13161f, 38, 72);

// Isometric 45-degree Camera
const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.5, 140);
let cameraZoom = 18;
const MIN_ZOOM = 9;
const MAX_ZOOM = 34;

// HUD Elements
const hpFill = document.getElementById('hp-fill');
const hpText = document.getElementById('hp-text');
const mpFill = document.getElementById('mp-fill');
const mpText = document.getElementById('mp-text');
const statAtk = document.getElementById('stat-atk');
const statDef = document.getElementById('stat-def');
const statGold = document.getElementById('stat-gold');
const statScrolls = document.getElementById('stat-scrolls');
const weaponLabel = document.getElementById('player-weapon-label');
const zoneBadge = document.getElementById('zone-badge');

const targetCard = document.getElementById('target-card');
const targetNameEl = document.getElementById('target-name');
const targetTagEl = document.getElementById('target-tag');
const targetHpFill = document.getElementById('target-hp-fill');
const targetHpText = document.getElementById('target-hp-text');

const buffBar = document.getElementById('buff-bar');
const toastContainer = document.getElementById('toast-container');

// Docked Windows
const invPanel = document.getElementById('inventory-panel');
const equipSlotsGrid = document.getElementById('equip-slots-grid');
const bagGrid = document.getElementById('bag-grid');
const invGold = document.getElementById('inv-gold');
const invScrolls = document.getElementById('inv-scrolls');
const invAtk = document.getElementById('inv-atk');
const invDef = document.getElementById('inv-def');

const bsPanel = document.getElementById('blacksmith-panel');
const bsGold = document.getElementById('bs-gold');
const bsScrolls = document.getElementById('bs-scrolls');
const bsItemList = document.getElementById('bs-item-list');
const bsPreview = document.getElementById('bs-preview');
const bsUpgradeBtn = document.getElementById('bs-upgrade-btn');
const bsResultBanner = document.getElementById('bs-result-banner');
const bsDropZone = document.getElementById('bs-drop-zone');

const shopPanel = document.getElementById('shop-panel');
const shopTitle = document.getElementById('shop-title');
const shopGold = document.getElementById('shop-gold');
const shopGrid = document.getElementById('shop-grid');
const shopSellZone = document.getElementById('shop-sell-zone');

let selectedUpgradeUid = null;
let currentShopType = null; // 'item_shop' | 'armor_shop'

function showToast(msg) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  toastContainer.appendChild(el);
  setTimeout(() => el.remove(), 2600);
}

// Core Systems
const world = new World(scene);
const vfx = new VFXManager(scene, camera, overlayEl);
const inventory = new InventorySystem(() => {
  renderInventoryUI();
  renderBlacksmithUI();
  renderShopUI();
});
const lootSystem = new LootSystem(scene, camera, overlayEl, inventory, vfx, showToast);
const enemies = new EnemyManager(scene, vfx, lootSystem, showToast);
const player = new Player(scene, world, inventory, vfx, showToast);
const minimap = new Minimap(document.getElementById('minimap-canvas'));

lootSystem.onItemClickRequest = (item) => {
  player.targetLoot(item);
};

// NPC floating labels
function createNpcLabel(text, extraClass = '') {
  const el = document.createElement('div');
  el.className = `npc-label ${extraClass}`;
  el.textContent = text;
  overlayEl.appendChild(el);
  return el;
}
const bsLabelEl = createNpcLabel('Demirci (Tıkla / E)');
const itemShopLabelEl = createNpcLabel('Item Satıcısı (Tıkla / E)', 'item-shop');
const armorShopLabelEl = createNpcLabel('Zırh Satıcısı (Tıkla / E)', 'armor-shop');

// Enemy overhead mini HP bars
const enemyHpBars = new Map();
function ensureEnemyHpBar(enemy) {
  let el = enemyHpBars.get(enemy.uid);
  if (!el) {
    el = document.createElement('div');
    el.className = `enemy-hp-float ${enemy.type}`;
    el.innerHTML = `<div class="mini-name"></div><div class="mini-track"><div class="mini-fill"></div></div>`;
    el.querySelector('.mini-name').textContent = enemy.name;
    overlayEl.appendChild(el);
    enemyHpBars.set(enemy.uid, el);
  }
  return el;
}

// Raycaster & Hold-to-Move Mouse Controls
const raycaster = new THREE.Raycaster();
const pointerNdc = new THREE.Vector2();
let isHoldingMove = false;
let lastPointerClient = { x: 0, y: 0 };

function updateGroundMoveFromClient(clientX, clientY, showMarker) {
  const rect = canvas.getBoundingClientRect();
  pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointerNdc, camera);
  const groundHits = raycaster.intersectObjects(world.groundMeshes, false);
  if (groundHits.length > 0) {
    const pt = groundHits[0].point;
    player.setMoveDestination(pt.x, pt.z, showMarker);
  }
}

canvas.addEventListener('mousedown', (event) => {
  if (event.button !== 0) return;
  soundFX.ensureCtx();
  lastPointerClient = { x: event.clientX, y: event.clientY };

  const rect = canvas.getBoundingClientRect();
  pointerNdc.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointerNdc.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointerNdc, camera);

  // 1. Check Enemies
  const enemyRoots = enemies.getAllEnemies().filter((e) => e.alive).map((e) => e.mesh);
  const enemyHits = raycaster.intersectObjects(enemyRoots, true);
  if (enemyHits.length > 0) {
    const enemy = enemyHits[0].object.userData.enemyRef;
    if (enemy && enemy.alive) {
      player.setTargetEnemy(enemy);
      player.useSkill('basic', enemies);
      return;
    }
  }

  // 2. Check NPCs (Demirci, Item Saticisi, Zirh Saticisi)
  const npcMeshes = [world.blacksmith.mesh, world.itemShop.mesh, world.armorShop.mesh];
  const npcHits = raycaster.intersectObjects(npcMeshes, true);
  if (npcHits.length > 0) {
    const type = npcHits[0].object.userData.interactType;
    if (type) {
      player.interactNpc(type);
      return;
    }
  }

  // 3. Check Loot Drops
  const lootRoots = lootSystem.items.filter((l) => !l.collected).map((l) => l.mesh);
  if (lootRoots.length > 0) {
    const lootHits = raycaster.intersectObjects(lootRoots, true);
    if (lootHits.length > 0) {
      const loot = lootHits[0].object.userData.lootRef;
      if (loot && !loot.collected) {
        player.targetLoot(loot);
        return;
      }
    }
  }

  // 4. Ground Click & Hold-to-Move
  isHoldingMove = true;
  updateGroundMoveFromClient(event.clientX, event.clientY, true);
});

window.addEventListener('mousemove', (event) => {
  lastPointerClient = { x: event.clientX, y: event.clientY };
  if (isHoldingMove) {
    updateGroundMoveFromClient(event.clientX, event.clientY, false);
  }
});

window.addEventListener('mouseup', (event) => {
  if (event.button === 0) {
    isHoldingMove = false;
  }
});

// Isometric Camera Zoom
canvas.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    cameraZoom = THREE.MathUtils.clamp(cameraZoom + e.deltaY * 0.015, MIN_ZOOM, MAX_ZOOM);
  },
  { passive: false }
);

// Keyboard Input
window.addEventListener('keydown', (e) => {
  if (e.code === 'Space') {
    e.preventDefault();
    soundFX.ensureCtx();
    player.keys.add('Space');
    player.useSkill('basic', enemies);
    return;
  }

  if (e.code === 'Escape') {
    invPanel.classList.add('hidden');
    bsPanel.classList.add('hidden');
    shopPanel.classList.add('hidden');
    return;
  }

  if (e.code === 'KeyI') {
    toggleInventoryPanel();
    return;
  }

  if (e.code === 'KeyH') {
    player.toggleMount();
    return;
  }

  player.keys.add(e.code);

  if (e.code === 'Digit1') {
    player.useSkill('aura', enemies);
  } else if (e.code === 'Digit2') {
    player.useSkill('whirl', enemies);
  } else if (e.code === 'Digit3') {
    player.useSkill('dash', enemies);
  } else if (e.code === 'KeyZ' || e.code === 'KeyE') {
    const picked = lootSystem.collectNearby(player.x, player.z);
    if (picked === 0 && e.code === 'KeyE') {
      const npcs = [
        { type: 'blacksmith', obj: world.blacksmith },
        { type: 'item_shop', obj: world.itemShop },
        { type: 'armor_shop', obj: world.armorShop },
      ];
      let nearest = null;
      let bestDist = PLAYER_CONFIG.interactRange + 0.8;
      for (const n of npcs) {
        const d = Math.hypot(n.obj.x - player.x, n.obj.z - player.z);
        if (d <= bestDist) {
          bestDist = d;
          nearest = n.type;
        }
      }
      if (nearest) openNpcPanel(nearest);
    }
  }
});

window.addEventListener('keyup', (e) => {
  player.keys.delete(e.code);
});

window.addEventListener('blur', () => {
  player.keys.clear();
  isHoldingMove = false;
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// HUD Buttons
document.querySelectorAll('.skill-slot[data-skill]').forEach((btn) => {
  btn.addEventListener('click', () => {
    soundFX.ensureCtx();
    player.useSkill(btn.dataset.skill, enemies);
  });
});

document.getElementById('btn-mount').addEventListener('click', () => player.toggleMount());
document.getElementById('slot-mount').addEventListener('click', () => player.toggleMount());
document.getElementById('btn-inventory').addEventListener('click', toggleInventoryPanel);

const btnSound = document.getElementById('btn-sound');
btnSound.addEventListener('click', () => {
  const on = soundFX.toggle();
  btnSound.textContent = on ? 'Ses: Açık' : 'Ses: Kapalı';
});

document.querySelectorAll('.close-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.getElementById(btn.dataset.close).classList.add('hidden');
  });
});

function toggleInventoryPanel() {
  const hidden = invPanel.classList.contains('hidden');
  if (hidden) {
    renderInventoryUI();
    invPanel.classList.remove('hidden');
  } else {
    invPanel.classList.add('hidden');
  }
}

function openNpcPanel(type) {
  // Always show Metin2 inventory beside NPC so user can drag & drop items directly!
  invPanel.classList.remove('hidden');
  renderInventoryUI();

  if (type === 'blacksmith') {
    shopPanel.classList.add('hidden');
    bsResultBanner.classList.add('hidden');
    const upg = inventory.getUpgradeableItems();
    if (!selectedUpgradeUid || !upg.some((u) => u.item.uid === selectedUpgradeUid)) {
      selectedUpgradeUid = upg[0]?.item.uid || null;
    }
    renderBlacksmithUI();
    bsPanel.classList.remove('hidden');
    return;
  }

  bsPanel.classList.add('hidden');
  currentShopType = type;
  renderShopUI();
  shopPanel.classList.remove('hidden');
}

// Drag Payload Helper
function parseDragData(e) {
  try {
    return JSON.parse(e.dataTransfer.getData('application/json'));
  } catch {
    return null;
  }
}

function renderInventoryUI() {
  const stats = inventory.getTotalStats();
  invGold.textContent = `${inventory.gold}`;
  invScrolls.textContent = `${inventory.getScrollCount()}`;
  invAtk.textContent = `${player.getAttackPower()}`;
  invDef.textContent = `${player.getDefense()}`;

  // Paperdoll Equipment Slots
  equipSlotsGrid.innerHTML = '';
  const wep = inventory.equipped.weapon;
  const is2H = wep && ITEM_TEMPLATES[wep.templateId]?.twoHanded;

  for (const slotDef of EQUIP_SLOTS) {
    const eqItem = inventory.equipped[slotDef.id];
    const slotEl = document.createElement('div');
    const locked2h = slotDef.id === 'shield' && is2H;
    slotEl.className = `equip-slot ${eqItem ? 'filled' : ''} ${locked2h ? 'locked-2h' : ''}`;

    if (eqItem) {
      const tpl = ITEM_TEMPLATES[eqItem.templateId];
      const st = getItemStats(eqItem);
      slotEl.draggable = true;
      slotEl.title = `${getItemDisplayName(eqItem)} (ATK +${st.atk}, DEF +${st.def}, HP +${st.hp}) - Çıkarmak için tıkla veya sürükle`;
      slotEl.innerHTML = `
        <span class="slot-lvl">${tpl.upgradeable ? `+${eqItem.level}` : ''}</span>
        <span class="slot-icon">${tpl.icon}</span>
        <span class="slot-label">${tpl.name}</span>
      `;
      slotEl.addEventListener('dragstart', (e) => {
        e.dataTransfer.setData(
          'application/json',
          JSON.stringify({ source: 'equipped', slotId: slotDef.id, uid: eqItem.uid })
        );
      });
      slotEl.addEventListener('click', () => {
        const res = inventory.unequipToBag(slotDef.id);
        if (!res.ok && res.reason) showToast(res.reason);
      });
    } else {
      slotEl.innerHTML = `
        <span class="slot-icon" style="opacity:0.4">${slotDef.icon}</span>
        <span class="slot-label">${locked2h ? 'Çift El' : slotDef.label}</span>
      `;
    }

    slotEl.addEventListener('dragover', (e) => {
      e.preventDefault();
      slotEl.classList.add('drag-over');
    });
    slotEl.addEventListener('dragleave', () => slotEl.classList.remove('drag-over'));
    slotEl.addEventListener('drop', (e) => {
      e.preventDefault();
      slotEl.classList.remove('drag-over');
      const data = parseDragData(e);
      if (data && data.source === 'bag') {
        const res = inventory.equipFromBag(data.bagIdx, slotDef.id);
        if (res.message) showToast(res.message);
        else if (!res.ok && res.reason) showToast(res.reason);
      }
    });

    equipSlotsGrid.appendChild(slotEl);
  }

  // 5x6 Bag Slots
  bagGrid.innerHTML = '';
  for (let i = 0; i < inventory.bagSize; i++) {
    const item = inventory.bag[i];
    const cell = document.createElement('div');
    let tierClass = '';
    if (item && ITEM_TEMPLATES[item.templateId]?.upgradeable) {
      if (item.level >= 9) tierClass = 'tier-9';
      else if (item.level === 8) tierClass = 'tier-8';
      else if (item.level >= 7) tierClass = 'tier-high';
    }
    cell.className = `bag-slot ${item ? 'occupied' : ''} ${tierClass}`;

    if (item) {
      const tpl = ITEM_TEMPLATES[item.templateId];
      const st = getItemStats(item);
      cell.draggable = true;
      cell.title = `${getItemDisplayName(item)}${
        tpl.upgradeable ? ` (ATK +${st.atk}, DEF +${st.def}, HP +${st.hp})` : ''
      }`;
      cell.innerHTML = `
        ${tpl.upgradeable ? `<span class="slot-lvl">+${item.level}</span>` : ''}
        <span class="slot-icon">${tpl.icon}</span>
        ${item.count > 1 ? `<span class="bag-count">${item.count}</span>` : ''}
      `;
      cell.addEventListener('dragstart', (e) => {
        e.dataTransfer.setData(
          'application/json',
          JSON.stringify({ source: 'bag', bagIdx: i, uid: item.uid })
        );
      });
      cell.addEventListener('click', () => {
        const res = inventory.useBagItem(i, player);
        if (res.message) showToast(res.message);
        else if (!res.ok && res.reason) showToast(res.reason);
      });
    }

    cell.addEventListener('dragover', (e) => {
      e.preventDefault();
      cell.classList.add('drag-over');
    });
    cell.addEventListener('dragleave', () => cell.classList.remove('drag-over'));
    cell.addEventListener('drop', (e) => {
      e.preventDefault();
      cell.classList.remove('drag-over');
      const data = parseDragData(e);
      if (!data) return;
      if (data.source === 'bag') {
        inventory.moveBagSlot(data.bagIdx, i);
      } else if (data.source === 'equipped') {
        inventory.unequipToBag(data.slotId, i);
      }
    });

    bagGrid.appendChild(cell);
  }
}

// Blacksmith Drag & Drop + Upgrade UI
bsDropZone.addEventListener('dragover', (e) => {
  e.preventDefault();
  bsDropZone.classList.add('drag-over');
});
bsDropZone.addEventListener('dragleave', () => bsDropZone.classList.remove('drag-over'));
bsDropZone.addEventListener('drop', (e) => {
  e.preventDefault();
  bsDropZone.classList.remove('drag-over');
  const data = parseDragData(e);
  if (!data || !data.uid) return;
  const found = inventory.findItemByUid(data.uid);
  if (!found || !ITEM_TEMPLATES[found.item.templateId]?.upgradeable) {
    showToast('Bu eşya Demirci tarafından yükseltilemez!');
    return;
  }
  selectedUpgradeUid = data.uid;
  bsResultBanner.classList.add('hidden');
  renderBlacksmithUI();
});

function renderBlacksmithUI() {
  bsGold.textContent = `${inventory.gold}`;
  bsScrolls.textContent = `${inventory.getScrollCount()}`;
  bsItemList.innerHTML = '';

  const upgItems = inventory.getUpgradeableItems();
  for (const entry of upgItems) {
    const it = entry.item;
    const tpl = ITEM_TEMPLATES[it.templateId];
    const row = document.createElement('button');
    row.type = 'button';
    row.className = `bs-sword-row ${it.uid === selectedUpgradeUid ? 'selected' : ''}`;
    row.innerHTML = `
      <span>${tpl.icon} ${getItemDisplayName(it)}${entry.equipped ? ' (Kuşanılı)' : ''}</span>
      <span>+${it.level}</span>
    `;
    row.addEventListener('click', () => {
      selectedUpgradeUid = it.uid;
      bsResultBanner.classList.add('hidden');
      renderBlacksmithUI();
    });
    bsItemList.appendChild(row);
  }

  const found = selectedUpgradeUid ? inventory.findItemByUid(selectedUpgradeUid) : null;
  const item = found?.item;
  if (!item || !ITEM_TEMPLATES[item.templateId]?.upgradeable) {
    bsPreview.innerHTML = '<p class="bs-empty">Envanterden eşya sürükle veya soldan seç.</p>';
    bsUpgradeBtn.disabled = true;
    return;
  }

  if (item.level >= 9) {
    bsPreview.innerHTML = `
      <div class="bs-stat-row"><span>Seçili Eşya:</span><strong>${getItemDisplayName(item)}</strong></div>
      <p class="bs-empty" style="color:#ffd54a;margin-top:8px;">Maksimum +9 seviyesine ulaştı!</p>
    `;
    bsUpgradeBtn.disabled = true;
    return;
  }

  const spec = getUpgradeSpec(item.level);
  const canAfford = inventory.getScrollCount() >= spec.scrollCost && inventory.gold >= spec.goldCost;

  bsPreview.innerHTML = `
    <div class="bs-stat-row">
      <span>Hedef Seviye:</span>
      <strong>${getItemDisplayName(item)} → +${spec.targetLevel}</strong>
    </div>
    <div class="bs-stat-row">
      <span>Başarı Oranı:</span>
      <strong style="color:${spec.successRate === 1 ? '#72f29c' : spec.successRate === 0.7 ? '#ffd257' : '#ff7b7b'}">%${Math.round(spec.successRate * 100)}</strong>
    </div>
    <div class="bs-stat-row">
      <span>Gereken Kağıt:</span>
      <strong class="scroll-text">1x Basma Kağıdı (Var: ${inventory.getScrollCount()})</strong>
    </div>
    <div class="bs-stat-row">
      <span>Gereken Altın:</span>
      <strong class="gold-text">${spec.goldCost} Altın</strong>
    </div>
  `;

  bsUpgradeBtn.disabled = !canAfford;
}

bsUpgradeBtn.addEventListener('click', () => {
  if (!selectedUpgradeUid) return;
  const res = inventory.upgradeItem(selectedUpgradeUid);
  if (!res.ok) {
    showToast(res.reason);
    return;
  }

  bsResultBanner.classList.remove('hidden', 'success', 'fail');
  if (res.success) {
    soundFX.playUpgradeSuccess();
    bsResultBanner.classList.add('success');
    bsResultBanner.textContent = `Başarılı! ${getItemDisplayName(res.item)} (+${res.newLevel}) oldu!`;
    if (res.newLevel >= 7) {
      showToast(`Harika! ${getItemDisplayName(res.item)} parlamaya başladı!`);
    }
  } else {
    soundFX.playUpgradeFail();
    bsResultBanner.classList.add('fail');
    bsResultBanner.textContent = `Başarısız! +${res.oldLevel} → +${res.newLevel} seviyesine düştü.`;
  }
  renderBlacksmithUI();
});

// Shop Drag-to-Sell & Buy UI
shopSellZone.addEventListener('dragover', (e) => {
  e.preventDefault();
  shopSellZone.classList.add('drag-over');
});
shopSellZone.addEventListener('dragleave', () => shopSellZone.classList.remove('drag-over'));
shopSellZone.addEventListener('drop', (e) => {
  e.preventDefault();
  shopSellZone.classList.remove('drag-over');
  const data = parseDragData(e);
  if (!data || !data.uid) return;
  const res = inventory.sellItem(data.uid);
  if (res.ok) {
    soundFX.playPickup();
    showToast(`${res.name} satıldı! (+${res.earned} Altın)`);
  }
});

function renderShopUI() {
  shopGold.textContent = `${inventory.gold}`;
  if (!currentShopType) return;

  const isArmor = currentShopType === 'armor_shop';
  shopTitle.textContent = isArmor ? 'Zırh Satıcısı' : 'Item Satıcısı';
  const stock = isArmor ? ARMOR_SHOP_STOCK : ITEM_SHOP_STOCK;

  shopGrid.innerHTML = '';
  for (const tplId of stock) {
    const tpl = ITEM_TEMPLATES[tplId];
    if (!tpl) continue;
    const statsParts = [];
    if (tpl.baseAtk) statsParts.push(`+${tpl.baseAtk} ATK`);
    if (tpl.baseDef) statsParts.push(`+${tpl.baseDef} DEF`);
    if (tpl.baseHp) statsParts.push(`+${tpl.baseHp} HP`);
    if (tpl.baseSpeed) statsParts.push(`+${tpl.baseSpeed} Hız`);
    if (tpl.healHp) statsParts.push(`+${tpl.healHp} Can`);
    if (tpl.healMp) statsParts.push(`+${tpl.healMp} Mana`);
    if (tpl.twoHanded) statsParts.push('Çift El');

    const card = document.createElement('div');
    card.className = 'shop-card';
    card.innerHTML = `
      <div class="shop-card-top"><span>${tpl.icon}</span><span>${tpl.upgradeable ? `+0 ${tpl.name}` : tpl.name}</span></div>
      <div class="shop-card-stats">${statsParts.join(' · ') || 'Yükseltme Malzemesi'}</div>
      <button class="shop-buy-btn" type="button">Satın Al (${tpl.buyPrice} Altın)</button>
    `;
    card.querySelector('.shop-buy-btn').addEventListener('click', () => {
      const res = inventory.buyItem(tplId);
      if (res.ok) {
        soundFX.playPickup();
        showToast(`${res.name} satın alındı! (-${res.cost} Altın)`);
      } else {
        showToast(res.reason);
      }
    });
    shopGrid.appendChild(card);
  }
}

// HUD Synchronization
const projVec = new THREE.Vector3();

function projectNpcLabel(el, npcObj) {
  const w = window.innerWidth;
  const h = window.innerHeight;
  projVec.set(npcObj.x, 2.35, npcObj.z).project(camera);
  if (projVec.z < 1) {
    el.style.display = 'block';
    el.style.left = `${(projVec.x * 0.5 + 0.5) * w}px`;
    el.style.top = `${(-projVec.y * 0.5 + 0.5) * h}px`;
  } else {
    el.style.display = 'none';
  }
}

function updateHUD() {
  const eq = inventory.getEquippedWeapon();
  weaponLabel.textContent = eq ? getItemDisplayName(eq) : 'Silahsız';

  const maxHp = player.getMaxHp();
  hpFill.style.width = `${(player.hp / maxHp) * 100}%`;
  hpText.textContent = `${Math.ceil(player.hp)} / ${maxHp}`;

  mpFill.style.width = `${(player.mp / PLAYER_CONFIG.maxMp) * 100}%`;
  mpText.textContent = `${Math.floor(player.mp)} / ${PLAYER_CONFIG.maxMp}`;

  statAtk.textContent = `${player.getAttackPower()}`;
  statDef.textContent = `${player.getDefense()}`;
  statGold.textContent = `${inventory.gold}`;
  statScrolls.textContent = `${inventory.getScrollCount()}`;

  const inSafe = isInsideSafeZone(player.x, player.z);
  zoneBadge.textContent = inSafe ? 'Güvenli Şehir' : 'Farm Alanı (Tehlikeli)';
  zoneBadge.className = `zone-badge ${inSafe ? 'safe' : 'farm'}`;

  document.getElementById('slot-mount').classList.toggle('active-buff', player.mounted);

  if (player.targetEnemy && player.targetEnemy.alive) {
    const t = player.targetEnemy;
    targetCard.classList.remove('hidden');
    targetNameEl.textContent = t.name;
    targetTagEl.textContent = t.type === 'metin' ? 'Metin Taşı' : t.stunTimer > 0 ? 'SERSEMLEMİŞ' : 'Canavar';
    targetHpFill.style.width = `${(t.hp / t.maxHp) * 100}%`;
    targetHpText.textContent = `${Math.ceil(t.hp)} / ${t.maxHp}`;
  } else {
    targetCard.classList.add('hidden');
  }

  document.querySelectorAll('.skill-slot[data-skill]').forEach((slot) => {
    const id = slot.dataset.skill;
    const cdEl = slot.querySelector('.skill-cd');
    if (id === 'aura') slot.classList.toggle('active-buff', player.auraTimer > 0);
    const cd = player.cooldowns[id] || 0;
    if (cd > 0) {
      cdEl.classList.remove('hidden');
      cdEl.textContent = cd >= 1 ? `${Math.ceil(cd)}` : cd.toFixed(1);
    } else {
      cdEl.classList.add('hidden');
    }
  });

  const buffs = [];
  if (player.auraTimer > 0) {
    buffs.push(`<div class="buff-pill">💠 Hava Kılıcı (+%40 ATK): ${player.auraTimer.toFixed(1)}s</div>`);
  }
  if (player.mounted) {
    buffs.push(`<div class="buff-pill">🐎 At Üstünde (+%48 Hız, +%12 ATK)</div>`);
  }
  buffBar.innerHTML = buffs.join('');

  projectNpcLabel(bsLabelEl, world.blacksmith);
  projectNpcLabel(itemShopLabelEl, world.itemShop);
  projectNpcLabel(armorShopLabelEl, world.armorShop);

  const w = window.innerWidth;
  const h = window.innerHeight;
  const activeUids = new Set();
  for (const e of enemies.getAllEnemies()) {
    if (!e.alive) continue;
    activeUids.add(e.uid);
    const bar = ensureEnemyHpBar(e);
    const height = e.type === 'metin' ? 3.2 : 2.15;
    projVec.set(e.x, height, e.z).project(camera);
    const px = (projVec.x * 0.5 + 0.5) * w;
    const py = (-projVec.y * 0.5 + 0.5) * h;
    if (projVec.z >= 1 || px < -40 || px > w + 40 || py < -20 || py > h + 20) {
      bar.style.display = 'none';
    } else {
      bar.style.display = 'block';
      bar.style.left = `${px}px`;
      bar.style.top = `${py}px`;
      bar.querySelector('.mini-fill').style.width = `${(e.hp / e.maxHp) * 100}%`;
    }
  }
  for (const [uid, el] of enemyHpBars.entries()) {
    if (!activeUids.has(uid)) {
      el.remove();
      enemyHpBars.delete(uid);
    }
  }
}

renderInventoryUI();
showToast('Yeni özellikler hazır! Space: Düz Vuruş, H: At, Sol Tık Basılı Tut: Yürü');

// Main Loop
let lastTime = performance.now();
let currentZoom = cameraZoom;

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  const time = now / 1000;

  if (isHoldingMove) {
    updateGroundMoveFromClient(lastPointerClient.x, lastPointerClient.y, false);
  }

  world.update(time);
  player.update(dt, time, enemies, lootSystem, {
    onOpenNpc: openNpcPanel,
  });
  enemies.update(dt, time, player);
  lootSystem.update(dt, time);
  vfx.update(dt);

  currentZoom = THREE.MathUtils.lerp(currentZoom, cameraZoom, 0.14);
  camera.position.set(player.x + currentZoom * 0.55, currentZoom * 0.78, player.z + currentZoom * 0.55);
  camera.lookAt(player.x, 0.8, player.z);

  renderer.render(scene, camera);
  updateHUD();
  minimap.render(player, world, enemies);
}

requestAnimationFrame(animate);
