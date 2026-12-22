// Rules of the game server that need no Cloudflare: checking codes, rooms, money drops and saves.
// Shared by the Worker (server/worker.js) and the tests (tools/server.test.mjs).

export const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';     // the same letters as the codes of Spel overzetten
export const COLORS = ['#e8336b', '#1e8ad8', '#2fb35a', '#f2a71a', '#8a4fd8', '#e0602a', '#17b3a8', '#d8d040'];
export const MAX_PLAYERS = 12;
export const MAX_MESSAGE = 4096;          // one message in a room, in characters
export const MAX_RTC = 16384;             // a message that sets up voice chat between two players
export const MAX_SAVE = 300000;           // one save, in characters
export const MAX_MONEY = 1000000000;
export const DROP_TTL = 120000;           // money on the street, as long as in the game
export const DROP_DISTANCE = 3.2;
export const SERVER_ID = 'srv';           // the server's name in a room

export const clean = (s, n = 18) => String(s ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, n);
const num = (v, lo, hi) => (typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v : null);

// a recovery code: twelve letters, as ABCD-EFGH-JKLM; '' when it is not one
export function cleanCode(s) {
  const c = String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return c.length === 12 && [...c].every(l => LETTERS.includes(l)) ? c : '';
}
// the public lobby or a room with a code, as the game names them
export const cleanRoom = (s) => (/^(lobby|kamer-[a-z0-9_.-]{1,24})$/.test(String(s)) ? String(s) : null);
// the id a player tab gives itself
export const cleanPlayerId = (s) => (typeof s === 'string' && /^[a-z0-9]{1,16}$/.test(s) ? s : null);

// money someone dropped when they went down; owner must be who sent it
export function validDrop(data, owner) {
  if (!data || typeof data !== 'object') return null;
  const id = typeof data.dropId === 'string' && data.dropId.length <= 80 && /^[a-z0-9-]+$/.test(data.dropId) ? data.dropId : null;
  const amount = num(data.amount, 0.01, MAX_MONEY), x = num(data.x, -500, 17500), y = num(data.y, -50, 2000), z = num(data.z, -500, 17500);
  const createdAt = num(data.createdAt, 0, 4e12);
  if (!id || data.owner !== owner || amount === null || x === null || y === null || z === null || createdAt === null) return null;
  return { dropId: id, owner, amount: Math.round(amount * 100) / 100, x, y, z, createdAt };
}

// may this player pick the drop up? pos is where the server last heard they were, claim what they say now
export function claimAllowed(drop, pos, claim) {
  if (!drop || !pos || pos.dead) return false;
  const x = num(claim?.x, -500, 17500), y = num(claim?.y, -50, 2000), z = num(claim?.z, -500, 17500);
  if (x === null || y === null || z === null) return false;
  const far = DROP_DISTANCE + 3;
  return Math.hypot(pos.x - drop.x, pos.z - drop.z) <= far && Math.hypot(x - drop.x, z - drop.z) <= far && Math.abs(pos.y - drop.y) <= 5 && Math.abs(y - drop.y) <= 5;
}

// a position update: { x, y, z, dead } or null
export function readPosition(d) {
  const x = num(d?.x, -500, 17500), y = num(d?.y, -50, 2000), z = num(d?.z, -500, 17500);
  return x === null || y === null || z === null ? null : { x, y, z, dead: d.dead === true };
}

// what the ranking shows of a save: money, name and colour. null when it is not a sound save
export async function readSave(text) {
  const m = typeof text === 'string' && text.length <= MAX_SAVE ? text.match(/^GTM1\.([A-Za-z0-9_-]+)$/) : null;
  if (!m) return null;
  try {
    const bytes = Uint8Array.from(atob(m[1].replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
    const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), parts = [];
    let n = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if ((n += value.length) > 1000000) { reader.cancel(); return null; }
      parts.push(value);
    }
    const d = JSON.parse(new TextDecoder().decode(await new Blob(parts).arrayBuffer()));
    if (!d || typeof d.k !== 'object' || !d.k) return null;
    const money = +d.k['nijmegen3d.money'];
    let mp = {};
    try { mp = JSON.parse(d.k['nijmegen3d.mp'] || '{}') || {}; } catch {}
    return {
      money: Number.isFinite(money) ? Math.round(Math.min(MAX_MONEY, Math.max(0, money)) * 100) / 100 : 0,
      name: clean(mp.name) || 'Meeuw',
      color: COLORS.includes(mp.color) ? mp.color : '#cccccc',
    };
  } catch { return null; }
}

// the key a save is kept under: a hash, so the stored data does not give the codes away
export async function saveKey(code) {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('gtm-spel:' + code)));
  return [...h].map(b => b.toString(16).padStart(2, '0')).join('');
}
