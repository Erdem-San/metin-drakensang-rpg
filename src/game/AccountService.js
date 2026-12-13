import { CLASS_QUICKBARS, CLASSES } from './constants.js';
import { SaveSystem } from './SaveSystem.js';

const ACCOUNTS_KEY = 'mmorpg_accounts_v1';
const SESSION_KEY = 'mmorpg_session_v1';

function hashPassword(password) {
  // Lightweight deterministic client hash (ready to replace with server auth later)
  let h = 2166136261;
  const s = `salt:${password}`;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `h_${(h >>> 0).toString(16)}`;
}

function makeId(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export const AccountService = {
  _loadLocalStore() {
    try {
      const raw = localStorage.getItem(ACCOUNTS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.accounts) return parsed;
      }
    } catch {
      // Ignore
    }
    return { accounts: {} };
  },

  _saveLocalStore(store) {
    try {
      localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(store));
    } catch {
      // Ignore quota errors
    }
  },

  async syncFromServer() {
    const local = this._loadLocalStore();
    try {
      const res = await fetch('/api/accounts');
      if (!res.ok) return local;
      const remote = await res.json();
      if (remote && remote.accounts) {
        // Merge remote + local (latest updatedAt wins)
        const merged = { accounts: { ...remote.accounts } };
        for (const [k, acc] of Object.entries(local.accounts)) {
          if (!merged.accounts[k] || (acc.updatedAt || 0) > (merged.accounts[k].updatedAt || 0)) {
            merged.accounts[k] = acc;
          }
        }
        this._saveLocalStore(merged);
        return merged;
      }
    } catch {
      // Offline / static hosting fallback
    }
    return local;
  },

  async _pushAccount(account) {
    const store = this._loadLocalStore();
    const key = account.username.toLowerCase();
    account.updatedAt = Date.now();
    store.accounts[key] = account;
    this._saveLocalStore(store);
    try {
      await fetch('/api/accounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'upsert_account', account }),
      });
    } catch {
      // Offline fallback works via localStorage
    }
  },

  async listAccounts() {
    const store = await this.syncFromServer();
    return Object.values(store.accounts).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  },

  async register(username, password) {
    const cleanUser = String(username || '').trim();
    if (cleanUser.length < 2) {
      return { ok: false, reason: 'Kullanıcı adı en az 2 karakter olmalı.' };
    }
    if (!password || String(password).length < 2) {
      return { ok: false, reason: 'Şifre en az 2 karakter olmalı.' };
    }
    const store = await this.syncFromServer();
    const key = cleanUser.toLowerCase();
    if (store.accounts[key]) {
      return { ok: false, reason: 'Bu kullanıcı adı zaten kayıtlı.' };
    }
    const account = {
      accountId: makeId('acc'),
      username: cleanUser,
      passwordHash: hashPassword(password),
      createdAt: Date.now(),
      updatedAt: Date.now(),
      characters: [],
    };
    await this._pushAccount(account);
    this.setSession(cleanUser, null);
    return { ok: true, account };
  },

  async login(username, password) {
    const cleanUser = String(username || '').trim();
    const store = await this.syncFromServer();
    const acc = store.accounts[cleanUser.toLowerCase()];
    if (!acc) return { ok: false, reason: 'Hesap bulunamadı.' };
    if (acc.passwordHash !== hashPassword(password)) {
      return { ok: false, reason: 'Şifre hatalı!' };
    }
    this.setSession(acc.username, null);
    return { ok: true, account: acc };
  },

  async quickEnterAccount(username) {
    const store = await this.syncFromServer();
    const acc = store.accounts[String(username || '').toLowerCase()];
    if (!acc) return { ok: false, reason: 'Hesap bulunamadı.' };
    this.setSession(acc.username, null);
    return { ok: true, account: acc };
  },

  async createCharacter(username, charName, classId) {
    const cleanName = String(charName || '').trim().slice(0, 18);
    if (cleanName.length < 2) {
      return { ok: false, reason: 'Karakter adı en az 2 karakter olmalı.' };
    }
    if (!CLASSES[classId]) {
      return { ok: false, reason: 'Geçersiz sınıf seçimi.' };
    }
    const store = await this.syncFromServer();
    const acc = store.accounts[username.toLowerCase()];
    if (!acc) return { ok: false, reason: 'Hesap bulunamadı.' };
    if (acc.characters.length >= 6) {
      return { ok: false, reason: 'Bir hesapta en fazla 6 karakter açılabilir.' };
    }
    if (acc.characters.some((c) => c.name.toLowerCase() === cleanName.toLowerCase())) {
      return { ok: false, reason: 'Bu isimde karakterin zaten var.' };
    }

    const character = {
      charId: makeId('chr'),
      name: cleanName,
      classId,
      level: 1,
      clanName: null,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      saveData: {
        player: { classId, level: 1, xp: 0 },
        inventory: null,
        quests: null,
        quickBarOrder: [...(CLASS_QUICKBARS[classId] || CLASS_QUICKBARS.warrior)],
        autoLootEnabled: false,
      },
    };
    acc.characters.push(character);
    await this._pushAccount(acc);
    return { ok: true, account: acc, character };
  },

  async importLegacySaveIfNeeded() {
    const legacy = SaveSystem.load();
    if (!legacy) return null;
    const store = await this.syncFromServer();
    if (store.accounts['varsayilan']) return store.accounts['varsayilan'];

    const account = {
      accountId: makeId('acc'),
      username: 'Varsayilan',
      passwordHash: hashPassword('1234'),
      createdAt: Date.now(),
      updatedAt: Date.now(),
      characters: [
        {
          charId: makeId('chr'),
          name: 'AnaSavasci',
          classId: legacy.player?.classId || 'warrior',
          level: legacy.player?.level || 1,
          clanName: legacy.clanName || null,
          createdAt: Date.now(),
          updatedAt: Date.now(),
          saveData: legacy,
        },
      ],
    };
    await this._pushAccount(account);
    return account;
  },

  async saveCharacterProgress(username, charId, saveData) {
    if (!username || !charId) return;
    const store = this._loadLocalStore();
    const acc = store.accounts[username.toLowerCase()];
    if (!acc) return;
    const chr = acc.characters.find((c) => c.charId === charId);
    if (!chr) return;
    chr.level = saveData.player?.level || chr.level;
    chr.classId = saveData.player?.classId || chr.classId;
    chr.clanName = saveData.clanName !== undefined ? saveData.clanName : chr.clanName;
    chr.updatedAt = Date.now();
    chr.saveData = saveData;
    await this._pushAccount(acc);
  },

  setSession(username, charId) {
    try {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify({ username, charId }));
    } catch {
      // Ignore
    }
  },

  getSession() {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },
};
