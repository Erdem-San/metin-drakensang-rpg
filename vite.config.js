import { defineConfig } from 'vite';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const DATA_DIR = path.resolve(process.cwd(), '.local_data');
const ACCOUNTS_FILE = path.join(DATA_DIR, 'accounts.json');

function readAccountsFile() {
  try {
    if (!fs.existsSync(ACCOUNTS_FILE)) return { accounts: {} };
    const raw = fs.readFileSync(ACCOUNTS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return parsed && parsed.accounts ? parsed : { accounts: {} };
  } catch {
    return { accounts: {} };
  }
}

function writeAccountsFile(data) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(ACCOUNTS_FILE, JSON.stringify(data, null, 2), 'utf8');
}

function encodeWsFrame(text) {
  const payload = Buffer.from(text, 'utf8');
  const len = payload.length;
  let header;
  if (len < 126) {
    header = Buffer.from([0x81, len]);
  } else if (len < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x81;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x81;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  return Buffer.concat([header, payload]);
}

function createWsFrameDecoder(onMessage, onClose) {
  let buf = Buffer.alloc(0);
  return (chunk) => {
    buf = Buffer.concat([buf, chunk]);
    while (buf.length >= 2) {
      const b0 = buf[0];
      const b1 = buf[1];
      const opcode = b0 & 0x0f;
      const masked = (b1 & 0x80) !== 0;
      let payloadLen = b1 & 0x7f;
      let offset = 2;

      if (payloadLen === 126) {
        if (buf.length < 4) return;
        payloadLen = buf.readUInt16BE(2);
        offset = 4;
      } else if (payloadLen === 127) {
        if (buf.length < 10) return;
        payloadLen = Number(buf.readBigUInt64BE(2));
        offset = 10;
      }

      const maskLen = masked ? 4 : 0;
      if (buf.length < offset + maskLen + payloadLen) return;

      const maskKey = masked ? buf.subarray(offset, offset + 4) : null;
      offset += maskLen;

      const payload = Buffer.alloc(payloadLen);
      for (let i = 0; i < payloadLen; i++) {
        payload[i] = masked ? buf[offset + i] ^ maskKey[i & 3] : buf[offset + i];
      }
      buf = buf.subarray(offset + payloadLen);

      if (opcode === 0x8) {
        onClose();
        return;
      }
      if (opcode === 0x9) {
        // Ping -> ignore or handle externally
        continue;
      }
      if (opcode === 0x1 || opcode === 0x0) {
        onMessage(payload.toString('utf8'));
      }
    }
  };
}

function mmorpgLocalServerPlugin() {
  return {
    name: 'mmorpg-local-server',
    configureServer(server) {
      // Shared multiplayer world hub across all connected browsers on localhost:5173
      const clients = new Map(); // clientId -> { socket, playerState }
      const parties = new Map(); // partyId -> { id, leaderId, members: Set<clientId> }
      const clans = new Map(); // clanName -> { name, leaderCharId, members: Map<charId, { charId, name, classId, level }> }
      const trades = new Map(); // tradeId -> { id, aId, bId, aOffer, bOffer }
      const stalls = new Map(); // ownerClientId -> { ownerClientId, ownerName, title, x, z, items }

      const sendTo = (clientId, msgObj) => {
        const c = clients.get(clientId);
        if (!c || c.socket.destroyed) return;
        try {
          c.socket.write(encodeWsFrame(JSON.stringify(msgObj)));
        } catch {
          // Ignore broken pipe
        }
      };

      const broadcastAll = (msgObj, exceptId = null) => {
        const frame = encodeWsFrame(JSON.stringify(msgObj));
        for (const [id, c] of clients.entries()) {
          if (id === exceptId || c.socket.destroyed) continue;
          try {
            c.socket.write(frame);
          } catch {
            // Ignore
          }
        }
      };

      const serializeParty = (party) => {
        if (!party) return null;
        const memberList = [];
        for (const cid of party.members) {
          const c = clients.get(cid);
          if (c?.playerState) {
            memberList.push({
              clientId: cid,
              charId: c.playerState.charId,
              name: c.playerState.name,
              classId: c.playerState.classId,
              level: c.playerState.level,
              hp: c.playerState.hp,
              maxHp: c.playerState.maxHp,
              dungeonId: c.playerState.dungeonId || null,
            });
          }
        }
        return { id: party.id, leaderId: party.leaderId, members: memberList };
      };

      const pushPartyUpdate = (partyId) => {
        const party = parties.get(partyId);
        if (!party) return;
        const payload = serializeParty(party);
        for (const cid of party.members) {
          sendTo(cid, { type: 'party_update', party: payload });
        }
      };

      const pushClanUpdate = (clanName) => {
        const clan = clans.get(clanName);
        if (!clan) return;
        const payload = {
          name: clan.name,
          leaderCharId: clan.leaderCharId,
          members: Array.from(clan.members.values()),
        };
        for (const [cid, c] of clients.entries()) {
          if (c.playerState?.clanName === clanName) {
            sendTo(cid, { type: 'clan_update', clan: payload });
          }
        }
      };

      const broadcastRoster = () => {
        const list = [];
        for (const [cid, c] of clients.entries()) {
          if (c.playerState) list.push({ clientId: cid, ...c.playerState });
        }
        broadcastAll({ type: 'players_snapshot', players: list });
      };

      const broadcastStalls = () => {
        broadcastAll({ type: 'stalls_snapshot', stalls: Array.from(stalls.values()) });
      };

      const pushTradeState = (trade) => {
        const cA = clients.get(trade.aId);
        const cB = clients.get(trade.bId);
        if (!cA || !cB) return;
        const payload = {
          type: 'trade_state',
          trade: {
            id: trade.id,
            aId: trade.aId,
            aName: cA.playerState?.name || 'Oyuncu A',
            bId: trade.bId,
            bName: cB.playerState?.name || 'Oyuncu B',
            aOffer: trade.aOffer,
            bOffer: trade.bOffer,
          },
        };
        sendTo(trade.aId, payload);
        sendTo(trade.bId, payload);
      };

      // HTTP API for shared local accounts (syncs accounts cleanly across Safari, Chrome, Firefox)
      server.middlewares.use('/api/accounts', (req, res, next) => {
        res.setHeader('Content-Type', 'application/json');
        if (req.method === 'GET') {
          res.end(JSON.stringify(readAccountsFile()));
          return;
        }
        if (req.method === 'POST') {
          let body = '';
          req.on('data', (chunk) => {
            body += chunk;
          });
          req.on('end', () => {
            try {
              const incoming = JSON.parse(body || '{}');
              const store = readAccountsFile();
              if (incoming.action === 'upsert_account' && incoming.account?.username) {
                const key = incoming.account.username.toLowerCase();
                store.accounts[key] = incoming.account;
                writeAccountsFile(store);
                res.end(JSON.stringify({ ok: true, accounts: store.accounts }));
                return;
              }
              res.statusCode = 400;
              res.end(JSON.stringify({ ok: false, reason: 'Invalid payload' }));
            } catch (err) {
              res.statusCode = 500;
              res.end(JSON.stringify({ ok: false, reason: String(err) }));
            }
          });
          return;
        }
        next();
      });

      // Upgrade /ws WebSocket connections on the same dev server
      if (server.httpServer) {
        server.httpServer.on('upgrade', (req, socket) => {
          if (!req.url || !req.url.startsWith('/ws')) return;
          const wsKey = req.headers['sec-websocket-key'];
          if (!wsKey) {
            socket.destroy();
            return;
          }
          const acceptKey = crypto
            .createHash('sha1')
            .update(`${wsKey}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`)
            .digest('base64');
          socket.write(
            [
              'HTTP/1.1 101 Switching Protocols',
              'Upgrade: websocket',
              'Connection: Upgrade',
              `Sec-WebSocket-Accept: ${acceptKey}`,
              '\r\n',
            ].join('\r\n')
          );

          const clientId = `c_${crypto.randomUUID().slice(0, 8)}`;
          clients.set(clientId, { socket, playerState: null, partyId: null });
          sendTo(clientId, { type: 'welcome', clientId });

          const cleanup = () => {
            const client = clients.get(clientId);
            if (!client) return;
            if (client.partyId && parties.has(client.partyId)) {
              const party = parties.get(client.partyId);
              party.members.delete(clientId);
              if (party.members.size === 0) {
                parties.delete(party.id);
              } else {
                if (party.leaderId === clientId) {
                  party.leaderId = Array.from(party.members)[0];
                }
                pushPartyUpdate(party.id);
              }
            }
            if (stalls.has(clientId)) {
              stalls.delete(clientId);
              broadcastStalls();
            }
            for (const [tid, tr] of trades.entries()) {
              if (tr.aId === clientId || tr.bId === clientId) {
                const other = tr.aId === clientId ? tr.bId : tr.aId;
                trades.delete(tid);
                sendTo(other, { type: 'trade_cancelled', reason: 'Karşı taraf bağlantıyı kesti.' });
              }
            }
            clients.delete(clientId);
            broadcastAll({ type: 'player_left', clientId });
            broadcastRoster();
          };

          const decoder = createWsFrameDecoder((rawText) => {
            let msg;
            try {
              msg = JSON.parse(rawText);
            } catch {
              return;
            }
            const me = clients.get(clientId);
            if (!me) return;

            if (msg.type === 'player_state') {
              const hadState = Boolean(me.playerState);
              me.playerState = { ...msg.state, partyId: me.partyId || null };
              if (me.playerState.clanName && !clans.has(me.playerState.clanName)) {
                clans.set(me.playerState.clanName, {
                  name: me.playerState.clanName,
                  leaderCharId: me.playerState.charId,
                  members: new Map([[me.playerState.charId, {
                    charId: me.playerState.charId,
                    name: me.playerState.name,
                    classId: me.playerState.classId,
                    level: me.playerState.level,
                  }]]),
                });
              }
              if (me.playerState.clanName && clans.has(me.playerState.clanName)) {
                clans.get(me.playerState.clanName).members.set(me.playerState.charId, {
                  charId: me.playerState.charId,
                  name: me.playerState.name,
                  classId: me.playerState.classId,
                  level: me.playerState.level,
                });
              }
              if (!hadState) {
                broadcastRoster();
                sendTo(clientId, { type: 'stalls_snapshot', stalls: Array.from(stalls.values()) });
                if (me.playerState.clanName) pushClanUpdate(me.playerState.clanName);
              } else {
                broadcastAll({ type: 'player_update', clientId, state: me.playerState }, clientId);
              }
              return;
            }

            if (msg.type === 'player_vfx' || msg.type === 'enemy_hit' || msg.type === 'enemy_sync' || msg.type === 'spawn_minions') {
              broadcastAll({ ...msg, fromClientId: clientId }, clientId);
              return;
            }

            if (msg.type === 'enemy_killed') {
              // Relay boss/mob kill XP share to party members in the same zone/dungeon
              broadcastAll({ ...msg, fromClientId: clientId }, clientId);
              return;
            }

            if (msg.type === 'party_invite') {
              const target = clients.get(msg.targetClientId);
              if (!target || !me.playerState) return;
              sendTo(msg.targetClientId, {
                type: 'party_invite_received',
                fromClientId: clientId,
                fromName: me.playerState.name,
                fromClassId: me.playerState.classId,
                fromLevel: me.playerState.level,
              });
              return;
            }

            if (msg.type === 'party_accept') {
              const inviter = clients.get(msg.fromClientId);
              if (!inviter || !inviter.playerState || !me.playerState) return;
              let partyId = inviter.partyId;
              if (!partyId || !parties.has(partyId)) {
                partyId = `p_${crypto.randomUUID().slice(0, 6)}`;
                parties.set(partyId, {
                  id: partyId,
                  leaderId: msg.fromClientId,
                  members: new Set([msg.fromClientId]),
                });
                inviter.partyId = partyId;
              }
              if (me.partyId && parties.has(me.partyId) && me.partyId !== partyId) {
                parties.get(me.partyId).members.delete(clientId);
                pushPartyUpdate(me.partyId);
              }
              parties.get(partyId).members.add(clientId);
              me.partyId = partyId;
              pushPartyUpdate(partyId);
              return;
            }

            if (msg.type === 'party_leave') {
              if (me.partyId && parties.has(me.partyId)) {
                const party = parties.get(me.partyId);
                party.members.delete(clientId);
                const oldId = me.partyId;
                me.partyId = null;
                sendTo(clientId, { type: 'party_update', party: null });
                if (party.members.size === 0) parties.delete(oldId);
                else {
                  if (party.leaderId === clientId) party.leaderId = Array.from(party.members)[0];
                  pushPartyUpdate(oldId);
                }
              }
              return;
            }

            if (msg.type === 'clan_create') {
              const clanName = String(msg.clanName || '').trim().slice(0, 20);
              if (!clanName || !me.playerState) return;
              if (clans.has(clanName)) {
                sendTo(clientId, { type: 'social_error', message: `"${clanName}" klanı zaten var!` });
                return;
              }
              clans.set(clanName, {
                name: clanName,
                leaderCharId: me.playerState.charId,
                members: new Map([[me.playerState.charId, {
                  charId: me.playerState.charId,
                  name: me.playerState.name,
                  classId: me.playerState.classId,
                  level: me.playerState.level,
                }]]),
              });
              me.playerState.clanName = clanName;
              pushClanUpdate(clanName);
              broadcastRoster();
              return;
            }

            if (msg.type === 'clan_invite') {
              if (!me.playerState?.clanName) return;
              sendTo(msg.targetClientId, {
                type: 'clan_invite_received',
                fromClientId: clientId,
                fromName: me.playerState.name,
                clanName: me.playerState.clanName,
              });
              return;
            }

            if (msg.type === 'clan_accept') {
              const clan = clans.get(msg.clanName);
              if (!clan || !me.playerState) return;
              me.playerState.clanName = clan.name;
              clan.members.set(me.playerState.charId, {
                charId: me.playerState.charId,
                name: me.playerState.name,
                classId: me.playerState.classId,
                level: me.playerState.level,
              });
              pushClanUpdate(clan.name);
              broadcastRoster();
              return;
            }

            if (msg.type === 'clan_leave') {
              const cName = me.playerState?.clanName;
              if (cName && clans.has(cName)) {
                const clan = clans.get(cName);
                clan.members.delete(me.playerState.charId);
                me.playerState.clanName = null;
                sendTo(clientId, { type: 'clan_update', clan: null });
                if (clan.members.size === 0) clans.delete(cName);
                else pushClanUpdate(cName);
                broadcastRoster();
              }
              return;
            }

            if (msg.type === 'chat_message') {
              if (!me.playerState) return;
              const payload = {
                type: 'chat_message',
                channel: msg.channel || 'world',
                senderName: me.playerState.name,
                senderClass: me.playerState.classId,
                clanName: me.playerState.clanName || null,
                text: String(msg.text || '').slice(0, 180),
              };
              if (msg.channel === 'party' && me.partyId && parties.has(me.partyId)) {
                for (const cid of parties.get(me.partyId).members) sendTo(cid, payload);
              } else if (msg.channel === 'clan' && me.playerState.clanName) {
                for (const [cid, c] of clients.entries()) {
                  if (c.playerState?.clanName === me.playerState.clanName) sendTo(cid, payload);
                }
              } else {
                broadcastAll(payload);
              }
              return;
            }

            // --- Player-to-Player Trade ---
            if (msg.type === 'trade_invite') {
              const target = clients.get(msg.targetClientId);
              if (!target || !me.playerState) return;
              sendTo(msg.targetClientId, {
                type: 'trade_invite_received',
                fromClientId: clientId,
                fromName: me.playerState.name,
                fromLevel: me.playerState.level,
              });
              return;
            }

            if (msg.type === 'trade_accept') {
              const inviter = clients.get(msg.fromClientId);
              if (!inviter || !inviter.playerState || !me.playerState) return;
              const tradeId = `tr_${crypto.randomUUID().slice(0, 6)}`;
              const trade = {
                id: tradeId,
                aId: msg.fromClientId,
                bId: clientId,
                aOffer: { items: [], gold: 0, confirmed: false },
                bOffer: { items: [], gold: 0, confirmed: false },
              };
              trades.set(tradeId, trade);
              pushTradeState(trade);
              return;
            }

            if (msg.type === 'trade_update') {
              const trade = trades.get(msg.tradeId);
              if (!trade) return;
              const side = trade.aId === clientId ? 'aOffer' : trade.bId === clientId ? 'bOffer' : null;
              if (!side) return;
              trade[side] = {
                items: Array.isArray(msg.items) ? msg.items.slice(0, 12) : [],
                gold: Math.max(0, Math.floor(Number(msg.gold) || 0)),
                confirmed: false,
              };
              // Reset both confirmations whenever offer changes
              trade.aOffer.confirmed = false;
              trade.bOffer.confirmed = false;
              pushTradeState(trade);
              return;
            }

            if (msg.type === 'trade_confirm') {
              const trade = trades.get(msg.tradeId);
              if (!trade) return;
              const side = trade.aId === clientId ? 'aOffer' : trade.bId === clientId ? 'bOffer' : null;
              if (!side) return;
              trade[side].confirmed = true;
              if (trade.aOffer.confirmed && trade.bOffer.confirmed) {
                trades.delete(trade.id);
                sendTo(trade.aId, {
                  type: 'trade_complete',
                  tradeId: trade.id,
                  give: trade.aOffer,
                  receive: trade.bOffer,
                });
                sendTo(trade.bId, {
                  type: 'trade_complete',
                  tradeId: trade.id,
                  give: trade.bOffer,
                  receive: trade.aOffer,
                });
              } else {
                pushTradeState(trade);
              }
              return;
            }

            if (msg.type === 'trade_cancel') {
              const trade = trades.get(msg.tradeId);
              if (!trade) return;
              trades.delete(trade.id);
              const other = trade.aId === clientId ? trade.bId : trade.aId;
              sendTo(clientId, { type: 'trade_cancelled', reason: 'Ticaret iptal edildi.' });
              sendTo(other, { type: 'trade_cancelled', reason: 'Karşı taraf ticareti iptal etti.' });
              return;
            }

            // --- Player Stall / Pazar System ---
            if (msg.type === 'stall_open') {
              if (!me.playerState) return;
              const items = Array.isArray(msg.items)
                ? msg.items.slice(0, 20).map((it, idx) => ({
                    listingId: `st_${Date.now().toString(36)}_${idx}`,
                    item: it.item,
                    price: Math.max(1, Math.floor(Number(it.price) || 1)),
                  }))
                : [];
              stalls.set(clientId, {
                ownerClientId: clientId,
                ownerName: me.playerState.name,
                title: String(msg.title || `${me.playerState.name} Pazarı`).slice(0, 28),
                x: me.playerState.x || -18,
                z: me.playerState.z || 4,
                items,
              });
              broadcastStalls();
              return;
            }

            if (msg.type === 'stall_close') {
              const st = stalls.get(clientId);
              if (st) {
                stalls.delete(clientId);
                sendTo(clientId, { type: 'stall_closed_refund', items: st.items.map((x) => x.item) });
                broadcastStalls();
              }
              return;
            }

            if (msg.type === 'stall_buy') {
              const stall = stalls.get(msg.ownerClientId);
              if (!stall) {
                sendTo(clientId, { type: 'social_error', message: 'Bu pazar artık kapalı.' });
                return;
              }
              if (msg.ownerClientId === clientId) {
                sendTo(clientId, { type: 'social_error', message: 'Kendi pazarından eşya alamazsın.' });
                return;
              }
              const idx = stall.items.findIndex((x) => x.listingId === msg.listingId);
              if (idx === -1) {
                sendTo(clientId, { type: 'social_error', message: 'Bu eşya az önce satıldı!' });
                return;
              }
              const [sold] = stall.items.splice(idx, 1);
              sendTo(clientId, {
                type: 'stall_bought',
                item: sold.item,
                price: sold.price,
                sellerName: stall.ownerName,
              });
              sendTo(stall.ownerClientId, {
                type: 'stall_sold',
                listingId: sold.listingId,
                item: sold.item,
                price: sold.price,
                buyerName: me.playerState?.name || 'Alıcı',
              });
              if (stall.items.length === 0) {
                stalls.delete(stall.ownerClientId);
              }
              broadcastStalls();
            }
          }, cleanup);

          socket.on('data', decoder);
          socket.on('close', cleanup);
          socket.on('error', cleanup);
        });
      }
    },
  };
}

export default defineConfig({
  plugins: [mmorpgLocalServerPlugin()],
  build: {
    target: 'esnext',
  },
});
