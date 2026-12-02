import { getSwordAttackBonus, getUpgradeSpec } from './constants.js';

let nextSwordUid = 1;

export class InventorySystem {
  constructor(onChange) {
    this.onChange = onChange;
    this.gold = 25;
    this.scrolls = 0;
    this.swords = [];
    this.equippedSwordId = null;

    // Start with a +0 Savas Kilici equipped so combat is immediately playable
    const starter = this.addSword(0, true);
    this.equippedSwordId = starter.uid;
  }

  addSword(level = 0, silent = false) {
    const sword = {
      uid: `sword-${nextSwordUid++}`,
      name: 'Savaş Kılıcı',
      level,
    };
    this.swords.push(sword);
    if (!silent) this.notify();
    return sword;
  }

  addGold(amount) {
    this.gold += amount;
    this.notify();
  }

  addScrolls(count = 1) {
    this.scrolls += count;
    this.notify();
  }

  getEquippedSword() {
    return this.swords.find((s) => s.uid === this.equippedSwordId) || this.swords[0] || null;
  }

  getEquippedBonus() {
    const sword = this.getEquippedSword();
    return sword ? getSwordAttackBonus(sword.level) : 0;
  }

  equipSword(uid) {
    const found = this.swords.find((s) => s.uid === uid);
    if (!found) return false;
    this.equippedSwordId = found.uid;
    this.notify();
    return true;
  }

  upgradeSword(uid) {
    const sword = this.swords.find((s) => s.uid === uid);
    if (!sword) {
      return { ok: false, reason: 'Kılıç bulunamadı.' };
    }
    if (sword.level >= 9) {
      return { ok: false, reason: 'Bu kılıç zaten maksimum (+9) seviyede!' };
    }

    const spec = getUpgradeSpec(sword.level);
    if (this.scrolls < spec.scrollCost) {
      return { ok: false, reason: 'Yeterli Basma Kağıdı yok! İskelet keserek düşürebilirsin.' };
    }
    if (this.gold < spec.goldCost) {
      return { ok: false, reason: `Yetersiz Altın! Gereken: ${spec.goldCost} Altın.` };
    }

    this.scrolls -= spec.scrollCost;
    this.gold -= spec.goldCost;

    const roll = Math.random();
    const success = roll <= spec.successRate;
    const oldLevel = sword.level;

    if (success) {
      sword.level = Math.min(9, sword.level + 1);
      this.notify();
      return {
        ok: true,
        success: true,
        oldLevel,
        newLevel: sword.level,
        sword,
      };
    }

    // Failure rule: never destroyed, drops 1 level (min 0)
    sword.level = Math.max(0, sword.level - 1);
    this.notify();
    return {
      ok: true,
      success: false,
      oldLevel,
      newLevel: sword.level,
      sword,
    };
  }

  notify() {
    if (this.onChange) this.onChange();
  }
}
