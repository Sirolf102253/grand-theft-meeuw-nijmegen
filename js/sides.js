// Side activities (cafés, darts, hairdresser, property, the falconer) and the secrets of the city.
import * as THREE from 'three';
import { personMesh, animatePerson, coloredBox, cylinderPart, addTo, PLAYER_SKINS } from './game.js';
import { nearestShop } from './shops.js';
import { pointInBuilding } from './world.js';
import {
  BARS, TOASTS, WAKE, HAIRS, DYES, CUT, DYE, dartScore, gerritThrow, DART_STAKE, DART_ROUNDS, GERRIT, HOMES, till, POOPS, POOP_WINDOW, HUNT, HUNT_PAY,
  between, KAREL, KAREL_LINES, MOENEN, MOENEN_WIN, MOENEN_LOSE, UFO, BUNKER, GULLS, SECRETS,
} from './sidesData.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const $ = (id) => document.getElementById(id);
const lam = (color) => new THREE.MeshLambertMaterial({ color });
const euro = (n) => `€ ${Math.round(n).toLocaleString('nl-NL')}`;
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export class Sides {
  constructor(x) {
    this.x = x; this.ctx = x.ctx; this.game = x.game; this.world = x.world; this.scene = x.scene; this.sound = x.sound;
    this.signs = HOMES.map(h => ({ h, pos: null, mesh: null, tryT: 0 }));
    this.poops = []; this.hunt = null; this.ghosts = {}; this.passT = 0; this.shopT = 0; this.shop = null;
    this.looks = Object.fromEntries(Object.entries(PLAYER_SKINS).map(([k, v]) => [k, { hair: v.hair, hairStyle: v.hairStyle }]));
    this.applyHair(false);
    $('dartThrow').onclick = (e) => { e.stopPropagation(); this.throwDart(); };
    $('dartBoard').onclick = () => this.throwDart();
  }
  get s() { return this.x.state; }
  update(dt, real) {
    if (!this.drawn) { this.drawn = true; if (this.s.hair) this.ctx.redraw(); }      // your haircut from last time
    const v = this.ctx.veh(), mode = this.ctx.mode();
    if ((this.shopT -= real) <= 0) { this.shopT = 0.4; this.shop = mode === 'foot' && !this.world.room ? nearestShop(this.world, v.pos.x, v.pos.z, 5) : null; }
    this.updateHomes(real, v.pos); this.updateHunt(dt, v, mode); this.updateSecrets(dt, v, mode); this.updateRoom(v, mode);
  }
  action(v, mode) {
    if (mode !== 'foot') return null;
    const p = v.pos;
    if (this.world.room) {
      if (dist(p, this.chest) < 2.2 && !this.s.eggs.bunker) return { label: 'schatkist van de meeuwen openen', touch: 'Kist', run: () => this.openChest() };
      if (dist(p, this.hatch) < 2) return { label: 'terug naar buiten', touch: 'Omhoog', run: () => this.leaveRoom() };
      return null;
    }
    if (dist(p, BUNKER) < 9 && !this.game.stars) return { label: 'een luik in de bunker…', touch: 'Luik', run: () => this.enterRoom() };
    if (this.ghosts.karel && dist(p, KAREL) < 5) return { label: 'Karel de Grote aanspreken', touch: 'Majesteit', run: () => this.talkKarel() };
    if (this.ghosts.moenen && dist(p, MOENEN) < 5) return { label: `dobbelen met Moenen (${euro(MOENEN.stake)})`, touch: 'Dobbel', run: () => this.dice() };
    const home = this.signs.find(q => q.mesh && dist(p, q.pos) < 3.5);
    if (home) return { label: this.s.homes[home.h.id] ? `kas van ${home.h.name}` : `${home.h.name} (te koop)`, touch: 'Pand', run: () => this.openHome(home.h) };
    if (this.shop && BARS.has(this.shop[6])) return { label: 'aan de bar', touch: 'Bar', run: () => this.openBar(this.shop) };
    if (this.shop?.[6] === 'hairdresser') return { label: 'naar de kapper', touch: 'Knippen', run: () => this.openHair() };
    return null;
  }

  // ---------------------------------------------------------- the café
  openBar(shop) {
    const g = this.game, again = () => this.openBar(shop), pay = (n) => { if (g.money < n) { this.ctx.toast('“Poffen? Hier? Nee jong.”'); return false; } this.x.pay(-n); return true; };
    this.x.choose(`🍺 ${shop[7] || 'Het café'}`, `“Zeg het maar!” Je staat op tipsy ${g.tipsy.toFixed(0)} van 5. Bij vijf gaat het licht uit.`, [
      { dot: '#f2b632', title: 'Pilske', sub: '€ 3', run: () => { if (!pay(3)) return; g.tipsy = Math.min(5, g.tipsy + 1); this.sound.ding(); this.ctx.toast(`🍺 ${pick(TOASTS)}`, 2.5); if (!this.blackout()) again(); } },
      { dot: '#6b4a2a', title: 'Sterke koffie', sub: '€ 2 · twee tipsy eraf', off: g.tipsy < 0.5, run: () => { if (!pay(2)) return; g.tipsy = Math.max(0, g.tipsy - 2); this.sound.ding(); again(); } },
      { dot: '#c8102e', title: 'Darten tegen Ome Gerrit', sub: `Inzet ${euro(DART_STAKE)}, winnaar krijgt alles${this.s.darts ? ` · ${this.s.darts}× gewonnen` : ''}`, off: g.money < DART_STAKE, run: () => this.startDarts() },
    ]);
  }
  // one too many: the lights go out and you wake up somewhere else
  blackout() {
    const g = this.game;
    if (g.tipsy < 4.9 || g.mission?.type === 'kroeg' || this.out) return false;
    this.out = true; this.ctx.closePanels(); $('blackout').className = 'show';
    setTimeout(() => {
      const at = pick(WAKE), lost = Math.min(g.money, 10 + Math.floor(Math.random() * 40)); this.x.pay(-lost); g.tipsy = 0; this.out = false;
      this.ctx.goTo(at.x, at.z); this.x.report('kater', { n: lost });
      this.ctx.toast(`🥴 ${at.n} Er is ${euro(lost)} weg uit je zak.`, 7); $('blackout').className = '';
    }, 1500);
    return true;
  }

  // ---------------------------------------------------------- darts
  startDarts() {
    this.x.pay(-DART_STAKE);
    this.dart = { round: 1, left: 3, me: 0, him: 0, hits: [], t: 0, busy: false, say: pick(GERRIT), done: false };
    this.ctx.openPanel('darts'); this.dartText(); cancelAnimationFrame(this.dartRaf);
    let last = performance.now();
    const loop = (now) => { if (!$('darts').classList.contains('show')) { this.dart = null; return; } this.dart.t += Math.min(0.05, (now - last) / 1000); last = now; this.drawDarts(); this.dartRaf = requestAnimationFrame(loop); };
    this.dartRaf = requestAnimationFrame(loop);
  }
  dartAim() { const d = this.dart, w = 1 + this.game.tipsy * 0.35, t = d.t * (1.5 + d.round * 0.25); return [Math.sin(t * 1.7) * 0.5 * w + Math.sin(t * 3.1) * 0.08, 0.35 + Math.cos(t * 1.27) * 0.62 * w + Math.cos(t * 2.3) * 0.07]; }
  dartText() {
    const d = this.dart; if (!d) return;
    $('dartScore').textContent = `Ronde ${Math.min(d.round, DART_ROUNDS)} van ${DART_ROUNDS} · Jij ${d.me} · Ome Gerrit ${d.him}`; $('dartSay').textContent = d.say;
    $('dartThrow').textContent = d.done ? 'Terug naar de bar' : d.busy ? 'Ome Gerrit gooit…' : `Gooi! (nog ${d.left})`; $('dartThrow').disabled = d.busy;
  }
  throwDart() {
    const d = this.dart; if (!d || d.busy) return;
    if (d.done) { this.ctx.closePanels(); return; }
    const [x, y] = this.dartAim(), n = dartScore(x, y); d.hits.push([x, y, '#ffd54a']); d.me += n; d.left--;
    this.sound.tone?.('square', 220, 90, 0.06, 0.18); d.say = n === 0 ? '“Dat was de muur, jong.”' : n >= 40 ? `${n}! “Mazzelkont.”` : `${n} punten.`;
    if (!d.left) {
      d.busy = true;
      setTimeout(() => {
        if (this.dart !== d) return;
        d.hits = []; for (let k = 0; k < 3; k++) { const [a, b] = gerritThrow(); d.hits.push([a, b, '#ff6a5a']); d.him += dartScore(a, b); }
        d.say = pick(GERRIT); this.dartText();
        setTimeout(() => {
          if (this.dart !== d) return;
          d.busy = false; d.round++; d.left = 3; d.hits = [];
          if (d.round > DART_ROUNDS) { d.done = true; const win = d.me > d.him; if (win) { this.x.pay(DART_STAKE * 2); this.s.darts++; this.x.save(); this.sound.ding(); if (this.s.darts === 1) this.x.report('darts'); } else if (d.me === d.him) this.x.pay(DART_STAKE); d.say = win ? `Gewonnen! ${euro(DART_STAKE * 2)} is van jou. “Ik had iets in m’n oog.”` : d.me === d.him ? 'Gelijk. Inzet terug.' : '“Oefenen, oefenen. En een pilske halen.”'; }
          this.dartText();
        }, 1500);
      }, 700);
    }
    this.dartText();
  }
  drawDarts() {
    const c = $('dartBoard'), g = c.getContext('2d'), R = 128, X = 160, Y = 160, d = this.dart, A = Math.PI / 10;
    g.fillStyle = '#3a2a1e'; g.fillRect(0, 0, 320, 320); g.fillStyle = '#111'; g.beginPath(); g.arc(X, Y, R * 1.18, 0, 7); g.fill();
    for (let k = 0; k < 20; k++) for (const [r, a, b] of [[1, '#c8102e', '#1d8a3a'], [0.95, '#15171b', '#efe6cf'], [0.63, '#c8102e', '#1d8a3a'], [0.58, '#15171b', '#efe6cf']]) { g.fillStyle = k % 2 ? b : a; g.beginPath(); g.moveTo(X, Y); g.arc(X, Y, R * r, -Math.PI / 2 + (k - 0.5) * A, -Math.PI / 2 + (k + 0.5) * A); g.fill(); }
    g.fillStyle = '#1d8a3a'; g.beginPath(); g.arc(X, Y, R * 0.095, 0, 7); g.fill(); g.fillStyle = '#c8102e'; g.beginPath(); g.arc(X, Y, R * 0.04, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.font = '700 13px Barlow, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5].forEach((n, k) => g.fillText(n, X + Math.sin(k * A) * R * 1.1, Y - Math.cos(k * A) * R * 1.1));
    for (const [x, y, col] of d.hits) { g.fillStyle = col; g.strokeStyle = '#000'; g.beginPath(); g.arc(X + x * R, Y - y * R, 5, 0, 7); g.fill(); g.stroke(); }
    if (d.busy || d.done) return;
    const [x, y] = this.dartAim(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(X + x * R, Y - y * R, 11, 0, 7); g.moveTo(X + x * R - 17, Y - y * R); g.lineTo(X + x * R + 17, Y - y * R); g.moveTo(X + x * R, Y - y * R - 17); g.lineTo(X + x * R, Y - y * R + 17); g.stroke(); g.lineWidth = 1;
  }

  // ---------------------------------------------------------- hairdresser; a new look also shakes off one star
  applyHair(draw = true) {
    const h = this.s.hair;
    for (const [k, v] of Object.entries(PLAYER_SKINS)) { const o = this.looks[k] || {}; v.hair = h?.color || o.hair; v.hairStyle = h ? h.style : o.hairStyle; }
    if (draw) this.ctx.redraw();
  }
  disguise(what) {
    const g = this.game; if (!g.stars) return '';
    g.heat = Math.max(0, g.stars - 1); g.stars = Math.floor(g.heat);
    return ` De politie zoekt nu iemand anders met ${what}: één ster eraf.`;
  }
  openHair() {
    const cur = this.s.hair || { style: 'kort', color: null }, set = (h, price) => () => {
      if (this.game.money < price) { this.ctx.toast(`Dat kost ${euro(price)}.`); return; }
      this.x.pay(-price); this.s.hair = { ...cur, ...h }; this.x.save(); this.applyHair(); this.sound.ding(); this.ctx.toast(`💇 Zit weer goed!${this.disguise('ander haar')}`, 4); this.openHair();
    };
    this.x.choose('💇 De kapper', 'De kapper praat over het weer, de Vierdaagse en zijn zwager. Knippen mag je zelf kiezen.', [
      ...HAIRS.map(([n, style]) => ({ dot: '#8a6a4a', title: n, sub: cur.style === style && this.s.hair ? 'Heb je al' : euro(CUT), off: !!this.s.hair && cur.style === style, run: set({ style }, CUT) })),
      ...DYES.map(([n, color]) => ({ dot: color, title: `Verven: ${n}`, sub: cur.color === color ? 'Heb je al' : euro(DYE), off: cur.color === color, run: set({ color }, DYE) })),
    ]);
  }

  // ---------------------------------------------------------- property
  signMesh(own, name) {
    const g = new THREE.Group(), c = document.createElement('canvas'); c.width = 256; c.height = 160; const t = c.getContext('2d');
    t.fillStyle = own ? '#1d6f3a' : '#f2c118'; t.fillRect(0, 0, 256, 160); t.fillStyle = own ? '#fff' : '#15171b'; t.textAlign = 'center'; t.textBaseline = 'middle'; t.font = '800 50px Barlow, Arial, sans-serif'; t.fillText(own ? 'VAN JOU' : 'TE KOOP', 128, 58, 236); t.font = '700 22px Barlow, Arial, sans-serif'; t.fillText(name, 128, 118, 240);
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
    const b = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.06, 0.06), [0, 0, 0, 0, 1, 1].map(k => k ? new THREE.MeshLambertMaterial({ map }) : lam('#444'))); b.position.y = 1.9; g.add(b);
    addTo(g, [coloredBox(0.09, 2.4, 0.09, -0.8, 1.2, 0, '#6b4a2a'), coloredBox(0.09, 2.4, 0.09, 0.8, 1.2, 0, '#6b4a2a')]);
    return g;
  }
  updateHomes(dt, p) {
    for (const q of this.signs) {
      const d = dist(q.pos || q.h, p);
      if (d > 300) { if (q.mesh) { this.scene.remove(q.mesh); q.mesh = null; } continue; }
      if (q.mesh || d > 240 || (q.tryT -= dt) > 0) continue;
      q.tryT = 1;
      if (!q.pos) {
        const r = this.game.roadProjection(q.h.x, q.h.z, [1, 2, 3, 4, 5], 320); if (!r) continue;
        const s = this.game.sample(r.r, r.s, {}), h = Math.atan2(s.dx, s.dz), free = (x, z) => this.world.terrain.waterAt(x, z) === 0 && !this.world.buildingsNear(x, z, []).some(b => pointInBuilding(b, x, z));
        const off = [5, -5, 3.6, -3.6, 2.4].find(o => free(r.x + Math.cos(h) * o, r.z - Math.sin(h) * o)) ?? 2.4, x = r.x + Math.cos(h) * off, z = r.z - Math.sin(h) * off;
        q.pos = { x, z, y: this.world.surfaceAt(x, z, s.y + 1.5) }; q.rot = h + (off > 0 ? -Math.PI / 2 : Math.PI / 2);
      }
      q.mesh = this.signMesh(!!this.s.homes[q.h.id], q.h.name); q.mesh.position.set(q.pos.x, q.pos.y, q.pos.z); q.mesh.rotation.y = q.rot; this.scene.add(q.mesh);
    }
  }
  openHome(h) {
    const own = this.s.homes[h.id], q = this.signs.find(o => o.h === h), now = Date.now();
    if (own) {
      const n = till(h, own, now), full = n >= till(h, 0, 1e13);
      this.x.choose(`🏠 ${h.name}`, `Van jou. Levert ${euro(h.rate * 60)} per uur op, ook als je niet speelt. De kas is vol na zes uur.`, [{ dot: '#f2c118', title: `Kas legen: ${euro(n)}`, sub: full ? 'De kas puilt uit!' : 'In briefjes van vijf', off: n < 1, run: () => { this.s.homes[h.id] = now; this.x.save(); this.x.pay(n); this.sound.ding(); this.ctx.closePanels(); this.ctx.toast(`🏠 ${euro(n)} uit de kas van ${h.name}`, 4); } }]);
      return;
    }
    this.x.choose(`🏠 ${h.name}`, `Te koop voor ${euro(h.price)}. Je hebt ${euro(this.game.money)}. Levert ${euro(h.rate * 60)} per uur op, ook als je niet speelt.`, [{ dot: '#1d6f3a', title: 'Kopen', sub: euro(h.price), off: this.game.money < h.price, run: () => {
      this.x.pay(-h.price); this.s.homes[h.id] = now; this.x.save(); this.scene.remove(q.mesh); q.mesh = null; q.tryT = 0; this.sound.ding(); this.ctx.closePanels(); this.x.report('pand', { wie: h.name }); this.ctx.toast(`🏠 ${h.name} is van jou! Kom af en toe de kas legen.`, 6);
    } }]);
  }
  waiting() { const now = Date.now(); return HOMES.reduce((s, h) => s + (this.s.homes[h.id] ? till(h, this.s.homes[h.id], now) : 0), 0); }

  // ---------------------------------------------------------- the falconer: three hits as a gull and he sends his bird
  poop() {
    const t = this.x.t; this.poops = [...this.poops.filter(q => t - q < POOP_WINDOW), t];
    if (this.poops.length < POOPS || this.hunt || this.ctx.mode() !== 'bird') return;
    this.poops = []; const p = this.ctx.veh().pos, g = new THREE.Group();
    addTo(g, [coloredBox(0.36, 0.34, 1, 0, 0, 0, '#5a4636'), coloredBox(0.28, 0.26, 0.3, 0, 0.1, 0.6, '#3a2c22'), coloredBox(0.08, 0.08, 0.16, 0, 0.06, 0.8, '#f2b632'), coloredBox(0.3, 0.05, 0.5, 0, 0, -0.7, '#8a6f56')]);
    const wings = [-1, 1].map(s => { const w = new THREE.Group(); addTo(w, [coloredBox(1.3, 0.05, 0.5, s * 0.75, 0, 0, '#6b5442')]); g.add(w); return w; });
    g.scale.setScalar(1.2); g.position.set(p.x + 60, p.y + 30, p.z + 60); this.scene.add(g);
    this.hunt = { g, wings, t: HUNT, v: 12, hitT: 0, hits: 0 };
    this.ctx.toast('🦅 De valkenier is het zat! Zijn valk zit achter je aan. Hou het 40 seconden vol, of land.', 5); this.sound.gull?.();
  }
  updateHunt(dt, v, mode) {
    const h = this.hunt; if (!h) return;
    const stop = (msg) => { this.scene.remove(h.g); this.hunt = null; if (msg) this.ctx.toast(msg, 5); };
    if (mode !== 'bird' || v.grounded) { stop('🦅 Je bent geland. De valk haalt zijn neus op en vliegt naar huis.'); return; }
    h.t -= dt; h.hitT -= dt; h.v = Math.min(21, h.v + dt * 0.35);
    const d = new THREE.Vector3().subVectors(v.pos, h.g.position), l = d.length() || 1;
    h.g.position.addScaledVector(d, (h.hitT > 0 ? -0.4 : 1) * h.v * dt / l); h.g.lookAt(v.pos);
    h.wings.forEach((w, k) => { w.rotation.z = (k ? 1 : -1) * Math.sin(this.x.t * 14) * 0.5; });
    if (l < 2.2 && h.hitT <= 0) {
      h.hitT = 3.5; h.hits++; v.energy = Math.max(0, v.energy - 30); this.sound.gull?.(); this.ctx.toast('🦅 Au! Veren kwijt. Flap weg en maak snelheid!', 2.5);
      if (h.hits >= 3) { v.energy = 0; const n = this.x.fine(30); this.x.save(); stop(`🦅 De valk heeft je te pakken. De valkenier vangt ${euro(n)}.`); return; }
    }
    if (h.t <= 0) { this.x.pay(HUNT_PAY); this.sound.ding(); this.x.report('valk'); stop(`🦅 Afgeschud! De meeuwen van de Waalkade leggen ${euro(HUNT_PAY)} voor je bij elkaar.`); }
  }

  // ---------------------------------------------------------- secrets that only show at night
  found(id, n = 0) { if (this.s.eggs[id]) return false; this.s.eggs[id] = true; if (n) this.x.pay(n); this.x.save(); this.x.report('geheim'); this.sound.ding(); return true; }
  seen(id, spot, make, far = 160) {
    const near = dist(this.ctx.veh().pos, spot) < far && between(this.ctx.clock(), spot.from, spot.to);
    if (near && !this.ghosts[id]) { const m = make(); m.position.set(spot.x, this.world.surfaceAt(spot.x, spot.z, this.world.terrain.heightAt(spot.x, spot.z) + 2), spot.z); this.scene.add(m); this.ghosts[id] = m; }
    else if (!near && this.ghosts[id]) { this.scene.remove(this.ghosts[id]); delete this.ghosts[id]; }
    return this.ghosts[id];
  }
  updateSecrets(dt, v, mode) {
    const t = this.x.t, face = (m) => { m.rotation.y = Math.atan2(v.pos.x - m.position.x, v.pos.z - m.position.z); };
    const karel = this.seen('karel', KAREL, () => {
      const g = personMesh('#8fb4e8', '#7a9ad0', '#cfe0ff', '#e8f0ff', 'lang');
      addTo(g, [coloredBox(0.7, 1.15, 0.12, 0, 0.95, -0.22, '#7a6ad8'), coloredBox(0.24, 0.32, 0.1, 0, 1.46, 0.13, '#e8f0ff'), coloredBox(0.34, 0.1, 0.34, 0, 1.92, 0, '#ffe07a'), ...[-0.13, 0, 0.13].map(a => coloredBox(0.06, 0.14, 0.06, a, 2.03, 0.13, '#ffe07a')), coloredBox(0.05, 1.7, 0.05, 0.5, 0.85, 0.1, '#ffe07a'), coloredBox(0.16, 0.16, 0.16, 0.5, 1.75, 0.1, '#ffe07a')]);
      const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false }); g.traverse(o => { if (o.isMesh) o.material = mat; }); g.scale.setScalar(1.35); return g;
    });
    if (karel) { face(karel); karel.position.y = this.world.terrain.heightAt(KAREL.x, KAREL.z) + 0.45 + Math.sin(t * 1.4) * 0.18; }
    const moenen = this.seen('moenen', MOENEN, () => {
      const g = personMesh('#1a1216', '#120c0e', '#c23a2a', '#1a0a0a'); addTo(g, [coloredBox(0.07, 0.2, 0.07, -0.1, 1.98, 0.05, '#efe2c0'), coloredBox(0.07, 0.2, 0.07, 0.1, 1.98, 0.05, '#efe2c0'), coloredBox(0.06, 0.7, 0.06, 0, 0.75, -0.3, '#c23a2a'), coloredBox(0.7, 1, 0.08, 0, 1.0, -0.2, '#5a0f16')]);
      const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.02), new THREE.MeshBasicMaterial({ color: '#ffcf3a' })); eyes.position.set(0, 1.69, 0.14); g.add(eyes);
      const fire = new THREE.MeshBasicMaterial({ vertexColors: true }); g.traverse(o => { if (o.isMesh && o !== eyes) o.material = fire; }); return g;      // he brings his own light
    });
    if (moenen) { face(moenen); animatePerson(moenen, t * 2, 0.06); }
    // the saucer over the polder, on clear nights
    const clear = this.ctx.weather() !== 'regen', ufo = clear && !this.taken ? this.seen('ufo', UFO, () => {
      const g = new THREE.Group(); addTo(g, [cylinderPart(1.2, 5, 1.1, 0.6, '#9aa6b2', 22), cylinderPart(5, 2, 0.8, -0.35, '#6b7580', 22)]);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(1.7, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#8affc8', transparent: true, opacity: 0.6 })); dome.position.y = 1; g.add(dome);
      for (let k = 0; k < 10; k++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), new THREE.MeshBasicMaterial({ color: k % 2 ? '#ff5ac8' : '#7affea' })); b.position.set(Math.cos(k / 10 * 6.283) * 4.6, 0.05, Math.sin(k / 10 * 6.283) * 4.6); g.add(b); }
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 5, 24, 20, 1, true), new THREE.MeshBasicMaterial({ color: '#8affc8', transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); beam.position.y = -12.6; g.add(beam); return g;
    }, 900) : null;
    if (this.taken && !between(this.ctx.clock(), UFO.from, UFO.to)) this.taken = false;
    if (ufo) {
      const y = this.world.terrain.heightAt(UFO.x, UFO.z) + 25; ufo.position.set(UFO.x + Math.sin(t * 0.3) * 14, y + Math.sin(t) * 1.2, UFO.z + Math.cos(t * 0.23) * 14); ufo.rotation.y = t;
      if (mode === 'foot' && dist(v.pos, ufo.position) < 5) {
        this.taken = true; this.scene.remove(ufo); delete this.ghosts.ufo; $('blackout').className = 'show green'; this.sound.tone?.('sine', 300, 1800, 1.2, 0.2);
        setTimeout(() => { const at = pick(WAKE), first = this.found('ufo', 400); this.ctx.goTo(at.x, at.z); $('blackout').className = ''; this.ctx.toast(`🛸 Ze hebben je onderzocht en teruggezet, min of meer. ${first ? 'Ze lieten € 400 achter. En een vork.' : 'Dit keer wilden ze alleen friet.'}`, 7); }, 1400);
      }
    } else if (this.ghosts.ufo) { this.scene.remove(this.ghosts.ufo); delete this.ghosts.ufo; }
  }
  talkKarel() { const first = this.found('karel', KAREL.pay); this.ctx.toast(`👑 ${pick(KAREL_LINES)}${first ? ` Hij drukt je ${euro(KAREL.pay)} in de hand, gekroond en wel.` : ''}`, 6); }
  dice() {
    if (this.game.money < MOENEN.stake) { this.ctx.toast('“Zonder geld geen spel. Al is uw ziel ook goed.”', 4); return; }
    this.found('moenen'); const you = 1 + Math.floor(Math.random() * 6) + 1 + Math.floor(Math.random() * 6), he = 1 + Math.floor(Math.random() * 6) + 1 + Math.floor(Math.random() * 6), win = you > he;
    this.x.pay(win ? MOENEN.stake : -MOENEN.stake); if (win) this.sound.ding(); else this.sound.tone?.('sawtooth', 160, 60, 0.5, 0.15);
    this.ctx.toast(`🎲 Jij ${you}, Moenen ${he}${you === he ? ' (gelijk is voor de duivel)' : ''}. ${pick(win ? MOENEN_WIN : MOENEN_LOSE)} ${win ? '+' : '−'} ${euro(MOENEN.stake)}`, 5);
  }

  // ---------------------------------------------------------- the war room of the gulls, under the bunker in Lent
  enterRoom() {
    const B = BUNKER, y = B.room, g = new THREE.Group(), shell = new THREE.Mesh(new THREE.BoxGeometry(B.w * 2, B.h, B.d * 2), ['#6d7468', '#6d7468', '#565c52', '#4a4e48', '#646b5f', '#646b5f'].map(c => new THREE.MeshLambertMaterial({ color: c, side: THREE.BackSide })));
    shell.position.y = B.h / 2; g.add(shell);                          // seen from inside only, so the camera can stand behind a wall
    const c = document.createElement('canvas'); c.width = 512; c.height = 256; const t = c.getContext('2d'); t.fillStyle = '#d9cfa8'; t.fillRect(0, 0, 512, 256); t.fillStyle = '#5f8fb0'; t.beginPath(); t.moveTo(0, 70); t.bezierCurveTo(150, 20, 300, 130, 512, 60); t.lineTo(512, 110); t.bezierCurveTo(300, 180, 150, 70, 0, 120); t.fill();
    t.strokeStyle = '#c8102e'; t.lineWidth = 5; for (const [x, z] of [[120, 170], [250, 190], [330, 150], [420, 200]]) { t.beginPath(); t.moveTo(256, 60); t.lineTo(x, z); t.stroke(); t.font = '30px sans-serif'; t.textAlign = 'center'; t.fillText('🍟', x, z + 10); } t.fillStyle = '#15171b'; t.font = '800 30px Barlow, Arial, sans-serif'; t.fillText('OPERATIE FRIET · STRENG GEHEIM', 256, 34, 480);
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(8, 3), new THREE.MeshBasicMaterial({ map })); m.position.set(0, 2.2, B.d - 0.12); m.rotation.y = Math.PI; g.add(m);
    addTo(g, [coloredBox(5, 0.14, 2.4, 0, 0.95, 3, '#6b4a2a'), ...[[-2.2, 2.1], [2.2, 2.1], [-2.2, 3.9], [2.2, 3.9]].map(([a, b]) => coloredBox(0.14, 0.95, 0.14, a, 0.47, b, '#4a321c')), ...[-1.6, -0.4, 0.9, 1.8].map((a, k) => coloredBox(0.26, 0.4, 0.26, a, 1.22, 2.6 + (k % 2) * 0.8, k % 2 ? '#c8102e' : '#f2c118')), coloredBox(1.1, 0.7, 0.7, -5.4, 0.35, 6.6, '#7a4a22'), coloredBox(1.14, 0.12, 0.74, -5.4, 0.5, 6.6, '#f2c118'), coloredBox(1.3, 0.08, 1.3, 0, 0.05, -7.4, '#2a2c30'), coloredBox(0.08, B.h, 0.08, -0.3, B.h / 2, -8.2, '#9aa0a6'), coloredBox(0.08, B.h, 0.08, 0.3, B.h / 2, -8.2, '#9aa0a6'), ...[0.6, 1.2, 1.8, 2.4, 3, 3.6].map(q => coloredBox(0.6, 0.06, 0.06, 0, q, -8.2, '#9aa0a6'))]);
    this.guards = [[-1.8, 5.2], [0, 5.4], [1.8, 5.2], [4.5, 0], [-4.5, -1]].map(([a, b], k) => { const q = new THREE.Group(); addTo(q, [coloredBox(0.5, 0.6, 0.8, 0, 0.75, 0, '#f4f4f0'), coloredBox(0.36, 0.36, 0.36, 0, 1.25, 0.3, '#ffffff'), coloredBox(0.12, 0.1, 0.3, 0, 1.2, 0.6, '#f2a516'), coloredBox(0.42, 0.18, 0.42, 0, 1.48, 0.28, k === 1 ? '#c8102e' : '#4a5a3a'), coloredBox(0.05, 0.06, 0.02, -0.1, 1.31, 0.49, '#111'), coloredBox(0.05, 0.06, 0.02, 0.1, 1.31, 0.49, '#111'), coloredBox(0.08, 0.5, 0.08, -0.12, 0.25, 0, '#f2a516'), coloredBox(0.08, 0.5, 0.08, 0.12, 0.25, 0, '#f2a516'), coloredBox(0.54, 0.4, 0.6, 0, 0.8, -0.15, '#9aa3ab')]); q.position.set(a, 0, b); g.add(q); return q; });
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(2, 0.08, 0.4), new THREE.MeshBasicMaterial({ color: '#fff2c0' })); lamp.position.set(0, B.h - 0.16, 2); g.add(lamp);
    g.position.set(B.x, y, B.z); this.scene.add(g); this.roomMesh = g;
    this.world.room = { x: B.x, z: B.z, w: B.w, d: B.d, y }; this.chest = { x: B.x - 5.4, z: B.z + 6.6 }; this.hatch = { x: B.x, z: B.z - 7.4 };
    this.place(B.x, y, B.z - 2, 0); this.sound.gull?.(); this.ctx.toast(`🕳️ Onder de bunker zit een hoofdkwartier vol meeuwen. ${pick(GULLS)}`, 6);
  }
  place(x, y, z, h) { const f = this.ctx.vehicles.foot; f.pos.set(x, y, z); f.heading = h; f.speed = 0; f.vy = 0; f.mesh.position.copy(f.pos); this.ctx.cut(); }
  updateRoom(v, mode) {
    const r = this.world.room; if (!r) return;
    if (mode !== 'foot' || Math.abs(v.pos.y - r.y) > 8 || Math.abs(v.pos.x - r.x) > r.w + 3 || Math.abs(v.pos.z - r.z) > r.d + 3) { this.closeRoom(); return; }
    v.pos.x = Math.max(r.x - r.w + 0.5, Math.min(r.x + r.w - 0.5, v.pos.x)); v.pos.z = Math.max(r.z - r.d + 0.5, Math.min(r.z + r.d - 0.5, v.pos.z));
    for (const q of this.guards) q.rotation.y = Math.atan2(v.pos.x - r.x - q.position.x, v.pos.z - r.z - q.position.z);
  }
  closeRoom() { if (!this.world.room) return; this.world.room = null; this.scene.remove(this.roomMesh); this.roomMesh = null; }
  leaveRoom() { this.closeRoom(); const T = this.world, z = BUNKER.z + 11; this.place(BUNKER.x, T.surfaceAt(BUNKER.x, z, T.terrain.heightAt(BUNKER.x, z) + 2), z, 0); this.ctx.toast('Je staat weer buiten. Niemand gaat dit geloven.', 4); }
  openChest() { if (this.found('bunker', BUNKER.pay)) this.ctx.toast(`🧰 ${euro(BUNKER.pay)} aan gejat kleingeld! “DIEF!” krijst kolonel Krijs. Hij heeft een punt.`, 6); }

  facts() { const n = Object.keys(this.s.homes).length; return [...(n ? [`Panden: ${n} van ${HOMES.length}, in de kas ${euro(this.waiting())}`] : []), `Geheimen gevonden: ${Object.keys(this.s.eggs).length} van ${SECRETS.length}`]; }
  dots(x, z, r) { return this.signs.map(q => ({ x: q.pos?.x ?? q.h.x, z: q.pos?.z ?? q.h.z, i: '🏠', n: `${q.h.name}${this.s.homes[q.h.id] ? ' · van jou' : ` · ${euro(q.h.price)}`}`, color: this.s.homes[q.h.id] ? '#4dd17a' : '#f2c118' })).filter(q => Math.hypot(q.x - x, q.z - z) < r); }
  reset() { this.closeRoom(); if (this.hunt) { this.scene.remove(this.hunt.g); this.hunt = null; } this.poops = []; for (const k of Object.keys(this.ghosts)) { this.scene.remove(this.ghosts[k]); delete this.ghosts[k]; } for (const q of this.signs) if (q.mesh) { this.scene.remove(q.mesh); q.mesh = null; } }
}
