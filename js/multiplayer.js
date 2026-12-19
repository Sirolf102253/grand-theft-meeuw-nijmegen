// Samen spelen: players see each other walk, drive and fly. Each player sends where they are ten
// times a second, to everyone in the same room. Three ways to reach the others, used side by side:
//  - over the internet, peer to peer (WebRTC via Trystero; public Nostr relays only introduce the
//    browsers to each other, the game data goes directly from browser to browser), anywhere;
//  - the Claude artifact's live room, when the game runs as an artifact (in case peer to peer is blocked there);
//  - a BroadcastChannel between tabs of the same browser.
// A room code makes a private room (the code is also the password of the introduction).
import * as THREE from 'three';
import { personMesh, horseMesh, trafficCarGeo, vcMat } from './game.js';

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

function vehicleMesh(mode, color) {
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
const TRYSTERO = 'https://cdn.jsdelivr.net/npm/trystero@0.27.0/+esm';
const MAX_PLAYERS = 12;
const MODES = ['foot', 'bike', 'horse', 'car', 'boat', 'plane', 'bird', 'heli', 'train', 'bus'];

export class Multiplayer {
  constructor(scene, api) {
    this.scene = scene; this.api = api;
    this.id = Math.random().toString(36).slice(2, 10);       // this tab, for the others
    this.others = new Map();          // player id -> { group, body, mode, ... }
    this.remote = new Map();          // player id -> { st, t, via }
    this.links = [];                  // active connections
    this.t = 0; this.sendT = 0;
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
    return k.includes('net') ? 'internet' : k.includes('claude') ? 'Claude' : k.includes('tab') ? 'dit apparaat' : '';
  }
  // how many others are here
  count() { return this.others.size; }

  // a state that came in from somewhere: check it before it touches the scene
  ingest(d, via) {
    if (!d || typeof d !== 'object' || typeof d.id !== 'string' || d.id === this.id || d.id.length > 16) return;
    if (d.bye) { this.remote.delete(d.id); this.drop(d.id); this.onChange?.(); return; }
    const x = num(d.x, -500, 17500), y = num(d.y, -50, 2000), z = num(d.z, -500, 17500);
    if (x === null || y === null || z === null) return;
    const isNew = !this.remote.has(d.id);
    if (isNew && this.remote.size >= MAX_PLAYERS) return;
    this.remote.set(d.id, {
      st: { x, y, z, h: num(d.h, -1e3, 1e3) ?? 0, m: MODES.includes(d.m) ? d.m : 'foot', s: num(d.s, 0, 400) ?? 0, n: clean(d.n) || 'Speler', c: COLORS.includes(d.c) ? d.c : '#cccccc' },
      t: performance.now(), via,
    });
    if (isNew) this.onChange?.();
  }

  drop(id) {
    const o = this.others.get(id);
    if (!o) return;
    this.scene.remove(o.group);
    this.others.delete(id);
  }

  update(dt, veh, mode) {
    this.t += dt;
    if (!this.links.length) return;
    // share where I am, ten times a second
    this.sendT -= dt;
    if (this.sendT <= 0) {
      this.sendT = 0.1;
      const p = veh.pos;
      this.sendAll({ id: this.id, x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10, z: Math.round(p.z * 10) / 10, h: Math.round((veh.heading || 0) * 100) / 100, m: mode, s: Math.round(Math.abs(veh.speed || 0)), n: this.name, c: this.color });
    }
    // players in the artifact room arrive as presence
    for (const l of this.links) {
      if (l.kind !== 'claude') continue;
      for (const peer of l.room.peers()) if (!peer.sameTab && peer.kind === 'viewer' && peer.presence?.s) this.ingest(peer.presence.s, 'claude');
    }
    // whoever has been quiet for six seconds has gone
    const now = performance.now();
    for (const [id, r] of this.remote) if (now - r.t > 6000) { this.remote.delete(id); this.drop(id); this.onChange?.(); }
    for (const [id, r] of this.remote) {
      const { x, y, z, h, m, c: color, n: name } = r.st;
      let o = this.others.get(id);
      if (!o || o.mode !== m || o.color !== color || o.name !== name) {
        if (o) this.scene.remove(o.group);
        const group = new THREE.Group();
        const body = vehicleMesh(m, color); group.add(body);
        const tag = nameTag(name, color);
        tag.position.y = m === 'car' ? 3 : m === 'plane' || m === 'heli' ? 4 : 2.7; group.add(tag);
        group.position.set(x, y, z); group.rotation.y = h;
        this.scene.add(group);
        o = { group, body, mode: m, color, name, phase: 0 };
        this.others.set(id, o);
      }
      Object.assign(o, { x, y, z, h, s: r.st.s });
    }
    // glide towards the latest position, so ten updates a second look smooth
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
  // minimap and the menu list
  dots() { return [...this.others.values()].map(o => ({ x: o.group.position.x, z: o.group.position.z, c: o.color, n: o.name })); }
}
