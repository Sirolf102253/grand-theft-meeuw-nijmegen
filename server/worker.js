// The game server of Grand Theft Meeuw, a Cloudflare Worker.
//  - /kamer/<lobby|kamer-code>: a WebSocket per player. Every room is a Durable Object (Kamer) that passes each
//    message on to the others in the room, checks who sent it, and keeps money on the street until somebody picks
//    it up: the server decides who was first.
//  - /spel/<code>: your game, kept online under a recovery code (PUT to keep, GET to fetch, DELETE to remove).
//  - /ranglijst: the richest gulls of all time, from the kept games.
// One Durable Object (Archief) holds the games and the ranking.
import { DurableObject } from 'cloudflare:workers';
import { MAX_PLAYERS, MAX_MESSAGE, MAX_RTC, MAX_SAVE, DROP_TTL, SERVER_ID, cleanCode, cleanRoom, cleanPlayerId, validDrop, claimAllowed, readPosition, readSave, saveKey } from './logic.js';

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, PUT, DELETE, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400' };
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });

export default {
  async fetch(request, env) {
    const url = new URL(request.url), [, what, arg] = url.pathname.split('/');
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    if (!what) return json({ spel: 'grand-theft-meeuw-nijmegen', ok: true });

    if (what === 'kamer') {
      const room = cleanRoom(decodeURIComponent(arg || ''));
      if (!room) return json({ fout: 'onbekende kamer' }, 404);
      if (request.headers.get('Upgrade') !== 'websocket') return json({ fout: 'alleen WebSocket' }, 426);
      return env.KAMER.get(env.KAMER.idFromName(room)).fetch(request);
    }

    const archief = env.ARCHIEF.get(env.ARCHIEF.idFromName('archief'));
    const ip = request.headers.get('CF-Connecting-IP') || '';
    if (what === 'ranglijst' && request.method === 'GET') return json({ spelers: await archief.top() });
    if (what === 'spel') {
      const code = cleanCode(arg);
      if (!code) return json({ fout: 'geen goede code' }, 400);
      const key = await saveKey(code);
      if (request.method === 'GET') { const r = await archief.haal(key, ip); return json(r, r.status || 200); }
      if (request.method === 'DELETE') { const r = await archief.wis(key, ip); return json(r, r.status || 200); }
      if (request.method === 'PUT') {
        if (+(request.headers.get('Content-Length') || 0) > MAX_SAVE + 1000) return json({ fout: 'te groot' }, 413);
        const text = (await request.text()).trim();
        const info = await readSave(text);
        if (!info) return json({ fout: 'geen spel' }, 400);
        const r = await archief.bewaar(key, text, info, ip);
        return json(r, r.status || 200);
      }
    }
    return json({ fout: 'niet gevonden' }, 404);
  },
};

// ---------------------------------------------------------------- a room
export class Kamer extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.pos = new Map();          // player id -> { x, y, z, dead }, as last heard; refilled by the next updates after a rest
    this.rate = new WeakMap();     // socket -> { t, n }
    ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS drops (id TEXT PRIMARY KEY, data TEXT NOT NULL, t INTEGER NOT NULL, winner TEXT)');
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  async fetch() {
    if (this.ctx.getWebSockets().length >= MAX_PLAYERS + 4) return new Response('vol', { status: 503 });
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ id: null });
    for (const d of this.openDrops()) server.send(JSON.stringify({ type: 'drop', id: SERVER_ID, drop: d.data }));
    return new Response(null, { status: 101, webSocket: client });
  }

  players() { return new Set(this.ctx.getWebSockets().map(ws => ws.deserializeAttachment()?.id).filter(Boolean)); }
  broadcast(text, except = null) {
    for (const ws of this.ctx.getWebSockets()) {
      if (ws === except) continue;
      try { ws.send(text); } catch {}
    }
  }
  tooFast(ws) {
    const now = Date.now(), r = this.rate.get(ws);
    if (!r || now - r.t > 1000) { this.rate.set(ws, { t: now, n: 1 }); return false; }
    return ++r.n > 60;
  }

  // ---- money on the street
  openDrops() {
    const now = Date.now();
    this.ctx.storage.sql.exec('DELETE FROM drops WHERE t < ?', now - DROP_TTL - 300000);
    return this.ctx.storage.sql.exec('SELECT id, data, t, winner FROM drops WHERE winner IS NULL AND t >= ?', now - DROP_TTL).toArray().map(r => ({ ...r, data: JSON.parse(r.data) }));
  }
  getDrop(id) {
    const r = this.ctx.storage.sql.exec('SELECT id, data, t, winner FROM drops WHERE id = ?', id).toArray()[0];
    return r ? { ...r, data: JSON.parse(r.data) } : null;
  }
  keepDrop(drop) {
    if (this.getDrop(drop.dropId)) return;
    const n = this.ctx.storage.sql.exec('SELECT COUNT(*) AS n FROM drops').one().n;
    if (n >= 200) this.ctx.storage.sql.exec('DELETE FROM drops WHERE id IN (SELECT id FROM drops ORDER BY t LIMIT ?)', n - 199);
    this.ctx.storage.sql.exec('INSERT INTO drops (id, data, t) VALUES (?, ?, ?)', drop.dropId, JSON.stringify(drop), Date.now());
  }
  claimed(row) { return JSON.stringify({ type: 'claimed', id: SERVER_ID, authority: SERVER_ID, drop: row.data, winner: row.winner }); }
  claim(ws, id, d) {
    const row = typeof d.dropId === 'string' ? this.getDrop(d.dropId) : null;
    if (!row || row.data.owner !== d.owner) return;
    if (row.winner) { ws.send(this.claimed(row)); return; }
    if (Date.now() - row.t > DROP_TTL || !claimAllowed(row.data, this.pos.get(id), d)) return;
    // only now, with nothing awaited in between: the first claim that gets here wins
    this.ctx.storage.sql.exec('UPDATE drops SET winner = ? WHERE id = ? AND winner IS NULL', id, row.id);
    row.winner = this.getDrop(row.id)?.winner;
    if (row.winner) this.broadcast(this.claimed(row));
  }

  // ---- messages
  async webSocketMessage(ws, message) {
    if (typeof message !== 'string' || message.length > MAX_RTC || this.tooFast(ws)) return;
    let d;
    try { d = JSON.parse(message); } catch { return; }
    if (!d || typeof d !== 'object' || Array.isArray(d)) return;
    const att = ws.deserializeAttachment() || {};
    if (!att.id) {
      const id = cleanPlayerId(d.id);
      if (!id) return;
      if (!this.players().has(id) && this.players().size >= MAX_PLAYERS) { ws.send(JSON.stringify({ type: 'vol', id: SERVER_ID })); ws.close(4000, 'vol'); return; }
      att.id = id; ws.serializeAttachment(att);
    }
    if (d.id !== att.id) return;                       // nobody speaks for somebody else
    if (d.type === 'rtc') {                            // voice chat: only for the player it is meant for
      const target = cleanPlayerId(d.target);
      if (target) for (const other of this.ctx.getWebSockets()) if (other !== ws && other.deserializeAttachment()?.id === target) { try { other.send(message); } catch {} }
      return;
    }
    if (message.length > MAX_MESSAGE) return;
    if (d.type === 'claim' && d.target === SERVER_ID) { this.claim(ws, att.id, d); return; }
    if (d.type === 'drop') {
      const drop = validDrop(d.drop, att.id);
      if (!drop) return;
      this.keepDrop(drop);
    } else if (d.bye) {
      this.pos.delete(att.id);
    } else if (!d.type) {
      const p = readPosition(d);
      if (!p) return;
      this.pos.set(att.id, p);
    }
    this.broadcast(message, ws);
  }
  async webSocketClose(ws, code) {
    this.left(ws);
    try { ws.close(code === 1005 || code === 1006 ? 1000 : code, 'dag'); } catch {}
  }
  async webSocketError(ws) { this.left(ws); }
  left(ws) {
    const id = ws.deserializeAttachment()?.id;
    if (!id) return;
    ws.serializeAttachment({ id: null });
    if (this.players().has(id)) return;                // still here in another connection
    this.pos.delete(id);
    this.broadcast(JSON.stringify({ id, bye: 1 }));
  }
}

// ---------------------------------------------------------------- kept games and the ranking
export class Archief extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    const sql = ctx.storage.sql;
    sql.exec('CREATE TABLE IF NOT EXISTS spel (sleutel TEXT PRIMARY KEY, save TEXT NOT NULL, t INTEGER NOT NULL)');
    sql.exec('CREATE TABLE IF NOT EXISTS ranglijst (sleutel TEXT PRIMARY KEY, naam TEXT NOT NULL, kleur TEXT NOT NULL, geld REAL NOT NULL, record REAL NOT NULL, t INTEGER NOT NULL)');
    sql.exec('CREATE INDEX IF NOT EXISTS ranglijst_record ON ranglijst (record DESC)');
    this.hits = new Map();         // ip -> { t, n }: at most 30 calls a minute
  }
  busy(ip) {
    const now = Date.now(), h = this.hits.get(ip);
    if (!h || now - h.t > 60000) { if (this.hits.size > 5000) this.hits.clear(); this.hits.set(ip, { t: now, n: 1 }); return false; }
    return ++h.n > 30;
  }
  bewaar(key, save, info, ip) {
    if (this.busy(ip)) return { fout: 'te vaak', status: 429 };
    const sql = this.ctx.storage.sql, now = Date.now();
    const known = sql.exec('SELECT 1 FROM spel WHERE sleutel = ?', key).toArray().length > 0;
    if (!known && sql.exec('SELECT COUNT(*) AS n FROM spel').one().n >= 50000) return { fout: 'vol', status: 507 };
    sql.exec('INSERT INTO spel (sleutel, save, t) VALUES (?, ?, ?) ON CONFLICT (sleutel) DO UPDATE SET save = excluded.save, t = excluded.t', key, save, now);
    sql.exec(`INSERT INTO ranglijst (sleutel, naam, kleur, geld, record, t) VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT (sleutel) DO UPDATE SET naam = excluded.naam, kleur = excluded.kleur, geld = excluded.geld, record = MAX(record, excluded.record), t = excluded.t`,
    key, info.name, info.color, info.money, info.money, now);
    const record = sql.exec('SELECT record FROM ranglijst WHERE sleutel = ?', key).one().record;
    const plek = sql.exec('SELECT COUNT(*) AS n FROM ranglijst WHERE record > ?', record).one().n + 1;
    return { ok: true, id: key.slice(0, 12), plek, t: now };
  }
  haal(key, ip) {
    if (this.busy(ip)) return { fout: 'te vaak', status: 429 };
    const r = this.ctx.storage.sql.exec('SELECT save, t FROM spel WHERE sleutel = ?', key).toArray()[0];
    return r ? { save: r.save, t: r.t } : { fout: 'niet gevonden', status: 404 };
  }
  wis(key, ip) {
    if (this.busy(ip)) return { fout: 'te vaak', status: 429 };
    this.ctx.storage.sql.exec('DELETE FROM spel WHERE sleutel = ?', key);
    this.ctx.storage.sql.exec('DELETE FROM ranglijst WHERE sleutel = ?', key);
    return { ok: true };
  }
  top() {
    return this.ctx.storage.sql.exec('SELECT substr(sleutel, 1, 12) AS id, naam AS n, kleur AS c, geld, record, t FROM ranglijst WHERE record > 0 ORDER BY record DESC, t ASC LIMIT 25').toArray();
  }
}
