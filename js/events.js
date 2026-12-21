// What happens in the city on event days: the march with its party, visitors from Arnhem, high water and frost.
// The plan and the numbers are in eventsData.js; here are the crowds, the flood, the snow and the ice.
import * as THREE from 'three';
import { personMesh, animatePerson, coloredBox, addTo } from './game.js';
import {
  EVENTS, eventOn, agenda, GLADIOLA, MARCH, MARCH_PAY, MARCH_HOURS, PARTY_HOURS, STAGE, CHEERS, lineLength, lineAt, lineNearest,
  FANS, FAN_PAY, FAN_BONUS, FAN_LINES, FAN_STUBBORN, FAN_RUN, FLOOD, floodMask, widen, BAGS, BAG_PAY, BAG_BONUS,
  ICE, ICE_LEVEL, SKATE_LINE, onIce, STALL, TOUR, tourPay,
} from './eventsData.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const lam = (color) => new THREE.MeshLambertMaterial({ color });
const euro = (n) => `€ ${Math.round(n).toLocaleString('nl-NL')}`;
const SHIRTS = ['#ff7ab8', '#ffffff', '#f07a13', '#28b4ff', '#f2c118', '#c8322b', '#7a3fa0', '#9be08a', '#e8e8e4', '#ffd0e4'];
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), E = new THREE.Euler(), NONE = new THREE.Matrix4().makeScale(0, 0, 0);

// many people in four draw calls: a shirt with its own colour, and a body in two poses that take turns
class Crowd {
  constructor(scene, n, mat = new THREE.MeshLambertMaterial({ vertexColors: true })) {
    this.mat = mat;
    const geo = (parts) => addTo(new THREE.Group(), parts).geometry;
    const head = [coloredBox(0.26, 0.26, 0.26, 0, 1.66, 0, '#dca887'), coloredBox(0.28, 0.1, 0.28, 0, 1.83, -0.01, '#4a3524')];
    const pose = (k) => { const legs = [[-0.12, k], [0.12, -k]].map(([x, s]) => { const g = coloredBox(0.17, 0.88, 0.17, 0, -0.44, 0, '#2d3440'); g.rotateX(s * 0.5); g.translate(x, 0.88, 0); return g; }), arms = [[-0.3, -k], [0.3, k]].map(([x, s]) => { const g = coloredBox(0.12, 0.6, 0.12, 0, -0.3, 0, '#dca887'); g.rotateX(s * 0.6); g.translate(x, 1.46, 0); return g; }); return geo([...head, ...legs, ...arms]); };
    this.n = n; this.meshes = [pose(1), pose(-1), geo([coloredBox(0.47, 0.62, 0.27, 0, 1.18, 0, '#ffffff')])].map(g => { const m = new THREE.InstancedMesh(g, mat, n); m.frustumCulled = false; scene.add(m); for (let k = 0; k < n; k++) m.setMatrixAt(k, NONE); return m; });
    const c = new THREE.Color(); for (let k = 0; k < n; k++) this.meshes[2].setColorAt(k, c.set(pick(SHIRTS)));
    this.scene = scene;
  }
  set(k, x, y, z, h, step, lean = 0) {
    M.compose(P.set(x, y, z), Q.setFromEuler(E.set(lean, h, 0, 'YXZ')), S.setScalar(0.94 + (k % 5) * 0.03));
    const a = Math.sin(step) > 0; this.meshes[0].setMatrixAt(k, a ? M : NONE); this.meshes[1].setMatrixAt(k, a ? NONE : M); this.meshes[2].setMatrixAt(k, M);
  }
  hide(k) { for (const m of this.meshes) m.setMatrixAt(k, NONE); }
  show(on) { for (const m of this.meshes) { m.visible = on; if (on) m.instanceMatrix.needsUpdate = true; } }
  dispose() { for (const m of this.meshes) { this.scene.remove(m); m.geometry.dispose(); m.dispose(); } }
}

export class Events {
  constructor(x) {
    this.x = x; this.ctx = x.ctx; this.game = x.game; this.world = x.world; this.scene = x.scene; this.sound = x.sound;
    this.today = null; this.forced = null; this.props = []; this.lite = !!this.world.lite; this.musicNear = false;
  }
  get plan() { return this.forced ?? eventOn(this.x.state.day); }
  agenda() { return agenda(this.x.state.day); }
  done(id = this.today) { return this.x.state.done[id] === this.x.state.day; }
  finish(id = this.today) { this.x.state.done[id] = this.x.state.day; this.x.save(); }
  add(o) { this.scene.add(o); this.props.push(o); return o; }
  start(id) {
    this.stop();
    this.today = id; if (!id) return;
    this[`start_${id}`]();
    this.ctx.toast(`${EVENTS[id].icon} ${EVENTS[id].start}`, 8);
    this.x.report(id);
  }
  stop() {
    if (this.today) this[`stop_${this.today}`]?.();
    for (const o of this.props) this.scene.remove(o);
    this.props = []; this.crowd?.dispose(); this.party?.dispose(); this.crowd = this.party = null;
    if (this.game.mission?.event) this.game.mission = null;
    this.today = null; this.music(false);
  }
  update(dt) {
    if ((this.plan || null) !== this.today) this.start(this.plan || null);
    if (this.today) this[`update_${this.today}`](dt, this.ctx.veh(), this.ctx.mode());
  }
  action(v, mode) { return this.today ? this[`action_${this.today}`]?.(v, mode) || null : null; }
  dots(x, z, r) { return (this.today ? this[`dots_${this.today}`]?.() || [] : []).filter(d => Math.hypot(d.x - x, d.z - z) < r); }
  job(m) { m.type = 'extra'; m.event = true; m.t = 0; const tick = m.tick; m.tick = (dt, p, d) => { m.t += dt; tick(dt, p, d); }; this.game.mission = m; return m; }
  ground(x, z, y) { return this.world.surfaceAt(x, z, y); }

  // ---------------------------------------------------------- the march over the Via Gladiola, and the party
  start_vierdaagse() {
    this.len = lineLength(GLADIOLA); this.walked = 0; this.lastS = null; this.cheerT = 5;
    const n = this.lite ? 90 : 190;
    this.crowd = new Crowd(this.scene, n);
    this.walkers = Array.from({ length: n }, (_, k) => { const fan = k % 4 === 0; return { fan, s: Math.random() * 340, off: fan ? (k % 8 ? 1 : -1) * (8.2 + Math.random() * 1.6) : (Math.random() * 2 - 1) * 4.4, v: fan ? 0 : 1.2 + Math.random() * 0.5, y: null, t: Math.random() * 9 }; });
    this.game.closed = (x, z) => this.marching() && lineNearest(GLADIOLA, x, z).d < 9;
  }
  stop_vierdaagse() { this.game.closed = null; this.walkers = null; this.stage = null; }
  marching() { const h = this.ctx.clock(); return h >= MARCH_HOURS[0] && h < MARCH_HOURS[1]; }
  partying() { const h = this.ctx.clock(); return h >= PARTY_HOURS[0] && h < PARTY_HOURS[1]; }
  update_vierdaagse(dt, v, mode) {
    const p = v.pos, near = lineNearest(GLADIOLA, p.x, p.z), on = near.d < 260 && this.marching(), at = {};
    if (on) {
      this.frame = (this.frame || 0) + 1;
      this.walkers.forEach((w, k) => {
        w.s += w.v * dt; w.t += dt;
        while (w.s < near.s - 170) { w.s += 340; w.y = null; } while (w.s > near.s + 170) { w.s -= 340; w.y = null; }
        if (w.s < 0 || w.s > this.len) { this.crowd.hide(k); return; }
        lineAt(GLADIOLA, w.s, at);
        let x = at.x - at.dz * w.off, z = at.z + at.dx * w.off;
        const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz), room = mode === 'car' ? 3.2 : 1.2;
        if (d < room && d > 0.01) { x += dx / d * (room - d); z += dz / d * (room - d); }       // they step aside for you
        if (w.y === null || (k + this.frame) % 12 === 0) { const y = this.ground(x, z, this.world.terrain.heightAt(x, z) + 2); w.y = w.y === null ? y : w.y + (y - w.y) * 0.6; }
        this.crowd.set(k, x, w.y + (w.fan ? Math.max(0, Math.sin(w.t * 5 + k)) * 0.12 : Math.abs(Math.sin(w.t * 6)) * 0.04), z, w.fan ? Math.atan2(at.x - x, at.z - z) : Math.atan2(at.dx, at.dz), w.t * 6);
      });
    }
    this.crowd.show(on);
    // walk along: the last stretch is enough for a cross
    if (on && mode === 'foot' && near.d < 9) {
      const step = this.lastS === null ? 0 : near.s - this.lastS;
      if (step > 0 && step < 2 && !this.done()) {
        const before = this.walked; this.walked += step;
        if (!before && step) this.ctx.toast(`🥾 Je loopt mee! Nog ${MARCH} meter richting het Keizer Karelplein voor je kruisje.`, 5);
        else if (Math.floor(this.walked / 150) > Math.floor(before / 150) && this.walked < MARCH) this.ctx.toast(`🥾 Nog ${Math.round(MARCH - this.walked)} meter. ${pick(CHEERS)}`, 4);
        if (this.walked >= MARCH) { this.finish(); this.x.pay(MARCH_PAY); this.sound.ding(); this.gladiolus(); this.ctx.toast(`🌸 Volbracht! Een kruisje, een bos gladiolen en ${euro(MARCH_PAY)} van je sponsors. En één blaar.`, 7); this.x.report('kruisje'); }
      }
      this.lastS = near.s;
    } else this.lastS = null;
    this.updateParty(dt, p);
  }
  gladiolus() {
    const v = this.ctx.vehicles.foot.mesh; if (v.getObjectByName('gladiool')) return;
    const g = new THREE.Group(); g.name = 'gladiool';
    addTo(g, [coloredBox(0.03, 0.9, 0.03, 0, 0.45, 0, '#3c8a3a'), ...[0, 1, 2, 3, 4].map(k => coloredBox(0.14 - k * 0.015, 0.1, 0.14 - k * 0.015, (k % 2 ? 0.05 : -0.05), 0.45 + k * 0.12, 0.02, k % 2 ? '#ff6aa8' : '#ff9ac4'))]);
    g.position.set(0.34, 0.95, 0.2); g.rotation.x = 0.25; v.add(g);
  }
  buildStage() {
    const road = this.game.roadProjection(STAGE.x, STAGE.z, [1, 2, 3, 4, 5, 6], 60); if (!road) return;
    const q = this.game.sample(road.r, road.s, {}), h = Math.atan2(q.dx, q.dz), side = Math.cos(h - Math.PI / 2) < 0 ? h - Math.PI / 2 : h + Math.PI / 2;      // the river side
    const x = road.x + Math.sin(side) * 7, z = road.z + Math.cos(side) * 7, y = this.ground(road.x, road.z, q.y + 2), g = new THREE.Group();
    addTo(g, [coloredBox(9, 1.1, 5, 0, 0.55, 0, '#23262b'), coloredBox(9, 4, 0.1, 0, 3, -2.4, '#3a1f52'), ...[[-4.4, 2.3], [4.4, 2.3], [-4.4, -2.3], [4.4, -2.3]].map(([a, b]) => coloredBox(0.2, 5.4, 0.2, a, 2.7, b, '#9aa0a6')), coloredBox(9.4, 0.3, 5.2, 0, 5.4, 0, '#9aa0a6'),
      coloredBox(1.1, 2.2, 1, -3.7, 2.2, 1.6, '#111'), coloredBox(1.1, 2.2, 1, 3.7, 2.2, 1.6, '#111'), coloredBox(2.4, 0.9, 0.7, 0, 1.55, 0.2, '#c8102e')]);
    const c = document.createElement('canvas'); c.width = 512; c.height = 96; const t = c.getContext('2d'); t.fillStyle = '#c8102e'; t.fillRect(0, 0, 512, 96); t.fillStyle = '#fff'; t.font = '800 54px Barlow, Arial, sans-serif'; t.textAlign = 'center'; t.textBaseline = 'middle'; t.fillText('VIERDAAGSEFEESTEN', 256, 52, 490);
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; const sign = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 1.4), new THREE.MeshBasicMaterial({ map })); sign.position.set(0, 4.5, 2.62); g.add(sign);
    this.lights = [-3, -1, 1, 3].map((lx, k) => { const m = new THREE.Mesh(new THREE.ConeGeometry(0.9, 4.4, 10, 1, true), new THREE.MeshBasicMaterial({ color: ['#ff3da8', '#28b4ff', '#f2c118', '#4dff5a'][k], transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); m.geometry.translate(0, -2.2, 0); m.position.set(lx, 5.2, 0.4); g.add(m); return m; });
    const dj = personMesh('#f2c118', '#222', '#8a5a3c', '#111', 'krullen'); dj.position.set(0, 1.1, -0.6); g.add(dj); this.dj = dj;
    g.position.set(x, y, z); g.rotation.y = side + Math.PI; this.add(g);
    this.stage = { x, y, z, h: side + Math.PI }; this.party = new Crowd(this.scene, this.lite ? 28 : 56, new THREE.MeshBasicMaterial({ vertexColors: true }));      // lit by the show, not by the sun
    const gc = document.createElement('canvas'); gc.width = gc.height = 64; const gx = gc.getContext('2d'), gr = gx.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, '#fff'); gr.addColorStop(1, '#000'); gx.fillStyle = gr; gx.fillRect(0, 0, 64, 64);
    this.glow = new THREE.Mesh(new THREE.PlaneGeometry(26, 18), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(gc), transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending })); this.glow.rotation.x = -Math.PI / 2; this.glow.position.set(0, 0.25, 8); this.glow.renderOrder = 3; g.add(this.glow);
    this.dancers = Array.from({ length: this.party.n }, () => { const a = (Math.random() * 2 - 1) * 9, b = 4.6 + Math.random() * 5.5, s = this.stage, px = s.x + Math.cos(s.h) * a + Math.sin(s.h) * b, pz = s.z - Math.sin(s.h) * a + Math.cos(s.h) * b; return { x: px, z: pz, y: this.ground(px, pz, y + 2), k: Math.random() * 6 }; });
  }
  updateParty(dt, p) {
    const d = Math.hypot(p.x - STAGE.x, p.z - STAGE.z), on = d < 260 && this.partying();
    if (on && !this.stage && (this.stageT = (this.stageT || 0) - dt) <= 0) { this.stageT = 1; this.buildStage(); }
    this.music(on && !!this.stage && d < 65);
    if (!this.stage) return;
    const t = this.x.t * 2.2 * Math.PI;                    // about 132 beats a minute
    this.dj.rotation.y = Math.sin(t / 4) * 0.4; animatePerson(this.dj, t, 0.7);
    const dark = this.ctx.night(); this.party.mat.color.set(dark ? '#9a90b8' : '#e6e2dc'); this.glow.visible = on && dark; this.glow.material.color.setHSL((this.x.t * 0.12) % 1, 0.8, 0.5);
    this.lights.forEach((l, k) => { l.rotation.z = Math.sin(this.x.t * 1.7 + k * 1.4) * 0.6; l.visible = on; });
    if (on) this.dancers.forEach((q, k) => this.party.set(k, q.x, q.y + Math.abs(Math.sin(t / 2 + q.k * 0.2)) * 0.16, q.z, Math.atan2(this.stage.x - q.x, this.stage.z - q.z) + Math.sin(t / 4 + q.k) * 0.5, t / 2 + q.k));
    this.party.show(on);
  }
  // near the stage the techno station plays, whatever your own radio is set to
  music(on) {
    if (on === this.musicNear) return;
    this.musicNear = on; this.x.radio.set(on ? 'snelbinder' : this.x.state.station);
  }
  dots_vierdaagse() { return [...(this.marching() ? [{ x: GLADIOLA[4][0], z: GLADIOLA[4][1], i: '🌸', n: 'Via Gladiola', color: '#ff7ab8' }] : []), ...(this.partying() ? [{ x: STAGE.x, z: STAGE.z, i: '🎪', n: 'Feest op de Waalkade', color: '#ff3da8' }] : [])]; }

  // ---------------------------------------------------------- visitors from Arnhem
  start_arnhem() { this.fans = this.done() ? [] : FANS.map(([x, z, n]) => ({ x, z, n, mesh: null, tryT: 0, run: 0, nerve: Math.random() < 0.35 ? 1 : 0, sayT: 0 })); }
  fanMesh() {
    const g = personMesh('#f7d514', '#111111', pick(['#e0b08f', '#eec3a4']), pick(['#3a2a1e', '#c9a45c']));
    addTo(g, [coloredBox(0.14, 0.63, 0.275, -0.12, 1.18, 0, '#111'), coloredBox(0.14, 0.63, 0.275, 0.14, 1.18, 0, '#111'), coloredBox(0.36, 0.12, 0.34, 0, 1.5, 0, '#f7d514'), coloredBox(0.12, 0.42, 0.06, 0.12, 1.3, 0.17, '#f7d514')]);
    return g;
  }
  update_arnhem(dt, v) {
    for (const f of [...this.fans]) {
      const dx = f.x - v.pos.x, dz = f.z - v.pos.z, d = Math.hypot(dx, dz);
      if (!f.mesh) {
        if (d > 230 || (f.tryT -= dt) > 0) continue;
        f.tryT = 1; const r = this.game.roadProjection(f.x, f.z, [1, 2, 3, 4, 5, 6], 70); if (!r) continue;
        const q = this.game.sample(r.r, r.s, {}); f.x = r.x + q.dz * 2; f.z = r.z - q.dx * 2; f.y = this.ground(f.x, f.z, q.y + 1.5);
        f.mesh = this.add(this.fanMesh()); f.mesh.position.set(f.x, f.y, f.z);
      }
      f.sayT -= dt;
      if (f.run > 0) {
        f.run -= dt; const h = Math.atan2(dx, dz); f.x += Math.sin(h) * 7 * dt; f.z += Math.cos(h) * 7 * dt; f.y = this.ground(f.x, f.z, f.y + 1.2);
        f.mesh.position.set(f.x, f.y, f.z); f.mesh.rotation.y = h; animatePerson(f.mesh, this.x.t * 14, 1);
        if (f.run <= 0) { this.scene.remove(f.mesh); this.fans.splice(this.fans.indexOf(f), 1); }
        continue;
      }
      if (d < 40) f.mesh.rotation.y = Math.atan2(-dx, -dz);
      animatePerson(f.mesh, this.x.t * 2, 0.05);
      if (d < 13 && f.sayT <= 0) { f.sayT = 25; this.ctx.toast(`🟡 Arnhemmer: ${pick(FAN_LINES)}`, 3.5); }
    }
  }
  action_arnhem(v, mode) {
    if (mode !== 'foot' && mode !== 'bike') return null;
    const f = this.fans.find(q => q.mesh && q.run <= 0 && Math.hypot(q.x - v.pos.x, q.z - v.pos.z) < 4.5);
    return f ? { label: 'Arnhemmer wegjagen', touch: 'Ksst!', run: () => this.shoo(f) } : null;
  }
  shoo(f) {
    this.sound.he?.();
    if (f.nerve-- > 0) { this.ctx.toast(`🟡 ${pick(FAN_STUBBORN)} Nog een keer!`, 3); return; }
    f.run = 5; const left = this.fans.filter(q => q.run <= 0).length;
    this.x.pay(FAN_PAY); this.ctx.toast(`🟡 ${pick(FAN_RUN)} + ${euro(FAN_PAY)} · ${left ? `nog ${left}` : 'dat was de laatste'}`, 4);
    if (!left) { this.finish(); this.x.pay(FAN_BONUS); this.sound.ding(); this.x.report('verjaagd'); setTimeout(() => this.ctx.toast(`🏆 De stad is weer van ons! De gemeente geeft je ${euro(FAN_BONUS)}.`, 5), 4200); }
  }
  dots_arnhem() { return this.fans.filter(f => f.run <= 0).map(f => ({ x: f.x, z: f.z, i: '🟡', n: `Arnhemmer bij ${f.n}`, color: '#f7d514' })); }

  // ---------------------------------------------------------- high water
  start_hoogwater() {
    const T = this.world.terrain, n = T.T, c = T.cell, wet = this.wet ||= floodMask(T), wide = this.wide ||= widen(wet, n);
    if (!this.floodGeo) {
      const pos = [], idx = [];
      for (let r = 0; r < n; r++) for (let a = 0; a < n; a++) {
        if (!wide[r * n + a]) continue; let b = a; while (b < n && wide[r * n + b] && b - a < 40) b++;
        const k = pos.length / 3; pos.push(a * c, 0, r * c, b * c, 0, r * c, b * c, 0, (r + 1) * c, a * c, 0, (r + 1) * c); idx.push(k, k + 2, k + 1, k, k + 3, k + 2); a = b - 1;
      }
      const g = this.floodGeo = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(idx);
    }
    const m = new THREE.Mesh(this.floodGeo, this.world.waterMat); m.position.y = FLOOD; m.renderOrder = 1; this.add(m);
    const own = Object.getPrototypeOf(T).waterAt;
    T.waterAt = (x, z) => { const w = own.call(T, x, z), i = Math.floor(z / c) * n + Math.floor(x / c); return wide[i] && x >= 0 && x < n * c && (w > 0 || T.heightAt(x, z) < FLOOD) ? FLOOD : w; };
    this.boats(true); this.bags = null; this.bagT = 0;
    const v = this.ctx.veh(), mode = this.ctx.mode();
    if (mode === 'boat') v.pos.y = Math.max(v.pos.y, T.waterAt(v.pos.x, v.pos.z));
  }
  stop_hoogwater() { delete this.world.terrain.waterAt; this.boats(false); this.bags = null; const v = this.ctx.veh(); if (this.ctx.mode() === 'boat' && !this.world.terrain.waterAt(v.pos.x, v.pos.z)) v.place(v.pos.x, v.pos.z); }
  boats(up) {
    this.ctx.floatBoats();
    const b = this.scene.getObjectByName('pannenkoekenboot'); if (b) { b.userData.y0 ??= b.position.y; b.position.y = b.userData.y0 + (up ? 4.6 : 0); }
  }
  // sandbags go where the street in the lower town just stays dry
  findBags() {
    const T = this.world.terrain, n = T.T, c = T.cell, out = [];
    for (let z = 9870; z < 10080; z += c) for (let x = 11560; x < 12320; x += c) {
      const i = Math.floor(z / c) * n + Math.floor(x / c); if (this.wet[i] || !this.wide[i]) continue;
      const r = this.game.roadProjection(x + 5, z + 5, [1, 2, 3, 4, 5, 6], 22);
      if (r && T.waterAt(r.x, r.z) === 0 && T.heightAt(r.x, r.z) < 15.5 && !out.some(o => Math.hypot(o.x - r.x, o.z - r.z) < 28)) out.push({ x: r.x, z: r.z, y: this.ground(r.x, r.z, T.heightAt(r.x, r.z) + 2), r });
    }
    return out.length > 2 ? out.sort((a, b) => a.x - b.x) : null;
  }
  bagMesh(rows) { const g = new THREE.Group(), parts = []; for (let r = 0; r < rows; r++) for (let k = 0; k < 5 - r; k++) parts.push(coloredBox(0.6, 0.22, 0.38, (k - (4 - r) / 2) * 0.64, 0.12 + r * 0.22, 0, k % 2 ? '#c9b48a' : '#b8a278')); addTo(g, parts); return g; }
  update_hoogwater(dt, v) {
    if (!this.bags && Math.hypot(v.pos.x - 11960, v.pos.z - 9980) < 330 && (this.bagT -= dt) <= 0) {
      this.bagT = 1.5; const all = this.findBags(); if (!all) return;
      const mid = all.reduce((a, b) => Math.abs(a.x - 11960) < Math.abs(b.x - 11960) ? a : b);
      this.bags = { pile: mid, spots: all.filter(b => b !== mid).sort((a, b) => Math.hypot(a.x - mid.x, a.z - mid.z) - Math.hypot(b.x - mid.x, b.z - mid.z)).slice(0, BAGS) };
      const m = this.add(this.bagMesh(4)); m.position.set(mid.x, mid.y, mid.z);
    }
  }
  action_hoogwater(v, mode) {
    const b = this.bags; if (!b || this.done() || this.game.mission || mode !== 'foot' || Math.hypot(v.pos.x - b.pile.x, v.pos.z - b.pile.z) > 5) return null;
    return { label: 'zandzakken sjouwen', touch: 'Zakken', run: () => {
      let k = 0; const total = b.spots.length;
      const m = this.job({ key: 'zakken', x: b.spots[0].x, z: b.spots[0].z, text: 'Leg de zandzakken neer', info: `0/${total}`, tick: (_, p, d) => {
        if (this.ctx.mode() !== 'foot' || d > 5) return;
        const s = b.spots[k++], w = this.add(this.bagMesh(3)); w.position.set(s.x, s.y, s.z);
        const q = this.game.sample(s.r.r, s.r.s, {}); w.rotation.y = Math.atan2(q.dx, q.dz);
        this.x.pay(BAG_PAY); this.sound.crash?.(0.15);
        if (k < total) { m.x = b.spots[k].x; m.z = b.spots[k].z; m.info = `${k}/${total}`; this.ctx.toast(`🌊 Zakken liggen: + ${euro(BAG_PAY)}`, 2.5); return; }
        this.game.mission = null; this.finish(); this.x.pay(BAG_BONUS); this.sound.ding(); this.x.report('dijk');
        this.ctx.toast(`🌊 De Benedenstad blijft droog! Bonus: + ${euro(BAG_BONUS)} en een kop snert van de buurt.`, 6);
      } });
      this.ctx.toast(`🌊 ${total} plekken in de Benedenstad. Rug recht, door de knieën!`, 4);
    } };
  }
  dots_hoogwater() { return this.done() ? [] : [{ x: this.bags?.pile.x ?? 11960, z: this.bags?.pile.z ?? 9970, i: '🌊', n: 'Zandzakken sjouwen', color: '#28b4ff' }]; }

  // ---------------------------------------------------------- frost
  start_vorst() {
    const W = this.world, T = W.terrain; W.snow.value = 1;
    const shape = new THREE.Shape(ICE.map(([x, z]) => new THREE.Vector2(x, -z))), geo = new THREE.ShapeGeometry(shape); geo.rotateX(-Math.PI / 2);
    const ice = new THREE.Mesh(geo, new THREE.MeshPhongMaterial({ map: this.iceMap(), specular: 0x667788, shininess: 40, side: THREE.DoubleSide })); ice.position.y = ICE_LEVEL; this.add(ice);
    const surface = Object.getPrototypeOf(W).surfaceAt, water = Object.getPrototypeOf(T).waterAt;
    W.surfaceAt = (x, z, y) => { const g = surface.call(W, x, z, y); return g < ICE_LEVEL && onIce(x, z) ? ICE_LEVEL : g; };
    T.waterAt = (x, z) => onIce(x, z) ? 0 : water.call(T, x, z);
    this.crowd = new Crowd(this.scene, this.lite ? 30 : 60); this.len = lineLength(SKATE_LINE);
    this.skaters = Array.from({ length: this.crowd.n }, (_, k) => ({ s: Math.random() * this.len, dir: k % 2 ? 1 : -1, v: 3.5 + Math.random() * 3.5, off: (Math.random() * 2 - 1) * 26, t: Math.random() * 9 }));
    const g = new THREE.Group();
    addTo(g, [coloredBox(3.4, 1, 1.4, 0, 0.5, 0, '#8a5a2b'), coloredBox(3.8, 0.08, 1.8, 0, 1.02, 0, '#c08a4a'), ...[-1.7, 1.7].map(x => coloredBox(0.1, 2.6, 0.1, x, 1.3, 0, '#5a3a1e')), coloredBox(4.4, 0.12, 2.6, 0, 2.65, 0, '#f07a13'), coloredBox(4.42, 0.3, 0.05, 0, 2.5, -1.3, '#ffffff'), coloredBox(0.4, 0.5, 0.4, -1, 1.3, 0, '#9aa0a6'), coloredBox(0.2, 0.2, 0.2, 0.4, 1.15, 0, '#fff'), coloredBox(0.2, 0.2, 0.2, 0.8, 1.15, 0.1, '#fff')]);
    const seller = personMesh('#c8102e', '#2d3440', '#eec3a4', '#d8d8d8'); addTo(seller, [coloredBox(0.3, 0.16, 0.3, 0, 1.92, 0, '#f07a13')]); seller.position.set(0, 0, 1.2); seller.rotation.y = Math.PI; g.add(seller);
    g.position.set(STALL.x, ICE_LEVEL, STALL.z); g.rotation.y = Math.PI; this.add(g);
  }
  // blue-grey ice with cracks, scratches of skates and a little drifted snow
  iceMap() {
    if (this.iceTex) return this.iceTex;
    const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
    g.fillStyle = '#93b4c4'; g.fillRect(0, 0, 512, 512);
    for (let k = 0; k < 46; k++) { const x = Math.random() * 512, y = Math.random() * 512, r = 20 + Math.random() * 70, w = g.createRadialGradient(x, y, 0, x, y, r), v = Math.random() < 0.55 ? '225,236,242' : '104,142,160'; w.addColorStop(0, `rgba(${v},0.35)`); w.addColorStop(1, `rgba(${v},0)`); g.fillStyle = w; g.fillRect(x - r, y - r, r * 2, r * 2); }
    for (let k = 0; k < 90; k++) { g.strokeStyle = `rgba(240,248,252,${0.15 + Math.random() * 0.35})`; g.lineWidth = 0.6 + Math.random(); const x = Math.random() * 512, y = Math.random() * 512, a = Math.random() * 6.3, l = 30 + Math.random() * 90; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l, y + Math.sin(a) * l, x + Math.cos(a + 0.5) * l * 1.6, y + Math.sin(a + 0.5) * l * 1.6); g.stroke(); }
    g.strokeStyle = 'rgba(60,96,116,0.55)'; for (let k = 0; k < 7; k++) { let x = Math.random() * 512, y = Math.random() * 512, a = Math.random() * 6.3; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, y); for (let q = 0; q < 14; q++) { a += (Math.random() - 0.5) * 1.1; x += Math.cos(a) * 16; y += Math.sin(a) * 16; g.lineTo(x, y); } g.stroke(); }
    const t = this.iceTex = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 14, 1 / 14); t.anisotropy = 8;
    return t;
  }
  stop_vorst() { this.world.snow.value = 0; delete this.world.surfaceAt; delete this.world.terrain.waterAt; this.skaters = null; const f = this.ctx.vehicles.foot; f.slip = 1; f.glide = 1; }
  update_vorst(dt, v, mode) {
    const ice = mode === 'foot' && v.pos.y < ICE_LEVEL + 1 && onIce(v.pos.x, v.pos.z), f = this.ctx.vehicles.foot;
    f.slip = ice ? 0.11 : 1; f.glide = ice ? 1.85 : 1;
    if (ice && !this.told) { this.told = true; this.ctx.toast('⛸️ Je staat op het ijs! Je gaat harder, maar stoppen en sturen duurt langer.', 5); }
    const near = v.pos.x > 10300 && v.pos.x < 12900 && v.pos.z > 8200 && v.pos.z < 9900, at = {};
    if (near) this.skaters.forEach((w, k) => {
      w.s += w.v * w.dir * dt; w.t += dt; if (w.s < 40) w.dir = 1; if (w.s > this.len - 40) w.dir = -1;
      lineAt(SKATE_LINE, w.s, at); const off = w.off + Math.sin(w.t * 1.6) * 1.1, x = at.x - at.dz * off, z = at.z + at.dx * off;
      if (!onIce(x, z)) { w.off *= 0.98; this.crowd.hide(k); return; }
      this.crowd.set(k, x, ICE_LEVEL, z, Math.atan2(at.dx * w.dir, at.dz * w.dir) + Math.cos(w.t * 1.6) * 0.35, w.t * 1.6, 0.28);
    });
    this.crowd.show(near);
  }
  action_vorst(v, mode) {
    if (mode !== 'foot' || Math.hypot(v.pos.x - STALL.x, v.pos.z - STALL.z) > 6) return null;
    return { label: 'koek-en-zopie', touch: 'Kraam', run: () => this.x.choose('⛸️ Koek-en-zopie op de Spiegelwaal', '“Kom d’r bij jong, ge ziet blauw!”', [
      { dot: '#7a4a2a', title: 'Chocomel met slagroom', sub: '€ 3 · 60 seconden energie', off: this.game.money < 3, run: () => { this.x.pay(-3); this.game.energyT = Math.max(this.game.energyT, 60); this.sound.ding(); this.ctx.closePanels(); this.ctx.toast('☕ Heet! Je tong is verbrand, je hart is warm.', 3); } },
      { dot: '#28b4ff', title: 'Spiegelwaaltocht', sub: this.done() ? 'Vandaag al gereden' : 'Vijf punten over het ijs, tot € 300', off: this.done() || !!this.game.mission, run: () => { this.ctx.closePanels(); this.tour(); } },
    ]) };
  }
  tour() {
    let k = 0;
    const m = this.job({ key: 'tocht', x: TOUR[0][0], z: TOUR[0][1], text: `Spiegelwaaltocht: punt 1 van ${TOUR.length}`, tick: (_, p, d) => {
      m.info = `${Math.floor(m.t / 60)}:${String(Math.floor(m.t % 60)).padStart(2, '0')} · ${euro(tourPay(m.t))}`;
      if (this.ctx.mode() !== 'foot') { this.game.failMission('Schaatsen, zeiden we. Tocht voorbij.'); return; }
      if (d > 13) return;
      if (++k < TOUR.length) { m.x = TOUR[k][0]; m.z = TOUR[k][1]; m.text = `Spiegelwaaltocht: punt ${k + 1} van ${TOUR.length}`; this.sound.ding(); return; }
      const n = tourPay(m.t); this.game.mission = null; this.finish(); this.x.pay(n); this.sound.ding(); this.x.report('tocht', { n: Math.round(m.t) });
      this.ctx.toast(`⛸️ Tocht uitgereden in ${Math.round(m.t)} seconden: + ${euro(n)}. It giet oan! Maar dan in ’t Nimweegs.`, 6);
    } });
    this.ctx.toast('⛸️ Weg! Volg de pijl over het ijs en houd vaart in de bochten.', 4);
  }
  dots_vorst() { return [{ x: STALL.x, z: STALL.z, i: '⛸️', n: 'Schaatsen op de Spiegelwaal', color: '#bfe4ff' }]; }
}
