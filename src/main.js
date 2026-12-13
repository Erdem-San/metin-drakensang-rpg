import * as THREE from 'three';
import {
  ARMOR_SHOP_STOCK,
  DEFAULT_QUICKBAR_ORDER,
  DUNGEONS,
  EQUIP_SLOTS,
  EVOLUTION_COST,
  ITEM_SHOP_STOCK,
  ITEM_TEMPLATES,
  PLAYER_CONFIG,
  SKILLS,
  getItemDisplayName,
  getItemStats,
  getUpgradeSpec,
  getXpForNextLevel,
  isInsideSafeZone,
} from './game/constants.js';
import { World } from './game/World.js';
import { InventorySystem } from './game/InventorySystem.js';
import { VFXManager } from './game/VFXManager.js';
import { LootSystem } from './game/LootSystem.js';
import { EnemyManager } from './game/Enemies.js';
import { Player } from './game/Player.js';
import { Minimap } from './game/Minimap.js';
import { QuestSystem } from './game/QuestSystem.js';
import { SaveSystem } from './game/SaveSystem.js';
import { MeshFactory } from './game/MeshFactory.js';
import { modelLoader } from './game/ModelLoader.js';
import { soundFX } from './game/SoundFX.js';

// Preload all CC0 KayKit .glb 3D character models before building world & entities
await modelLoader.preloadAll();

const canvas = document.getElementById('game-canvas');
const overlayEl = document.getElementById('world-overlay');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x13161f);
scene.fog = new THREE.Fog(0x13161f, 42, 92);

const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.5, 180);
let cameraZoom = 18;
const MIN_ZOOM = 9;
const MAX_ZOOM = 36;

// Secondary 3D Renderer for Knight Online Style Character Preview inside Inventory
const previewCanvas = document.getElementById('char-preview-canvas');
const previewRenderer = new THREE.WebGLRenderer({ canvas: previewCanvas, antialias: true, alpha: true });
previewRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
previewRenderer.setSize(128, 176);
const previewScene = new THREE.Scene();
previewScene.add(new THREE.HemisphereLight(0xdce8ff, 0x302820, 1.1));
const previewKeyLight = new THREE.DirectionalLight(0xfff0d6, 1.4);
previewKeyLight.position.set(2, 4, 3);
previewScene.add(previewKeyLight);
const previewCam = new THREE.PerspectiveCamera(32, 128 / 176, 0.2, 20);
previewCam.position.set(0, 1.25, 3.6);
previewCam.lookAt(0, 1.0, 0);
const previewWarrior = MeshFactory.createWarrior();
previewScene.add(previewWarrior.root);

// HUD Elements
const levelBadge = document.getElementById('player-level-badge');
const previewLvlTag = document.getElementById('preview-lvl-tag');
const hpFill = document.getElementById('hp-fill');
const hpText = document.getElementById('hp-text');
const mpFill = document.getElementById('mp-fill');
const mpText = document.getElementById('mp-text');
const xpFill = document.getElementById('xp-fill');
const xpText = document.getElementById('xp-text');
const statAtk = document.getElementById('stat-atk');
const statDef = document.getElementById('stat-def');
const statGold = document.getElementById('stat-gold');
const statScrolls = document.getElementById('stat-scrolls');
const weaponLabel = document.getElementById('player-weapon-label');
const zoneBadge = document.getElementById('zone-badge');

const dynamicSkillsEl = document.getElementById('dynamic-skills');
const slotAutoLoot = document.getElementById('slot-autoloot');

const targetCard = document.getElementById('target-card');
const targetNameEl = document.getElementById('target-name');
const targetTagEl = document.getElementById('target-tag');
const targetHpFill = document.getElementById('target-hp-fill');
const targetHpText = document.getElementById('target-hp-text');

const questListEl = document.getElementById('quest-list');
const buffBar = document.getElementById('buff-bar');
const toastContainer = document.getElementById('toast-container');
const tooltipEl = document.getElementById('item-tooltip');

// Docked / Draggable Windows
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
const bsEssence = document.getElementById('bs-essence');
const bsItemList = document.getElementById('bs-item-list');
const bsPreview = document.getElementById('bs-preview');
const bsUpgradeBtn = document.getElementById('bs-upgrade-btn');
const bsEvolveBtn = document.getElementById('bs-evolve-btn');
const bsResultBanner = document.getElementById('bs-result-banner');
const bsDropZone = document.getElementById('bs-drop-zone');

const shopPanel = document.getElementById('shop-panel');
const shopTitle = document.getElementById('shop-title');
const shopGold = document.getElementById('shop-gold');
const shopGrid = document.getElementById('shop-grid');
const shopSellZone = document.getElementById('shop-sell-zone');

const dungeonModal = document.getElementById('dungeon-modal');
const dungeonListEl = document.getElementById('dungeon-list');

const deathModal = document.getElementById('death-modal');
const deathCountdownEl = document.getElementById('death-countdown');
const btnReviveHere = document.getElementById('btn-revive-here');
const btnReviveTown = document.getElementById('btn-revive-town');

const btnBulkMode = document.getElementById('btn-bulk-mode');
const btnBulkAutoNormal = document.getElementById('btn-bulk-auto-normal');
const btnBulkSellExec = document.getElementById('btn-bulk-sell-exec');
const bulkSellSummary = document.getElementById('bulk-sell-summary');

let selectedUpgradeUid = null;
let currentShopType = null;
let quickBarOrder = [...DEFAULT_QUICKBAR_ORDER];
let bulkSellMode = false;
const bulkSellUids = new Set();
let deathWaitRemaining = 0;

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
  updateBulkSellUI();
  renderQuickBar();
});
const quests = new QuestSystem(() => renderQuestUI(), showToast);
const lootSystem = new LootSystem(scene, camera, overlayEl, inventory, vfx, showToast);
const enemies = new EnemyManager(scene, vfx, lootSystem, showToast, (kind, tier, xp) => {
  if (xp) player.gainXp(xp);
  if (kind === 'skeleton') quests.recordEvent('kill_skeleton');
  else if (kind === 'metin') quests.recordEvent('kill_metin');
  else if (kind === 'orc') quests.recordEvent('kill_orc');
  else if (kind === 'boss_orc') quests.recordEvent('kill_boss_orc');
  else if (kind === 'ice_golem') quests.recordEvent('kill_ice_golem');
  else if (kind === 'final_boss') quests.recordEvent('kill_final_boss');
});

function openDeathModal() {
  deathWaitRemaining = 4.0;
  btnReviveHere.disabled = true;
  btnReviveTown.disabled = true;
  deathCountdownEl.textContent = `Yeniden doğmak için bekle: ${deathWaitRemaining.toFixed(1)}s`;
  deathModal.classList.remove('hidden');
}

const player = new Player(
  scene,
  world,
  inventory,
  vfx,
  showToast,
  (newLvl) => {
    if (newLvl >= 5) quests.recordEvent('reach_level_5');
  },
  openDeathModal
);
const minimap = new Minimap(document.getElementById('minimap-canvas'));

lootSystem.onItemClickRequest = (item) => {
  player.targetLoot(item);
};

// Load saved progress from localStorage
const savedState = SaveSystem.load();
if (savedState) {
  inventory.deserialize(savedState.inventory);
  player.deserialize(savedState.player);
  quests.deserialize(savedState.quests);
  if (Array.isArray(savedState.quickBarOrder) && savedState.quickBarOrder.length === DEFAULT_QUICKBAR_ORDER.length) {
    quickBarOrder = savedState.quickBarOrder;
  }
  if (savedState.autoLootEnabled) {
    lootSystem.setAutoLoot(true);
    slotAutoLoot.classList.add('active-buff');
  }
  showToast(`Kaldığın yerden devam ediliyor! (Lv.${player.level})`);
}

function saveGameNow() {
  SaveSystem.save({
    player: player.serialize(),
    inventory: inventory.serialize(),
    quests: quests.serialize(),
    quickBarOrder,
    autoLootEnabled: lootSystem.autoLootEnabled,
  });
}

setInterval(saveGameNow, 3000);
window.addEventListener('beforeunload', saveGameNow);

// Make floating windows draggable
function makeDraggable(panelEl) {
  const handle = panelEl.querySelector('.drag-handle');
  if (!handle) return;
  let dragging = false;
  let offsetX = 0;
  let offsetY = 0;

  handle.addEventListener('mousedown', (e) => {
    if (e.target.closest('button')) return;
    dragging = true;
    const rect = panelEl.getBoundingClientRect();
    panelEl.style.left = `${rect.left}px`;
    panelEl.style.top = `${rect.top}px`;
    panelEl.style.right = 'auto';
    offsetX = e.clientX - rect.left;
    offsetY = e.clientY - rect.top;
  });

  window.addEventListener('mousemove', (e) => {
    if (!dragging) return;
    const x = Math.max(8, Math.min(window.innerWidth - 120, e.clientX - offsetX));
    const y = Math.max(8, Math.min(window.innerHeight - 80, e.clientY - offsetY));
    panelEl.style.left = `${x}px`;
    panelEl.style.top = `${y}px`;
  });

  window.addEventListener('mouseup', () => {
    dragging = false;
  });
}

makeDraggable(invPanel);
makeDraggable(bsPanel);
makeDraggable(shopPanel);
makeDraggable(dungeonModal);

// NPC & Portal floating labels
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
const dgNpcLabelEl = createNpcLabel('🌀 Zindan Bekçisi (Tıkla / E)', 'portal');
const portalEnterLabelEl = createNpcLabel('🌀 Zindan Kapısı (Tıkla / E)', 'portal');
const portalExitLabelEl = createNpcLabel('🌀 Şehre Dön (Tıkla / E)', 'portal');

// Enemy overhead mini HP bars
const enemyHpBars = new Map();
function ensureEnemyHpBar(enemy) {
  let el = enemyHpBars.get(enemy.uid);
  if (!el) {
    el = document.createElement('div');
    el.className = `enemy-hp-float ${enemy.type}`;
    el.innerHTML = `<div class="mini-name"></div><div class="mini-track"><div class="mini-fill"></div></div>`;
    const nameEl = el.querySelector('.mini-name');
    nameEl.textContent = enemy.name;
    if (enemy.type === 'metin') {
      nameEl.style.color = enemy.tierSpec.minimapColor;
    } else if (enemy.spec?.isBoss) {
      nameEl.style.color = '#ff6b9d';
    } else if (enemy.kind === 'orc') {
      nameEl.style.color = '#9cf075';
    } else if (enemy.kind === 'ice_golem') {
      nameEl.style.color = '#99e9f2';
    } else if (enemy.kind === 'dark_knight' || enemy.kind === 'dungeon_guard') {
      nameEl.style.color = '#d9a8ff';
    }
    overlayEl.appendChild(el);
    enemyHpBars.set(enemy.uid, el);
  }
  return el;
}

// Reorderable QuickBar (5 Skills + 2 Potions, all draggable!)
function usePotion(templateId) {
  const res = inventory.useConsumableByTemplate(templateId, player);
  if (!res.ok && res.reason) showToast(res.reason);
}

function triggerQuickSlot(entry) {
  if (!entry) return;
  soundFX.ensureCtx();
  const [kind, id] = entry.split(':');
  if (kind === 'skill') player.useSkill(id, enemies);
  else if (kind === 'pot') usePotion(id);
}

function renderQuickBar() {
  dynamicSkillsEl.innerHTML = '';
  quickBarOrder.forEach((entry, idx) => {
    const [kind, id] = entry.split(':');
    const btn = document.createElement('div');
    btn.setAttribute('role', 'button');
    btn.tabIndex = 0;
    btn.className = 'skill-slot';
    btn.draggable = true;

    if (kind === 'skill') {
      const spec = SKILLS[id];
      if (!spec) return;
      btn.dataset.skill = id;
      btn.title = `${spec.name}: ${spec.desc} (${idx + 1}) · Sürükle & Sırala`;
      btn.innerHTML = `
        <span class="skill-key">${idx + 1}</span>
        <span class="skill-icon">${spec.icon}</span>
        <span class="skill-name">${spec.name}</span>
        <span class="skill-cost">${spec.mpCost} MP</span>
        <span class="skill-cd hidden"></span>
      `;
    } else {
      const tpl = ITEM_TEMPLATES[id];
      const count = inventory.getItemCount(id);
      btn.dataset.pot = id;
      btn.title = `${tpl.name} (${idx + 1}) · Sürükle & Sırala`;
      btn.innerHTML = `
        <span class="skill-key">${idx + 1}</span>
        <span class="skill-icon">${tpl.icon}</span>
        <span class="skill-name">${id === 'hp_potion' ? 'Can Potu' : 'Mana Potu'}</span>
        <span class="skill-cost">${count}</span>
      `;
    }

    btn.addEventListener('click', () => triggerQuickSlot(entry));
    btn.addEventListener('dragstart', (e) => {
      e.dataTransfer.setData('text/quick-idx', `${idx}`);
    });
    btn.addEventListener('dragover', (e) => {
      e.preventDefault();
      btn.classList.add('drag-over');
    });
    btn.addEventListener('dragleave', () => btn.classList.remove('drag-over'));
    btn.addEventListener('drop', (e) => {
      e.preventDefault();
      btn.classList.remove('drag-over');
      const fromStr = e.dataTransfer.getData('text/quick-idx');
      if (fromStr === '') return;
      const fromIdx = Number(fromStr);
      if (Number.isNaN(fromIdx) || fromIdx === idx) return;
      const temp = quickBarOrder[fromIdx];
      quickBarOrder[fromIdx] = quickBarOrder[idx];
      quickBarOrder[idx] = temp;
      renderQuickBar();
      saveGameNow();
    });

    dynamicSkillsEl.appendChild(btn);
  });
}

renderQuickBar();

// Drakensang-Style Comparison Hover Tooltip
function formatStatDiff(label, val, refVal) {
  if (val === 0 && refVal === 0) return '';
  const diff = val - refVal;
  let diffHtml = '';
  if (diff > 0) diffHtml = ` <span class="tt-diff-pos">(+${diff})</span>`;
  else if (diff < 0) diffHtml = ` <span class="tt-diff-neg">(${diff})</span>`;
  return `<div class="tt-stat-row"><span>${label}</span><span>${val}${diffHtml}</span></div>`;
}

function buildTooltipCardHtml(item, equippedRef, isRefCard = false) {
  const tpl = ITEM_TEMPLATES[item.templateId];
  if (!tpl) return '';
  const st = getItemStats(item);
  const refSt = equippedRef ? getItemStats(equippedRef) : { atk: 0, def: 0, hp: 0, speed: 0 };
  const reqLvl = tpl.reqLevel || 1;
  const meetsLvl = player.level >= reqLvl;
  const titleCls = tpl.mythic ? 'mythic-text' : tpl.rare ? 'rare-text' : '';

  let bodyHtml = '';
  if (tpl.upgradeable || tpl.slot === 'consumable') {
    if (tpl.slot === 'consumable') {
      if (tpl.healHp) bodyHtml += `<div class="tt-stat-row"><span>Can Yenileme</span><span>+${tpl.healHp}</span></div>`;
      if (tpl.healMp) bodyHtml += `<div class="tt-stat-row"><span>Mana Yenileme</span><span>+${tpl.healMp}</span></div>`;
    } else {
      bodyHtml += formatStatDiff('Saldırı', st.atk, isRefCard ? st.atk : refSt.atk);
      bodyHtml += formatStatDiff('Defans', st.def, isRefCard ? st.def : refSt.def);
      bodyHtml += formatStatDiff('Can', st.hp, isRefCard ? st.hp : refSt.hp);
      if (st.speed || refSt.speed) {
        bodyHtml += formatStatDiff('Hız', Number(st.speed.toFixed(1)), Number((isRefCard ? st.speed : refSt.speed).toFixed(1)));
      }
      if (tpl.twoHanded) bodyHtml += `<div class="tt-stat-row"><span>Tür</span><span class="rare-text">Çift Elli</span></div>`;
    }
  } else {
    bodyHtml += `<div class="tt-stat-row"><span>Tür</span><span>Malzeme</span></div>`;
  }

  return `
    <div class="tt-card ${isRefCard ? 'equipped-ref' : ''}">
      ${isRefCard ? '<div class="tt-tag">Kuşanılı Eşya</div>' : ''}
      <div class="tt-title ${titleCls}">${tpl.icon} ${getItemDisplayName(item)}</div>
      <div class="tt-req ${meetsLvl ? 'ok' : 'bad'}">Gereken Seviye: Lv.${reqLvl}</div>
      ${bodyHtml}
      <div class="tt-stat-row" style="margin-top:4px;color:#ffd43b;"><span>Satış Değeri</span><span>${inventory.getSellPrice(item, false)} Altın</span></div>
    </div>
  `;
}

function showItemTooltip(item, event, isAlreadyEquipped = false) {
  if (!item) return;
  const tpl = ITEM_TEMPLATES[item.templateId];
  if (!tpl) return;
  const equippedRef =
    !isAlreadyEquipped && inventory.equipped.hasOwnProperty(tpl.slot)
      ? inventory.equipped[tpl.slot]
      : null;

  tooltipEl.innerHTML =
    buildTooltipCardHtml(item, equippedRef, false) +
    (equippedRef ? buildTooltipCardHtml(equippedRef, null, true) : '');
  tooltipEl.classList.remove('hidden');
  moveItemTooltip(event);
}

function moveItemTooltip(event) {
  if (tooltipEl.classList.contains('hidden')) return;
  const w = tooltipEl.offsetWidth || 240;
  const h = tooltipEl.offsetHeight || 160;
  let left = event.clientX + 16;
  let top = event.clientY + 14;
  if (left + w > window.innerWidth - 10) left = event.clientX - w - 16;
  if (top + h > window.innerHeight - 10) top = window.innerHeight - h - 10;
  tooltipEl.style.left = `${Math.max(8, left)}px`;
  tooltipEl.style.top = `${Math.max(8, top)}px`;
}

function hideItemTooltip() {
  tooltipEl.classList.add('hidden');
}

// Mouse Hold-to-Move & Raycasting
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
  if (event.button !== 0 || player.dead) return;
  soundFX.ensureCtx();
  lastPointerClient = { x: event.clientX, y: event.clientY };

  const rect = canvas.getBoundingClientRect();
  pointerNdc.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointerNdc.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointerNdc, camera);

  // 1. Enemies (in same world/dungeon)
  const enemyRoots = enemies
    .getAllEnemies(player.currentDungeonId)
    .filter((e) => e.alive)
    .map((e) => e.mesh);
  const enemyHits = raycaster.intersectObjects(enemyRoots, true);
  if (enemyHits.length > 0) {
    const enemy = enemyHits[0].object.userData.enemyRef;
    if (enemy && enemy.alive) {
      player.setTargetEnemy(enemy);
      player.useSkill('basic', enemies, false);
      return;
    }
  }

  // 2. NPCs & Portals
  const interactMeshes = [
    world.blacksmith.mesh,
    world.itemShop.mesh,
    world.armorShop.mesh,
    world.dungeonNpc.mesh,
    world.dungeonPortal.mesh,
    ...Object.values(world.dungeonExitPortals).map((p) => p.mesh),
  ];
  const npcHits = raycaster.intersectObjects(interactMeshes, true);
  if (npcHits.length > 0) {
    const type = npcHits[0].object.userData.interactType;
    if (type) {
      player.interactNpc(type);
      return;
    }
  }

  // 3. Loot
  const lootRoots = lootSystem.items
    .filter((l) => !l.collected && l.dungeonId === player.currentDungeonId)
    .map((l) => l.mesh);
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

  // 4. Hold-to-Move on Ground
  isHoldingMove = true;
  updateGroundMoveFromClient(event.clientX, event.clientY, true);
});

window.addEventListener('mousemove', (event) => {
  lastPointerClient = { x: event.clientX, y: event.clientY };
  if (isHoldingMove) updateGroundMoveFromClient(event.clientX, event.clientY, false);
});

window.addEventListener('mouseup', (event) => {
  if (event.button === 0) isHoldingMove = false;
});

canvas.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    cameraZoom = THREE.MathUtils.clamp(cameraZoom + e.deltaY * 0.015, MIN_ZOOM, MAX_ZOOM);
  },
  { passive: false }
);

function toggleAutoLoot() {
  const next = !lootSystem.autoLootEnabled;
  lootSystem.setAutoLoot(next);
  slotAutoLoot.classList.toggle('active-buff', next);
  showToast(next ? 'Oto Kutu Toplama: AÇIK' : 'Oto Kutu Toplama: KAPALI');
  saveGameNow();
}

// Keyboard Input
window.addEventListener('keydown', (e) => {
  if (e.code === 'Space') {
    e.preventDefault();
    soundFX.ensureCtx();
    player.keys.add('Space');
    player.useSkill('basic', enemies, true);
    return;
  }

  if (e.code === 'Escape') {
    invPanel.classList.add('hidden');
    bsPanel.classList.add('hidden');
    shopPanel.classList.add('hidden');
    dungeonModal.classList.add('hidden');
    hideItemTooltip();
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
  if (e.code === 'KeyO') {
    toggleAutoLoot();
    return;
  }
  if (e.code === 'KeyT') {
    player.townTeleport();
    saveGameNow();
    return;
  }
  if (e.code === 'KeyQ') {
    usePotion('hp_potion');
    return;
  }
  if (e.code === 'KeyF') {
    usePotion('mp_potion');
    return;
  }

  player.keys.add(e.code);

  // Keys 1-7 trigger the reordered quickbar slots!
  if (['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7'].includes(e.code)) {
    const idx = Number(e.code.replace('Digit', '')) - 1;
    triggerQuickSlot(quickBarOrder[idx]);
    return;
  }

  if (e.code === 'KeyZ' || e.code === 'KeyE') {
    const picked = lootSystem.collectNearby(player.x, player.z, PLAYER_CONFIG.pickupRange, player.currentDungeonId);
    if (picked === 0 && e.code === 'KeyE') {
      const interactables = [
        { type: 'blacksmith', obj: world.blacksmith },
        { type: 'item_shop', obj: world.itemShop },
        { type: 'armor_shop', obj: world.armorShop },
        { type: 'dungeon_menu', obj: world.dungeonNpc },
        { type: 'dungeon_menu', obj: world.dungeonPortal },
      ];
      if (player.currentDungeonId && world.dungeonExitPortals[player.currentDungeonId]) {
        interactables.push({ type: 'dungeon_exit', obj: world.dungeonExitPortals[player.currentDungeonId] });
      }
      let nearest = null;
      let bestDist = PLAYER_CONFIG.interactRange + 1.0;
      for (const n of interactables) {
        const d = Math.hypot(n.obj.x - player.x, n.obj.z - player.z);
        if (d <= bestDist) {
          bestDist = d;
          nearest = n.type;
        }
      }
      if (nearest) openNpcOrPortal(nearest);
    }
  }
});

window.addEventListener('keyup', (e) => player.keys.delete(e.code));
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
document.getElementById('btn-town').addEventListener('click', () => {
  player.townTeleport();
  saveGameNow();
});
document.getElementById('slot-town').addEventListener('click', () => {
  player.townTeleport();
  saveGameNow();
});
document.getElementById('btn-mount').addEventListener('click', () => player.toggleMount());
document.getElementById('slot-mount').addEventListener('click', () => player.toggleMount());
slotAutoLoot.addEventListener('click', toggleAutoLoot);
document.getElementById('btn-inventory').addEventListener('click', toggleInventoryPanel);

document.getElementById('btn-reset-save').addEventListener('click', () => {
  SaveSystem.clear();
  window.location.reload();
});

const btnSound = document.getElementById('btn-sound');
btnSound.addEventListener('click', () => {
  const on = soundFX.toggle();
  btnSound.textContent = on ? 'Ses: Açık' : 'Ses: Kapalı';
});

btnReviveHere.addEventListener('click', () => {
  if (deathWaitRemaining > 0) return;
  deathModal.classList.add('hidden');
  player.reviveHere();
  saveGameNow();
});

btnReviveTown.addEventListener('click', () => {
  if (deathWaitRemaining > 0) return;
  deathModal.classList.add('hidden');
  player.reviveInTown();
  saveGameNow();
});

document.querySelectorAll('.close-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.getElementById(btn.dataset.close).classList.add('hidden');
    hideItemTooltip();
  });
});

document.querySelectorAll('.inv-tab').forEach((tabBtn) => {
  tabBtn.addEventListener('click', () => {
    const idx = Number(tabBtn.dataset.tab);
    inventory.setActiveTab(idx);
    document.querySelectorAll('.inv-tab').forEach((b) => b.classList.remove('active'));
    tabBtn.classList.add('active');
  });
});

function toggleInventoryPanel() {
  const hidden = invPanel.classList.contains('hidden');
  if (hidden) {
    renderInventoryUI();
    invPanel.classList.remove('hidden');
  } else {
    invPanel.classList.add('hidden');
    hideItemTooltip();
  }
}

function renderDungeonSelector() {
  dungeonListEl.innerHTML = '';
  for (const d of Object.values(DUNGEONS)) {
    const unlocked = player.level >= d.reqLevel;
    const card = document.createElement('div');
    card.className = 'dungeon-card';
    card.innerHTML = `
      <div class="dungeon-card-info">
        <span class="dungeon-card-title">${d.name} <span style="color:${unlocked ? '#69db7c' : '#ff6b6b'}">(Lv.${d.reqLevel}+)</span></span>
        <span class="dungeon-card-sub">Son Boss: ${d.bossName} · Koridorlu Zindan</span>
      </div>
      <button class="upgrade-btn" type="button" ${unlocked ? '' : 'disabled'}>${unlocked ? 'Zindana Gir' : `Lv.${d.reqLevel} Gerekir`}</button>
    `;
    card.querySelector('button').addEventListener('click', () => {
      if (player.enterDungeon(d.id)) {
        dungeonModal.classList.add('hidden');
        if (d.id === 'dungeon_1') quests.recordEvent('enter_dungeon_1');
        saveGameNow();
      }
    });
    dungeonListEl.appendChild(card);
  }
}

function openNpcOrPortal(type) {
  if (type === 'dungeon_exit') {
    player.exitDungeon();
    saveGameNow();
    return;
  }
  if (type === 'dungeon_menu') {
    bsPanel.classList.add('hidden');
    shopPanel.classList.add('hidden');
    renderDungeonSelector();
    dungeonModal.classList.remove('hidden');
    return;
  }

  dungeonModal.classList.add('hidden');
  invPanel.classList.remove('hidden');
  renderInventoryUI();

  if (type === 'blacksmith') {
    shopPanel.classList.add('hidden');
    bulkSellMode = false;
    bulkSellUids.clear();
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
  updateBulkSellUI();
  shopPanel.classList.remove('hidden');
}

function parseDragData(e) {
  try {
    return JSON.parse(e.dataTransfer.getData('application/json'));
  } catch {
    return null;
  }
}

function renderQuestUI() {
  const visible = quests.getVisibleQuests();
  questListEl.innerHTML = '';
  if (visible.length === 0) {
    questListEl.innerHTML = '<div class="quest-item"><div class="quest-desc">Tüm görevler tamamlandı!</div></div>';
    return;
  }
  for (const q of visible) {
    const row = document.createElement('div');
    row.className = 'quest-item';
    row.innerHTML = `
      <div class="quest-title-row">
        <span>${q.title}</span>
        <span>${q.progress}/${q.required}</span>
      </div>
      <div class="quest-desc">${q.desc}</div>
    `;
    if (q.completed && !q.claimed) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'quest-claim-btn';
      btn.textContent = `Ödülü Al (+${q.rewards.gold} Altın, +${q.rewards.xp || 0} XP)`;
      btn.addEventListener('click', () => {
        soundFX.playUpgradeSuccess();
        quests.claimReward(q.id, inventory, player);
        saveGameNow();
      });
      row.appendChild(btn);
    }
    questListEl.appendChild(row);
  }
}

function renderInventoryUI() {
  invGold.textContent = `${inventory.gold}`;
  invScrolls.textContent = `${inventory.getScrollCount()}`;
  invAtk.textContent = `${player.getAttackPower()}`;
  invDef.textContent = `${player.getDefense()}`;
  previewLvlTag.textContent = `Lv.${player.level}`;

  document.querySelectorAll('.inv-tab').forEach((b) => {
    b.classList.toggle('active', Number(b.dataset.tab) === inventory.activeTab);
  });

  equipSlotsGrid.innerHTML = '';
  const wep = inventory.equipped.weapon;
  const is2H = wep && ITEM_TEMPLATES[wep.templateId]?.twoHanded;

  for (const slotDef of EQUIP_SLOTS) {
    const eqItem = inventory.equipped[slotDef.id];
    const slotEl = document.createElement('div');
    slotEl.style.gridArea = slotDef.area;
    const locked2h = slotDef.id === 'shield' && is2H;
    slotEl.className = `equip-slot ${eqItem ? 'filled' : ''} ${locked2h ? 'locked-2h' : ''}`;

    if (eqItem) {
      const tpl = ITEM_TEMPLATES[eqItem.templateId];
      slotEl.draggable = true;
      if (tpl.mythic) slotEl.classList.add('mythic-slot');
      else if (tpl.rare) slotEl.classList.add('rare-slot');
      slotEl.innerHTML = `
        <span class="slot-lvl">${tpl.upgradeable ? `+${eqItem.level}` : ''}</span>
        <span class="slot-icon">${tpl.icon}</span>
        <span class="slot-label">${tpl.name}</span>
      `;
      slotEl.addEventListener('mouseenter', (e) => showItemTooltip(eqItem, e, true));
      slotEl.addEventListener('mousemove', moveItemTooltip);
      slotEl.addEventListener('mouseleave', hideItemTooltip);
      slotEl.addEventListener('dragstart', (e) => {
        hideItemTooltip();
        e.dataTransfer.setData(
          'application/json',
          JSON.stringify({ source: 'equipped', slotId: slotDef.id, uid: eqItem.uid })
        );
      });
      slotEl.addEventListener('click', () => {
        hideItemTooltip();
        const res = inventory.unequipToBag(slotDef.id, null, player.level);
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
        const res = inventory.equipFromBag(data.bagIdx, slotDef.id, player.level);
        if (res.message) showToast(res.message);
        else if (!res.ok && res.reason) showToast(res.reason);
      }
    });

    equipSlotsGrid.appendChild(slotEl);
  }

  bagGrid.innerHTML = '';
  const startIdx = inventory.activeTab * inventory.slotsPerTab;
  const endIdx = startIdx + inventory.slotsPerTab;

  for (let i = startIdx; i < endIdx; i++) {
    const item = inventory.bag[i];
    const cell = document.createElement('div');
    let tierClass = '';
    if (item) {
      const tpl = ITEM_TEMPLATES[item.templateId];
      if (tpl?.mythic) tierClass = 'mythic-item';
      else if (tpl?.rare) tierClass = 'rare-item';
      if (tpl?.upgradeable) {
        if (item.level >= 9) tierClass += ' tier-9';
        else if (item.level === 8) tierClass += ' tier-8';
        else if (item.level >= 7) tierClass += ' tier-high';
      }
      if (bulkSellMode && bulkSellUids.has(item.uid)) {
        tierClass += ' bulk-selected';
      }
    }
    cell.className = `bag-slot ${item ? 'occupied' : ''} ${tierClass}`;

    if (item) {
      const tpl = ITEM_TEMPLATES[item.templateId];
      cell.draggable = true;
      cell.innerHTML = `
        ${tpl.upgradeable ? `<span class="slot-lvl">+${item.level}</span>` : ''}
        <span class="slot-icon">${tpl.icon}</span>
        ${item.count > 1 ? `<span class="bag-count">${item.count}</span>` : ''}
      `;
      cell.addEventListener('mouseenter', (e) => showItemTooltip(item, e, false));
      cell.addEventListener('mousemove', moveItemTooltip);
      cell.addEventListener('mouseleave', hideItemTooltip);
      cell.addEventListener('dragstart', (e) => {
        hideItemTooltip();
        e.dataTransfer.setData(
          'application/json',
          JSON.stringify({ source: 'bag', bagIdx: i, uid: item.uid })
        );
      });
      cell.addEventListener('click', () => {
        if (bulkSellMode && !shopPanel.classList.contains('hidden')) {
          if (bulkSellUids.has(item.uid)) bulkSellUids.delete(item.uid);
          else bulkSellUids.add(item.uid);
          renderInventoryUI();
          updateBulkSellUI();
          return;
        }
        hideItemTooltip();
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
      if (data.source === 'bag') inventory.moveBagSlot(data.bagIdx, i);
      else if (data.source === 'equipped') inventory.unequipToBag(data.slotId, i, player.level);
    });

    bagGrid.appendChild(cell);
  }
}

function updateBulkSellUI() {
  btnBulkMode.textContent = bulkSellMode ? '📦 Toplu Satış Seçimi: AÇIK' : '📦 Toplu Satış Seçimi: Kapalı';
  btnBulkMode.classList.toggle('active', bulkSellMode);

  let total = 0;
  let validCount = 0;
  for (const uid of bulkSellUids) {
    const found = inventory.findItemByUid(uid);
    if (found && found.location === 'bag') {
      total += inventory.getSellPrice(found.item, true);
      validCount++;
    }
  }
  bulkSellSummary.textContent = `Seçili: ${validCount} eşya (+${total} Altın)`;
  btnBulkSellExec.disabled = validCount === 0;
}

btnBulkMode.addEventListener('click', () => {
  bulkSellMode = !bulkSellMode;
  if (!bulkSellMode) bulkSellUids.clear();
  renderInventoryUI();
  updateBulkSellUI();
});

btnBulkAutoNormal.addEventListener('click', () => {
  bulkSellMode = true;
  bulkSellUids.clear();
  for (const it of inventory.bag) {
    if (!it) continue;
    const tpl = ITEM_TEMPLATES[it.templateId];
    if (tpl && tpl.upgradeable && !tpl.rare && !tpl.mythic && it.level === 0) {
      bulkSellUids.add(it.uid);
    }
  }
  renderInventoryUI();
  updateBulkSellUI();
});

btnBulkSellExec.addEventListener('click', () => {
  const res = inventory.sellMultipleByUids(Array.from(bulkSellUids));
  bulkSellUids.clear();
  if (res.count > 0) {
    soundFX.playPickup();
    showToast(`${res.count} eşya toplu satıldı! (+${res.totalEarned} Altın)`);
    saveGameNow();
  }
  renderInventoryUI();
  updateBulkSellUI();
});

// Blacksmith Drag & Drop + Upgrade + Evolution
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
  bsEssence.textContent = `${inventory.getEssenceCount()}`;
  bsItemList.innerHTML = '';

  const upgItems = inventory.getUpgradeableItems();
  for (const entry of upgItems) {
    const it = entry.item;
    const tpl = ITEM_TEMPLATES[it.templateId];
    const row = document.createElement('button');
    row.type = 'button';
    row.className = `bs-sword-row ${it.uid === selectedUpgradeUid ? 'selected' : ''}`;
    row.innerHTML = `
      <span class="${tpl.mythic ? 'mythic-text' : tpl.rare ? 'rare-text' : ''}">${tpl.icon} ${getItemDisplayName(it)}${entry.equipped ? ' (Kuşanılı)' : ''}</span>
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
  const tpl = item ? ITEM_TEMPLATES[item.templateId] : null;
  if (!item || !tpl?.upgradeable) {
    bsPreview.innerHTML = '<p class="bs-empty">Envanterden eşya sürükle veya soldan seç.</p>';
    bsUpgradeBtn.disabled = true;
    bsEvolveBtn.classList.add('hidden');
    return;
  }

  if (item.level >= 9) {
    const evoTpl = tpl.evolvesTo ? ITEM_TEMPLATES[tpl.evolvesTo] : null;
    if (evoTpl) {
      const canEvolve =
        inventory.getEssenceCount() >= EVOLUTION_COST.essenceCost &&
        inventory.gold >= EVOLUTION_COST.goldCost;
      bsPreview.innerHTML = `
        <div class="bs-stat-row"><span>Seçili Eşya:</span><strong>${getItemDisplayName(item)}</strong></div>
        <div class="bs-stat-row"><span>Dönüşüm Hedefi:</span><strong class="mythic-text">+0 ${evoTpl.name}</strong></div>
        <div class="bs-stat-row"><span>Gereken Öz:</span><strong class="rare-text">${EVOLUTION_COST.essenceCost}x Karanlık Öz (Var: ${inventory.getEssenceCount()})</strong></div>
        <div class="bs-stat-row"><span>Gereken Altın:</span><strong class="gold-text">${EVOLUTION_COST.goldCost} Altın</strong></div>
      `;
      bsUpgradeBtn.disabled = true;
      bsEvolveBtn.classList.remove('hidden');
      bsEvolveBtn.disabled = !canEvolve;
    } else {
      bsPreview.innerHTML = `
        <div class="bs-stat-row"><span>Seçili Eşya:</span><strong class="mythic-text">${getItemDisplayName(item)}</strong></div>
        <p class="bs-empty" style="color:#ffd54a;margin-top:8px;">Maksimum +9 Epik seviyeye ulaştı!</p>
      `;
      bsUpgradeBtn.disabled = true;
      bsEvolveBtn.classList.add('hidden');
    }
    return;
  }

  bsEvolveBtn.classList.add('hidden');
  const spec = getUpgradeSpec(item.level);
  const canAfford = inventory.getScrollCount() >= spec.scrollCost && inventory.gold >= spec.goldCost;

  bsPreview.innerHTML = `
    <div class="bs-stat-row"><span>Hedef Seviye:</span><strong>${getItemDisplayName(item)} → +${spec.targetLevel}</strong></div>
    <div class="bs-stat-row"><span>Başarı Oranı:</span><strong style="color:${spec.successRate === 1 ? '#72f29c' : spec.successRate === 0.7 ? '#ffd257' : '#ff7b7b'}">%${Math.round(spec.successRate * 100)}</strong></div>
    <div class="bs-stat-row"><span>Gereken Kağıt:</span><strong class="scroll-text">1x Basma Kağıdı (Var: ${inventory.getScrollCount()})</strong></div>
    <div class="bs-stat-row"><span>Gereken Altın:</span><strong class="gold-text">${spec.goldCost} Altın</strong></div>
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
    if (res.newLevel >= 4) quests.recordEvent('upgrade_4');
    if (res.newLevel >= 7) {
      quests.recordEvent('upgrade_7');
      showToast(`Harika! ${getItemDisplayName(res.item)} ışık saçmaya başladı!`);
    }
  } else {
    soundFX.playUpgradeFail();
    bsResultBanner.classList.add('fail');
    bsResultBanner.textContent = `Başarısız! +${res.oldLevel} → +${res.newLevel} seviyesine düştü.`;
  }
  saveGameNow();
  renderBlacksmithUI();
});

bsEvolveBtn.addEventListener('click', () => {
  if (!selectedUpgradeUid) return;
  const res = inventory.evolveItem(selectedUpgradeUid);
  if (!res.ok) {
    showToast(res.reason);
    return;
  }
  soundFX.playUpgradeSuccess();
  bsResultBanner.classList.remove('hidden', 'success', 'fail');
  bsResultBanner.classList.add('success');
  bsResultBanner.textContent = `EPİK DÖNÜŞÜM! ${res.oldName} → ${res.newName}!`;
  showToast(`Tebrikler! ${res.newName} elde edildi!`);
  saveGameNow();
  renderBlacksmithUI();
});

// Shop Drag-to-Sell & Buy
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
    saveGameNow();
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
    const buyControlsHtml = tpl.stackable
      ? `
        <div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:4px;">
          <button class="shop-buy-btn" data-qty="1" type="button" style="flex:1;min-width:52px;">x1 (${tpl.buyPrice})</button>
          <button class="shop-buy-btn" data-qty="10" type="button" style="flex:1;min-width:56px;">x10 (${tpl.buyPrice * 10})</button>
          <button class="shop-buy-btn" data-qty="50" type="button" style="flex:1;min-width:60px;">x50 (${tpl.buyPrice * 50})</button>
          <button class="shop-buy-btn" data-qty="100" type="button" style="flex:1;min-width:64px;">x100 (${tpl.buyPrice * 100})</button>
        </div>
      `
      : `<button class="shop-buy-btn" data-qty="1" type="button">Satın Al (${tpl.buyPrice} Altın)</button>`;

    card.innerHTML = `
      <div class="shop-card-top ${tpl.rare ? 'rare-text' : ''}"><span>${tpl.icon}</span><span>${tpl.upgradeable ? `+0 ${tpl.name}` : tpl.name}</span></div>
      <div class="shop-card-stats">Lv.${tpl.reqLevel || 1} · ${statsParts.join(' · ') || 'Malzeme'}</div>
      ${buyControlsHtml}
    `;
    const fakeItem = { uid: 'shop-preview', templateId: tplId, level: 0, count: 1 };
    card.addEventListener('mouseenter', (e) => showItemTooltip(fakeItem, e, false));
    card.addEventListener('mousemove', moveItemTooltip);
    card.addEventListener('mouseleave', hideItemTooltip);
    for (const btn of card.querySelectorAll('.shop-buy-btn')) {
      btn.addEventListener('click', () => {
        const qty = Number(btn.dataset.qty || 1);
        const res = inventory.buyItem(tplId, qty);
        if (res.ok) {
          soundFX.playPickup();
          showToast(`${res.name} satın alındı! (-${res.cost} Altın)`);
          saveGameNow();
        } else {
          showToast(res.reason);
        }
      });
    }
    shopGrid.appendChild(card);
  }
}

// Sync Live 3D Character Preview in Equipment Panel
function syncCharacterPreview(time, dt = 0.016) {
  if (invPanel.classList.contains('hidden')) return;
  previewWarrior.root.rotation.y = time * 0.65;
  if (previewWarrior.gltfInst) previewWarrior.gltfInst.mixer.update(dt);
  previewWarrior.armorMat.copy(player.armorMat);
  if (previewWarrior.gltfParts && player.gltfParts) {
    for (const key of ['sword1H', 'sword2H', 'shieldRect', 'shieldSpike', 'helmet', 'cape']) {
      if (previewWarrior.gltfParts[key] && player.gltfParts[key]) {
        previewWarrior.gltfParts[key].visible = player.gltfParts[key].visible;
      }
    }
  }
  if (previewWarrior.gltfInst && player.gltfInst) {
    for (let i = 0; i < previewWarrior.gltfInst.materials.length; i++) {
      const pm = previewWarrior.gltfInst.materials[i];
      const sm = player.gltfInst.materials[i];
      if (pm && sm) {
        if (pm.color && sm.color) pm.color.copy(sm.color);
        if (sm.metalness !== undefined) pm.metalness = sm.metalness;
        if (sm.roughness !== undefined) pm.roughness = sm.roughness;
        if (pm.emissive && sm.emissive) {
          pm.emissive.copy(sm.emissive);
          pm.emissiveIntensity = sm.emissiveIntensity;
        }
      }
    }
  }
  previewWarrior.shieldGroup.visible = player.shieldGroup.visible;
  previewWarrior.shieldMat.copy(player.shieldMat);
  previewWarrior.helmetMesh.visible = player.helmetMesh.visible;
  previewWarrior.helmetMat.copy(player.helmetMat);
  previewWarrior.helmHorns.visible = player.helmHorns.visible;
  previewWarrior.swordPivot.visible = player.swordPivot.visible;
  previewWarrior.bladeGroup.scale.copy(player.bladeGroup.scale);
  previewWarrior.bladeMat.copy(player.bladeMat);
  previewWarrior.mythicSwordDecor.visible = player.mythicSwordDecor.visible;
  previewWarrior.lightBeams.visible = player.lightBeams.visible;
  previewWarrior.beamMat.copy(player.beamMat);
  if (previewWarrior.weaponAuraSparks && player.weaponAuraSparks) {
    previewWarrior.weaponAuraSparks.visible = player.weaponAuraSparks.visible;
    previewWarrior.weaponAuraMat.copy(player.weaponAuraMat);
  }
  previewWarrior.lightningGroup.visible = player.lightningGroup.visible;
  previewRenderer.render(previewScene, previewCam);
}

// HUD Sync
const projVec = new THREE.Vector3();

function projectNpcLabel(el, npcObj, sameWorld = true) {
  if (!sameWorld || !npcObj) {
    el.style.display = 'none';
    return;
  }
  const w = window.innerWidth;
  const h = window.innerHeight;
  projVec.set(npcObj.x, 2.45, npcObj.z).project(camera);
  const px = (projVec.x * 0.5 + 0.5) * w;
  const py = (-projVec.y * 0.5 + 0.5) * h;
  if (projVec.z >= 1 || px < -60 || px > w + 60 || py < -30 || py > h + 30) {
    el.style.display = 'none';
  } else {
    el.style.display = 'block';
    el.style.left = `${px}px`;
    el.style.top = `${py}px`;
  }
}

function updateHUD(dt) {
  if (player.dead && deathWaitRemaining > 0) {
    deathWaitRemaining = Math.max(0, deathWaitRemaining - dt);
    if (deathWaitRemaining <= 0) {
      deathCountdownEl.textContent = 'Hazır! Doğuş noktanı seç:';
      btnReviveHere.disabled = false;
      btnReviveTown.disabled = false;
    } else {
      deathCountdownEl.textContent = `Yeniden doğmak için bekle: ${deathWaitRemaining.toFixed(1)}s`;
    }
  }

  levelBadge.textContent = `Lv.${player.level}`;
  const eq = inventory.getEquippedWeapon();
  weaponLabel.textContent = eq ? getItemDisplayName(eq) : 'Silahsız';

  const maxHp = player.getMaxHp();
  hpFill.style.width = `${(player.hp / maxHp) * 100}%`;
  hpText.textContent = `${Math.ceil(player.hp)} / ${maxHp}`;

  const maxMp = player.getMaxMp();
  mpFill.style.width = `${(player.mp / maxMp) * 100}%`;
  mpText.textContent = `${Math.floor(player.mp)} / ${maxMp}`;

  const needXp = getXpForNextLevel(player.level);
  xpFill.style.width = `${Math.min(100, (player.xp / needXp) * 100)}%`;
  xpText.textContent = `${player.xp} / ${needXp}`;

  statAtk.textContent = `${player.getAttackPower()}`;
  statDef.textContent = `${player.getDefense()}`;
  statGold.textContent = `${inventory.gold}`;
  statScrolls.textContent = `${inventory.getScrollCount()}`;

  const inSafe = !player.inDungeon && isInsideSafeZone(player.x, player.z);
  zoneBadge.textContent = player.inDungeon
    ? `Zindan: ${DUNGEONS[player.currentDungeonId].name}`
    : inSafe
      ? 'Güvenli Şehir'
      : player.x >= 126
        ? 'Karanlık Zirve (Lv.58-75)'
        : player.x >= 84
          ? 'Buzul Geçidi (Lv.40-56)'
          : player.x >= 40
            ? 'Ork Vadisi (Lv.20-38)'
            : 'Yakın Çayır (Lv.1-18)';
  zoneBadge.className = `zone-badge ${inSafe ? 'safe' : 'farm'}`;

  document.getElementById('slot-mount').classList.toggle('active-buff', player.mounted);

  if (player.targetEnemy && player.targetEnemy.alive) {
    const t = player.targetEnemy;
    targetCard.classList.remove('hidden');
    targetNameEl.textContent = t.name;
    targetTagEl.textContent = t.type === 'metin' ? 'Metin Taşı' : t.stunTimer > 0 ? 'SERSEMLEMİŞ' : t.spec?.isBoss ? 'BOSS' : 'Canavar';
    targetHpFill.style.width = `${(t.hp / t.maxHp) * 100}%`;
    targetHpText.textContent = `${Math.ceil(t.hp)} / ${t.maxHp}`;
  } else {
    targetCard.classList.add('hidden');
  }

  document.querySelectorAll('#dynamic-skills .skill-slot[data-skill]').forEach((slot) => {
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
  if (lootSystem.autoLootEnabled) {
    buffs.push(`<div class="buff-pill">🧲 Oto Topla Aktif</div>`);
  }
  buffBar.innerHTML = buffs.join('');

  projectNpcLabel(bsLabelEl, world.blacksmith, !player.inDungeon);
  projectNpcLabel(itemShopLabelEl, world.itemShop, !player.inDungeon);
  projectNpcLabel(armorShopLabelEl, world.armorShop, !player.inDungeon);
  projectNpcLabel(dgNpcLabelEl, world.dungeonNpc, !player.inDungeon);
  projectNpcLabel(portalEnterLabelEl, world.dungeonPortal, !player.inDungeon);
  projectNpcLabel(
    portalExitLabelEl,
    player.currentDungeonId ? world.dungeonExitPortals[player.currentDungeonId] : null,
    player.inDungeon
  );

  const w = window.innerWidth;
  const h = window.innerHeight;
  const activeUids = new Set();
  for (const e of enemies.getAllEnemies(player.currentDungeonId)) {
    if (!e.alive) continue;
    activeUids.add(e.uid);
    const bar = ensureEnemyHpBar(e);
    const height = e.type === 'metin' ? 3.5 : e.spec?.isBoss ? 5.8 : 2.15;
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
renderQuestUI();

let lastTime = performance.now();
let currentZoom = cameraZoom;

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  const time = now / 1000;

  if (isHoldingMove && !player.dead) {
    updateGroundMoveFromClient(lastPointerClient.x, lastPointerClient.y, false);
  }

  world.update(time, dt);
  player.update(dt, time, enemies, lootSystem, {
    onOpenNpc: openNpcOrPortal,
  });
  enemies.update(dt, time, player);
  lootSystem.update(dt, time, player);
  vfx.update(dt);

  currentZoom = THREE.MathUtils.lerp(currentZoom, cameraZoom, 0.14);
  camera.position.set(player.x + currentZoom * 0.55, currentZoom * 0.78, player.z + currentZoom * 0.55);
  camera.lookAt(player.x, 0.8, player.z);

  renderer.render(scene, camera);
  syncCharacterPreview(time, dt);
  updateHUD(dt);
  minimap.render(player, world, enemies);
}

requestAnimationFrame(animate);
