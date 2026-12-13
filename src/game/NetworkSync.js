import * as THREE from 'three';
import { CLASSES, ITEM_TEMPLATES } from './constants.js';
import { MeshFactory } from './MeshFactory.js';

export class NetworkSync {
  constructor(scene, overlayEl, camera, vfx, enemies, onToast) {
    this.scene = scene;
    this.overlayEl = overlayEl;
    this.camera = camera;
    this.vfx = vfx;
    this.enemies = enemies;
    this.onToast = onToast;

    this.clientId = null;
    this.connected = false;
    this.ws = null;
    this.remotePlayers = new Map(); // clientId -> { state, rig, nameplateEl, targetX, targetZ, x, z, yaw }
    this.roster = [];
    this.party = null;
    this.clan = null;
    this.chatLog = [];

    this.onRosterChange = null;
    this.onPartyChange = null;
    this.onClanChange = null;
    this.onChatMessage = null;
    this.onPartyInviteReceived = null;
    this.onClanInviteReceived = null;
    this.onPartyKillCredit = null;

    this.sendTimer = 0;
    this.enemySyncTimer = 0;
    this.tmpVec = new THREE.Vector3();
    this.activeCharacter = null; // { charId, name, clanName }
  }

  connect() {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws`;
    try {
      this.ws = new WebSocket(url);
    } catch {
      this.connected = false;
      return;
    }

    this.ws.addEventListener('open', () => {
      this.connected = true;
    });

    this.ws.addEventListener('message', (ev) => {
      let msg;
      try {
        msg = JSON.parse(ev.data);
      } catch {
        return;
      }
      this.handleMessage(msg);
    });

    this.ws.addEventListener('close', () => {
      this.connected = false;
      this.clientId = null;
      setTimeout(() => {
        if (this.activeCharacter) this.connect();
      }, 2500);
    });
  }

  send(obj) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    try {
      this.ws.send(JSON.stringify(obj));
    } catch {
      // Ignore
    }
  }

  setActiveCharacter(charMeta) {
    this.activeCharacter = charMeta;
    this.connect();
  }

  isHostSyncLeader() {
    if (!this.clientId || this.roster.length === 0) return false;
    const ids = this.roster.map((r) => r.clientId).sort();
    return ids[0] === this.clientId;
  }

  isInMyParty(remoteClientId) {
    if (!this.party || !this.party.members) return false;
    return this.party.members.some((m) => m.clientId === remoteClientId);
  }

  handleMessage(msg) {
    if (msg.type === 'welcome') {
      this.clientId = msg.clientId;
      return;
    }

    if (msg.type === 'players_snapshot') {
      this.roster = msg.players || [];
      const activeIds = new Set(this.roster.map((p) => p.clientId));
      for (const p of this.roster) {
        if (p.clientId !== this.clientId) {
          this.upsertRemotePlayer(p.clientId, p);
        }
      }
      for (const cid of Array.from(this.remotePlayers.keys())) {
        if (!activeIds.has(cid)) {
          this.removeRemotePlayer(cid);
        }
      }
      if (this.onRosterChange) this.onRosterChange(this.roster);
      return;
    }

    if (msg.type === 'player_update') {
      if (msg.clientId !== this.clientId && msg.state) {
        this.upsertRemotePlayer(msg.clientId, msg.state);
        const rIdx = this.roster.findIndex((r) => r.clientId === msg.clientId);
        if (rIdx >= 0) this.roster[rIdx] = { clientId: msg.clientId, ...msg.state };
        else this.roster.push({ clientId: msg.clientId, ...msg.state });
      }
      return;
    }

    if (msg.type === 'player_left') {
      this.removeRemotePlayer(msg.clientId);
      this.roster = this.roster.filter((r) => r.clientId !== msg.clientId);
      if (this.onRosterChange) this.onRosterChange(this.roster);
      return;
    }

    if (msg.type === 'player_vfx') {
      this.playRemoteVfx(msg.kind, msg.payload, msg.dungeonId);
      return;
    }

    if (msg.type === 'enemy_hit') {
      this.enemies.applyRemoteHit(msg);
      return;
    }

    if (msg.type === 'enemy_sync') {
      if (!this.isHostSyncLeader() && msg.items) {
        this.enemies.applySyncSnapshot(msg.items, this.activeCharacter?.dungeonId || null);
      }
      return;
    }

    if (msg.type === 'enemy_killed') {
      if (this.isInMyParty(msg.fromClientId) && this.onPartyKillCredit) {
        this.onPartyKillCredit(msg);
      }
      return;
    }

    if (msg.type === 'party_invite_received') {
      if (this.onPartyInviteReceived) this.onPartyInviteReceived(msg);
      return;
    }

    if (msg.type === 'party_update') {
      this.party = msg.party;
      if (this.onPartyChange) this.onPartyChange(this.party);
      return;
    }

    if (msg.type === 'clan_invite_received') {
      if (this.onClanInviteReceived) this.onClanInviteReceived(msg);
      return;
    }

    if (msg.type === 'clan_update') {
      this.clan = msg.clan;
      if (this.activeCharacter) {
        this.activeCharacter.clanName = msg.clan ? msg.clan.name : null;
      }
      if (this.onClanChange) this.onClanChange(this.clan);
      return;
    }

    if (msg.type === 'social_error') {
      this.onToast(msg.message || 'İşlem başarısız.');
      return;
    }

    if (msg.type === 'chat_message') {
      this.chatLog.push(msg);
      if (this.chatLog.length > 40) this.chatLog.shift();
      if (this.onChatMessage) this.onChatMessage(msg);
    }
  }

  playRemoteVfx(kind, p, dungeonId) {
    if (!p) return;
    if ((this.activeCharacter?.dungeonId || null) !== (dungeonId || null)) return;
    if (kind === 'shockwave') this.vfx.spawnShockwave(p.x, p.z, p.color || 0x38bdf8, p.scale || 2.2);
    else if (kind === 'whirlwind') this.vfx.spawnWhirlwind(p.x, p.z, p.radius || 3.5, p.isAura);
    else if (kind === 'earthshatter') this.vfx.spawnEarthshatter(p.x, p.z, p.radius || 4.5);
    else if (kind === 'dragonroar') this.vfx.spawnDragonRoar(p.x, p.z, p.radius || 5.0);
    else if (kind === 'projectile') this.vfx.spawnProjectile(p.fromX, p.fromZ, p.toX, p.toZ, p.color || 0x38bdf8, p.size || 0.24, 0.2);
    else if (kind === 'nova') this.vfx.spawnNova(p.x, p.z, p.radius || 5.6, p.kind || 'flame');
    else if (kind === 'poison_cloud') this.vfx.spawnPoisonCloud(p.x, p.z, p.radius || 4.2);
    else if (kind === 'lightning') this.vfx.spawnChainLightning(p.points);
    else if (kind === 'stealth_smoke') this.vfx.spawnStealthSmoke(p.x, p.z);
  }

  upsertRemotePlayer(clientId, state) {
    let entry = this.remotePlayers.get(clientId);
    if (!entry || entry.state.classId !== state.classId) {
      if (entry) this.removeRemotePlayer(clientId);
      const rig = MeshFactory.createClassCharacter(state.classId || 'warrior', 0x38bdf8);
      rig.root.position.set(state.x || 0, 0, state.z || 0);
      this.scene.add(rig.root);

      const nameplateEl = document.createElement('div');
      nameplateEl.className = 'remote-nameplate';
      nameplateEl.innerHTML = `<div class="rn-label"></div><div class="rn-hp-track"><div class="rn-hp-fill"></div></div>`;
      this.overlayEl.appendChild(nameplateEl);

      entry = {
        clientId,
        state,
        rig,
        nameplateEl,
        x: state.x || 0,
        z: state.z || 0,
        yaw: state.yaw || 0,
        targetX: state.x || 0,
        targetZ: state.z || 0,
        targetYaw: state.yaw || 0,
      };
      this.remotePlayers.set(clientId, entry);
    } else {
      entry.state = state;
      entry.targetX = state.x;
      entry.targetZ = state.z;
      entry.targetYaw = state.yaw;
    }
    this.applyRemoteVisuals(entry);
  }

  removeRemotePlayer(clientId) {
    const entry = this.remotePlayers.get(clientId);
    if (!entry) return;
    this.scene.remove(entry.rig.root);
    entry.nameplateEl.remove();
    this.remotePlayers.delete(clientId);
  }

  applyRemoteVisuals(entry) {
    const st = entry.state;
    const rig = entry.rig;
    const cls = CLASSES[st.classId] || CLASSES.warrior;
    const labelEl = entry.nameplateEl.querySelector('.rn-label');
    const clanPrefix = st.clanName ? `[${st.clanName}] ` : '';
    labelEl.textContent = `${clanPrefix}${st.name} (Lv.${st.level} ${cls.icon})`;
    const hpPct = st.maxHp > 0 ? Math.max(0, Math.min(100, (st.hp / st.maxHp) * 100)) : 100;
    entry.nameplateEl.querySelector('.rn-hp-fill').style.width = `${hpPct}%`;

    // Sync gear visibility & unarmored cloth look on remote character
    const gp = rig.gltfParts;
    if (gp) {
      if (gp.cape) gp.cape.visible = Boolean(st.hasArmor);
      for (const k of ['body', 'armL', 'armR', 'legL', 'legR', 'cape']) {
        if (!gp[k]) continue;
        gp[k].traverse((o) => {
          if (o.isMesh && o.material) {
            if (!st.hasArmor) {
              o.material.color.setHex(0x8d6e53);
              o.material.metalness = 0.05;
              o.material.roughness = 0.88;
            } else if (o.material.userData.origSaved) {
              o.material.color.setHex(o.material.userData.origColor);
              o.material.metalness = o.material.userData.origMetalness;
              o.material.roughness = o.material.userData.origRoughness;
            }
          }
        });
      }
      if (st.classId === 'ninja') {
        if (gp.mainWeapon) gp.mainWeapon.visible = Boolean(st.hasWeapon);
        if (gp.offWeapon) gp.offWeapon.visible = Boolean(st.hasWeapon);
      } else if (st.classId === 'mage') {
        if (gp.staff2H) gp.staff2H.visible = Boolean(st.hasWeapon && !st.hasShield);
        if (gp.wand1H) gp.wand1H.visible = Boolean(st.hasWeapon && st.hasShield);
        if (gp.spellbookOpen) gp.spellbookOpen.visible = Boolean(st.hasShield);
        if (gp.helmet) gp.helmet.visible = Boolean(st.hasHelmet);
      } else {
        if (gp.sword1H) gp.sword1H.visible = Boolean(st.hasWeapon && !st.is2H);
        if (gp.sword2H) gp.sword2H.visible = Boolean(st.hasWeapon && st.is2H);
        if (gp.shieldRect) gp.shieldRect.visible = Boolean(st.hasShield);
        if (gp.helmet) gp.helmet.visible = Boolean(st.hasHelmet);
      }
    }

    rig.horseGroup.visible = Boolean(st.mounted);
    rig.riderGroup.position.y = st.mounted ? 0.84 : 0;
  }

  sendEnemyHit(payload) {
    this.send({ type: 'enemy_hit', ...payload });
  }

  sendActionVfx(kind, payload, dungeonId) {
    this.send({ type: 'player_vfx', kind, payload, dungeonId: dungeonId || null });
  }

  sendEnemyKilled(kind, tier, xp, dungeonId, uid) {
    this.send({ type: 'enemy_killed', kind, tier, xp, dungeonId: dungeonId || null, uid });
  }

  inviteToParty(targetClientId) {
    this.send({ type: 'party_invite', targetClientId });
  }

  acceptPartyInvite(fromClientId) {
    this.send({ type: 'party_accept', fromClientId });
  }

  leaveParty() {
    this.send({ type: 'party_leave' });
  }

  createClan(clanName) {
    this.send({ type: 'clan_create', clanName });
  }

  inviteToClan(targetClientId) {
    this.send({ type: 'clan_invite', targetClientId });
  }

  acceptClanInvite(clanName) {
    this.send({ type: 'clan_accept', clanName });
  }

  leaveClan() {
    this.send({ type: 'clan_leave' });
  }

  sendChat(channel, text) {
    if (!text || !text.trim()) return;
    this.send({ type: 'chat_message', channel, text: text.trim() });
  }

  update(dt, time, player, inventory) {
    if (!this.activeCharacter) return;
    this.activeCharacter.dungeonId = player.currentDungeonId || null;

    this.sendTimer += dt;
    if (this.connected && this.sendTimer >= 0.065) {
      this.sendTimer = 0;
      const weapon = inventory.getEquippedWeapon();
      const wTpl = weapon ? ITEM_TEMPLATES[weapon.templateId] : null;
      this.send({
        type: 'player_state',
        state: {
          charId: this.activeCharacter.charId,
          name: this.activeCharacter.name,
          classId: player.classId,
          level: player.level,
          hp: Math.round(player.hp),
          maxHp: player.getMaxHp(),
          x: Math.round(player.x * 100) / 100,
          z: Math.round(player.z * 100) / 100,
          yaw: Math.round(player.yaw * 100) / 100,
          mounted: player.mounted,
          stealth: player.stealthTimer > 0,
          dead: player.dead,
          moving: player.isMovingFrame,
          swinging: player.swingAnimTimer > 0 || player.whirlAnimTimer > 0,
          dungeonId: player.currentDungeonId || null,
          clanName: this.clan?.name || this.activeCharacter.clanName || null,
          hasArmor: Boolean(inventory.equipped.armor),
          hasHelmet: Boolean(inventory.equipped.helmet),
          hasShield: Boolean(inventory.equipped.shield),
          hasWeapon: Boolean(weapon),
          is2H: Boolean(wTpl && wTpl.twoHanded),
        },
      });
    }

    this.enemySyncTimer += dt;
    if (this.connected && this.enemySyncTimer >= 0.4 && this.isHostSyncLeader()) {
      this.enemySyncTimer = 0;
      this.send({ type: 'enemy_sync', items: this.enemies.getSyncSnapshot() });
    }

    const w = window.innerWidth;
    const h = window.innerHeight;
    for (const entry of this.remotePlayers.values()) {
      const st = entry.state;
      const sameZone = (st.dungeonId || null) === (player.currentDungeonId || null);
      const isPartyMember = this.isInMyParty(entry.clientId);
      const hiddenByStealth = Boolean(st.stealth) && !isPartyMember;

      entry.rig.root.visible = sameZone && !hiddenByStealth;
      if (!entry.rig.root.visible) {
        entry.nameplateEl.style.display = 'none';
        continue;
      }

      // Smooth interpolation
      entry.x = THREE.MathUtils.lerp(entry.x, entry.targetX, Math.min(1, dt * 12));
      entry.z = THREE.MathUtils.lerp(entry.z, entry.targetZ, Math.min(1, dt * 12));
      entry.rig.root.position.set(entry.x, st.dead ? 0.35 : 0, entry.z);
      entry.rig.root.rotation.y = entry.targetYaw;
      entry.rig.root.rotation.z = st.dead ? Math.PI / 2 : 0;

      // Translucent stealth for party allies
      entry.rig.riderGroup.traverse((o) => {
        if (o.isMesh && o.material) {
          if (st.stealth) {
            o.material.transparent = true;
            o.material.opacity = 0.32;
          } else if (o.material !== entry.rig.beamMat && o.material !== entry.rig.arcaneShieldMesh?.material) {
            o.material.transparent = false;
            o.material.opacity = 1.0;
          }
        }
      });

      if (entry.rig.gltfInst) {
        if (st.dead) entry.rig.gltfInst.playAnim('death', true);
        else if (st.swinging) entry.rig.gltfInst.playAnim('attack');
        else if (st.moving && !st.mounted) entry.rig.gltfInst.playAnim('walk');
        else entry.rig.gltfInst.playAnim('idle');
        entry.rig.gltfInst.mixer.update(dt);
      }

      // Project nameplate
      this.tmpVec.set(entry.x, st.mounted ? 3.25 : 2.45, entry.z).project(this.camera);
      const px = (this.tmpVec.x * 0.5 + 0.5) * w;
      const py = (-this.tmpVec.y * 0.5 + 0.5) * h;
      if (this.tmpVec.z >= 1 || px < -80 || px > w + 80 || py < -30 || py > h + 30) {
        entry.nameplateEl.style.display = 'none';
      } else {
        entry.nameplateEl.style.display = 'block';
        entry.nameplateEl.style.left = `${px}px`;
        entry.nameplateEl.style.top = `${py}px`;
      }
    }
  }
}
