// The quirky side of the city: car radio, newspaper, stunt ramps, speed cameras, parking tickets and paint jobs.
// main.js makes one Extras and calls update() every frame. Everything is kept in this browser (EXTRAS_KEY).
import * as THREE from 'three';
import { personMesh, animatePerson, coloredBox, addTo } from './game.js';
import { Radio } from './radio.js';
import { Kinds } from './kinds.js';
import { Events } from './events.js';
import { Sides } from './sides.js';
import { gangById } from './gangJobs.js';
import {
  EXTRAS_KEY, STATIONS, RAMPS, RAMP, CAMERAS, PAINTS, NEONS, HORNS, PRICE, SMALL_ADS, WEATHER_LINES, WALK_STREETS,
  readExtras, headline, frontPage, stuntPay, speedingFine, onWalkStreet,
} from './extrasData.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const $ = (id) => document.getElementById(id);
const lam = (color) => new THREE.MeshLambertMaterial({ color });
const euro = (n) => `€ ${Math.round(n).toLocaleString('nl-NL')}`;
const WITH_RADIO = new Set(['car', 'boat', 'heli', 'plane', 'bus']);
const CENTRE = { x: 11813, z: 10135, r: 750 };

export class Extras {
  constructor(ctx) {
    this.ctx = ctx; this.game = ctx.game; this.world = ctx.world; this.scene = ctx.scene; this.sound = ctx.sound;
    let text = null; try { text = localStorage.getItem(EXTRAS_KEY); } catch {}
    this.state = readExtras(text);
    this.t = 0; this.watchT = 0; this.slow = 0; this.air = null; this.flashT = 0; this.camT = 0; this.boaT = 0; this.lightT = 30; this.parkT = 0; this.warnT = 0;
    this.lastClock = ctx.clock(); this.action = null; this.seen = {};
    this.radio = new Radio(this.sound, { news: () => this.state.news.length ? pick(this.state.news.slice(-3)) : null, weather: ctx.weather, time: () => `${Math.floor(ctx.clock())} uur` });
    this.radio.set(this.state.station);
    this.buildRamps(); this.buildCameras(); this.buildNeon();
    this.kinds = new Kinds(this); this.events = new Events(this); this.sides = new Sides(this);
    this.boas = WALK_STREETS.map(s => ({ s, mesh: null, pos: new THREE.Vector3(s.boa[0], 0, s.boa[1]) }));
    $('radioChip').onclick = $('radioBtn').onclick = () => this.cycleRadio();
    this.radioLabel();
    $('krantMenu').onclick = () => this.openPaper();
  }
  save() { try { localStorage.setItem(EXTRAS_KEY, JSON.stringify(this.state)); } catch {} }
  pay(n) { this.game.money += n; this.game.saveMoney(); }
  // a fine never takes more than you have
  fine(n) { const paid = Math.min(this.game.money, n); this.pay(-paid); this.state.fines += paid; return paid; }

  // ---------------------------------------------------------- news
  report(kind, data) {
    const item = headline(kind, data); if (!item) return;
    // no two of the same kind in a row
    const last = this.state.news[this.state.news.length - 1];
    if (last?.kind === kind) this.state.news.pop();
    this.state.news.push({ ...item, day: this.state.day });
    if (this.state.news.length > 12) this.state.news.shift();
    this.save();
  }
  // things that happen elsewhere in the game are noticed here, twice a second
  watch() {
    const g = this.game, w = this.seen, v = this.ctx.veh(), place = () => this.ctx.areaName(v.pos.x, v.pos.z);
    const held = g.gangs?.action?.work.held || {}, now = { busts: g.busts || 0, stars: g.stars, quests: g.quests?.done.size || 0, fries: g.fries, rich: Math.floor(Math.log10(Math.max(1, g.money))), held: JSON.stringify(Object.entries(held).map(([a, b]) => [a, b.by])) };
    if (w.held !== undefined) {
      if (now.busts > w.busts) this.report('busted');
      if (now.stars >= 3 && w.stars < 3) this.report('chase', { plek: place() });
      if (now.quests > w.quests) this.report('quest');
      if (now.fries >= 5 && Math.floor(now.fries / 5) > Math.floor(w.fries / 5)) this.report('fries', { n: now.fries });
      if (now.rich > w.rich && now.rich >= 4) this.report('rich', { n: (10 ** now.rich).toLocaleString('nl-NL') });
      if (now.held !== w.held) {
        const a = new Map(JSON.parse(w.held)), b = new Map(JSON.parse(now.held));
        for (const [turf, by] of b) if (a.get(turf) !== by) this.report('captured', { wie: gangById(by)?.name });
        for (const turf of a.keys()) if (!b.has(turf)) this.report('freed', { wie: gangById(turf)?.name });
      }
    }
    Object.assign(w, now);
  }
  openPaper() {
    const s = this.state, c = this.ctx, el = (tag, text, cls) => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; return e; };
    const items = frontPage(s.news, s.day), out = [];
    items.forEach((n, k) => { const a = document.createElement('article'); a.className = k ? '' : 'lead'; a.append(el('h3', n.title), el('p', n.text)); out.push(a); });
    $('krantNews').replaceChildren(...out);
    $('krantDate').textContent = `Dag ${s.day} · ${String(Math.floor(c.clock())).padStart(2, '0')}:00-editie · losse nummers gratis, want niemand betaalde`;
    $('krantWeather').textContent = WEATHER_LINES[c.weather()] || '';
    const best = Object.entries(s.stunts).sort((a, b) => b[1] - a[1])[0], ramp = best && RAMPS.find(r => r.id === best[0]);
    const facts = [`Verste stunt: ${best ? `${Math.round(best[1])} m bij ${ramp.name}` : 'nog niemand durfde'}`, `Schansen gehaald: ${Object.keys(s.stunts).length} van ${RAMPS.length}`, `Betaald aan verkeersboetes: ${euro(s.fines)}`, ...this.extraFacts()];
    $('krantFacts').replaceChildren(...facts.map(f => el('li', f)));
    $('krantAds').replaceChildren(...[0, 1, 2].map(k => el('p', SMALL_ADS[(s.day + k * 2) % SMALL_ADS.length])));
    c.openPanel('krant');
  }
  extraFacts() { return [this.events.agenda(), ...this.sides.facts()]; }

  // ---------------------------------------------------------- radio
  cycleRadio() {
    this.sound.start();
    if (this.events.musicNear) { this.ctx.toast('De dj op de Waalkade laat zich niet verzetten.'); return; }
    const id = this.radio.cycle(); this.state.station = id; this.save();
    const s = this.radio.station; this.radioLabel();
    this.ctx.toast(s ? `${s.icon} ${s.name}${this.hasRadio() ? '' : ' · speelt zodra je in een auto of boot zit'}` : 'Radio uit');
  }
  radioLabel() { $('radioBtn').textContent = `📻 Radio: ${this.radio.station?.name || 'uit'}`; }
  hasRadio() { return WITH_RADIO.has(this.ctx.mode()) || this.events.musicNear; }

  // ---------------------------------------------------------- stunt ramps
  buildRamps() {
    const wood = lam('#b98a52'), stripe = lam('#f2c118'), dark = lam('#2a2c30');
    this.ramps = RAMPS.map(r => {
      const T = this.world.terrain, fx = Math.sin(r.h), fz = Math.cos(r.h), L = RAMP.length;
      const y0 = T.heightAt(r.x, r.z), bx = r.x + fx * L, bz = r.z + fz * L, y1 = Math.max(y0, T.heightAt(bx, bz)) + RAMP.rise;
      this.world.addDeck({ ax: r.x, az: r.z, ay: y0 - 0.2, bx, bz, by: y1 - 0.2, hw: RAMP.half });
      const g = new THREE.Group(), len = Math.hypot(L, y1 - y0), slope = Math.atan2(y1 - y0, L);
      const plank = new THREE.Mesh(new THREE.BoxGeometry(RAMP.half * 2, 0.12, len), wood); plank.position.set(0, (y1 - y0) / 2 - 0.05, L / 2); plank.rotation.x = -slope;
      g.add(plank);
      for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.14, len), stripe); m.position.set(s * (RAMP.half - 0.2), (y1 - y0) / 2 - 0.03, L / 2); m.rotation.x = -slope; g.add(m); }
      for (const z of [0.55, 0.98]) for (const s of [-1, 1]) { const h = (y1 - y0) * z + 0.6, m = new THREE.Mesh(new THREE.BoxGeometry(0.18, h, 0.18), dark); m.position.set(s * (RAMP.half - 0.3), (y1 - y0) * z - h / 2 - 0.08, L * z); g.add(m); }
      const flagC = document.createElement('canvas'); flagC.width = 256; flagC.height = 64;
      const c = flagC.getContext('2d'); c.fillStyle = '#c8102e'; c.fillRect(0, 0, 256, 64); c.fillStyle = '#fff'; c.font = '800 40px Barlow, Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('STUNT', 128, 35);
      const map = new THREE.CanvasTexture(flagC); map.colorSpace = THREE.SRGBColorSpace;
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.65), new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide }));
      sign.position.set(RAMP.half + 1.7, 2, 0); sign.rotation.y = Math.PI; g.add(sign);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 6), dark); pole.position.set(RAMP.half + 1.7, 1.1, 0); g.add(pole);
      g.position.set(r.x, y0, r.z); g.rotation.y = r.h; this.scene.add(g);
      return { r, g, fx, fz, y0, y1, slope };
    });
  }
  onRamp(p) {
    for (const q of this.ramps) {
      const dx = p.x - q.r.x, dz = p.z - q.r.z, s = dx * q.fx + dz * q.fz;
      if (s > -1 && s < RAMP.length + 0.6 && Math.abs(dx * q.fz - dz * q.fx) < RAMP.half && Math.abs(p.y - (q.y0 + (q.y1 - q.y0) * Math.min(1, s / RAMP.length))) < 0.9) return { q, s };
    }
    return null;
  }
  updateStunts(real, v, mode) {
    if (mode !== 'car' && mode !== 'bike') { this.air = null; this.ramp = null; this.slow = 0; return; }
    const here = this.onRamp(v.pos), along = here && (Math.sin(v.heading) * here.q.fx + Math.cos(v.heading) * here.q.fz);
    // over the edge: the ramp gives you its full push (the wheels alone would lose half of it)
    if (this.ramp && !here && !this.air && this.rampUp && v.speed > 7) {
      v.vy = Math.max(v.vy, v.speed * Math.sin(this.ramp.slope) * 1.25);
      this.air = { q: this.ramp, x: v.pos.x, z: v.pos.z, t: 0, top: v.pos.y };
      if (v.speed > 14) { this.slow = 1.5; this.sound.whoosh?.(); }
    }
    this.ramp = here?.q || null; this.rampUp = !!here && along > 0.7 && here.s > RAMP.length - 4;
    this.slow = Math.max(0, this.slow - real);
    if (!this.air) return;
    this.air.t += real;
    this.air.top = Math.max(this.air.top, v.pos.y);
    const down = v.pos.y - this.world.surfaceAt(v.pos.x, v.pos.z, v.pos.y + 1.5) < 0.12;
    if (!(down && this.air.t > 0.25) && this.air.t < 9) return;
    const { q, x, z } = this.air, d = Math.hypot(v.pos.x - x, v.pos.z - z), best = this.state.stunts[q.r.id] || 0, win = stuntPay(d, best);
    this.air = null; this.slow = 0;
    this.sound.crash?.(0.2);
    if (d < 8) { this.ctx.toast(`Hupje van ${d.toFixed(1)} m. Met wat meer snelheid wordt het een stunt.`, 3); return; }
    if (d > best) { this.state.stunts[q.r.id] = d; this.state.jump = Math.max(this.state.jump, d); this.report('stunt', { n: Math.round(d), plek: q.r.name }); }
    if (win) { this.pay(win); this.sound.ding(); }
    const n = Object.keys(this.state.stunts).length;
    this.ctx.toast(`🛞 ${Math.round(d)} meter bij ${q.r.name}! ${win ? `+ ${euro(win)} · ${best ? 'nieuw record' : `schans ${n} van ${RAMPS.length}`}` : `Je record is ${Math.round(best)} m`}`, 5);
    if (!best && n === RAMPS.length) { this.pay(1000); setTimeout(() => this.ctx.toast('🏆 Alle schansen gehaald! De stuntvereniging van Nimwegen geeft je € 1.000.', 6), 5200); }
    this.save();
  }
  timeScale() { return this.slow > 0 ? 0.38 : 1; }

  // ---------------------------------------------------------- speed cameras, shopping streets, lights and parking
  buildCameras() {
    this.cams = CAMERAS.map(([x, z]) => ({ x, z, mesh: null }));
  }
  cameraMesh(c, road) {
    const q = this.game.sample(road.r, road.s, {}), g = new THREE.Group(), h = Math.atan2(q.dx, q.dz);
    addTo(g, [coloredBox(0.34, 1.9, 0.34, 0, 0.95, 0, '#4a4f55'), coloredBox(0.62, 0.95, 0.62, 0, 2.3, 0, '#8a9096'), coloredBox(0.4, 0.26, 0.05, 0, 2.5, 0.32, '#101316'), coloredBox(0.4, 0.2, 0.05, 0, 2.14, 0.32, '#f2f0df'), coloredBox(0.64, 0.12, 0.64, 0, 2.82, 0, '#f2c118')]);
    const at = { x: road.x + Math.cos(h) * 5.5, z: road.z - Math.sin(h) * 5.5 };
    g.position.set(at.x, this.world.surfaceAt(at.x, at.z), at.z); g.rotation.y = h + Math.PI;
    this.scene.add(g); c.mesh = g;
  }
  flash() { const f = $('flits'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); if (this.sound.ok()) { this.sound.tone('square', 2400, 900, 0.09, 0.2); } }
  updateRules(dt, v, mode) {
    const { x, z } = v.pos, kmh = v.kmh?.() ?? 0, driving = mode === 'car', c = this.ctx;
    this.camT -= dt; this.boaT -= dt; this.lightT -= dt; this.warnT -= dt;
    for (const k of this.cams) {
      const d = Math.hypot(k.x - x, k.z - z);
      if (!k.mesh && d < 260 && (k.lookT = (k.lookT || 0) - dt) <= 0) { k.lookT = 1; const road = this.game.roadProjection(k.x, k.z, [0, 1, 2, 3], 45); if (road) this.cameraMesh(k, road); }
      if (k.mesh) k.mesh.visible = d < 420;
      if (driving && d < 15 && this.camT <= 0) {
        const n = speedingFine(kmh);
        if (n) { this.camT = 12; this.flash(); const paid = this.fine(n); this.report('flits', { n: Math.round(kmh) }); c.toast(`📸 Geflitst! ${Math.round(kmh)} waar je 50 mag: ${euro(n)}${paid < n ? ` (je had nog maar ${euro(paid)})` : ''}`, 4.5); this.save(); }
      }
    }
    // the Broerstraat: walk your bike, and certainly do not drive there
    const hour = c.clock(), street = (driving || (mode === 'bike' && v.kind?.id !== 'scootmobiel')) && onWalkStreet(x, z);
    for (const b of this.boas) {
      const d = Math.hypot(b.pos.x - x, b.pos.z - z), duty = hour > 9 && hour < 20 && d < 220;
      if (duty && !b.mesh) {
        b.mesh = personMesh('#1c2c4c', '#141c2e', '#e0b08f', '#2a1d14');
        addTo(b.mesh, [coloredBox(0.5, 0.09, 0.3, 0, 1.36, 0.01, '#d8ff3a'), coloredBox(0.34, 0.12, 0.36, 0, 1.92, 0.02, '#141c2e'), coloredBox(0.34, 0.03, 0.2, 0, 1.87, 0.24, '#141c2e')]);
        b.pos.y = this.world.surfaceAt(b.pos.x, b.pos.z); b.mesh.position.copy(b.pos); this.scene.add(b.mesh);
      }
      if (!duty && b.mesh) { this.scene.remove(b.mesh); b.mesh = null; }
      if (b.mesh) { if (d < 30) b.mesh.rotation.y = Math.atan2(x - b.pos.x, z - b.pos.z); animatePerson(b.mesh, this.t * 2, 0.03); }
    }
    if (street && Math.abs(v.speed) > 1.5 && hour > 9 && hour < 20) {
      if (this.boaT <= 0) {
        if (this.warned !== street) { this.warned = street; this.boaT = 7; c.toast(`Boa: “${driving ? 'Hé! Een auto? Hier? Omkeren, jong!' : 'Afstappen! Hier mag je niet fietsen.'}”`, 4); }
        else { this.boaT = 60; this.warned = null; const n = driving ? 150 : 65; this.fine(n); this.save(); c.toast(`🧾 Bekeuring van de boa in ${street.name}: ${euro(n)}`, 4); if (driving) this.game.addHeat(0.6); }
      }
    } else if (!street && this.boaT <= 0) this.warned = null;
    // no lights on your bike in the dark
    if (mode === 'bike' && !v.kind && c.night() && !c.owns('bike_light') && Math.abs(v.speed) > 2) {
      if (this.lightT <= 0 && Math.hypot(x - CENTRE.x, z - CENTRE.z) < 2500) { this.lightT = 150; this.fine(60); this.save(); c.toast('👮 Fietscontrole: geen licht, € 60. Bij de elektronicazaak ligt een setje voor € 18.', 5); }
    } else this.lightT = Math.max(this.lightT, 12);
    // parking in the centre costs money, unless nobody looks
    const car = c.parkedCar();
    if (car && Math.hypot(car.pos.x - CENTRE.x, car.pos.z - CENTRE.z) < CENTRE.r && hour > 9 && hour < 21) {
      this.parkT += dt;
      if (this.parkT > 75 && !this.ticket) { this.ticket = true; this.fine(45); this.save(); c.toast('🅿️ De parkeerwachter was er eerder: bon van € 45 onder je ruitenwisser.', 4.5); }
    } else { this.parkT = 0; if (!car) this.ticket = false; }
  }

  // ---------------------------------------------------------- paint jobs
  buildNeon() {
    this.neonMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending });
    this.neon = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 5.4), this.neonMat);
    this.neon.rotation.x = -Math.PI / 2; this.neon.position.y = 0.09; this.neon.renderOrder = 2;
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), grad = g.createRadialGradient(32, 32, 12, 32, 32, 32); grad.addColorStop(0, '#fff'); grad.addColorStop(1, '#000'); g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
    this.neonMat.map = new THREE.CanvasTexture(c);
    this.ctx.vehicles.car.mesh.add(this.neon);
    this.syncPimp();
  }
  syncPimp() { const n = this.state.pimp.neon; this.neon.visible = !!n; if (n) this.neonMat.color.set(n); }
  // another car: the lights and the horn stay behind on the old one
  carTaken() { this.ctx.vehicles.car.setKind(null); if (this.state.pimp.neon || this.state.pimp.horn) { this.state.pimp = { neon: null, horn: null }; this.save(); this.syncPimp(); } }
  garage() {
    const v = this.ctx.veh();
    if (this.ctx.mode() !== 'car' || v.kind || this.game.stars || Math.abs(v.speed) > 3) return null;
    return this.game.garagesNear(v.pos.x, v.pos.z, 12)[0] || null;
  }
  openGarage(g) {
    const s = this.state, shown = () => this.openGarage(g);
    const buy = (price, what, act) => () => { if (this.game.money < price) { this.ctx.toast(`Dat kost ${euro(price)}. Je hebt ${euro(this.game.money)}.`); return; } this.pay(-price); act(); this.save(); this.syncPimp(); this.sound.ding(); this.ctx.toast(what); shown(); };
    const list = [];
    for (const [n, c] of PAINTS) list.push({ dot: c, title: n, sub: euro(PRICE.paint), run: buy(PRICE.paint, `Je auto is nu ${n.toLowerCase()}.`, () => this.ctx.paintCar(c)) });
    for (const [n, c] of NEONS) list.push({ dot: c, title: `Neon: ${n}`, sub: s.pimp.neon === c ? 'Zit eronder' : euro(PRICE.neon), off: s.pimp.neon === c, run: buy(PRICE.neon, `${n} onder de auto. Arnhem kan het zien.`, () => { s.pimp.neon = c; this.report('pimp'); }) });
    if (s.pimp.neon) list.push({ dot: '#444', title: 'Neon eraf', sub: 'Gratis', run: () => { s.pimp.neon = null; this.save(); this.syncPimp(); shown(); } });
    for (const h of HORNS) list.push({ dot: '#d9b44a', title: `Toeter: ${h.name}`, sub: s.pimp.horn === h.id ? 'Zit erop' : euro(PRICE.horn), off: s.pimp.horn === h.id, run: buy(PRICE.horn, 'Druk op T of Toeter voor je concert.', () => { s.pimp.horn = h.id; this.playHorn(); }) });
    this.choose(`🔧 ${g[7] || 'Garage'}`, `Zeg het maar. Je hebt ${euro(this.game.money)}. Neon en toeter horen bij deze auto: met een andere auto ben je ze kwijt.`, list);
  }
  // returns true if your car has its own horn
  playHorn() {
    if (this.kinds.horn()) return true;
    if (this.ctx.mode() !== 'car' || this.ctx.veh().kind) return false;
    const h = HORNS.find(q => q.id === this.state.pimp.horn);
    if (!h || !this.sound.ok()) return !!h;
    let at = 0;
    for (const [n, l] of h.notes) { const f = 523.25 * 2 ** (n / 12), d = 0.17 * l; this.sound.tone('square', f, h.id === 'meeuw' ? f * 0.7 : f, d * 1.05, 0.13, at); this.sound.tone('sawtooth', f * 1.006, h.id === 'meeuw' ? f * 0.7 : f, d, 0.08, at); at += d; }
    return true;
  }
  // a panel with a number of things to choose from
  choose(title, text, list) {
    $('choiceTitle').textContent = title; $('choiceText').textContent = text;
    $('choiceList').replaceChildren(...list.map(o => {
      const b = document.createElement('button'), t = document.createElement('b'), s = document.createElement('small');
      if (o.dot) { const i = document.createElement('i'); i.className = 'dot'; i.style.background = o.dot; t.append(i); }
      t.append(o.title); s.textContent = o.sub || ''; b.append(t, s); b.disabled = !!o.off; b.onclick = o.run;
      return b;
    }));
    if (!$('choice').classList.contains('show')) this.ctx.openPanel('choice');
  }

  // ---------------------------------------------------------- E: whatever there is to do here
  findAction() {
    const g = this.garage();
    if (g) return { label: 'auto pimpen', touch: 'Pimp', run: () => this.openGarage(g) };
    return this.kinds.action() || this.events.action(this.ctx.veh(), this.ctx.mode()) || this.sides.action(this.ctx.veh(), this.ctx.mode());
  }
  act() { if (this.action) { this.action.run(); return true; } return false; }
  hint() { return this.action ? `${this.ctx.isTouch ? this.action.touch : 'E'}: ${this.action.label}` : ''; }

  // ---------------------------------------------------------- map
  dots(x, z, r) {
    const out = [];
    for (const q of RAMPS) if (Math.hypot(q.x - x, q.z - z) < r) out.push({ x: q.x, z: q.z, i: '🛞', n: `Schans ${q.name}${this.state.stunts[q.id] ? ` · ${Math.round(this.state.stunts[q.id])} m` : ''}`, color: '#f2c118' });
    return [...out, ...this.kinds.dots(x, z, r), ...this.events.dots(x, z, r), ...this.sides.dots(x, z, r)];
  }
  mapDots() { return this.dots(0, 0, Infinity); }

  // ---------------------------------------------------------- every frame; `real` is not slowed down by a stunt
  update(dt, real, paused) {
    const v = this.ctx.veh(), mode = this.ctx.mode();
    this.radio.update(real, !paused && this.hasRadio() && this.ctx.radioFree());
    if (paused) return;
    this.t += dt;
    const h = this.ctx.clock();
    if (h < this.lastClock - 6) { this.state.day++; this.save(); }
    this.lastClock = h;
    this.updateStunts(real, v, mode);
    this.updateRules(dt, v, mode);
    this.kinds.update(dt, real); this.events.update(dt); this.sides.update(dt, real);
    if ((this.watchT -= real) <= 0) {
      this.watchT = 0.4; this.watch();
      this.action = this.findAction();
      for (const q of this.ramps) q.g.visible = Math.hypot(q.r.x - v.pos.x, q.r.z - v.pos.z) < 900;
      const chip = $('radioChip'), on = this.hasRadio();
      chip.classList.toggle('show', on);
      if (on) { $('radioName').textContent = this.radio.text; $('radioSays').textContent = this.radio.audible ? this.radio.saying : ''; }
      const b = $('bExtra'); b.classList.toggle('show', !!this.action); if (this.action) b.textContent = this.action.touch;
    }
  }
  reset() { this.air = null; this.slow = 0; this.radio.hush(); this.kinds.reset(); this.sides.reset(); }
  resetProgress() { const station = this.state.station; this.events.stop(); this.state = readExtras(null); this.state.station = station; this.seen = {}; this.reset(); try { localStorage.removeItem(EXTRAS_KEY); } catch {} this.syncPimp(); this.sides.applyHair(); }
}
