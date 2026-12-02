import * as THREE from 'three';
import {
  PLAYER_CONFIG,
  SKILLS,
  getSwordAttackBonus,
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
const camera = new THREE.PerspectiveCamera(
  38,
  window.innerWidth / window.innerHeight,
  0.5,
  140
);
let cameraZoom = 18;
const MIN_ZOOM = 9;
const MAX_ZOOM = 34;

// HUD & Modal Elements
const hpFill = document.getElementById('hp-fill');
const hpText = document.getElementById('hp-text');
const mpFill = document.getElementById('mp-fill');
const mpText = document.getElementById('mp-text');
const statAtk = document.getElementById('stat-atk');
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

const invModal = document.getElementById('inventory-modal');
const invGrid = document.getElementById('inventory-grid');
const invGold = document.getElementById('inv-gold');
const invScrolls = document.getElementById('inv-scrolls');
const invAtk = document.getElementById('inv-atk');

const bsModal = document.getElementById('blacksmith-modal');
const bsGold = document.getElementById('bs-gold');
const bsScrolls = document.getElementById('bs-scrolls');
const bsSwordList = document.getElementById('bs-sword-list');
const bsPreview = document.getElementById('bs-preview');
const bsUpgradeBtn = document.getElementById('bs-upgrade-btn');
const bsResultBanner = document.getElementById('bs-result-banner');

let selectedUpgradeSwordId = null;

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
});
const lootSystem = new LootSystem(scene, camera, overlayEl, inventory, vfx, showToast);
const enemies = new EnemyManager(scene, vfx, lootSystem, showToast);
const player = new Player(scene, world, inventory, vfx, showToast);
const minimap = new Minimap(document.getElementById('minimap-canvas'));

lootSystem.onItemClickRequest = (item) => {
  player.targetLoot(item);
};

// Blacksmith floating NPC nameplate
const bsLabelEl = document.createElement('div');
bsLabelEl.className = 'npc-label';
bsLabelEl.textContent = 'Demirci (Tıkla / E)';
overlayEl.appendChild(bsLabelEl);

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

// Raycaster & Mouse Controls
const raycaster = new THREE.Raycaster();
const pointerNdc = new THREE.Vector2();

function isAnyModalOpen() {
  return !invModal.classList.contains('hidden') || !bsModal.classList.contains('hidden');
}

function handleCanvasClick(event) {
  if (event.button !== 0 || isAnyModalOpen()) return;
  soundFX.ensureCtx();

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

  // 2. Check Blacksmith
  const bsHits = raycaster.intersectObject(world.blacksmith.mesh, true);
  if (bsHits.length > 0) {
    player.interactBlacksmith();
    return;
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

  // 4. Ground Click-to-Move
  const groundHits = raycaster.intersectObjects(world.groundMeshes, false);
  if (groundHits.length > 0) {
    const pt = groundHits[0].point;
    player.setMoveDestination(pt.x, pt.z);
  }
}

canvas.addEventListener('mousedown', handleCanvasClick);

// Isometric Camera Zoom (Scroll Up / Down)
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
  if (e.code === 'Escape') {
    invModal.classList.add('hidden');
    bsModal.classList.add('hidden');
    return;
  }

  if (e.code === 'KeyI') {
    toggleInventoryModal();
    return;
  }

  if (isAnyModalOpen()) return;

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
      const dBs = Math.hypot(world.blacksmith.x - player.x, world.blacksmith.z - player.z);
      if (dBs <= PLAYER_CONFIG.interactRange + 0.6) {
        openBlacksmithModal();
      }
    }
  }
});

window.addEventListener('keyup', (e) => {
  player.keys.delete(e.code);
});

window.addEventListener('blur', () => {
  player.keys.clear();
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// HUD Button Listeners
document.querySelectorAll('.skill-slot').forEach((btn) => {
  btn.addEventListener('click', () => {
    soundFX.ensureCtx();
    player.useSkill(btn.dataset.skill, enemies);
  });
});

document.getElementById('btn-inventory').addEventListener('click', toggleInventoryModal);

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

[invModal, bsModal].forEach((backdrop) => {
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) backdrop.classList.add('hidden');
  });
});

function toggleInventoryModal() {
  const hidden = invModal.classList.contains('hidden');
  if (hidden) {
    bsModal.classList.add('hidden');
    renderInventoryUI();
    invModal.classList.remove('hidden');
  } else {
    invModal.classList.add('hidden');
  }
}

function openBlacksmithModal() {
  invModal.classList.add('hidden');
  bsResultBanner.classList.add('hidden');
  const eq = inventory.getEquippedSword();
  if (!selectedUpgradeSwordId || !inventory.swords.some((s) => s.uid === selectedUpgradeSwordId)) {
    selectedUpgradeSwordId = eq ? eq.uid : inventory.swords[0]?.uid || null;
  }
  renderBlacksmithUI();
  bsModal.classList.remove('hidden');
}

function renderInventoryUI() {
  invGold.textContent = `${inventory.gold}`;
  invScrolls.textContent = `${inventory.scrolls}`;
  invAtk.textContent = `${player.getAttackPower()}`;

  invGrid.innerHTML = '';
  for (const sword of inventory.swords) {
    const equipped = sword.uid === inventory.equippedSwordId;
    const bonus = getSwordAttackBonus(sword.level);
    const tierClass =
      sword.level >= 9 ? 'tier-9' : sword.level === 8 ? 'tier-8' : sword.level === 7 ? 'tier-high' : '';

    const card = document.createElement('button');
    card.type = 'button';
    card.className = `inv-item ${equipped ? 'equipped' : ''} ${tierClass}`;
    card.innerHTML = `
      <div class="inv-item-icon">🗡️</div>
      <div class="inv-item-name">+${sword.level} ${sword.name}</div>
      <div class="inv-item-meta">+${bonus} Saldırı</div>
      ${equipped ? '<div class="equipped-tag">Kuşanıldı</div>' : '<div class="inv-item-meta">Tıkla: Kuşan</div>'}
    `;
    card.addEventListener('click', () => {
      inventory.equipSword(sword.uid);
      showToast(`+${sword.level} ${sword.name} kuşanıldı!`);
    });
    invGrid.appendChild(card);
  }
}

function renderBlacksmithUI() {
  bsGold.textContent = `${inventory.gold}`;
  bsScrolls.textContent = `${inventory.scrolls}`;
  bsSwordList.innerHTML = '';

  for (const sword of inventory.swords) {
    const row = document.createElement('button');
    row.type = 'button';
    const isSel = sword.uid === selectedUpgradeSwordId;
    const eqTag = sword.uid === inventory.equippedSwordId ? ' (Kuşanılı)' : '';
    row.className = `bs-sword-row ${isSel ? 'selected' : ''}`;
    row.innerHTML = `
      <span>🗡️ +${sword.level} ${sword.name}${eqTag}</span>
      <span>+${getSwordAttackBonus(sword.level)} ATK</span>
    `;
    row.addEventListener('click', () => {
      selectedUpgradeSwordId = sword.uid;
      bsResultBanner.classList.add('hidden');
      renderBlacksmithUI();
    });
    bsSwordList.appendChild(row);
  }

  const sword = inventory.swords.find((s) => s.uid === selectedUpgradeSwordId);
  if (!sword) {
    bsPreview.innerHTML = '<p class="bs-empty">Envanterinde yükseltilecek kılıç yok.</p>';
    bsUpgradeBtn.disabled = true;
    return;
  }

  if (sword.level >= 9) {
    bsPreview.innerHTML = `
      <div class="bs-stat-row"><span>Seçili Eşya:</span><strong>+9 ${sword.name}</strong></div>
      <div class="bs-stat-row"><span>Saldırı Bonusu:</span><strong>+${getSwordAttackBonus(9)}</strong></div>
      <p class="bs-empty" style="color:#ffd54a;margin-top:8px;">Maksimum +9 seviyesine ulaştı!</p>
    `;
    bsUpgradeBtn.disabled = true;
    return;
  }

  const spec = getUpgradeSpec(sword.level);
  const nextBonus = getSwordAttackBonus(spec.targetLevel);
  const curBonus = getSwordAttackBonus(sword.level);
  const canAfford = inventory.scrolls >= spec.scrollCost && inventory.gold >= spec.goldCost;

  bsPreview.innerHTML = `
    <div class="bs-stat-row">
      <span>Hedef Seviye:</span>
      <strong>+${sword.level} → +${spec.targetLevel} ${sword.name}</strong>
    </div>
    <div class="bs-stat-row">
      <span>Saldırı Artışı:</span>
      <strong>+${curBonus} → +${nextBonus} ATK</strong>
    </div>
    <div class="bs-stat-row">
      <span>Başarı Oranı:</span>
      <strong style="color:${spec.successRate === 1 ? '#72f29c' : spec.successRate === 0.7 ? '#ffd257' : '#ff7b7b'}">%${Math.round(spec.successRate * 100)}</strong>
    </div>
    <div class="bs-stat-row">
      <span>Gereken Kağıt:</span>
      <strong class="scroll-text">1x Basma Kağıdı (Var: ${inventory.scrolls})</strong>
    </div>
    <div class="bs-stat-row">
      <span>Gereken Altın:</span>
      <strong class="gold-text">${spec.goldCost} Altın</strong>
    </div>
  `;

  bsUpgradeBtn.disabled = !canAfford;
}

bsUpgradeBtn.addEventListener('click', () => {
  if (!selectedUpgradeSwordId) return;
  const res = inventory.upgradeSword(selectedUpgradeSwordId);
  if (!res.ok) {
    showToast(res.reason);
    return;
  }

  bsResultBanner.classList.remove('hidden', 'success', 'fail');
  if (res.success) {
    soundFX.playUpgradeSuccess();
    bsResultBanner.classList.add('success');
    bsResultBanner.textContent = `Başarılı! Kılıç +${res.newLevel} seviyesine yükseldi!`;
    if (res.newLevel >= 7) {
      showToast(`Harika! +${res.newLevel} Savaş Kılıcı parlamaya başladı!`);
    }
  } else {
    soundFX.playUpgradeFail();
    bsResultBanner.classList.add('fail');
    bsResultBanner.textContent = `Başarısız! Eşya +${res.oldLevel} → +${res.newLevel} seviyesine düştü.`;
  }
  renderBlacksmithUI();
});

// HUD Synchronization
const projVec = new THREE.Vector3();

function updateHUD() {
  const eq = inventory.getEquippedSword();
  weaponLabel.textContent = eq ? `+${eq.level} ${eq.name}` : 'Silahsız';

  hpFill.style.width = `${(player.hp / PLAYER_CONFIG.maxHp) * 100}%`;
  hpText.textContent = `${Math.ceil(player.hp)} / ${PLAYER_CONFIG.maxHp}`;

  mpFill.style.width = `${(player.mp / PLAYER_CONFIG.maxMp) * 100}%`;
  mpText.textContent = `${Math.floor(player.mp)} / ${PLAYER_CONFIG.maxMp}`;

  statAtk.textContent = `${player.getAttackPower()}`;
  statGold.textContent = `${inventory.gold}`;
  statScrolls.textContent = `${inventory.scrolls}`;

  const inSafe = isInsideSafeZone(player.x, player.z);
  zoneBadge.textContent = inSafe ? 'Güvenli Şehir' : 'Farm Alanı (Tehlikeli)';
  zoneBadge.className = `zone-badge ${inSafe ? 'safe' : 'farm'}`;

  // Target Bar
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

  // Skill Bar Cooldowns & Buff
  document.querySelectorAll('.skill-slot').forEach((slot) => {
    const id = slot.dataset.skill;
    const cdEl = slot.querySelector('.skill-cd');
    if (id === 'aura') {
      slot.classList.toggle('active-buff', player.auraTimer > 0);
    }
    const cd = player.cooldowns[id] || 0;
    if (cd > 0) {
      cdEl.classList.remove('hidden');
      cdEl.textContent = cd >= 1 ? `${Math.ceil(cd)}` : cd.toFixed(1);
    } else {
      cdEl.classList.add('hidden');
    }
  });

  if (player.auraTimer > 0) {
    buffBar.innerHTML = `<div class="buff-pill">💠 Hava Kılıcı (+%40 ATK): ${player.auraTimer.toFixed(1)}s</div>`;
  } else {
    buffBar.innerHTML = '';
  }

  // Project Blacksmith label
  const w = window.innerWidth;
  const h = window.innerHeight;
  projVec.set(world.blacksmith.x, 2.35, world.blacksmith.z).project(camera);
  if (projVec.z < 1) {
    bsLabelEl.style.display = 'block';
    bsLabelEl.style.left = `${(projVec.x * 0.5 + 0.5) * w}px`;
    bsLabelEl.style.top = `${(-projVec.y * 0.5 + 0.5) * h}px`;
  } else {
    bsLabelEl.style.display = 'none';
  }

  // Project Enemy Overhead HP Bars
  const activeUids = new Set();
  for (const e of enemies.getAllEnemies()) {
    if (!e.alive) continue;
    activeUids.add(e.uid);
    const bar = ensureEnemyHpBar(e);
    const height = e.type === 'metin' ? 3.2 : 2.15;
    projVec.set(e.x, height, e.z).project(camera);
    if (projVec.z >= 1) {
      bar.style.display = 'none';
    } else {
      bar.style.display = 'block';
      bar.style.left = `${(projVec.x * 0.5 + 0.5) * w}px`;
      bar.style.top = `${(-projVec.y * 0.5 + 0.5) * h}px`;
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

// Initial UI render
renderInventoryUI();
showToast('Hoş geldin Savaşçı! Metin taşlarını kır, kılıcını +9 bas!');

// Main Loop
let lastTime = performance.now();
let currentZoom = cameraZoom;

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  const time = now / 1000;

  world.update(time);
  player.update(dt, time, enemies, lootSystem, {
    onOpenBlacksmith: openBlacksmithModal,
  });
  enemies.update(dt, time, player);
  lootSystem.update(dt, time);
  vfx.update(dt);

  // Smooth 45-degree Isometric Camera Follow + Zoom
  currentZoom = THREE.MathUtils.lerp(currentZoom, cameraZoom, 0.14);
  const offsetX = currentZoom * 0.55;
  const offsetY = currentZoom * 0.78;
  const offsetZ = currentZoom * 0.55;
  camera.position.set(player.x + offsetX, offsetY, player.z + offsetZ);
  camera.lookAt(player.x, 0.8, player.z);

  renderer.render(scene, camera);
  updateHUD();
  minimap.render(player, world, enemies);
}

requestAnimationFrame(animate);
