import { QUEST_DEFINITIONS } from './constants.js';

export class QuestSystem {
  constructor(onChange, onToast) {
    this.onChange = onChange;
    this.onToast = onToast;
    this.states = QUEST_DEFINITIONS.map((q) => ({
      ...q,
      progress: 0,
      completed: false,
      claimed: false,
    }));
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

  claimReward(questId, inventory) {
    const q = this.states.find((s) => s.id === questId);
    if (!q || !q.completed || q.claimed) return false;
    q.claimed = true;
    if (q.rewards.gold) inventory.addGold(q.rewards.gold);
    if (q.rewards.scrolls) inventory.addItem('upgrade_scroll', 0, q.rewards.scrolls);
    if (q.rewards.essence) inventory.addItem('dark_essence', 0, q.rewards.essence);
    this.onToast(`Ödül Alındı: ${q.title} (+${q.rewards.gold} Altın)`);
    if (this.onChange) this.onChange();
    return true;
  }

  getVisibleQuests() {
    // Show up to 2 active/unclaimed quests so HUD stays clean
    return this.states.filter((q) => !q.claimed).slice(0, 2);
  }
}
