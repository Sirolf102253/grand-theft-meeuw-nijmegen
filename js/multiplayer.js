// Samen spelen: players see each other walk, drive and fly. Each player sends where they are ten
// times a second, to everyone in the same room. Three ways to reach the others, used side by side:
//  - over the internet, peer to peer (WebRTC via Trystero; public Nostr relays only introduce the
//    browsers to each other, the game data goes directly from browser to browser), anywhere;
//  - the Claude artifact's live room, when the game runs as an artifact (in case peer to peer is blocked there);
//  - the game's own server (a Cloudflare Worker, see server/ and online.js): one room per code, which also decides
//    who picks up money on the street first and keeps it there when the player who dropped it leaves;
//  - a BroadcastChannel between tabs of the same browser.
// A room code makes a private room (the code is also the password of the introduction).
import * as THREE from 'three';
import { personMesh, horseMesh, trafficCarGeo, vcMat } from './game.js';
import { KINDS } from './kindsData.js';
import { kindMesh } from './kinds.js';
import { WEAPONS } from './weapons.js';
import { serverLink } from './online.js';
import { POOP_COOLDOWN, POOP_TTL, POOP_RADIUS, MAX_POOPS, createPoop, poopPosition, poopKey, validPoop, validPoopImpact, validatePoopHit } from './meeuwpoepData.js';

const COLORS = ['#e8336b', '#1e8ad8', '#2fb35a', '#f2a71a', '#8a4fd8', '#e0602a', '#17b3a8', '#d8d040'];
const clean = (s, n = 18) => String(s ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, n);
const num = (v, lo, hi) => (typeof v === 'number' && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : null);

function nameTag(text, color) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  g.font = '700 30px system-ui, sans-serif';
  const w = Math.min(248, g.measureText(text).width + 28);
  g.fillStyle = 'rgba(14,20,28,.78)'; g.beginPath(); g.roundRect((256 - w) / 2, 8, w, 44, 14); g.fill();
  g.fillStyle = color; g.fillRect((256 - w) / 2 + 10, 24, 8, 12);
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 128 + 6, 31, 220);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  s.scale.set(4, 1, 1); s.renderOrder = 6;
  return s;
}

function gullMesh(color) {
  const g = new THREE.Group();
  const white = new THREE.MeshLambertMaterial({ color: 0xf4f4f0 }), grey = new THREE.MeshLambertMaterial({ color: 0xa9b3bb });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 8), white); body.scale.set(1, 0.9, 1.9); g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), white); head.position.set(0, 0.2, 0.62); g.add(head);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.3, 6), new THREE.MeshLambertMaterial({ color: 0xf0b52a })); beak.rotation.x = Math.PI / 2; beak.position.set(0, 0.17, 0.9); g.add(beak);
  for (const s of [-1, 1]) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.05, 0.5), grey); w.position.set(s * 0.95, 0.05, 0); g.add(w);
    g.userData[s < 0 ? 'wl' : 'wr'] = w;
  }
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.05, 6, 12), new THREE.MeshBasicMaterial({ color })); band.position.set(0, 0.05, 0.42); g.add(band);
  return g;
}

function vehicleMesh(mode, color, kind = null) {
  if (kind) {
    const g = kindMesh(kind.id);
    if (kind.seat) { const p = personMesh(color, '#2d3440'); p.position.set(...kind.seat); p.userData.legs.forEach(l => { l.rotation.x = -1.2; }); p.userData.arms.forEach(a => { a.rotation.x = -1.05; }); g.add(p); }
    return g;
  }
  if (mode === 'car') { const m = new THREE.Mesh(trafficCarGeo(color), vcMat); return m; }
  if (mode === 'horse') return horseMesh('#8b5a2b', personMesh(color, '#2d3440'));
  if (mode === 'bird') return gullMesh(color);
  if (mode === 'boat') {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.8, 5.5), new THREE.MeshLambertMaterial({ color })));
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.9, 1.6), new THREE.MeshLambertMaterial({ color: 0xf2f2ee })); cab.position.set(0, 0.85, -0.6); g.add(cab);
    return g;
  }
  if (mode === 'plane' || mode === 'heli') {
    const g = new THREE.Group(), mat = new THREE.MeshLambertMaterial({ color });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.4, mode === 'plane' ? 7 : 4.5, 10), mat); body.rotation.x = Math.PI / 2; g.add(body);
    if (mode === 'plane') { const w = new THREE.Mesh(new THREE.BoxGeometry(10, 0.15, 1.4), mat); w.position.y = 0.4; g.add(w); }
    else { const r = new THREE.Mesh(new THREE.BoxGeometry(8, 0.08, 0.3), new THREE.MeshLambertMaterial({ color: 0x222222 })); r.position.y = 1.0; g.add(r); g.userData.rotor = r; }
    return g;
  }
  // on foot, on a bike, on the train: a person in your colour
  const m = personMesh(color, '#2d3440');
  if (mode === 'bike') {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 1.1), new THREE.MeshLambertMaterial({ color: 0x222222 })); frame.position.set(0, 0.6, 0);
    m.add(frame);
    for (const z of [-0.55, 0.55]) { const w = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.04, 6, 16), new THREE.MeshLambertMaterial({ color: 0x111111 })); w.rotation.y = Math.PI / 2; w.position.set(0, 0.35, z); m.add(w); }
  }
  return m;
}

const APP = 'grand-theft-meeuw-nijmegen';
const SERVER_ID = 'srv';          // the server's name in a room
const TRYSTERO = 'https://cdn.jsdelivr.net/npm/trystero@0.27.0/+esm';
const MAX_PLAYERS = 12;
const MAX_MONEY = 1000000000;
const MAX_HEALTH = 100;
const RESPAWN_SECONDS = 4;
const DROP_TTL = 120000;
const DROP_DISTANCE = 3.2;
const MODES = ['foot', 'bike', 'horse', 'car', 'boat', 'plane', 'bird', 'heli', 'train', 'bus'];
const money = (v) => Math.round((num(v, 0, MAX_MONEY) ?? 0) * 100) / 100;
const sameMoney = (a, b) => Math.abs(a - b) < 0.001;
const dropId = (v) => {
  const id = clean(v, 80);
  return id && id === String(v) ? id : null;
};

export function multiplayerDamage(id) {
  const w = WEAPONS[id];
  if (!w) return 0;
  if (w.gun) return w.pellets ? 55 : 38;
  if (w.ranged) return 24;
  if (w.campfire) return 4;
  if (w.area) return 8;
  return Math.max(6, Math.min(50, Math.round(8 + (w.power || 1) * 10)));
}

function multiplayerRange(w) {
  return w.gun ? 45 : w.ranged ? 22 : w.area ? w.area : (w.reach || 1.6) + 0.4;
}

function moneyDropMesh(amount) {
  const group = new THREE.Group();
  const cash = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.32, 0.8), new THREE.MeshLambertMaterial({ color: 0x55c878 }));
  cash.position.y = 0.35; group.add(cash);
  const band = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.36, 0.18), new THREE.MeshLambertMaterial({ color: 0xe8f5b0 }));
  band.position.y = 0.35; group.add(band);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 12, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0x70ff90, transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending }));
  beam.position.y = 6; group.add(beam);
  const tag = nameTag(`€ ${Math.round(amount).toLocaleString('nl-NL')}`, '#8df07a');
  tag.position.y = 1.55; tag.scale.set(3.2, 0.8, 1); group.add(tag);
  group.userData.spinner = cash;
  return group;
}

function disposeDrop(mesh) {
  if (!mesh) return;
  mesh.traverse(o => {
    o.geometry?.dispose();
    if (o.material) {
      o.material.map?.dispose();
      o.material.dispose();
    }
  });
}

function poopMesh() {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), new THREE.MeshLambertMaterial({ color: 0xf5f1dc }));
  mesh.scale.set(1, 1.35, 1);
  return mesh;
}

function poopSplatMesh(position) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.65, 10, 6), new THREE.MeshLambertMaterial({ color: 0xf5f1dc, transparent: true, opacity: 0.88, depthWrite: false }));
  mesh.position.set(position.x, position.y, position.z);
  mesh.scale.set(1.35, 0.22, 1.05);
  mesh.rotation.y = Math.random() * Math.PI * 2;
  return mesh;
}

export class Multiplayer {
  constructor(scene, api) {
    this.scene = scene; this.api = api;
    this.id = Math.random().toString(36).slice(2, 10);       // this tab, for the others
    this.others = new Map();          // player id -> { group, body, mode, ... }
    this.remote = new Map();          // player id -> { st, t, via }
    this.links = [];                  // active connections
    this.t = 0; this.sendT = 0;
    this.health = MAX_HEALTH; this.dead = false; this.respawnT = 0; this.deathInfo = null;
    this.localMoney = 0; this.localPlayer = null; this.localMode = 'foot';
    this.drops = new Map(); this.dropSeq = 0; this.attackSeq = 0; this.dropSyncT = 0;
    this.poops = new Map(); this.poopSplats = []; this.poopSeq = 0; this.poopCool = 0;
    this.seenAttacks = new Map(); this.seenEvents = new Map();
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem('nijmegen3d.mp')) || {}; } catch {}
    this.name = clean(saved.name) || 'Meeuw ' + Math.floor(100 + Math.random() * 900);
    this.color = COLORS.includes(saved.color) ? saved.color : COLORS[Math.floor(Math.random() * COLORS.length)];
    this.code = clean(saved.code, 24).toLowerCase().replace(/[^a-z0-9_.-]/g, '');
    this.enabled = saved.enabled !== false;
    this.onChange = null;
    addEventListener('pagehide', () => this.sendAll({ id: this.id, bye: 1 }));
    this.connect();
  }
  save() { try { localStorage.setItem('nijmegen3d.mp', JSON.stringify({ name: this.name, color: this.color, code: this.code, enabled: this.enabled })); } catch {} }

  // ---- connections
  async connect() {
    const gen = this.gen = (this.gen || 0) + 1;
    await this.disconnect();
    if (!this.enabled) { this.onChange?.(); return; }
    const roomName = this.code ? 'kamer-' + this.code : 'lobby';
    // tabs of this browser
    try {
      const bc = new BroadcastChannel(APP + '-' + roomName);
      bc.onmessage = (e) => this.ingest(e.data, 'tab');
      this.links.push({ kind: 'tab', send: (d) => bc.postMessage(d), close: () => bc.close() });
    } catch { /* no BroadcastChannel */ }
    // the game server
    this.links.push(serverLink(roomName, { onMessage: (d) => this.ingest(d, 'server'), onChange: () => { this.sendT = 0; this.onChange?.(); } }));
    this.onChange?.();
    // peer to peer over the internet
    let p2p = false;
    try {
      const { joinRoom } = await import(TRYSTERO);
      if (gen !== this.gen) return;
      const cfg = { appId: APP, identity: 'none', maxUsers: MAX_PLAYERS };
      if (this.code) cfg.password = 'gtm-' + this.code;
      const room = joinRoom(cfg, roomName);
      const act = room.makeAction('st');
      act.onMessage((d) => this.ingest(d, 'net'));
      room.onPeerJoin?.(() => { this.sendT = 0; this.onChange?.(); });
      room.onPeerLeave?.(() => this.onChange?.());
      room.onError?.((e) => console.warn('samen spelen:', e?.code || e));
      this.links.push({ kind: 'net', send: (d) => { act.send(d).catch(() => {}); }, close: () => room.leave(), peers: () => Object.keys(room.getPeers()).length });
      p2p = true;
    } catch (e) { console.warn('samen spelen: geen peer-to-peer', e); }
    if (gen !== this.gen) return;
    // the Claude artifact room as well, for when the artifact page cannot reach the relays
    if (typeof window.claude?.use === 'function') {
      try {
        const lobby = await window.claude.use('room');
        if (lobby && gen === this.gen) {
          const room = this.code ? await lobby.join('gtm-' + this.code) : lobby;
          this.links.push({ kind: 'claude', room, send: (d) => { room.presence({ s: d }).catch(() => {}); }, close: () => { if (room !== lobby) room.leave().catch(() => {}); else room.presence({ s: null }).catch(() => {}); } });
        }
      } catch { /* no artifact room */ }
    }
    this.onChange?.();
  }
  async disconnect() {
    this.sendAll({ id: this.id, bye: 1 });
    for (const l of this.links) { try { await l.close(); } catch {} }
    this.links = [];
    for (const k of [...this.others.keys()]) this.drop(k);
    this.remote.clear();
    this.clearDrops();
    this.clearPoops();
  }
  sendAll(d) { for (const l of this.links) { try { l.send(d); } catch {} } }

  // a group code: only players with the same code see each other
  async setCode(code) {
    code = clean(code, 24).toLowerCase().replace(/[^a-z0-9_.-]/g, '');
    if (code === this.code) return;
    this.code = code; this.save();
    await this.connect();
  }
  async setEnabled(on) { this.enabled = !!on; this.save(); await this.connect(); }
  setName(n) { const c = clean(n); if (c) { this.name = c; this.save(); } }
  setColor(c) { if (COLORS.includes(c)) { this.color = c; this.save(); } }
  get online() { return this.enabled && this.links.length > 0; }
  get via() {
    const k = this.links.map(l => l.kind);
    return this.serverLive ? 'de server' : k.includes('net') ? 'internet' : k.includes('claude') ? 'Claude' : k.includes('tab') ? 'dit apparaat' : '';
  }
  get serverLive() { return this.links.some(l => l.kind === 'server' && l.live); }
  count() { return this.remote.size; }
  getMoney() { return money(this.api.getMoney ? this.api.getMoney() : this.localMoney); }
  setMoney(value) {
    const valueClean = money(value);
    this.localMoney = valueClean;
    if (this.api.setMoney) this.api.setMoney(valueClean);
  }
  addMoney(value) {
    const amount = money(value);
    if (this.api.addMoney) this.api.addMoney(amount);
    else this.setMoney(this.getMoney() + amount);
    this.localMoney = this.getMoney();
  }
  player() { return this.api.getPlayer?.() || this.localPlayer; }
  mode() { return this.api.getMode?.() || this.localMode; }
  hasSmartphone() { return this.api.hasSmartphone ? !!this.api.hasSmartphone() : true; }
  players() {
    return [...this.remote.entries()].map(([id, r]) => {
      const o = this.others.get(id);
      return { id, x: o?.group.position.x ?? r.st.x, y: o?.group.position.y ?? r.st.y, z: o?.group.position.z ?? r.st.z, n: r.st.n, c: r.st.c, money: r.st.money, hp: r.st.hp, dead: r.st.dead, m: r.st.m, voice: r.st.voice };
    });
  }
  leaderboard() {
    if (!this.enabled || !this.remote.size) return [];
    return [{ id: this.id, n: this.name, c: this.color, money: this.getMoney(), hp: this.health, dead: this.dead, self: true }, ...this.players()]
      .sort((a, b) => b.money - a.money || a.n.localeCompare(b.n));
  }
  mapDots() {
    if (!this.hasSmartphone()) return [];
    return this.players().map(o => ({ x: o.x, z: o.z, c: o.c, n: o.n, dead: o.dead }));
  }
  dots() { return this.mapDots(); }
  dropDots() { return [...this.drops.values()].filter(d => !d.claimed && !d.expired).map(d => ({ x: d.x, z: d.z, i: '💶', amount: d.amount, id: d.id })); }

  eventSeen(key, ttl = 30000) {
    const now = performance.now();
    if (this.seenEvents.has(key)) return true;
    this.seenEvents.set(key, now);
    for (const [k, t] of this.seenEvents) if (now - t > ttl) this.seenEvents.delete(k);
    return false;
  }
  serializeDrop(d) { return { dropId: d.id, owner: d.owner, amount: d.amount, x: d.x, y: d.y, z: d.z, createdAt: d.createdAt }; }
  validDrop(data) {
    if (!data || typeof data !== 'object') return null;
    const id = dropId(data.dropId), owner = clean(data.owner, 16);
    const amount = num(data.amount, 0, MAX_MONEY), x = num(data.x, -500, 17500), y = num(data.y, -50, 2000), z = num(data.z, -500, 17500);
    const createdAt = num(data.createdAt, 0, 4e12);
    if (!id || !owner || owner !== String(data.owner) || amount === null || amount <= 0 || x === null || y === null || z === null || createdAt === null) return null;
    return { id, owner, amount: money(amount), x, y, z, createdAt };
  }
  addDrop(data, claimed = false, winner = null) {
    if (!data || this.drops.has(data.id)) return this.drops.get(data.id) || null;
    const d = { ...data, claimed, expired: false, winner, completed: false, credited: false, mesh: null, lastClaim: 0, receivedAt: performance.now() };
    if (!claimed) {
      d.mesh = moneyDropMesh(d.amount);
      d.mesh.position.set(d.x, d.y, d.z);
      this.scene.add(d.mesh);
    }
    this.drops.set(d.id, d);
    this.onChange?.();
    return d;
  }
  removeDropMesh(d) {
    if (!d?.mesh) return;
    this.scene.remove(d.mesh);
    disposeDrop(d.mesh);
    d.mesh = null;
  }
  clearDrops() {
    for (const d of this.drops.values()) this.removeDropMesh(d);
    this.drops.clear();
  }
  clearPoops() {
    for (const p of [...this.poops.values()]) this.removePoop(p);
    for (const splat of this.poopSplats) { this.scene.remove(splat.mesh); disposeDrop(splat.mesh); }
    this.poopSplats = [];
  }
  removePoop(p) {
    if (!p) return;
    if (p.mesh) { this.scene.remove(p.mesh); disposeDrop(p.mesh); p.mesh = null; }
    this.poops.delete(poopKey(p.data.owner, p.data.poopId));
  }
  addPoop(data) {
    const key = poopKey(data.owner, data.poopId);
    if (this.poops.has(key)) return this.poops.get(key);
    if (this.poops.size >= MAX_POOPS) this.removePoop(this.poops.values().next().value);
    const mesh = poopMesh();
    mesh.position.set(data.x, data.y, data.z);
    this.scene.add(mesh);
    const p = { data, t: 0, mesh, hitSent: false };
    this.poops.set(key, p);
    return p;
  }
  addPoopSplat(position) {
    const mesh = poopSplatMesh(position);
    this.scene.add(mesh);
    this.poopSplats.push({ mesh, t: 0 });
    while (this.poopSplats.length > 24) {
      const old = this.poopSplats.shift();
      this.scene.remove(old.mesh); disposeDrop(old.mesh);
    }
  }
  firePoop(player) {
    if (this.mode() !== 'bird' || this.dead || this.poopCool > 0 || !player?.pos) return false;
    const poopId = `${this.id}-poop-${++this.poopSeq}-${Date.now().toString(36)}`;
    const data = createPoop(player, this.id, poopId);
    if (!validPoop(data)) return false;
    this.poopCool = POOP_COOLDOWN;
    this.addPoop(data);
    this.sendAll({ type: 'poop', id: this.id, poop: data });
    this.api.onPoopFired?.(data);
    return true;
  }
  receivePoop(d) {
    const data = validPoop(d.poop);
    if (!data || data.owner !== d.id || !this.remote.has(d.id)) return;
    if (this.eventSeen(`poop:${d.id}:${data.poopId}`)) return;
    this.addPoop(data);
  }
  receivePoopHit(d) {
    if (d.target !== this.id || this.dead) return;
    const attacker = this.remote.get(d.id);
    const impact = validatePoopHit(d, attacker?.st, this.player()?.pos);
    if (!impact || impact.poop.owner !== d.id) return;
    if (this.eventSeen(`poopHit:${d.id}:${impact.poop.poopId}`)) return;
    this.removePoop(this.poops.get(poopKey(d.id, impact.poop.poopId)));
    this.addPoopSplat(impact.hit);
    this.api.onPoop?.(attacker.st.n || 'Een medespeler');
    this.sendAll({ type: 'poopAck', id: this.id, target: d.id, owner: d.id, victim: this.id, poopId: impact.poop.poopId, poop: impact.poop, t: impact.t, hit: impact.hit, name: this.name });
    this.sendT = 0;
  }
  receivePoopAck(d) {
    if (d.victim !== d.id || d.target !== d.owner || !this.remote.has(d.id)) return;
    if (d.target !== this.id && !this.remote.has(d.target)) return;
    const impact = validPoopImpact(d);
    if (!impact || impact.poop.owner !== d.owner || impact.poop.poopId !== d.poopId) return;
    const pending = this.poops.get(poopKey(d.owner, impact.poop.poopId));
    if (d.target === this.id && (!pending || !pending.hitSent)) return;
    if (this.eventSeen(`poopAck:${d.id}:${impact.poop.poopId}`)) return;
    this.removePoop(pending);
    this.addPoopSplat(impact.hit);
    if (d.target === this.id) this.api.onPoopConfirmed?.(d.id, clean(d.name) || 'een speler');
  }
  hitNpc(position) {
    for (const npc of this.api.getPeds?.() || []) {
      if (!npc?.pos || npc.state === 'down') continue;
      if (Math.hypot(npc.pos.x - position.x, npc.pos.z - position.z) < POOP_RADIUS && Math.abs(npc.pos.y + 1 - position.y) < 1.8) {
        npc.state = 'flee'; npc.t = Math.max(npc.t || 0, 2.5);
        this.api.onPoopNpc?.(npc);
        return true;
      }
    }
    return false;
  }
  updatePoops(dt, active) {
    this.poopCool = Math.max(0, this.poopCool - dt);
    for (const p of [...this.poops.values()]) {
      p.t += dt;
      const position = poopPosition(p.data, p.t);
      if (p.mesh) {
        p.mesh.position.set(position.x, position.y, position.z);
        p.mesh.rotation.z += dt * 8;
      }
      if (active && p.data.owner === this.id && !p.hitSent) {
        let target = null;
        for (const [id, remote] of this.remote) {
          if (remote.st.dead) continue;
          if (Math.hypot(remote.st.x - position.x, remote.st.z - position.z) < POOP_RADIUS && Math.abs(remote.st.y + 1 - position.y) < 2) { target = id; break; }
        }
        if (target) {
          p.hitSent = true;
          if (p.mesh) { this.scene.remove(p.mesh); disposeDrop(p.mesh); p.mesh = null; }
          this.sendAll({ type: 'poopHit', id: this.id, target, poop: p.data, t: p.t, hit: position });
          continue;
        }
        if (this.hitNpc(position)) { this.addPoopSplat(position); this.removePoop(p); continue; }
      }
      const ground = this.api.surfaceAt ? this.api.surfaceAt(position.x, position.z, position.y + 1) : 0;
      if (position.y <= ground + 0.08 || p.t >= POOP_TTL) {
        if (!p.hitSent) this.addPoopSplat({ x: position.x, y: ground + 0.1, z: position.z });
        this.removePoop(p);
      }
    }
    for (const splat of [...this.poopSplats]) {
      splat.t += dt;
      splat.mesh.material.opacity = Math.max(0, 0.88 - Math.max(0, splat.t - 5) / 3 * 0.88);
      if (splat.t >= 8) {
        this.scene.remove(splat.mesh); disposeDrop(splat.mesh);
        this.poopSplats.splice(this.poopSplats.indexOf(splat), 1);
      }
    }
  }
  authorityFor(d) {
    if (this.serverLive) return SERVER_ID;      // the server decides who was first
    if (d.owner === this.id || this.remote.has(d.owner)) return d.owner;
    return [this.id, ...this.remote.keys()].sort()[0] || d.owner;
  }
  isAuthority(d) { return this.authorityFor(d) === this.id; }
  sendClaimed(d) {
    if (!d.winner) return;
    this.sendAll({ type: 'claimed', id: this.id, authority: this.id, drop: this.serializeDrop(d), winner: d.winner });
  }
  completeClaim(d, winner) {
    if (!d || d.completed || d.expired) return;
    d.claimed = true; d.completed = true; d.winner = winner;
    this.removeDropMesh(d);
    if (winner === this.id && !d.credited) {
      d.credited = true;
      this.addMoney(d.amount);
      this.api.toast?.(`💶 Je hebt € ${Math.round(d.amount).toLocaleString('nl-NL')} opgepakt!`);
      this.api.onClaim?.(d.amount, d);
    }
    this.sendT = 0;
    this.onChange?.();
  }
  authorizeClaim(d, winner) {
    if (!d || d.expired) return;
    if (d.completed) { if (d.winner) this.sendClaimed(d); return; }
    if (winner !== this.id && !this.remote.has(winner)) return;
    d.winner = winner;
    this.sendClaimed(d);
    this.completeClaim(d, winner);
  }
  receiveDrop(d, sender) {
    const data = this.validDrop(d.drop || d);
    if (!data) return;
    const existing = this.drops.get(data.id);
    if (existing) {
      if (sender !== existing.owner && sender !== this.authorityFor(existing)) return;
      if (!sameMoney(existing.amount, data.amount) || existing.owner !== data.owner) return;
      return;
    }
    if (sender !== data.owner && sender !== this.authorityFor(data)) return;
    this.addDrop(data);
  }
  receiveClaim(d) {
    if (d.target !== this.id || !dropId(d.dropId)) return;
    const drop = this.drops.get(d.dropId);
    if (!drop || drop.expired || !this.isAuthority(drop) || d.owner !== drop.owner) return;
    if (drop.completed) { this.sendClaimed(drop); return; }
    const claimant = this.remote.get(d.id);
    if (!claimant || claimant.st.dead) return;
    const x = num(d.x, -500, 17500), y = num(d.y, -50, 2000), z = num(d.z, -500, 17500);
    if (x === null || y === null || z === null) return;
    const remoteDistance = Math.hypot(claimant.st.x - drop.x, claimant.st.z - drop.z);
    const eventDistance = Math.hypot(x - drop.x, z - drop.z);
    if (remoteDistance > DROP_DISTANCE + 3 || eventDistance > DROP_DISTANCE + 3 || Math.abs(y - drop.y) > 5 || Math.abs(claimant.st.y - drop.y) > 5) return;
    this.authorizeClaim(drop, d.id);
  }
  receiveClaimed(d) {
    const winner = clean(d.winner, 16);
    if (d.authority !== d.id || !d.drop || !winner || winner !== String(d.winner)) return;
    const data = this.validDrop(d.drop);
    if (!data) return;
    let drop = this.drops.get(data.id);
    if (!drop) {
      if (d.id !== data.owner && d.id !== this.authorityFor(data)) return;
      drop = this.addDrop(data, true, winner);
    }
    if (!drop || drop.expired || !sameMoney(drop.amount, data.amount) || drop.owner !== data.owner) return;
    if (d.id !== drop.owner && d.id !== this.authorityFor(drop)) return;
    if (drop.completed && drop.winner !== winner) return;
    this.completeClaim(drop, winner);
  }
  receiveDeath(d) {
    const eventId = clean(d.eventId, 80);
    if (d.victim !== d.id || !eventId || eventId !== String(d.eventId) || (d.killer !== null && typeof d.killer !== 'string')) return;
    const x = num(d.x, -500, 17500), y = num(d.y, -50, 2000), z = num(d.z, -500, 17500), amount = num(d.amount, 0, MAX_MONEY);
    if (x === null || y === null || z === null || amount === null) return;
    const r = this.remote.get(d.id);
    if (r && !r.st.dead && amount > r.st.money + 0.001) return;
    let drop = null;
    if (d.drop) {
      drop = this.validDrop(d.drop);
      if (!drop || drop.owner !== d.id || !sameMoney(drop.amount, amount) || Math.abs(drop.x - x) > 0.01 || Math.abs(drop.y - y) > 0.01 || Math.abs(drop.z - z) > 0.01) return;
    }
    if ((amount > 0) !== !!drop) return;
    if (d.killer === d.id) return;
    if (this.eventSeen(`death:${d.id}:${eventId}`)) return;
    if (r) Object.assign(r.st, { x, y, z, dead: true, hp: 0, money: 0 });
    if (drop) this.receiveDrop({ ...d, drop: d.drop }, d.id);
    if (d.killer === this.id) {
      this.api.onKill?.(r?.st.n || clean(d.name) || 'een speler', money(amount));
      this.api.toast?.(`💀 Je hebt ${r?.st.n || clean(d.name) || 'een speler'} neergeslagen!`);
    }
    this.onChange?.();
  }
  receiveHit(d) {
    if (d.target !== this.id || this.dead || typeof d.attackId !== 'string' || !d.attackId || d.attackId.length > 80) return;
    const attacker = this.remote.get(d.id), w = WEAPONS[d.weapon];
    if (!attacker || attacker.st.dead || !w) return;
    const key = `${d.id}:${d.attackId}`;
    if (this.seenAttacks.has(key)) return;
    const x = num(d.x, -500, 17500), y = num(d.y, -50, 2000), z = num(d.z, -500, 17500);
    const p = this.player()?.pos;
    if (x === null || y === null || z === null || !p) return;
    const distance = Math.hypot(attacker.st.x - p.x, attacker.st.z - p.z);
    const tolerance = w.gun ? 7 : w.ranged ? 6 : 3;
    if (distance > multiplayerRange(w) + tolerance || Math.abs(attacker.st.y - p.y) > 5 || Math.hypot(x - attacker.st.x, z - attacker.st.z) > 18) return;
    const damage = multiplayerDamage(d.weapon);
    if (!damage || (d.damage !== undefined && !sameMoney(num(d.damage, 0, MAX_HEALTH) ?? -1, damage))) return;
    this.seenAttacks.set(key, performance.now());
    for (const [k, t] of this.seenAttacks) if (performance.now() - t > 15000) this.seenAttacks.delete(k);
    this.health = Math.max(0, this.health - damage);
    this.api.onDamage?.(damage, attacker.st.n);
    this.sendT = 0;
    this.sendAll({ type: 'hitAck', id: this.id, target: d.id, attackId: d.attackId, damage, killed: this.health <= 0 });
    if (this.health <= 0) this.die(d.id);
    this.onChange?.();
  }
  receiveHitAck(d) {
    if (d.target !== this.id || !this.remote.has(d.id) || typeof d.attackId !== 'string') return;
    if (this.eventSeen(`ack:${d.id}:${d.attackId}`)) return;
    const damage = num(d.damage, 0, MAX_HEALTH);
    if (damage === null) return;
    this.api.onHitConfirmed?.(d.id, damage, d.killed === true);
  }
  attack(player, weaponId, w = WEAPONS[weaponId]) {
    if (!this.enabled || !this.online || this.dead || !player?.pos || !w) return 0;
    const range = multiplayerRange(w), fx = Math.sin(player.heading || 0), fz = Math.cos(player.heading || 0);
    const targets = [];
    for (const [id, r] of this.remote) {
      if (r.st.dead) continue;
      const dx = r.st.x - player.pos.x, dz = r.st.z - player.pos.z, distance = Math.hypot(dx, dz);
      if (distance > range + 1.5 || distance < 0.15 || Math.abs(r.st.y - player.pos.y) > 3) continue;
      const cos = (dx * fx + dz * fz) / distance;
      if (!w.area && cos < (w.gun ? 0.985 - 0.5 / distance : w.ranged ? 0.96 : 0.35)) continue;
      targets.push({ id, distance });
    }
    targets.sort((a, b) => a.distance - b.distance);
    const selected = w.gun || w.ranged ? targets.slice(0, 1) : targets.slice(0, w.area ? 12 : 4);
    const attackId = `${this.id}-${++this.attackSeq}-${Date.now().toString(36)}`;
    for (const target of selected) this.sendAll({ type: 'hit', id: this.id, target: target.id, attackId, weapon: weaponId, damage: multiplayerDamage(weaponId), x: player.pos.x, y: player.pos.y, z: player.pos.z, h: player.heading || 0 });
    return selected.length;
  }
  aimTarget(player, weaponId, w = WEAPONS[weaponId]) {
    if (!this.enabled || !this.online || !player?.pos || !w) return null;
    const range = multiplayerRange(w), fx = Math.sin(player.heading || 0), fz = Math.cos(player.heading || 0);
    let best = null, bestDistance = Infinity;
    for (const [id, r] of this.remote) {
      if (r.st.dead) continue;
      const dx = r.st.x - player.pos.x, dz = r.st.z - player.pos.z, distance = Math.hypot(dx, dz);
      if (distance > range || distance < 0.15 || distance >= bestDistance || Math.abs(r.st.y - player.pos.y) > 3) continue;
      const cos = (dx * fx + dz * fz) / distance;
      if (!w.area && cos < (w.gun ? 0.985 - 0.5 / distance : w.ranged ? 0.96 : 0.35)) continue;
      best = { id, pos: { x: r.st.x, y: r.st.y, z: r.st.z }, state: 'remote', remote: true }; bestDistance = distance;
    }
    return best;
  }
  die(killerId = null) {
    if (this.dead) return;
    const p = this.player()?.pos || { x: 0, y: 0, z: 0 };
    const amount = this.getMoney();
    this.dead = true; this.health = 0; this.respawnT = RESPAWN_SECONDS;
    this.deathInfo = { killerId, amount, x: p.x, z: p.z };
    this.setMoney(0);
    let drop = null;
    if (amount > 0) {
      const data = { id: `${this.id}-drop-${Date.now().toString(36)}-${++this.dropSeq}`, owner: this.id, amount, x: p.x, y: p.y, z: p.z, createdAt: Date.now() };
      drop = this.addDrop(data);
      this.sendAll({ type: 'drop', id: this.id, drop: this.serializeDrop(drop) });
    }
    this.sendAll({ type: 'death', id: this.id, eventId: `${this.id}-${Date.now().toString(36)}-${this.dropSeq}`, victim: this.id, killer: killerId, name: this.name, amount, x: p.x, y: p.y, z: p.z, drop: drop ? this.serializeDrop(drop) : null });
    this.api.onDeath?.(this.deathInfo);
    this.sendT = 0; this.onChange?.();
  }
  respawn() {
    if (!this.dead) return;
    this.dead = false; this.health = MAX_HEALTH; this.respawnT = 0; this.deathInfo = null;
    this.api.respawnPlayer?.();
    this.sendT = 0; this.onChange?.();
  }
  resetLocal() {
    this.dead = false; this.health = MAX_HEALTH; this.respawnT = 0; this.deathInfo = null; this.sendT = 0;
    this.poopCool = 0; this.clearPoops();
  }
  ingest(d, via) {
    if (!d || typeof d !== 'object' || typeof d.id !== 'string' || d.id === this.id || d.id.length > 16) return;
    if (d.id === SERVER_ID) {                  // only the server speaks as the server
      if (via !== 'server') return;
      if (d.type === 'vol') { this.api.toast?.('Deze kamer zit vol op de server.'); return; }
    }
    if (d.bye) { this.remote.delete(d.id); this.drop(d.id); this.onChange?.(); return; }
    if (d.type === 'hit') { this.receiveHit(d); return; }
    if (d.type === 'hitAck') { this.receiveHitAck(d); return; }
    if (d.type === 'death') { this.receiveDeath(d); return; }
    if (d.type === 'drop') { this.receiveDrop(d, d.id); return; }
    if (d.type === 'claim') { this.receiveClaim(d); return; }
    if (d.type === 'claimed') { this.receiveClaimed(d); return; }
    if (d.type === 'poop') { this.receivePoop(d); return; }
    if (d.type === 'poopHit') { this.receivePoopHit(d); return; }
    if (d.type === 'poopAck') { this.receivePoopAck(d); return; }
    if (d.type === 'rtc') { if (d.target === this.id) this.api.onSignal?.(d); return; }     // voice chat, see voice.js
    if (d.type) return;
    const x = num(d.x, -500, 17500), y = num(d.y, -50, 2000), z = num(d.z, -500, 17500);
    if (x === null || y === null || z === null) return;
    const isNew = !this.remote.has(d.id);
    if (isNew && this.remote.size >= MAX_PLAYERS) return;
    const previous = this.remote.get(d.id);
    const st = { x, y, z, h: num(d.h, -1e3, 1e3) ?? 0, m: MODES.includes(d.m) ? d.m : 'foot', k: typeof d.k === 'string' && Object.hasOwn(KINDS, d.k) && KINDS[d.k].base === d.m ? d.k : null, s: num(d.s, 0, 400) ?? 0, n: clean(d.n) || 'Speler', c: COLORS.includes(d.c) ? d.c : '#cccccc', money: typeof d.money === 'number' ? money(d.money) : previous?.st.money ?? 0, hp: typeof d.hp === 'number' ? num(d.hp, 0, MAX_HEALTH) ?? MAX_HEALTH : previous?.st.hp ?? MAX_HEALTH, dead: typeof d.dead === 'boolean' ? d.dead : previous?.st.dead ?? false, voice: d.v === 1 };
    this.remote.set(d.id, { st, t: performance.now(), via });
    if (isNew || !previous || previous.st.money !== st.money || previous.st.hp !== st.hp || previous.st.dead !== st.dead || previous.st.n !== st.n || previous.st.c !== st.c || previous.st.voice !== st.voice) this.onChange?.();
  }

  drop(id) {
    const o = this.others.get(id);
    if (!o) return;
    this.scene.remove(o.group);
    this.others.delete(id);
  }
  sendState(veh = this.player(), mode = this.mode()) {
    if (!veh?.pos) return;
    const p = veh.pos;
    this.sendAll({ id: this.id, x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10, z: Math.round(p.z * 10) / 10, h: Math.round((veh.heading || 0) * 100) / 100, m: mode, ...(veh.kind ? { k: veh.kind.id } : {}), s: Math.round(Math.abs(veh.speed || 0)), n: this.name, c: this.color, money: this.getMoney(), hp: Math.round(this.health), dead: this.dead, ...(this.api.voiceOn?.() ? { v: 1 } : {}) });
  }
  updateDrops(dt) {
    const now = performance.now(), p = this.player()?.pos, mode = this.mode();
    for (const d of [...this.drops.values()]) {
      const age = Date.now() - d.createdAt;
      if (!d.completed && age > DROP_TTL) {
        d.expired = true; d.completed = true; this.removeDropMesh(d); this.onChange?.(); continue;
      }
      if (d.completed && age > DROP_TTL + 300000) { this.removeDropMesh(d); this.drops.delete(d.id); continue; }
      if (!d.mesh) continue;
      d.mesh.userData.spinner.rotation.y += dt * 2.5;
      d.mesh.position.y = d.y + Math.sin(this.t * 3 + d.x) * 0.12;
      if (d.claimed || d.expired || this.dead || mode !== 'foot' || !p || Math.hypot(p.x - d.x, p.z - d.z) > DROP_DISTANCE || Math.abs(p.y - d.y) > 4) continue;
      if (now - d.lastClaim < 800) continue;
      d.lastClaim = now;
      const authority = this.authorityFor(d);
      if (authority === this.id) this.authorizeClaim(d, this.id);
      else this.sendAll({ type: 'claim', id: this.id, target: authority, owner: d.owner, dropId: d.id, x: p.x, y: p.y, z: p.z });
    }
  }
  update(dt, veh, mode, active = true) {
    this.t += dt;
    this.localPlayer = veh; this.localMode = mode;
    this.updatePoops(dt, active);
    if (this.dead) {
      this.respawnT -= dt;
      if (this.respawnT <= 0) {
        this.respawn();
        veh = this.player(); mode = this.mode();
        this.localPlayer = veh; this.localMode = mode;
      }
    }
    this.updateDrops(dt);
    if (!this.links.length) return;
    this.sendT -= dt;
    if (this.sendT <= 0) { this.sendT = 0.1; this.sendState(veh, mode); }
    for (const l of this.links) {
      if (l.kind !== 'claude') continue;
      for (const peer of l.room.peers()) if (!peer.sameTab && peer.kind === 'viewer' && peer.presence?.s) this.ingest(peer.presence.s, 'claude');
    }
    const now = performance.now();
    for (const [id, r] of this.remote) if (now - r.t > 6000) { this.remote.delete(id); this.drop(id); this.onChange?.(); }
    this.dropSyncT -= dt;
    if (this.dropSyncT <= 0) {
      this.dropSyncT = 2;
      for (const d of this.drops.values()) if (!d.completed && this.isAuthority(d)) this.sendAll({ type: 'drop', id: this.id, drop: this.serializeDrop(d) });
    }
    for (const [id, r] of this.remote) {
      const { x, y, z, h, m, k, c: color, n: name, dead, hp } = r.st;
      let o = this.others.get(id);
      if (!o || o.mode !== m || o.kind !== k || o.color !== color || o.name !== name || o.dead !== dead) {
        if (o) this.scene.remove(o.group);
        const group = new THREE.Group();
        const body = vehicleMesh(m, color, k ? KINDS[k] : null); group.add(body);
        const tag = nameTag(name + (dead ? ' 💀' : ''), color);
        tag.position.y = k ? 4.4 : m === 'car' ? 3 : m === 'plane' || m === 'heli' ? 4 : 2.7; group.add(tag);
        group.position.set(x, y, z); group.rotation.y = h; group.rotation.z = dead ? Math.PI / 2 : 0;
        this.scene.add(group);
        o = { group, body, mode: m, kind: k, color, name, dead, hp, phase: 0 };
        this.others.set(id, o);
      }
      Object.assign(o, { x, y, z, h, s: r.st.s, dead, hp });
      o.group.rotation.z = dead ? Math.PI / 2 : 0;
    }
    const a = 1 - Math.exp(-dt * 10);
    for (const o of this.others.values()) {
      const G = o.group;
      if (Math.hypot(o.x - G.position.x, o.z - G.position.z) > 60) G.position.set(o.x, o.y, o.z);
      else { G.position.x += (o.x - G.position.x) * a; G.position.y += (o.y - G.position.y) * a; G.position.z += (o.z - G.position.z) * a; }
      let dh = o.h - G.rotation.y; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
      G.rotation.y += dh * a;
      o.phase += dt * Math.min(12, 2 + o.s * 1.2);
      const b = o.body;
      if (b.userData.legs && (o.mode === 'foot' || o.mode === 'train' || o.mode === 'bus')) {
        const sw = Math.sin(o.phase) * Math.min(0.8, o.s * 0.15);
        b.userData.legs[0].rotation.x = sw; b.userData.legs[1].rotation.x = -sw; b.userData.arms[0].rotation.x = -sw * 0.8; b.userData.arms[1].rotation.x = sw * 0.8;
      }
      if (b.userData.wl) { const f = Math.sin(o.phase * 1.6) * 0.5; b.userData.wl.rotation.z = f; b.userData.wr.rotation.z = -f; }
      if (b.userData.rotor) b.userData.rotor.rotation.y += dt * 30;
    }
  }
}
