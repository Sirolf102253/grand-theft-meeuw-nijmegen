// Take your game to another device: from the browser on your phone to the one on your PC, or back.
// Two ways, without a server of our own and without an account:
//  - a short code: both devices open, the save goes straight from browser to browser (WebRTC);
//  - a link with the whole save in it (after the #, so it is never sent to a web server).
// It is a copy: the two devices do not stay in step afterwards.
import { CAMPUS_STORAGE_KEY } from './campusData.js';
import { GANG_WORK_KEY } from './gangJobs.js';
import { EXTRAS_KEY } from './extrasData.js';
import { GANG_STORAGE_KEY, SAFE_HOUSE_STORAGE_KEY, RESUME_STORAGE_KEY } from './gangData.js';
import { TRAVEL_STORAGE_KEY } from './travelData.js';

export const PLACE_KEY = 'nijmegen3d.plek';      // where you were standing; used once, at the next start
const SETTINGS = 'nijmegen3d';
export const SAVE_KEYS = [SETTINGS, 'nijmegen3d.intro', 'nijmegen3d.money', 'nijmegen3d.best', 'nijmegen3d.quests', 'nijmegen3d.kruisjes', 'nijmegen3d.wapens', 'nijmegen3d.loot',
  'nijmegen3d.skins', 'nijmegen3d.character', 'nijmegen3d.shop', 'nijmegen3d.mp', CAMPUS_STORAGE_KEY, GANG_STORAGE_KEY, GANG_WORK_KEY, EXTRAS_KEY, SAFE_HOUSE_STORAGE_KEY, RESUME_STORAGE_KEY, TRAVEL_STORAGE_KEY];
const MAX_TEXT = 200000, MAX_JSON = 1000000;
const PLAIN = new Set(['nijmegen3d.intro', 'nijmegen3d.money', SAFE_HOUSE_STORAGE_KEY]);      // the others hold JSON
const parse = (s) => { try { return JSON.parse(s); } catch { return undefined; } };

const toB64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode(...u8.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const fromB64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
async function deflate(bytes) { return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()); }
async function inflate(bytes) {
  const r = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), parts = [];
  let n = 0;
  for (;;) {
    const { done, value } = await r.read();
    if (done) break;
    if ((n += value.length) > MAX_JSON) { r.cancel(); throw new Error('te groot'); }
    parts.push(value);
  }
  return new Uint8Array(await new Blob(parts).arrayBuffer());
}

// the save as text; storage is localStorage, place is { x, z, h } or null
export async function packSave(storage, place = null) {
  const k = {};
  for (const key of SAVE_KEYS) { const v = storage.getItem(key); if (typeof v === 'string') k[key] = v; }
  return 'GTM1.' + toB64(await deflate(new TextEncoder().encode(JSON.stringify({ k, p: place }))));
}
export const isSave = (text) => /GTM1\.[A-Za-z0-9_-]+/.test(String(text || ''));
// back from text (or a link with the text in it); throws when it is not a sound save
export async function unpackSave(text) {
  const m = String(text || '').slice(0, MAX_TEXT + 1000).match(/GTM1\.([A-Za-z0-9_-]+)/);
  if (!m || m[1].length > MAX_TEXT) throw new Error('geen spel');
  const d = JSON.parse(new TextDecoder().decode(await inflate(fromB64(m[1]))));
  if (!d || typeof d.k !== 'object' || !d.k) throw new Error('geen spel');
  const k = {};
  for (const key of SAVE_KEYS) {
    const v = d.k[key];
    if (typeof v !== 'string' || v.length > 200000) continue;
    if (key === 'nijmegen3d.money' ? !(Number.isFinite(+v) && +v >= 0) : !PLAIN.has(key) && !(typeof parse(v) === 'object' && parse(v))) continue;
    k[key] = v;
  }
  if (!Object.keys(k).length) throw new Error('geen spel');
  const p = d.p, ok = (v) => Number.isFinite(v) && v >= 0 && v <= 17000;
  return { k, p: p && ok(p.x) && ok(p.z) ? { x: p.x, z: p.z, h: Number.isFinite(p.h) ? p.h : 0 } : null };
}
// puts the save in this browser in place of what was there; picture quality and sound stay as they are here
export function applySave(storage, save) {
  const here = parse(storage.getItem(SETTINGS)) || {};
  for (const key of SAVE_KEYS) { if (save.k[key] !== undefined) storage.setItem(key, save.k[key]); else storage.removeItem(key); }
  const settings = parse(save.k[SETTINGS]) || {};
  for (const key of ['quality', 'sound']) { if (here[key] !== undefined) settings[key] = here[key]; else delete settings[key]; }
  storage.setItem(SETTINGS, JSON.stringify(settings));
  if (save.p) storage.setItem(PLACE_KEY, JSON.stringify(save.p)); else storage.removeItem(PLACE_KEY);
}
export function readPlace(storage) {
  const p = parse(storage.getItem(PLACE_KEY));
  return p && Number.isFinite(p.x) && Number.isFinite(p.z) ? p : null;
}
// a few numbers, so you can see which game is which
export function describeSave(k) {
  const n = (key) => { const v = parse(k[key]); return Array.isArray(v) ? v.length : 0; };
  return `€ ${Math.round(+k['nijmegen3d.money'] || 0).toLocaleString('nl-NL')} · ${n('nijmegen3d.wapens')} wapens · ${n('nijmegen3d.quests')} klussen gedaan · ${n('nijmegen3d.kruisjes')} kruisjes`;
}
export function readSave(storage) { const k = {}; for (const key of SAVE_KEYS) { const v = storage.getItem(key); if (v !== null) k[key] = v; } return k; }

// ---------------------------------------------------------- the short code
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';     // no I, O, 0 or 1; 32 of them, so no letter is favoured
export function newCode() { const c = [...crypto.getRandomValues(new Uint8Array(8))].map(b => LETTERS[b % 32]).join(''); return c.slice(0, 4) + '-' + c.slice(4); }
export function cleanCode(s) { const c = String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); return c.length === 8 && [...c].every(l => LETTERS.includes(l)) ? c : ''; }

const TRYSTERO = 'https://cdn.jsdelivr.net/npm/trystero@0.27.0/+esm';
async function openRoom(code) {
  const { joinRoom } = await import(TRYSTERO);
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('gtm-overzetten-' + code)));
  return joinRoom({ appId: 'grand-theft-meeuw-nijmegen', identity: 'none', password: 'gtm-overzetten-' + code }, 'overzetten-' + toB64(h).slice(0, 16));
}
// the device you leave: waits for the other one. getSave gives the text. Returns { close }
export async function offer(code, getSave, onDone) {
  const room = await openRoom(cleanCode(code)), act = room.makeAction('spel');
  act.onMessage((d) => { if (d === 'ontvangen') onDone(); });
  room.onPeerJoin(async () => { try { await act.send(await getSave()); } catch (e) { console.warn('overzetten:', e); } });
  return { close: () => room.leave() };
}
// the device you go to: resolves with the text; rejects after the waiting time or when stopped
export function fetchSave(code, signal, wait = 60000) {
  return new Promise((resolve, reject) => {
    let room = null, over = false;
    const end = (fn, v, delay = 0) => { if (over) return; over = true; clearTimeout(t); setTimeout(() => room?.leave(), delay); fn(v); };
    const t = setTimeout(() => end(reject, new Error('niet gevonden')), wait);
    signal?.addEventListener('abort', () => end(reject, new Error('gestopt')));
    openRoom(cleanCode(code)).then((r) => {
      room = r;
      if (over) { r.leave(); return; }
      const act = r.makeAction('spel');
      act.onMessage((d) => {
        if (over || typeof d !== 'string' || !isSave(d)) return;
        act.send('ontvangen').catch(() => {});
        end(resolve, d, 1500);           // stay a moment, so the other side hears that it worked
      });
    }).catch((e) => end(reject, e));
  });
}
