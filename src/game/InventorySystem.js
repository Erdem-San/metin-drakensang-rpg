import {
  EQUIP_SLOTS,
  EVOLUTION_COST,
  ITEM_TEMPLATES,
  getItemDisplayName,
  getItemStats,
  getUpgradeSpec,
} from './constants.js';

let nextItemUid = 1;

export class InventorySystem {
  constructor(onChange) {
    this.onChange = onChange;
    this.numTabs = 5;
    this.slotsPerTab = 30;
    this.bagSize = this.numTabs * this.slotsPerTab; // 150 slots across 5 tabs
    this.resetToStarter(true);
  }

  resetToStarter(silent = false, classId = 'warrior') {
    this.gold = 60;
    this.activeTab = 0;
    this.bag = new Array(this.bagSize).fill(null);
    this.equipped = {};
    for (const s of EQUIP_SLOTS) {
      this.equipped[s.id] = null;
    }
    const starterWeapon =
      classId === 'ninja' ? 'iron_dagger' : classId === 'mage' ? 'apprentice_staff' : 'war_sword';
    this.equipped.weapon = this.createItem(starterWeapon, 0, 1);
    this.addItem('hp_potion', 0, 5, true);
    this.addItem('mp_potion', 0, 5, true);
    if (!silent) this.notify();
  }

  getEquippedMountKind() {
    const m = this.equipped.mount;
    if (!m) return 'horse';
    return ITEM_TEMPLATES[m.templateId]?.mountKind || 'horse';
  }

  serialize() {
    return {
      gold: this.gold,
      activeTab: this.activeTab,
      bag: this.bag,
      equipped: this.equipped,
      nextItemUid,
    };
  }

  deserialize(data) {
    if (!data) return;
    if (typeof data.gold === 'number') this.gold = data.gold;
    if (typeof data.activeTab === 'number') {
      this.activeTab = Math.max(0, Math.min(this.numTabs - 1, data.activeTab));
    }
    if (Array.isArray(data.bag)) {
      this.bag = new Array(this.bagSize).fill(null);
      for (let i = 0; i < Math.min(data.bag.length, this.bagSize); i++) {
        this.bag[i] = data.bag[i];
      }
    }
    if (data.equipped) {
      for (const s of EQUIP_SLOTS) {
        this.equipped[s.id] = data.equipped[s.id] || null;
      }
    }
    if (typeof data.nextItemUid === 'number') {
      nextItemUid = Math.max(nextItemUid, data.nextItemUid);
    }
    this.notify();
  }

  setActiveTab(tabIdx) {
    this.activeTab = Math.max(0, Math.min(this.numTabs - 1, tabIdx));
    this.notify();
  }

  createItem(templateId, level = 0, count = 1) {
    return {
      uid: `item-${nextItemUid++}`,
      templateId,
      level,
      count,
    };
  }

  isStackable(templateId) {
    const tpl = ITEM_TEMPLATES[templateId];
    return tpl && (tpl.slot === 'consumable' || tpl.slot === 'material');
  }

  addItem(templateId, level = 0, count = 1, silent = false) {
    const tpl = ITEM_TEMPLATES[templateId];
    if (!tpl) return null;

    if (this.isStackable(templateId)) {
      const existing = this.bag.find((it) => it && it.templateId === templateId);
      if (existing) {
        existing.count += count;
        if (!silent) this.notify();
        return existing;
      }
    }

    const freeIdx = this.bag.findIndex((it) => it === null);
    if (freeIdx === -1) return null;

    const item = this.createItem(templateId, level, count);
    this.bag[freeIdx] = item;
    if (!silent) this.notify();
    return item;
  }

  addGold(amount) {
    this.gold += amount;
    this.notify();
  }

  getScrollCount() {
    return this.getItemCount('upgrade_scroll');
  }

  getEssenceCount() {
    return this.getItemCount('dark_essence');
  }

  getItemCount(templateId) {
    let total = 0;
    for (const it of this.bag) {
      if (it && it.templateId === templateId) total += it.count;
    }
    return total;
  }

  consumeMaterial(templateId, amount = 1) {
    let remaining = amount;
    for (let i = 0; i < this.bag.length && remaining > 0; i++) {
      const it = this.bag[i];
      if (it && it.templateId === templateId) {
        const take = Math.min(it.count, remaining);
        it.count -= take;
        remaining -= take;
        if (it.count <= 0) this.bag[i] = null;
      }
    }
    return remaining === 0;
  }

  consumeScrolls(amount = 1) {
    return this.consumeMaterial('upgrade_scroll', amount);
  }

  removeItemByUid(uid, amount = 1) {
    for (let i = 0; i < this.bag.length; i++) {
      const it = this.bag[i];
      if (it && it.uid === uid) {
        it.count -= amount;
        if (it.count <= 0) this.bag[i] = null;
        return true;
      }
    }
    return false;
  }

  useConsumableByTemplate(templateId, player) {
    const idx = this.bag.findIndex((it) => it && it.templateId === templateId);
    if (idx === -1) return { ok: false, reason: 'Çantanda iksir kalmadı!' };
    return this.useBagItem(idx, player);
  }

  getEquippedWeapon() {
    return this.equipped.weapon || null;
  }

  getTotalStats() {
    let atk = 0;
    let def = 0;
    let hp = 0;
    let speed = 0;
    for (const s of EQUIP_SLOTS) {
      const it = this.equipped[s.id];
      if (!it) continue;
      const st = getItemStats(it);
      atk += st.atk;
      def += st.def;
      hp += st.hp;
      speed += st.speed;
    }
    return { atk, def, hp, speed };
  }

  moveBagSlot(fromIdx, toIdx) {
    if (fromIdx === toIdx) return;
    if (fromIdx < 0 || fromIdx >= this.bagSize || toIdx < 0 || toIdx >= this.bagSize) return;
    const src = this.bag[fromIdx];
    const dst = this.bag[toIdx];
    if (!src) return;

    if (dst && src.templateId === dst.templateId && this.isStackable(src.templateId)) {
      dst.count += src.count;
      this.bag[fromIdx] = null;
    } else {
      this.bag[toIdx] = src;
      this.bag[fromIdx] = dst;
    }
    this.notify();
  }

  equipFromBag(bagIdx, targetSlotId = null, playerLevel = 1, playerClass = null) {
    const item = this.bag[bagIdx];
    if (!item) return { ok: false, reason: 'Eşya bulunamadı.' };
    const tpl = ITEM_TEMPLATES[item.templateId];
    if (!tpl || !this.equipped.hasOwnProperty(tpl.slot)) {
      return { ok: false, reason: 'Bu eşya kuşanılmaz.' };
    }
    if (targetSlotId && targetSlotId !== tpl.slot) {
      return { ok: false, reason: `Bu eşya sadece ${tpl.slot} yuvasına takılır.` };
    }
    if (tpl.weaponClass && playerClass && tpl.weaponClass !== playerClass) {
      const clsName = tpl.weaponClass === 'ninja' ? 'Ninja' : tpl.weaponClass === 'mage' ? 'Mage' : 'Savaşçı';
      return { ok: false, reason: `Bu silah sadece ${clsName} sınıfı içindir!` };
    }
    const reqLvl = tpl.reqLevel || 1;
    if (playerLevel < reqLvl) {
      return { ok: false, reason: `Bu eşya için Seviye ${reqLvl} gerekir!` };
    }

    const slotId = tpl.slot;
    let extraMsg = null;

    if (slotId === 'weapon' && tpl.twoHanded && this.equipped.shield) {
      const shieldItem = this.equipped.shield;
      const freeOther = this.bag.findIndex((it, idx) => it === null && idx !== bagIdx);
      if (freeOther === -1 && this.equipped.weapon) {
        return { ok: false, reason: 'Kalkanı çıkarmak için çantada boş yer yok!' };
      }
      this.equipped.shield = null;
      if (freeOther !== -1) {
        this.bag[freeOther] = shieldItem;
      } else {
        this.bag[bagIdx] = shieldItem;
        this.equipped.weapon = item;
        this.notify();
        return { ok: true, message: `${getItemDisplayName(item)} kuşanıldı! (Kalkan çıkarıldı)` };
      }
      extraMsg = 'Uzun Kılıç çift elli olduğu için Kalkan çıkarıldı!';
    }

    if (slotId === 'shield' && this.equipped.weapon) {
      const wepTpl = ITEM_TEMPLATES[this.equipped.weapon.templateId];
      if (wepTpl && wepTpl.twoHanded) {
        const oldWeapon = this.equipped.weapon;
        this.equipped.weapon = null;
        this.bag[bagIdx] = oldWeapon;
        this.equipped.shield = item;
        this.notify();
        return { ok: true, message: `${getItemDisplayName(item)} kuşanıldı! (Uzun Kılıç çıkarıldı)` };
      }
    }

    const prevEquipped = this.equipped[slotId];
    this.equipped[slotId] = item;
    this.bag[bagIdx] = prevEquipped || null;
    this.notify();
    return { ok: true, message: extraMsg || `${getItemDisplayName(item)} kuşanıldı!` };
  }

  unequipToBag(slotId, targetBagIdx = null, playerLevel = 1) {
    const item = this.equipped[slotId];
    if (!item) return { ok: false };

    if (targetBagIdx !== null && targetBagIdx >= 0 && targetBagIdx < this.bagSize) {
      const dst = this.bag[targetBagIdx];
      if (!dst) {
        this.bag[targetBagIdx] = item;
        this.equipped[slotId] = null;
        this.notify();
        return { ok: true };
      }
      const dstTpl = ITEM_TEMPLATES[dst.templateId];
      if (dstTpl && dstTpl.slot === slotId) {
        return this.equipFromBag(targetBagIdx, slotId, playerLevel);
      }
      return { ok: false };
    }

    const freeIdx = this.bag.findIndex((it) => it === null);
    if (freeIdx === -1) return { ok: false, reason: 'Envanter dolu!' };
    this.bag[freeIdx] = item;
    this.equipped[slotId] = null;
    this.notify();
    return { ok: true };
  }

  useBagItem(bagIdx, player) {
    const item = this.bag[bagIdx];
    if (!item) return { ok: false };
    const tpl = ITEM_TEMPLATES[item.templateId];
    if (!tpl) return { ok: false };

    if (tpl.slot === 'consumable') {
      if (tpl.healHp) player.heal(tpl.healHp, 0);
      if (tpl.healMp) player.heal(0, tpl.healMp);
      item.count -= 1;
      if (item.count <= 0) this.bag[bagIdx] = null;
      this.notify();
      return { ok: true, message: `${tpl.name} kullanıldı!` };
    }

    if (this.equipped.hasOwnProperty(tpl.slot)) {
      return this.equipFromBag(bagIdx, null, player.level, player.classId);
    }

    return { ok: false };
  }

  findItemByUid(uid) {
    for (const s of EQUIP_SLOTS) {
      const it = this.equipped[s.id];
      if (it && it.uid === uid) return { location: 'equipped', key: s.id, item: it };
    }
    for (let i = 0; i < this.bag.length; i++) {
      const it = this.bag[i];
      if (it && it.uid === uid) return { location: 'bag', key: i, item: it };
    }
    return null;
  }

  getUpgradeableItems() {
    const list = [];
    for (const s of EQUIP_SLOTS) {
      const it = this.equipped[s.id];
      if (it && ITEM_TEMPLATES[it.templateId]?.upgradeable) {
        list.push({ item: it, equipped: true });
      }
    }
    for (const it of this.bag) {
      if (it && ITEM_TEMPLATES[it.templateId]?.upgradeable) {
        list.push({ item: it, equipped: false });
      }
    }
    return list;
  }

  getSellPrice(item, inBag = true) {
    const tpl = ITEM_TEMPLATES[item.templateId];
    if (!tpl) return 0;
    const unitPrice = (tpl.sellValue || 10) + (item.level || 0) * 14;
    return inBag && this.isStackable(item.templateId) ? unitPrice * item.count : unitPrice;
  }

  upgradeItem(uid) {
    const found = this.findItemByUid(uid);
    if (!found) return { ok: false, reason: 'Eşya bulunamadı.' };
    const item = found.item;
    const tpl = ITEM_TEMPLATES[item.templateId];
    if (!tpl || !tpl.upgradeable) return { ok: false, reason: 'Bu eşya yükseltilemez.' };
    if (item.level >= 9) return { ok: false, reason: 'Bu eşya zaten maksimum (+9) seviyede!' };

    const spec = getUpgradeSpec(item.level);
    if (this.getScrollCount() < spec.scrollCost) {
      return { ok: false, reason: 'Yeterli Basma Kağıdı yok! İskelet kes veya Item Satıcısından al.' };
    }
    if (this.gold < spec.goldCost) {
      return { ok: false, reason: `Yetersiz Altın! Gereken: ${spec.goldCost} Altın.` };
    }

    this.consumeScrolls(spec.scrollCost);
    this.gold -= spec.goldCost;

    const success = Math.random() <= spec.successRate;
    const oldLevel = item.level;

    if (success) {
      item.level = Math.min(9, item.level + 1);
      this.notify();
      return { ok: true, success: true, oldLevel, newLevel: item.level, item };
    }

    item.level = Math.max(0, item.level - 1);
    this.notify();
    return { ok: true, success: false, oldLevel, newLevel: item.level, item };
  }

  evolveItem(uid) {
    const found = this.findItemByUid(uid);
    if (!found) return { ok: false, reason: 'Eşya bulunamadı.' };
    const item = found.item;
    const tpl = ITEM_TEMPLATES[item.templateId];
    if (!tpl || !tpl.evolvesTo) return { ok: false, reason: 'Bu eşya dönüştürülemez.' };
    if (item.level < 9) return { ok: false, reason: 'Dönüşüm için eşyanın +9 olması gerekir!' };
    if (this.getEssenceCount() < EVOLUTION_COST.essenceCost) {
      return {
        ok: false,
        reason: `Gereken: ${EVOLUTION_COST.essenceCost}x Karanlık Öz (Metin/Bosslardan düşer).`,
      };
    }
    if (this.gold < EVOLUTION_COST.goldCost) {
      return { ok: false, reason: `Yetersiz Altın! Gereken: ${EVOLUTION_COST.goldCost} Altın.` };
    }

    this.consumeMaterial('dark_essence', EVOLUTION_COST.essenceCost);
    this.gold -= EVOLUTION_COST.goldCost;

    const oldName = getItemDisplayName(item);
    item.templateId = tpl.evolvesTo;
    item.level = 0;
    this.notify();
    return { ok: true, oldName, newName: getItemDisplayName(item), item };
  }

  sellItem(uid) {
    const found = this.findItemByUid(uid);
    if (!found) return { ok: false, reason: 'Eşya bulunamadı.' };
    const item = found.item;
    const totalPrice = this.getSellPrice(item, found.location === 'bag');

    if (found.location === 'equipped') {
      this.equipped[found.key] = null;
    } else {
      this.bag[found.key] = null;
    }

    this.gold += totalPrice;
    this.notify();
    return { ok: true, earned: totalPrice, name: getItemDisplayName(item) };
  }

  sellMultipleByUids(uids) {
    let count = 0;
    let totalEarned = 0;
    for (const uid of uids) {
      const found = this.findItemByUid(uid);
      if (!found || found.location !== 'bag') continue;
      const price = this.getSellPrice(found.item, true);
      this.bag[found.key] = null;
      this.gold += price;
      totalEarned += price;
      count++;
    }
    if (count > 0) this.notify();
    return { count, totalEarned };
  }

  buyItem(templateId, quantity = 1) {
    const tpl = ITEM_TEMPLATES[templateId];
    if (!tpl) return { ok: false, reason: 'Ürün bulunamadı.' };
    const qty = tpl.stackable ? Math.max(1, Math.floor(quantity)) : 1;
    const totalCost = tpl.buyPrice * qty;
    if (this.gold < totalCost) {
      return { ok: false, reason: `Yetersiz Altın! Gereken: ${totalCost} Altın.` };
    }
    const added = this.addItem(templateId, 0, qty, true);
    if (!added) return { ok: false, reason: 'Envanter dolu!' };
    this.gold -= totalCost;
    this.notify();
    const baseName = tpl.upgradeable ? `+0 ${tpl.name}` : tpl.name;
    return {
      ok: true,
      name: qty > 1 ? `${qty}x ${baseName}` : baseName,
      cost: totalCost,
    };
  }

  notify() {
    if (this.onChange) this.onChange();
  }
}
