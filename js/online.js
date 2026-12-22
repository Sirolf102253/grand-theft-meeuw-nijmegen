// The game's own server, a Cloudflare Worker (see server/): a room per lobby or room code that every player
// reaches over a WebSocket, your game kept online under a recovery code, and a ranking of all time.
// Everything here is a bonus: when the server cannot be reached, the game plays on as before.

export const SERVER = 'https://meeuw-server.florisdc-123.workers.dev';
export const ONLINE_KEY = 'nijmegen3d.online';      // { on, code, t, plek, id }; stays on this device, not in a save
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

// ---------------------------------------------------------- recovery codes
export function newRecoveryCode() {
  const c = [...crypto.getRandomValues(new Uint8Array(12))].map(b => LETTERS[b % 32]).join('');
  return formatCode(c);
}
export function cleanRecoveryCode(s) {
  const c = String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return c.length === 12 && [...c].every(l => LETTERS.includes(l)) ? c : '';
}
export const formatCode = (c) => c.slice(0, 4) + '-' + c.slice(4, 8) + '-' + c.slice(8, 12);

export function readOnline(storage) {
  let o = null;
  try { o = JSON.parse(storage.getItem(ONLINE_KEY)); } catch {}
  o = o && typeof o === 'object' ? o : {};
  const code = cleanRecoveryCode(o.code);
  return { on: o.on !== false, code: code ? formatCode(code) : '', t: Number.isFinite(o.t) ? o.t : 0, plek: Number.isFinite(o.plek) ? o.plek : 0, id: typeof o.id === 'string' ? o.id.slice(0, 12) : '' };
}
export function writeOnline(storage, o) { try { storage.setItem(ONLINE_KEY, JSON.stringify(o)); } catch {} }

// ---------------------------------------------------------- your game, online
const call = async (path, init = {}) => {
  const res = await fetch(SERVER + path, { cache: 'no-store', ...init });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) { const e = new Error(body.fout || 'server ' + res.status); e.status = res.status; throw e; }
  return body;
};
// keep this save under the code; resolves with { plek, t }
export function keepOnline(code, save, { keepalive = false } = {}) {
  return call('/spel/' + cleanRecoveryCode(code), { method: 'PUT', body: save, headers: { 'Content-Type': 'text/plain' }, keepalive: keepalive && save.length < 60000 });
}
// the save kept under the code: { save, t }; rejects with status 404 when there is none
export const fetchOnline = (code) => call('/spel/' + cleanRecoveryCode(code));
export const removeOnline = (code) => call('/spel/' + cleanRecoveryCode(code), { method: 'DELETE' });
// the richest gulls of all time: [{ id, n, c, geld, record, t }]
export const ranking = async () => (await call('/ranglijst')).spelers || [];

// ---------------------------------------------------------- a room on the server
export const roomUrl = (server, room) => server.replace(/^http/, 'ws') + '/kamer/' + encodeURIComponent(room);

// a link for Multiplayer: { kind: 'server', live, send, close }. Reconnects by itself, a bit later each time.
export function serverLink(room, { onMessage, onChange }) {
  let ws = null, closed = false, wait = 1000, retry = 0, ping = 0;
  const link = {
    kind: 'server', live: false,
    send: (d) => { if (ws?.readyState === 1) { const s = JSON.stringify(d); if (s.length <= (d.type === 'rtc' ? 16384 : 4096)) ws.send(s); } },
    close: () => { closed = true; clearTimeout(retry); clearInterval(ping); if (ws) { ws.onclose = null; try { ws.close(1000); } catch {} } link.live = false; },
  };
  const open = () => {
    if (closed || typeof WebSocket !== 'function') return;
    try { ws = new WebSocket(roomUrl(SERVER, room)); } catch { return; }
    ws.onopen = () => { wait = 1000; link.live = true; onChange?.(); };
    ws.onmessage = (e) => {
      if (typeof e.data !== 'string' || e.data === 'pong') return;
      let d; try { d = JSON.parse(e.data); } catch { return; }
      onMessage(d);
    };
    ws.onclose = (e) => {
      const was = link.live; link.live = false; ws = null;
      if (was) onChange?.();
      if (closed) return;
      retry = setTimeout(open, e.code === 4000 ? 60000 : wait);       // 4000: the room is full
      wait = Math.min(30000, wait * 2);
    };
    ws.onerror = () => {};
  };
  ping = setInterval(() => { if (ws?.readyState === 1) ws.send('ping'); }, 30000);
  open();
  return link;
}
