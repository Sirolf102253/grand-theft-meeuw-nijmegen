// Odd vehicles: beer bike, cargo bike, mobility scooter, ice cream van and dust cart. They borrow the driving of the
// bicycle or the car (setKind) and bring their own looks, speed and little job.
import * as THREE from 'three';
import { personMesh, coloredBox, cylinderPart, addTo } from './game.js';
import { KINDS, KIND_SPOTS, BEER_LINES, BEER_STEP, beerPay, icePrice, ICE_LINES, JUNK, JUNK_PAY, JUNK_BONUS, JUNK_COUNT, KID_LINES, kidsPay } from './kindsData.js';
import { pointInBuilding } from './world.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const lam = (color) => new THREE.MeshLambertMaterial({ color });
const euro = (n) => `€ ${Math.round(n).toLocaleString('nl-NL')}`;
const DARK = '#23262b';

function wheel(r, w, x, y, z) {
  const g = new THREE.Group(), geo = new THREE.CylinderGeometry(r, r, w, 14); geo.rotateZ(Math.PI / 2);
  g.add(new THREE.Mesh(geo, lam('#141414')), new THREE.Mesh(new THREE.BoxGeometry(w + 0.02, r * 1.3, r * 0.3), lam('#9aa0a6')));
  g.position.set(x, y, z);
  return g;
}
function lettering(text, w, h, bg, fg) {
  const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w);
  const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = fg; g.font = `800 ${Math.round(c.height * 0.62)}px Barlow, Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, c.height * 0.54, 490);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map }));
}
const both = (g, make, x, y, z) => { for (const s of [-1, 1]) { const m = make(); m.position.set(s * x, y, z); m.rotation.y = s * Math.PI / 2; g.add(m); } };

const BUILD = {
  bierfiets(g) {
    addTo(g, [coloredBox(1.9, 0.12, 4.6, 0, 0.55, 0, '#6b4a2a'), coloredBox(0.7, 0.75, 3, 0, 0.98, -0.25, '#8a5a2b'), coloredBox(1.05, 0.07, 3.3, 0, 1.38, -0.25, '#c08a4a'),
      ...[[-0.85, 1.9], [0.85, 1.9], [-0.85, -2.1], [0.85, -2.1]].map(([x, z]) => coloredBox(0.08, 2, 0.08, x, 1.55, z, DARK)),
      coloredBox(2.3, 0.1, 4.9, 0, 2.6, -0.1, '#1d6f3a'), coloredBox(2.32, 0.22, 0.05, 0, 2.48, 2.35, '#c8102e'), coloredBox(2.32, 0.22, 0.05, 0, 2.48, -2.55, '#c8102e'),
      coloredBox(0.7, 0.05, 0.05, 0, 1.2, 2.25, DARK), coloredBox(0.06, 0.7, 0.06, 0, 0.9, 2.25, DARK), coloredBox(0.3, 0.08, 0.3, 0, 0.98, 1.6, DARK),
      ...[-1.2, -0.25, 0.7].flatMap(z => [-0.42, 0.42].map(x => coloredBox(0.09, 0.16, 0.09, x, 1.49, z, '#f2b632')))]);
    addTo(g, [cylinderPart(0.3, 0.3, 0.62, 0.9, '#a86f36', 12)]).position.set(0, 0, -2);
    both(g, () => lettering('PROOST NIMWEGEN', 3, 0.42, '#f3ead2', '#1d6f3a'), 0.36, 1.05, -0.25);
    g.userData.wheels = [wheel(0.4, 0.12, -0.8, 0.4, 1.5), wheel(0.4, 0.12, 0.8, 0.4, 1.5), wheel(0.4, 0.12, -0.8, 0.4, -1.6), wheel(0.4, 0.12, 0.8, 0.4, -1.6)];
    g.userData.guests = [];
    ['#ff7ab8', '#ffffff', '#1d8a3a', '#f0a030', '#2f6ab0', '#c8322b'].forEach((shirt, k) => {
      const side = k % 2 ? 1 : -1, p = personMesh(shirt, '#2d3440', pick(['#e0b08f', '#c98d63', '#8a5a3c']), pick(['#3a2a1e', '#c9a45c', '#1a1a1a']), pick(['kort', 'lang', 'krullen']));
      p.position.set(side * 0.98, 0.28, -1.2 + Math.floor(k / 2) * 0.95); p.rotation.y = -side * Math.PI / 2;
      p.userData.legs.forEach(l => { l.rotation.x = -1.1; }); p.userData.arms.forEach((a, i) => { a.rotation.x = i === k % 2 ? -2.6 : -1; });
      g.add(p); g.userData.guests.push(p);
    });
  },
  bakfiets(g, color) {
    addTo(g, [coloredBox(0.05, 0.05, 1.5, 0, 0.55, 0.1, color), coloredBox(0.05, 0.5, 0.05, 0, 0.6, -0.2, color), coloredBox(0.05, 0.5, 0.05, 0, 0.72, 0.42, color), coloredBox(0.6, 0.04, 0.04, 0, 0.98, 0.4, '#222'), coloredBox(0.18, 0.06, 0.26, 0, 0.9, -0.22, '#3a2a1a'),
      coloredBox(0.78, 0.05, 1.15, 0, 0.42, 1.15, '#a9763f'), coloredBox(0.05, 0.5, 1.15, -0.39, 0.66, 1.15, '#c08a4a'), coloredBox(0.05, 0.5, 1.15, 0.39, 0.66, 1.15, '#c08a4a'), coloredBox(0.78, 0.5, 0.05, 0, 0.66, 0.58, '#c08a4a'), coloredBox(0.78, 0.4, 0.05, 0, 0.61, 1.72, '#c08a4a')]);
    g.userData.wheels = [wheel(0.34, 0.05, 0, 0.34, -0.62), wheel(0.25, 0.06, -0.47, 0.25, 1.15), wheel(0.25, 0.06, 0.47, 0.25, 1.15)];
    g.userData.guests = [['#f2c118', '#c9a45c', 'krullen'], ['#28b4ff', '#7a3b1e', 'ponytail']].map(([shirt, hair, style], k) => {
      const p = personMesh(shirt, '#7a3fa0', '#eec3a4', hair, style); p.scale.setScalar(0.55); p.position.set(k ? 0.18 : -0.18, 0.12, k ? 1.4 : 1); p.userData.legs.forEach(l => { l.rotation.x = -1.5; });
      g.add(p); return p;
    });
  },
  scootmobiel(g, color) {
    const paint = color === '#1c1c1c' ? '#c8102e' : color;
    addTo(g, [coloredBox(0.62, 0.12, 1.25, 0, 0.3, 0.02, paint), coloredBox(0.6, 0.36, 0.5, 0, 0.5, -0.42, paint), coloredBox(0.52, 0.1, 0.48, 0, 0.78, -0.3, DARK), coloredBox(0.52, 0.6, 0.1, 0, 1.1, -0.56, DARK),
      coloredBox(0.08, 0.72, 0.08, 0, 0.7, 0.55, '#555'), coloredBox(0.62, 0.05, 0.05, 0, 1.08, 0.48, '#222'), coloredBox(0.44, 0.34, 0.1, 0, 0.72, 0.64, paint), coloredBox(0.18, 0.1, 0.05, 0, 0.82, 0.7, '#fff6d0'),
      coloredBox(0.4, 0.26, 0.26, 0, 1, 0.84, '#6d5636'), coloredBox(0.03, 1.5, 0.03, 0.3, 1.2, -0.68, '#d8d8d8'), coloredBox(0.02, 0.22, 0.34, 0.3, 1.85, -0.5, '#f07a13')]);
    g.userData.wheels = [[-0.3, -0.45], [0.3, -0.45], [-0.28, 0.55], [0.28, 0.55]].map(([x, z]) => wheel(0.17, 0.1, x, 0.17, z));
  },
  ijscokar(g) {
    addTo(g, [coloredBox(2, 1.75, 3.1, 0, 1.4, -0.65, '#fdf3e6'), coloredBox(1.96, 0.8, 1.35, 0, 0.9, 1.5, '#ff9ac4'), coloredBox(1.8, 0.72, 0.85, 0, 1.62, 1.15, '#25323f'), coloredBox(2.04, 0.34, 3.14, 0, 0.62, -0.65, '#ff9ac4'),
      coloredBox(2.02, 0.16, 4.5, 0, 0.42, 0, DARK), coloredBox(0.06, 0.8, 1.7, 1.01, 1.65, -0.6, '#25323f'), coloredBox(0.55, 0.06, 1.8, 1.28, 1.2, -0.6, '#d7dadd'),
      ...[0, 1, 2, 3, 4, 5].map(k => coloredBox(0.8, 0.05, 0.32, 1.38, 2.22, -1.4 + k * 0.32, k % 2 ? '#ffffff' : '#ff6aa8')),
      ...[-0.6, 0.6].flatMap(x => [coloredBox(0.36, 0.18, 0.06, x, 0.95, 2.18, '#fff6d0'), coloredBox(0.3, 0.16, 0.06, x, 0.95, -2.22, '#d01818')])]);
    const side = lettering('IJSSALON DE BEVROREN MEEUW', 2.8, 0.42, '#ff6aa8', '#ffffff'); side.position.set(-1.02, 1.55, -0.65); side.rotation.y = -Math.PI / 2; g.add(side);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.2, 12), lam('#d89a4a')); cone.rotation.x = Math.PI; cone.position.set(0, 2.85, -0.6); g.add(cone);
    [['#fff3d0', -0.18, 3.55], ['#ff9ac4', 0.2, 3.55], ['#7a4a2a', 0, 3.95]].forEach(([c, x, y]) => { const b = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 9), lam(c)); b.position.set(x, y, -0.6); g.add(b); });
    g.userData.wheels = [[-0.9, 1.35], [0.9, 1.35], [-0.9, -1.5], [0.9, -1.5]].map(([x, z]) => wheel(0.36, 0.26, x, 0.36, z));
  },
  vuilniswagen(g) {
    addTo(g, [coloredBox(2.3, 1.75, 1.7, 0, 1.62, 2.35, '#f4f4ef'), coloredBox(2.1, 0.75, 0.06, 0, 2, 3.22, '#25323f'), coloredBox(2.34, 0.6, 0.9, 0, 2.02, 2.5, '#25323f'), coloredBox(2.32, 0.24, 1.72, 0, 0.85, 2.35, '#1d8a3a'),
      coloredBox(2.4, 2.35, 4.2, 0, 2, -0.75, '#1d8a3a'), coloredBox(2.42, 0.3, 4.22, 0, 2.3, -0.75, '#f4f4ef'), coloredBox(2.2, 2.1, 0.9, 0, 1.75, -3.2, '#15672b'), coloredBox(1.8, 1.1, 0.3, 0, 1.2, -3.62, DARK), coloredBox(2.2, 0.35, 6.6, 0, 0.62, -0.3, DARK),
      coloredBox(0.3, 0.2, 0.3, -0.8, 2.62, 2.5, '#ff9a1a'), coloredBox(0.3, 0.2, 0.3, 0.8, 2.62, 2.5, '#ff9a1a'), ...[-0.8, 0.8].flatMap(x => [coloredBox(0.4, 0.22, 0.06, x, 0.95, 3.24, '#fff6d0'), coloredBox(0.3, 0.2, 0.06, x, 0.75, -3.68, '#d01818')])]);
    both(g, () => lettering('NIMWEGEN SCHOON (soms)', 3.6, 0.5, '#f4f4ef', '#15672b'), 1.22, 1.5, -0.75);
    g.userData.wheels = [[-1, 2.3], [1, 2.3], [-1, -1.1], [1, -1.1], [-1, -2.3], [1, -2.3]].map(([x, z]) => wheel(0.48, 0.32, x, 0.48, z));
  },
};
// a mesh with userData.wheels and, for some, userData.guests
export function kindMesh(id, color = '#1c1c1c') {
  const g = new THREE.Group(); g.userData.wheels = [];
  BUILD[id](g, color);
  for (const w of g.userData.wheels) g.add(w);
  g.userData.kind = id;
  return g;
}
export const kindOf = (id) => Object.hasOwn(KINDS, id) ? { ...KINDS[id], build: (color) => kindMesh(id, color) } : null;

function junkMesh() {
  const g = new THREE.Group();
  addTo(g, [coloredBox(1.7, 0.45, 0.8, 0, 0.3, 0, '#8a4a5a'), coloredBox(1.7, 0.6, 0.2, 0, 0.75, -0.3, '#7a3f4e'), coloredBox(0.6, 0.8, 0.6, 1.35, 0.4, 0.1, '#e8e8e4'), coloredBox(0.5, 0.5, 0.5, -1.25, 0.25, 0.2, '#2a2c30'), coloredBox(0.45, 0.42, 0.45, -1.2, 0.66, 0.1, '#30343a'), coloredBox(0.6, 0.35, 0.4, 0.3, 0.7, 0.2, '#b98a52')]);
  return g;
}

export class Kinds {
  // x is the Extras object; ctx.board(kind, x, z, h) puts the player on or in it (main.js)
  constructor(x) {
    this.x = x; this.ctx = x.ctx; this.game = x.game; this.world = x.world; this.scene = x.scene; this.sound = x.sound;
    this.spots = KIND_SPOTS.map(s => ({ ...s, pos: null, h: 0, mesh: null, gone: 0, tryT: 0 }));
    this.ride = 0; this.rounds = 0; this.sayT = 0; this.sold = new WeakMap(); this.junk = [];
  }
  get kind() { const m = this.ctx.mode(); return m === 'bike' || m === 'car' ? this.ctx.veh().kind || null : null; }
  spotNear(x, z, r = 3.4) { let best = null, bd = r; for (const s of this.spots) if (s.mesh) { const d = Math.hypot(s.pos.x - x, s.pos.z - z) - (KINDS[s.kind].base === 'car' ? 1.6 : 0.4); if (d < bd) { bd = d; best = s; } } return best; }
  take(s) {
    this.scene.remove(s.mesh); s.mesh = null; s.gone = 240;
    this.ride = 0; this.rounds = 0;
    this.ctx.board(kindOf(s.kind), s.pos.x, s.pos.z, s.h);
    this.ctx.toast(`${KINDS[s.kind].icon} ${KINDS[s.kind].take}`, 5);
  }
  // to the side of the nearest street, once that part of the city is loaded
  settle(s) {
    const car = KINDS[s.kind].base === 'car', road = this.game.roadProjection(s.x, s.z, car ? [1, 2, 3, 5] : [1, 2, 3, 4, 5, 6], 130);
    if (!road) return false;
    const q = this.game.sample(road.r, road.s, {}), h = Math.atan2(q.dx, q.dz), free = (x, z) => this.world.terrain.waterAt(x, z) === 0 && !this.world.buildingsNear(x, z, []).some(b => pointInBuilding(b, x, z));
    for (const off of [car ? 3.4 : 2.6, car ? -3.4 : -2.6, 1.4, -1.4, 0]) {
      const x = road.x + Math.cos(h) * off, z = road.z - Math.sin(h) * off;
      if (off && !(free(x, z) && free(x + Math.cos(h) * Math.sign(off) * 1.2, z - Math.sin(h) * Math.sign(off) * 1.2))) continue;
      s.pos = new THREE.Vector3(x, this.world.surfaceAt(x, z, q.y + 1.5), z); s.h = h;
      return true;
    }
    return false;
  }
  updateSpots(dt, p) {
    for (const s of this.spots) {
      const d = Math.hypot((s.pos || s).x - p.x, (s.pos || s).z - p.z);
      if (s.gone > 0) { s.gone -= dt; if (d < 120) s.gone = Math.max(s.gone, 5); continue; }
      if (d < 260 && !s.mesh && (s.tryT -= dt) <= 0) {
        s.tryT = 1;
        if (!s.pos && !this.settle(s)) continue;
        s.mesh = kindMesh(s.kind); s.mesh.position.copy(s.pos); s.mesh.rotation.y = s.h; this.scene.add(s.mesh);
      } else if (d > 320 && s.mesh) { this.scene.remove(s.mesh); s.mesh = null; }
    }
  }
  say(lines, every = 14) { if (this.sayT > 0) return; this.sayT = every; this.ctx.toast(pick(lines), 3); }
  update(dt, real) {
    const v = this.ctx.veh(), kind = this.kind, sp = Math.abs(v.speed || 0);
    this.sayT -= dt;
    this.updateSpots(real, v.pos);
    if (!kind) return;
    const mesh = kind.base === 'bike' ? v.frame : v.kindMesh;
    for (const [k, p] of (mesh?.userData.guests || []).entries()) { p.position.y = (p.userData.y0 ??= p.position.y) + Math.abs(Math.sin(this.x.t * 5 + k)) * 0.05 * Math.min(1, sp / 2); if (kind.id === 'bierfiets') p.userData.legs.forEach((l, i) => { l.rotation.x = -1.1 + Math.sin(this.x.t * sp * 1.5 + k + i * Math.PI) * 0.3; }); }
    if (kind.id === 'bierfiets' && sp > 1) {
      this.ride += sp * dt;
      this.say(BEER_LINES, 16);
      if (this.ride > BEER_STEP) {
        this.ride = 0; const n = beerPay(this.rounds++); this.x.pay(n); this.sound.ding();
        this.ctx.toast(`🍻 Rondje ${this.rounds} van het vrijgezellenfeest: + ${euro(n)}`, 2.6);
      }
    }
    if (kind.id === 'bakfiets' && this.game.mission?.key === 'bakfiets' && sp > 1) this.say(KID_LINES, 13);
  }
  // T or the horn button; true if this vehicle makes its own noise
  horn() {
    const k = this.kind; if (!k) return false;
    const S = this.sound, tune = (type, notes, d, vol) => notes.forEach((n, i) => { if (n !== null) S.tone(type, 523.25 * 2 ** (n / 12), 523.25 * 2 ** (n / 12), d * 0.95, vol, i * d); });
    if (!S.ok()) return true;
    if (k.id === 'ijscokar') tune('triangle', [12, 7, 12, 16, 14, 12, 14, 7, 11, 14, 17, 16, 14, 12], 0.2, 0.2);          // our own little chime
    else if (k.id === 'bierfiets') { tune('sawtooth', [0, 0, 5, 5, 9, 9, 12], 0.16, 0.08); this.sayT = 0; this.say(['“Prooooost!”', '“Ad fundum!”', '“Op de bruidegom!”'], 6); }
    else if (k.id === 'vuilniswagen') tune('square', [7, null, 7, null, 7], 0.22, 0.1);
    else if (k.id === 'scootmobiel') tune('square', [16, 16, null, 16], 0.09, 0.08);
    else return false;
    return true;
  }

  // ---------------------------------------------------------- the little jobs, started with E
  action() {
    const k = this.kind, v = this.ctx.veh(), sp = Math.abs(v.speed || 0), M = this.game.mission;
    if (!k) return null;
    if (k.id === 'ijscokar' && sp < 1.2) { const n = this.customers().length; return n ? { label: `ijs verkopen (${n} in de rij)`, touch: 'IJs', run: () => this.sellIce() } : null; }
    if (k.id === 'bakfiets' && !M) return { label: 'kinderen wegbrengen', touch: 'Breng', run: () => this.startKids() };
    if (k.id === 'vuilniswagen' && !M) return { label: 'grofvuilronde rijden', touch: 'Ronde', run: () => this.startJunk() };
    return null;
  }
  customers() {
    const p = this.ctx.veh().pos;
    return this.game.peds.filter(o => o.type !== 'bike' && o.state !== 'down' && !o.gangMember && !o.cop && Math.hypot(o.pos.x - p.x, o.pos.z - p.z) < 18 && this.x.t - (this.sold.get(o) ?? -1e3) > 90);
  }
  sellIce() {
    const price = icePrice(this.ctx.weather(), this.x.events?.today === 'vorst'), list = this.customers();
    if (!list.length) return;
    for (const o of list) this.sold.set(o, this.x.t);
    if (!price) { this.ctx.toast('“IJs? Met dit weer? Er ligt al ijs op de Spiegelwaal, jong.”', 4); return; }
    const got = list.reduce((s) => s + price + Math.floor(Math.random() * 3), 0);
    this.x.pay(got); this.sound.ding();
    this.ctx.toast(`🍦 ${list.length} ijsje${list.length > 1 ? 's' : ''} verkocht: + ${euro(got)}. ${pick(ICE_LINES)}`, 4);
  }
  // a spot on a street between two distances from you
  somewhere(lo, hi, kinds) {
    const p = this.ctx.veh().pos;
    for (let k = 0; k < 40; k++) {
      const a = Math.random() * Math.PI * 2, d = lo + Math.random() * (hi - lo), r = this.game.roadProjection(p.x + Math.sin(a) * d, p.z + Math.cos(a) * d, kinds, 60);
      if (r && Math.hypot(r.x - p.x, r.z - p.z) > lo * 0.8) return { x: r.x, z: r.z };
    }
    return null;
  }
  mission(key, kind, m) {
    const base = { type: 'extra', key, t: 0, ...m };
    const tick = m.tick;
    base.tick = (dt, player, d) => {
      if (this.kind?.id !== kind) { this.clear(); this.game.failMission('Uitgestapt. Klus voorbij.'); return; }
      base.t += dt; tick(dt, player, d);
    };
    this.game.mission = base;
    return base;
  }
  startKids() {
    const at = this.somewhere(320, 700, [1, 2, 3, 4, 5]);
    if (!at) { this.ctx.toast('Even wachten, de kinderen zoeken hun jas nog.'); return; }
    const p = this.ctx.veh().pos, dist = Math.hypot(at.x - p.x, at.z - p.z), wat = pick(['school', 'zwemles', 'opa en oma', 'judo', 'het kinderfeestje', 'de scouting']);
    const m = this.mission('bakfiets', 'bakfiets', { x: at.x, z: at.z, text: `Kinderen naar ${wat}`, tick: (dt, player, d) => {
      m.info = euro(kidsPay(dist, m.t));
      if (d > 11) return;
      const n = kidsPay(dist, m.t); this.game.mission = null; this.x.pay(n); this.sound.ding();
      this.ctx.toast(`🧺 Afgeleverd bij ${wat}: + ${euro(n)}. ${pick(['Er zit nog een want in de bak.', 'Dit bleken niet hun ouders. Wel lekkere koffie.', 'Je krijgt een tekening mee.'])}`, 5);
    } });
    this.ctx.toast(`🧺 Naar ${wat}, ${Math.round(dist)} meter. Rustig in de bochten!`, 4);
  }
  startJunk() {
    this.clear();
    for (let k = 0; k < JUNK_COUNT * 4 && this.junk.length < JUNK_COUNT; k++) {
      const at = this.somewhere(90, 420, [1, 2, 3, 5]);
      if (!at || this.junk.some(j => Math.hypot(j.x - at.x, j.z - at.z) < 50)) continue;
      const q = this.game.roadProjection(at.x, at.z, [1, 2, 3, 5], 10), s = q && this.game.sample(q.r, q.s, {}), h = s ? Math.atan2(s.dx, s.dz) : 0, x = at.x + Math.cos(h) * 3.2, z = at.z - Math.sin(h) * 3.2;
      const mesh = junkMesh(); mesh.position.set(x, this.world.surfaceAt(x, z, (s?.y ?? 1e4) + 1.5), z); mesh.rotation.y = h + Math.PI / 2; this.scene.add(mesh);
      this.junk.push({ x, z, mesh });
    }
    if (!this.junk.length) { this.ctx.toast('Hier ligt niks. Schone buurt, verdacht.'); return; }
    let done = 0; const total = this.junk.length;
    const m = this.mission('grofvuil', 'vuilniswagen', { x: this.junk[0].x, z: this.junk[0].z, text: 'Haal het grofvuil op', tick: (dt, player) => {
      const next = this.junk.reduce((a, b) => Math.hypot(a.x - player.pos.x, a.z - player.pos.z) < Math.hypot(b.x - player.pos.x, b.z - player.pos.z) ? a : b);
      m.x = next.x; m.z = next.z; m.info = `${done}/${total} opgehaald`;
      if (Math.hypot(next.x - player.pos.x, next.z - player.pos.z) > 7 || Math.abs(player.speed) > 9) return;
      this.scene.remove(next.mesh); this.junk.splice(this.junk.indexOf(next), 1); done++;
      this.x.pay(JUNK_PAY); this.sound.crash?.(0.25);
      this.ctx.toast(`🚛 Ingeladen: ${pick(JUNK)}. + ${euro(JUNK_PAY)}`, 3);
      if (!this.junk.length) { this.game.mission = null; this.x.pay(JUNK_BONUS); this.sound.ding(); this.ctx.toast(`🚛 Ronde klaar! Bonus: + ${euro(JUNK_BONUS)}. De stad ruikt weer naar friet.`, 5); }
    } });
    this.ctx.toast(`🚛 ${total} hopen grofvuil. Rijd er rustig naartoe.`, 4);
  }
  clear() { for (const j of this.junk) this.scene.remove(j.mesh); this.junk = []; }
  reset() { this.clear(); if (this.game.mission?.type === 'extra') this.game.mission = null; }
  dots(x, z, r) {
    const out = [];
    for (const s of this.spots) if (s.gone <= 0) { const p = s.pos || s; if (Math.hypot(p.x - x, p.z - z) < r) out.push({ x: p.x, z: p.z, i: KINDS[s.kind].icon, n: `${KINDS[s.kind].name} · ${s.n}`, color: '#ff9ac4' }); }
    for (const j of this.junk) if (Math.hypot(j.x - x, j.z - z) < r) out.push({ x: j.x, z: j.z, i: '🛋️', n: 'Grofvuil', color: '#8fbf5a' });
    return out;
  }
}
