import { QUEST_DEFINITIONS } from './constants.js';

export class QuestSystem {
  constructor(onChange, onToast) {
    this.onChange = onChange;
    this.onToast = onToast;
    this.reset(true);
  }

  reset(silent = false) {
    this.states = QUEST_DEFINITIONS.map((q) => ({
      ...q,
      progress: 0,
      completed: false,
      claimed: false,
    }));
    if (!silent && this.onChange) this.onChange();
  }

  serialize() {
    return this.states.map((s) => ({
      id: s.id,
      progress: s.progress,
      completed: s.completed,
      claimed: s.claimed,
    }));
  }

  deserialize(savedList) {
    if (!Array.isArray(savedList)) return;
    for (const saved of savedList) {
      const st = this.states.find((q) => q.id === saved.id);
      if (st) {
        st.progress = saved.progress || 0;
        st.completed = Boolean(saved.completed);
        st.claimed = Boolean(saved.claimed);
      }
    }
    if (this.onChange) this.onChange();
  }

  recordEvent(eventType) {
    let changed = false;
    for (const q of this.states) {
      if (q.claimed || q.completed) continue;
      if (q.targetType === eventType) {
        q.progress = Math.min(q.required, q.progress + 1);
        changed = true;
        if (q.progress >= q.required) {
          q.completed = true;
          this.onToast(`Görev Tamamlandı: ${q.title}! Ödülünü alabilirsin.`);
        }
      }
    }
    if (changed && this.onChange) this.onChange();
  }

  claimReward(questId, inventory, player) {
    const q = this.states.find((s) => s.id === questId);
    if (!q || !q.completed || q.claimed) return false;
    q.claimed = true;
    if (q.rewards.gold) inventory.addGold(q.rewards.gold);
    if (q.rewards.scrolls) inventory.addItem('upgrade_scroll', 0, q.rewards.scrolls);
    if (q.rewards.essence) inventory.addItem('dark_essence', 0, q.rewards.essence);
    if (q.rewards.xp && player) player.gainXp(q.rewards.xp);
    this.onToast(`Ödül Alındı: ${q.title} (+${q.rewards.gold} Altın, +${q.rewards.xp || 0} XP)`);
    if (this.onChange) this.onChange();
    return true;
  }

  getVisibleQuests() {
    return this.states.filter((q) => !q.claimed).slice(0, 3);
  }
}
