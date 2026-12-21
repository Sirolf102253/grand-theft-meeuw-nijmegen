// Gangs in motion: patrols through their own streets, jobs for the player, and now and then an invasion.
// GangSystem (gangs.js) owns the named members, the markers and the reputation; the nameless helpers live here.
// Everyone who moves is also in game.peds (with gangMember: true), so weapons and cars hit them like anyone else.
import * as THREE from 'three';
import { personMesh, addTo, coloredBox, animatePerson } from './game.js';
import { pointInBuilding, passable } from './world.js';
import { GANGS } from './gangData.js';
import {
  GANG_WORK_KEY, PEACE_PRICE, STEP, jobFor, gangById, planInvasion, settleUnseen, applyResult, ageHeld, readWork, along, trackLength,
} from './gangJobs.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const rnd = (a, b) => a + Math.random() * (b - a);
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const WALKABLE = [0, 1, 2, 3, 5];
const NEAR = 430, FAR = 600, TEAM = 5;
const ON_DUTY = new Set(['patrol', 'march', 'fight', 'chase', 'stand', 'leave']);
const SKINS = ['#e0b08f', '#c68e6a', '#8d5a3b', '#f0c8a8'], HAIRS = ['#2a1d14', '#5a3a1e', '#111111', '#a0742c'];

export class GangAction {
  constructor(sys) {
    this.sys = sys; this.game = sys.game; this.scene = sys.scene; this.sound = sys.sound; this.api = sys.api;
    this.units = []; this.squads = new Map(); this.stickers = [];
    this.battle = null; this.job = null; this.offer = null; this.peace = null;
    this.nextInvasion = rnd(200, 320); this.saveT = 0; this.angry = {}; this.praised = {};
    let text = null; try { text = localStorage.getItem(GANG_WORK_KEY); } catch {}
    this.work = readWork(text);
    this.tags = {};
  }
  save() { try { localStorage.setItem(GANG_WORK_KEY, JSON.stringify(this.work)); } catch {} }
  holder(id) { return this.work.held[id]?.by || id; }
  get t() { return this.sys.t; }

  // ---------------------------------------------------------- the nameless ones
  // one small sign per gang, shared by all its helpers, so you can tell the sides apart
  tag(gang) {
    if (!this.tags[gang.id]) {
      const c = document.createElement('canvas'); c.width = 128; c.height = 56;
      const g = c.getContext('2d');
      g.fillStyle = gang.color; g.fillRect(0, 0, 128, 56);
      g.fillStyle = '#fff'; g.font = '800 38px Barlow, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(gang.short, 64, 31);
      const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
      this.tags[gang.id] = new THREE.SpriteMaterial({ map, transparent: true });
    }
    const s = new THREE.Sprite(this.tags[gang.id]);
    s.scale.set(0.72, 0.32, 1); s.position.y = 2.2;
    return s;
  }
  spawnUnit(gangId, x, z, state, extra = {}) {
    const gang = gangById(gangId), look = pick(gang.members);
    const mesh = personMesh(look.shirt, look.trousers, pick(SKINS), pick(HAIRS));
    addTo(mesh, [coloredBox(0.5, 0.1, 0.3, 0, 1.5, 0.02, gang.accent), coloredBox(0.32, 0.1, 0.32, 0, 1.86, 0, gang.color)]);
    mesh.add(this.tag(gang));
    const pos = new THREE.Vector3(x, this.sys.groundAt(x, z), z);
    const p = {
      type: 'gang', gangMember: true, soldier: true, idle: true, gang, gangId, mesh, pos, home: pos.clone(), state,
      heading: rnd(0, 6), phase: rnd(0, 6), t: 0, vel: new THREE.Vector3(), speed: 0, spin: 0, hitRecorded: false, hp: 5, cool: rnd(0, 1.5), ...extra,
    };
    mesh.position.copy(pos);
    this.scene.add(mesh); this.game.peds.push(p); this.units.push(p);
    return p;
  }
  despawn(p) {
    this.scene.remove(p.mesh);
    p.mesh.traverse(o => { if (o.isMesh) o.geometry?.dispose(); });
    for (const list of [this.game.peds, this.units]) { const i = list.indexOf(p); if (i >= 0) list.splice(i, 1); }
    for (const sq of this.squads.values()) sq.units = sq.units.filter(q => q !== p);
  }

  // ---------------------------------------------------------- finding the way
  // A walk from a place along connected streets, about `want` metres away as the gull flies. Points are STEP apart
  // and on the pavement side of a road, unless a building is in the way.
  walkOut(from, want, limit = null) {
    const G = this.game, W = G.world;
    // the nearest path can be a dead end of its own: then the nearest street will do
    const starts = [G.roadProjection(from.x, from.z, WALKABLE, 90), G.roadProjection(from.x, from.z, [1, 2, 3], 130)].filter(Boolean);
    if (!starts.length) return null;
    let best = null, bestD = 0;
    for (let k = 0; k < 10 && bestD < want * 0.95; k++) {
      const at = starts[k < 5 ? 0 : starts.length - 1], a = { r: at.r, s: at.s, dir: Math.random() < 0.5 ? 1 : -1 }, track = [], q = {}, tmp = [];
      let far = 0, farAt = 0;
      for (let n = 0; n < want * 3 / STEP && far < want; n++) {
        G.sample(a.r, a.s, q);
        const side = a.r.kind <= 3 ? 2.8 : 0;
        const x = q.x - q.dz * a.dir * side, z = q.z + q.dx * a.dir * side;
        const free = side && W.terrain.waterAt(x, z) === 0 && !W.buildingsNear(x, z, tmp).some(b => pointInBuilding(b, x, z) && !passable(b, x, z));
        const pt = free ? { x, z } : { x: q.x, z: q.z };
        const d = dist(pt, from);
        if (limit && dist(pt, limit) > limit.radius) break;
        track.push(pt);
        if (d > far) { far = d; farAt = track.length; }
        a.s += STEP * a.dir;
        if (a.s < 0 || a.s > a.r.len) G.next(a, WALKABLE);
      }
      if (far > bestD && farAt > 3) { bestD = far; best = track.slice(0, farAt); }
    }
    return best;
  }
  // one step towards a point; returns how far it still is
  // `street`: they follow a street, so gates and passages through a building are no obstacle
  steer(p, x, z, speed, dt, stop = 0.4, street = false) {
    const dx = x - p.pos.x, dz = z - p.pos.z, d = Math.hypot(dx, dz);
    if (d > stop) {
      const v = Math.min(speed, (d - stop) / Math.max(dt, 0.001));
      p.heading = Math.atan2(dx, dz);
      p.pos.x += dx / d * v * dt; p.pos.z += dz / d * v * dt;
      if (!street || d > 3) this.sys.collide(p);
      p.phase += dt * (3 + v * 2.2); animatePerson(p.mesh, p.phase, Math.min(0.9, 0.2 + v * 0.17));
    } else animatePerson(p.mesh, this.t * 2 + p.phase, 0.035);
    p.pos.y = this.sys.groundAt(p.pos.x, p.pos.z, p.pos.y + 1);
    return d;
  }

  // the same, but someone who makes no headway (a house in between) goes round it for a moment
  hunt(p, x, z, speed, dt, stop) {
    if (p.roundT > 0) {
      p.roundT -= dt;
      const a = Math.atan2(x - p.pos.x, z - p.pos.z) + p.turn;
      this.steer(p, p.pos.x + Math.sin(a) * 6, p.pos.z + Math.cos(a) * 6, speed, dt);
      return;
    }
    const d = this.steer(p, x, z, speed, dt, stop);
    p.checkT = (p.checkT || 0) + dt;
    if (p.checkT > 1.2) {
      if (p.was && d > stop + 1.5 && dist(p.was, p.pos) < 1) {
        p.tries = (p.tries || 0) + 1;                       // first one way, then the other, for longer each time
        p.turn = (p.tries % 2 ? 1 : -1) * 1.75; p.roundT = Math.min(9, 1.5 + p.tries * 1.2);
      } else if (p.was) p.tries = Math.max(0, (p.tries || 0) - 0.25);
      p.checkT = 0; p.was = { x: p.pos.x, z: p.pos.z };
    }
  }

  // ---------------------------------------------------------- one person, one frame (called for the states in ON_DUTY)
  handles(p) { return ON_DUTY.has(p.state); }
  move(p, dt, player, mode) {
    p.cool -= dt;
    if (p.state === 'patrol') this.movePatrol(p, dt, player);
    else if (p.state === 'march' || p.state === 'fight') this.moveFighter(p, dt, player, mode);
    else if (p.state === 'chase') this.moveChaser(p, dt, player, mode);
    else if (p.state === 'stand') {
      const d = dist(p.pos, player.pos);
      if (d < 20) p.heading = Math.atan2(player.pos.x - p.pos.x, player.pos.z - p.pos.z);
      p.pos.y = this.sys.groundAt(p.pos.x, p.pos.z, p.pos.y + 1);
      animatePerson(p.mesh, this.t * 2 + p.phase, 0.035);
      if (p.foe && d < 9 && mode === 'foot') { p.state = 'chase'; p.until = this.t + 15; }
    } else if (p.state === 'leave') {
      if (!p.track) { p.track = this.walkOut(p.pos, 90) || [{ x: p.pos.x, z: p.pos.z }, { x: p.pos.x + 40, z: p.pos.z }]; p.s = 0; p.until = this.t + 40; }
      const q = along(p.track, p.s);
      if (this.steer(p, q.x, q.z, 3.8, dt, 0.4, true) < 3) p.s += 3.6 * dt;
      if (p.s >= trackLength(p.track) || this.t > p.until || dist(p.pos, player.pos) > 140) p.gone = true;
    }
    if (p.swing > 0) { p.swing -= dt; p.mesh.userData.arms[1].rotation.x = -2.2 * Math.max(0, p.swing) / 0.35; }
  }
  // what to do after a fall, a fright or a dance
  recover(p) {
    p.mesh.rotation.x = 0;
    if (p.hp <= 0) return p.soldier ? 'leave' : 'return';
    if (p.side) return 'fight';
    if (p.foe) return 'chase';
    if (p.squad && p.squad.phase !== 'rest') return 'patrol';
    return p.soldier && !p.squad ? 'leave' : 'return';
  }

  // a blow for the player: a shove and some change that falls out of your pocket
  hitPlayer(p, player) {
    const lost = Math.min(5, this.game.money), dx = player.pos.x - p.pos.x, dz = player.pos.z - p.pos.z, d = Math.hypot(dx, dz) || 1;
    this.game.money -= lost; if (lost) this.game.saveMoney();
    player.speed = 0; player.pos.x += dx / d * 0.9; player.pos.z += dz / d * 0.9;
    this.sound.crash?.(0.25);
    const j = this.job;
    if (j) j.bruises = (j.bruises || 0) + 1;
    this.api.toast(`${pick(['Klap van', 'Duw van', 'Kopstoot van'])} ${p.memberName || 'iemand'} (${p.gang.short})${lost ? ` · € ${lost} kwijt` : ''}`, 1.8);
    if (j && (j.kind === 'verjaag' || j.kind === 'herover') && j.bruises >= 8) this.game.failMission(`${p.gang.name} heeft je van de straat geveegd. Klus mislukt.`);
  }
  moveChaser(p, dt, player, mode) {
    const d = dist(p.pos, player.pos);
    if (mode !== 'foot' || this.t > p.until || d > 45 || Math.abs(player.pos.y - p.pos.y) > 4) {
      p.state = p.foe ? 'stand' : p.squad && p.squad.phase !== 'rest' ? 'patrol' : 'return';
      return;
    }
    this.hunt(p, player.pos.x, player.pos.z, 3.9, dt, 1.2);
    if (d < 1.7 && p.cool <= 0) { p.cool = rnd(1.6, 2.6); p.swing = 0.35; this.hitPlayer(p, player); }
  }
  chase(units, seconds) { for (const p of units) if (p.state !== 'down' && p.hp > 0) { p.state = 'chase'; p.until = this.t + seconds; } }

  // ---------------------------------------------------------- patrols
  // the lookout and two helpers walk a round; an occupying gang sends three helpers
  updatePatrols(dt, player, mode) {
    for (const gang of GANGS) {
      const d = Math.hypot(player.pos.x - gang.x, player.pos.z - gang.z), by = this.holder(gang.id);
      let sq = this.squads.get(gang.id);
      if (sq && (d > FAR || sq.by !== by)) {
        for (const p of [...sq.units]) if (p.soldier) { if (d > FAR) this.despawn(p); else { p.squad = null; if (!p.side && p.state !== 'down') p.state = 'leave'; } } else this.dismiss(p);
        this.squads.delete(gang.id); sq = null;
      }
      if (d > NEAR && !sq) continue;
      if (!sq) this.squads.set(gang.id, sq = { gang, by, units: [], phase: 'rest', t: rnd(6, 20), s: 0, track: null, calm: 0 });
      if (this.battle?.phase === 'fight' && this.battle.turf === gang.id) continue;
      this.fillSquad(sq, player);
      this.walkSquad(sq, dt, player, mode);
    }
  }
  dismiss(p) { p.squad = null; if (p.state === 'patrol' || p.state === 'chase') p.state = 'return'; }
  fillSquad(sq, player) {
    if (sq.phase !== 'rest') return;
    const own = sq.by === sq.gang.id;
    if (own && !sq.units.some(p => !p.soldier)) {
      const lead = this.sys.members.find(p => p.gangId === sq.by && p.role === 'uitkijk' && p.state === 'idle');
      if (lead) { lead.squad = sq; sq.units.unshift(lead); }
    }
    // helpers appear before you can see them arrive
    if (sq.units.filter(p => p.soldier).length < (own ? 2 : 3) && dist({ x: sq.gang.entryX, z: sq.gang.entryZ }, player.pos) > 65) {
      const k = sq.units.length, spot = this.sys.findSpot(sq.gang.entryX + 6 + k * 1.5, sq.gang.entryZ - 5 + k, sq.by);
      if (spot) sq.units.push(this.spawnUnit(sq.by, spot.x + k * 0.9, spot.z, 'idle', { squad: sq }));
    }
  }
  startRound(sq, far) {
    const g = sq.gang;
    sq.track = this.walkOut({ x: g.entryX, z: g.entryZ }, far || rnd(0.45, 0.8) * g.radius, { x: g.x, z: g.z, radius: g.radius });
    if (!sq.track || !sq.units.length) { sq.t = 15; return false; }
    sq.phase = 'out'; sq.s = 0; sq.wait = 0;
    for (const p of sq.units) if (p.state === 'idle' || p.state === 'return') p.state = 'patrol';
    return true;
  }
  walkSquad(sq, dt, player, mode) {
    sq.calm -= dt;
    const rep = this.sys.getReputation(sq.by);
    if (mode === 'foot' && rep <= -25 && sq.calm <= 0 && sq.units.some(p => p.state !== 'down' && dist(p.pos, player.pos) < 13)) {
      sq.calm = 50; this.chase(sq.units, 9);
      this.api.toast(`${gangById(sq.by).name}: “Hé! Gij daar! Wegwezen!”`, 3);
    }
    if (sq.phase === 'rest') { if ((sq.t -= dt) <= 0) this.startRound(sq); return; }
    const lead = sq.units.find(p => p.state === 'patrol');
    if (sq.phase === 'look') { if ((sq.t -= dt) <= 0) sq.phase = 'back'; return; }
    if (!lead) { if ((sq.wait += dt) > 25) this.endRound(sq); return; }
    const q = along(sq.track, sq.s);
    // they stop for a chat when you walk up to them
    sq.talking = mode === 'foot' && !sq.escort && !lead.soldier && rep > -25 && dist(lead.pos, player.pos) < 3.6 && Math.abs(player.speed || 0) < 2.5;
    if (sq.talking) return;
    if (dist(lead.pos, q) > 5) { if ((sq.wait += dt) > 20) { if (sq.escort) sq.s = Math.max(0, sq.s - 4); else this.endRound(sq); sq.wait = 0; } return; }
    sq.wait = 0;
    sq.s += (sq.phase === 'out' ? 1 : -1) * (sq.escort ? 2.1 : 1.6) * dt;
    if (sq.phase === 'out' && sq.s >= trackLength(sq.track)) { sq.phase = 'look'; sq.t = sq.escort ? 3 : 6; }
    if (sq.phase === 'back' && sq.s <= 0) this.endRound(sq);
  }
  endRound(sq) {
    sq.phase = 'rest'; sq.t = rnd(25, 60); sq.talking = false;
    if (sq.escort) sq.escort.home = true;
    sq.escort = null;
    for (const p of sq.units) if (p.state === 'patrol') { if (p.soldier) p.home.copy(p.pos); p.state = p.soldier ? 'idle' : 'return'; }
  }
  movePatrol(p, dt, player) {
    const sq = p.squad;
    if (!sq || sq.phase === 'rest') { p.state = 'return'; return; }
    if (sq.talking || sq.phase === 'look') {
      if (sq.talking) p.heading = Math.atan2(player.pos.x - p.pos.x, player.pos.z - p.pos.z);
      p.pos.y = this.sys.groundAt(p.pos.x, p.pos.z, p.pos.y + 1);
      animatePerson(p.mesh, this.t * 2 + p.phase, 0.035);
      return;
    }
    const k = sq.units.indexOf(p), dir = sq.phase === 'out' ? 1 : -1;
    const q = along(sq.track, sq.s - dir * (k ? 1.4 + (k >> 1) * 0.5 : 0)), side = k ? (k % 2 ? 0.75 : -0.75) : 0;
    const lag = dist(p.pos, q);
    this.steer(p, q.x + q.dz * side, q.z - q.dx * side, lag > 3 ? 3.6 : 2.4, dt, 0.25, true);
  }

  // ---------------------------------------------------------- invasions
  startInvasion(nearId, countdown, forced = null) {
    const plan = forced || planInvasion(this.work.held, nearId);
    this.battle = { ...plan, phase: 'announced', t: countdown, units: [], help: {}, near: !!nearId };
    const a = gangById(plan.attacker), turf = gangById(plan.turf);
    this.api.toast(`⚔️ ${a.name} trekt op naar ${turf.id === a.id ? 'het eigen, bezette gebied' : turf.name}! ${nearId ? 'Ze zijn er zo.' : 'Zoek het zwaardensymbool op de kaart als je erbij wilt zijn.'}`, 6);
    this.sound.horn?.();
    return this.battle;
  }
  updateInvasion(dt, player) {
    const B = this.battle;
    if (!B) {
      if (this.job) return;                       // one thing at a time
      if ((this.nextInvasion -= dt) > 0) return;
      const near = GANGS.find(g => Math.hypot(player.pos.x - g.x, player.pos.z - g.z) < NEAR - 60);
      this.startInvasion(near?.id || null, near ? 20 : 150);
      return;
    }
    const turf = gangById(B.turf), d = Math.hypot(player.pos.x - turf.x, player.pos.z - turf.z);
    B.t -= dt;
    if (B.phase === 'announced') {
      if (d < NEAR - 80 && !B.near) { B.near = true; B.t = Math.min(B.t, 20); }
      if (B.t > 0) return;
      if (d < NEAR && this.deploy(B, turf, player)) return;
      this.endInvasion(settleUnseen(), false);
      return;
    }
    const alive = (id) => B.units.filter(p => p.side === id && p.hp > 0).length, a = alive(B.attacker), b = alive(B.defender);
    if (d > FAR) this.endInvasion(a > b ? 'attacker' : 'defender', false);
    else if (!a || !b) this.endInvasion(a ? 'attacker' : 'defender', true);
    else if (B.t <= 0) this.endInvasion('defender', true);
  }
  deploy(B, turf, player) {
    const entry = { x: turf.entryX, z: turf.entryZ };
    let track = null;
    for (let k = 0; k < 4 && !track; k++) {
      const way = this.walkOut(entry, 95);
      if (way && dist(way[way.length - 1], entry) > 45 && (k === 3 || dist(way[way.length - 1], player.pos) > 40)) track = way;
    }
    if (!track) return false;
    B.phase = 'fight'; B.t = 170; B.track = [...track].reverse(); B.entry = track[0];
    const enlist = (p, id) => { p.side = id; p.hp = 5; p.state = p.state === 'down' ? 'down' : 'fight'; p.squad = null; B.units.push(p); };
    for (const p of this.sys.members) if (p.gangId === turf.id) enlist(p, turf.id);
    const sq = this.squads.get(turf.id);
    if (sq) { for (const p of sq.units) if (p.soldier) enlist(p, sq.by); this.squads.delete(turf.id); }
    // the attackers come in from the edge, the defenders are already at the gate
    const start = B.track[0];
    for (let k = 0; B.units.filter(p => p.side === B.attacker).length < TEAM && k < TEAM; k++) {
      const p = this.spawnUnit(B.attacker, start.x + (k % 3 - 1) * 1.1, start.z + (k >> 1) * 1.1, 'march');
      p.side = B.attacker; p.s = -(k >> 1) * 1.5; B.units.push(p);
    }
    for (let k = 0; B.units.filter(p => p.side === B.defender).length < TEAM && k < TEAM; k++) {
      const spot = this.sys.findSpot(entry.x + (k - 2) * 2, entry.z + 7, B.defender) || entry;
      const p = this.spawnUnit(B.defender, spot.x + k * 0.8, spot.z, 'fight');
      p.side = B.defender; B.units.push(p);
    }
    this.api.toast(`⚔️ ${gangById(B.attacker).name} tegen ${gangById(B.defender).name}! Help wie je wilt, of ga er met friet bij zitten.`, 6);
    return true;
  }
  moveFighter(p, dt, player, mode) {
    const B = this.battle;
    if (!B || !p.side) { p.state = p.soldier ? 'leave' : 'return'; return; }
    let foe = null, fd = p.state === 'march' ? 16 : 45;
    for (const q of B.units) {
      if (q.side === p.side || q.hp <= 0 || q.state === 'down') continue;
      const d = dist(p.pos, q.pos) + (q.crowd > 1 ? 3 : 0);
      if (d < fd) { fd = d; foe = q; }
    }
    // whoever you hit comes after you, if you are the closest
    const pd = dist(p.pos, player.pos);
    if (mode === 'foot' && (this.angry[p.side] || 0) > this.t && pd < Math.min(fd, 10) && Math.abs(player.pos.y - p.pos.y) < 3) {
      p.state = 'fight';
      this.hunt(p, player.pos.x, player.pos.z, 3.6, dt, 1.2);
      if (pd < 1.7 && p.cool <= 0) { p.cool = rnd(1.6, 2.6); p.swing = 0.35; this.hitPlayer(p, player); }
      return;
    }
    if (foe) {
      p.state = 'fight';
      this.hunt(p, foe.pos.x, foe.pos.z, 3.2, dt, 1.15);
      p.heading = Math.atan2(foe.pos.x - p.pos.x, foe.pos.z - p.pos.z);
      if (dist(p.pos, foe.pos) < 1.8 && p.cool <= 0) {
        p.cool = rnd(1.3, 2.1); p.swing = 0.35;
        if (Math.random() < (p.side === B.turf ? 0.56 : 0.44)) {      // your own street is worth something
          foe.hp--;
          if (pd < 60 && this.sound.ok?.()) this.sound.tone('sine', 170, 70, 0.07, Math.max(0.02, 0.16 - pd * 0.003));
          if (foe.hp <= 0) this.fell(foe, p.pos);
        }
      }
      return;
    }
    if (p.side === B.attacker && p.s !== undefined && p.s < trackLength(B.track)) {
      const q = along(B.track, p.s);
      if (this.steer(p, q.x, q.z, 3.2, dt, 0.4, true) < 3) p.s += 2.6 * dt;
    } else { const a = B.units.indexOf(p) * 0.7; this.hunt(p, B.entry.x + Math.sin(a) * 3, B.entry.z + Math.cos(a) * 3, 2.6, dt, 1.5); }
  }
  // knocked out by someone from the other gang
  fell(p, from) {
    const dx = p.pos.x - from.x, dz = p.pos.z - from.z, d = Math.hypot(dx, dz) || 1;
    p.state = 'down'; p.hitRecorded = true; p.t = 2.6; p.spin = 6;
    p.vel.set(dx / d * 3, 3.4, dz / d * 3);
  }
  endInvasion(winner, seen) {
    const B = this.battle, turf = gangById(B.turf), win = gangById(winner === 'attacker' ? B.attacker : B.defender), lose = gangById(winner === 'attacker' ? B.defender : B.attacker);
    this.battle = null; this.nextInvasion = rnd(420, 720);
    this.work.held = applyResult(this.work.held, B, winner); this.save(); this.sys.refreshMarkers();
    const keep = [];
    for (const p of B.units) {
      const won = p.side === win.id; p.side = null;
      if (p.soldier) {
        if (won && p.hp > 0 && keep.length < (win.id === turf.id ? 2 : 3)) { keep.push(p); if (p.state !== 'down') p.state = 'idle'; p.home.copy(p.pos); }
        else if (p.state !== 'down') p.state = 'leave';
      } else if (p.state !== 'down') p.state = won && Math.random() < 0.7 ? 'dance' : 'return';
      if (p.state === 'dance') p.t = 5;
      if (won) p.hp = 5;
    }
    if (seen) {
      const sq = { gang: turf, by: win.id, units: keep, phase: 'rest', t: 12, s: 0, track: null, calm: 0 };
      for (const p of keep) p.squad = sq;
      this.squads.set(turf.id, sq);
    } else for (const p of keep) p.state = 'leave';
    const kept = win.id === turf.id;
    let text = kept ? `⚔️ ${turf.name} ${winner === 'attacker' ? 'heeft het eigen gebied terug' : 'houdt stand'}: ${lose.name} druipt af.` : `⚔️ ${win.name} heeft het gebied van ${turf.name} ingenomen!`;
    if ((B.help[win.id] || 0) >= 2) {
      this.game.money += 100; this.game.saveMoney(); this.sys.changeReputation(win.id, 8);
      text += ` Jouw hulp levert € 100 op · reputatie ${this.sys.reputationText(win.id)}`;
      this.sound.ding?.();
    } else if (!kept) text += ` Vraag een lid van ${turf.name} hoe je het terugpakt.`;
    this.api.toast(text, 7);
  }

  // ---------------------------------------------------------- hits by the player
  // returns true when this took care of the consequences (otherwise the usual loss of reputation applies)
  onHit(p) {
    const S = this.sys;
    if (p.side && p.hp <= 0) return true;                  // already out of the fight
    p.hp -= 3;
    if (p.side && this.battle) {
      const B = this.battle, other = p.side === B.attacker ? B.defender : B.attacker;
      B.help[other] = (B.help[other] || 0) + 1;
      S.changeReputation(p.side, -3); S.changeReputation(other, 2);
      this.angry[p.side] = this.t + 12;
      if (p.hp <= 0) this.api.toast(`${p.memberName || 'Iemand'} van ${p.gang.name} ligt eruit · ${gangById(other).name} juicht`, 2.5);
      return true;
    }
    if (p.foe) {
      S.changeReputation(p.gangId, -1);
      this.chase(this.units.filter(q => q.foe && q !== p), 15);
      return true;
    }
    if (!p.soldier) return false;
    S.changeReputation(p.gangId, -6); p.hp = 5;
    if (p.squad) { p.squad.calm = 40; this.chase(p.squad.units.filter(q => q !== p), 10); }
    this.api.toast(`Dat was er een van ${p.gang.name} · reputatie ${S.reputationText(p.gangId)}`, 3);
    return true;
  }

  // ---------------------------------------------------------- jobs
  hint(p) {
    const j = this.job;
    if (p.side) return null;
    if (j && j.gangId === p.gangId && j.stage === 'return') return `klus afronden bij ${p.memberName}`;
    if (this.offer?.p === p && this.t < this.offer.until && !this.game.mission) return `klus aannemen van ${p.memberName} (€ ${this.offer.job.reward})`;
    if (this.peace?.p === p && this.t < this.peace.until) return `vrede kopen bij ${p.memberName} (€ ${PEACE_PRICE})`;
    return null;
  }
  // talking to a named member; returns the line to say, or null when it is just small talk
  talk(p) {
    const S = this.sys, gang = p.gang, rep = S.getReputation(gang.id), j = this.job;
    if (p.side) return 'Nu effe nie, jong! We zijn bezig!';
    if (rep <= -25) {
      const boss = gang.members.find(m => m.role === 'baas').name;
      if (p.role !== 'baas') return `Wij praten nie met jou. Ga maar op de knieën bij ${boss}.`;
      if (this.game.money < PEACE_PRICE) return `Kom terug met een krat bier. Dat is € ${PEACE_PRICE}, en die hebde gij nie.`;
      if (this.peace?.p === p && this.t < this.peace.until) {
        this.peace = null; this.game.money -= PEACE_PRICE; this.game.saveMoney();
        S.reputation[gang.id] = -10; S.saveReputation();
        return 'Krat bier? Vooruit. Zand erover. Maar we houwe je in de gaten.';
      }
      this.peace = { p, until: this.t + 15 };
      return `Een krat bier van € ${PEACE_PRICE} en we praten weer. Zeg het nog eens als ge ’t meent.`;
    }
    if (j) {
      if (j.gangId === gang.id && j.stage === 'return') { this.finishJob(p); return ''; }
      return j.gangId === gang.id ? 'Bende nog nie klaar? Schiet ’s op, jong.' : 'Gij werkt veur een ander, zie ik. Kom terug als ge klaar bent.';
    }
    if (this.game.mission) return null;
    if (this.offer?.p === p && this.t < this.offer.until) return this.startJob(this.offer.job, p) ? '' : 'Laat maar. Kom straks nog ’s terug.';
    const job = jobFor(gang.id, p.role, this.work.done[gang.id], rep, this.work.held[gang.id]?.by);
    if (!job || (job.kind === 'patrouille' && !this.squads.get(gang.id)?.units.length)) return null;
    this.offer = { p, job, until: this.t + 20 };
    return `${job.ask} · € ${job.reward} · nog een keer praten = aannemen`;
  }
  startJob(job, p) {
    const S = this.sys, gang = p.gang, entry = { x: gang.entryX, z: gang.entryZ };
    const j = { type: 'bende', kind: job.kind, job, gangId: gang.id, who: p.memberName, stage: 'go', x: entry.x, z: entry.z, text: '', info: `€ ${job.reward}`, t: 0, bruises: 0 };
    if (job.kind === 'haal') {
      const src = this.game.quests?.source({ cats: job.cats }, p.pos);
      if (!src) return false;
      Object.assign(j, { x: src.x, z: src.z, text: `${p.memberName}: haal ${job.item} bij ${src.n}` });
    } else if (job.kind === 'pak') {
      const rival = gangById(job.rival);
      Object.assign(j, { x: rival.entryX, z: rival.entryZ, text: `Pak ${job.item} terug bij ${rival.name}` });
    } else if (job.kind === 'plak') {
      j.spots = [];
      for (let k = 0; k < 24 && j.spots.length < job.count; k++) {
        const way = this.walkOut(entry, rnd(35, gang.radius * 0.8), { x: gang.x, z: gang.z, radius: gang.radius }), end = way?.[way.length - 1];
        if (end && dist(end, entry) > 18 && j.spots.every(q => dist(q, end) > 18)) j.spots.push(end);
      }
      if (j.spots.length < 2) return false;
      j.total = j.spots.length; this.aimSpot(j);
    } else if (job.kind === 'patrouille') {
      const sq = this.squads.get(gang.id);
      if (!sq || sq.by !== gang.id) return false;
      if (sq.phase !== 'rest') this.endRound(sq);
      if (!this.startRound(sq, gang.radius * 0.55)) return false;
      sq.escort = j; j.sq = sq; j.away = 0;
    } else {
      const way = this.walkOut(entry, 70), n = job.kind === 'herover' ? 5 : 4;
      if (!way) return false;
      const end = way[way.length - 1];
      const sq = this.squads.get(gang.id);
      if (job.kind === 'herover' && sq) { for (const u of sq.units) if (u.soldier) { u.squad = null; if (u.state !== 'down') u.state = 'leave'; } this.squads.delete(gang.id); }
      for (let k = 0; k < n; k++) this.spawnUnit(job.rival, end.x + Math.cos(k * 1.4) * 1.6, end.z + Math.sin(k * 1.4) * 1.6, 'stand', { foe: true });
      Object.assign(j, { x: end.x, z: end.z, total: n });
    }
    this.offer = null; this.job = j; this.game.mission = j;
    this.sound.ding?.();
    const how = { haal: 'Volg de pijl', pak: 'Volg de pijl, en reken op een achtervolging', plak: 'Loop naar elke gele plek', patrouille: 'Blijf dicht bij de groep', verjaag: 'Sla ze van de straat', herover: 'Sla ze van de straat' }[job.kind];
    this.api.toast(`Klus van ${p.memberName} aangenomen. ${how}.`, 4);
    return true;
  }
  aimSpot(j) { j.x = j.spots[0].x; j.z = j.spots[0].z; j.text = `Plak ${j.job.item}: ${j.total - j.spots.length}/${j.total}`; }
  // called by Game.updateMission while a gang job is the mission
  updateMission(dt, player, d) {
    const j = this.job, job = j?.job;
    if (!j || this.game.mission !== j) return;
    j.t += dt;
    const mode = this.game.api.mode(), low = Math.abs(player.speed || 0) < 6 && mode !== 'bird' && mode !== 'plane' && mode !== 'heli', gang = gangById(j.gangId);
    if (j.stage === 'return') {
      const p = this.sys.members.find(q => q.gangId === j.gangId && q.memberName === j.who);
      j.x = p ? p.pos.x : gang.entryX; j.z = p ? p.pos.z : gang.entryZ;
      if (p && p.state !== 'down' && !p.side && d < 4 && low) this.finishJob(p);
      return;
    }
    if (job.kind === 'haal') { if (d < 6.5 && low) this.gotItem(j, `${job.item} gehaald`); }
    else if (job.kind === 'pak') {
      if (d < 5 && low) {
        const rival = job.rival, angry = [...this.sys.members, ...this.units].filter(p => p.gangId === rival && p.state !== 'down' && !p.side && dist(p.pos, player.pos) < 60);
        this.sys.changeReputation(rival, -5); this.chase(angry, 20);
        this.gotItem(j, `${job.item} terug! ${angry.length ? 'Rennen, ze hebben je gezien!' : ''}`);
      }
    } else if (job.kind === 'plak') {
      if (d < 3 && low) {
        this.addSticker(gang, j.spots.shift()); this.sound.ding?.();
        if (!j.spots.length) { j.stage = 'return'; j.text = `Klaar met plakken. Terug naar ${j.who}`; } else this.aimSpot(j);
      }
    } else if (job.kind === 'patrouille') {
      const lead = j.sq.units.find(p => p.state === 'patrol') || j.sq.units[0];
      if (j.home) { this.finishJob(lead); return; }
      if (!lead) { this.game.failMission('De patrouille is uit elkaar gevallen. Klus mislukt.'); return; }
      j.x = lead.pos.x; j.z = lead.pos.z;
      const off = dist(lead.pos, player.pos) > 25;
      j.away = off ? j.away + dt : 0;
      j.text = off ? 'Blijf bij de patrouille!' : `Loop mee met ${j.who}`;
      if (j.away > 15) this.game.failMission(`${j.who} is zonder jou verdergelopen. Klus mislukt.`);
    } else {
      const left = this.units.filter(p => p.foe && p.hp > 0);
      if (left.length) { let best = left[0]; for (const p of left) if (dist(p.pos, player.pos) < dist(best.pos, player.pos)) best = p; j.x = best.pos.x; j.z = best.pos.z; }
      j.text = `Verjaag ${gangById(job.rival).name}: ${j.total - left.length}/${j.total}`;
      if (!left.length) {
        if (job.kind === 'herover') { delete this.work.held[j.gangId]; this.save(); this.sys.refreshMarkers(); }
        this.sys.changeReputation(job.rival, -4);
        this.finishJob(null);
      }
    }
  }
  gotItem(j, text) {
    j.stage = 'return'; j.text = `Breng ${j.job.item} naar ${j.who}`;
    this.sound.ding?.(); this.api.toast(`${text[0].toUpperCase()}${text.slice(1)}`, 4);
  }
  finishJob(p) {
    const j = this.job, S = this.sys, { reward, rep, thanks } = j.job;
    this.endJob(); this.game.mission = null;
    this.game.money += reward; this.game.saveMoney();
    this.work.done[j.gangId]++; this.save();
    S.changeReputation(j.gangId, rep);
    this.sound.ding?.(); setTimeout(() => this.sound.ding?.(), 200);
    if (p) p.interactT = this.t + 4;
    this.api.toast(`${j.who}: “${thanks}”  + € ${reward} · reputatie ${S.reputationText(j.gangId)}`, 6);
  }
  endJob() {
    const j = this.job; this.job = null;
    if (j?.sq?.escort === j) j.sq.escort = null;
    for (const p of this.units) if (p.foe) { p.foe = false; if (p.state !== 'down') p.state = 'leave'; else p.hp = 0; }
  }
  addSticker(gang, at) {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.2, 6), new THREE.MeshLambertMaterial({ color: '#59616b' })); pole.position.y = 1.1;
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.13), new THREE.MeshLambertMaterial({ color: gang.color })); s.position.y = 1.6;
    const t = this.tag(gang); t.position.y = 1.6; t.scale.set(0.4, 0.18, 1);
    g.add(pole, s, t); g.position.set(at.x, this.sys.groundAt(at.x, at.z), at.z);
    this.scene.add(g); this.stickers.push(g);
    if (this.stickers.length > 24) this.peel(this.stickers.shift());
  }
  peel(g) { this.scene.remove(g); g.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); }

  // ---------------------------------------------------------- every frame
  update(dt, player, mode) {
    if (this.job && this.game.mission !== this.job) this.endJob();     // failed, or stopped from the menu
    if (Object.keys(this.work.held).length) {
      const { held, freed } = ageHeld(this.work.held, dt);
      this.work.held = held;
      if ((this.saveT -= dt) <= 0 || freed.length) { this.saveT = 15; this.save(); }
      for (const id of freed) this.api.toast(`${gangById(id).icon} ${gangById(id).name} heeft het eigen gebied weer terug.`, 5);
      if (freed.length) this.sys.refreshMarkers();
    }
    this.updateInvasion(dt, player);
    this.updatePatrols(dt, player, mode);
    for (const p of [...this.units]) {
      if (!this.game.peds.includes(p)) { this.despawn(p); continue; }
      this.sys.updateMember(p, dt, player, mode);
      if (p.soldier && !p.squad && !p.side && !p.foe && (p.state === 'idle' || p.state === 'return')) p.state = 'leave';
      if (p.gone) this.despawn(p);
    }
  }
  status(gang) { const by = this.work.held[gang.id]?.by; return by ? ` · bezet door ${gangById(by).name}` : ''; }
  dots(x, z, radius) {
    const B = this.battle; if (!B) return [];
    const g = gangById(B.turf);
    if (Math.hypot(g.entryX - x, g.entryZ - z) > radius) return [];
    return [{ x: g.entryX, z: g.entryZ + 12, i: '⚔️', n: `${gangById(B.attacker).short} valt aan`, color: gangById(B.attacker).color }];
  }
  reset() {
    if (this.job) { if (this.game.mission === this.job) this.game.mission = null; this.job = null; }
    for (const p of [...this.units]) this.despawn(p);
    for (const p of this.sys.members) { p.side = null; p.squad = null; }
    this.squads.clear(); this.battle = null; this.offer = this.peace = null; this.angry = {};
    this.nextInvasion = rnd(200, 320);
    while (this.stickers.length) this.peel(this.stickers.pop());
  }
  resetProgress() { this.reset(); this.work = readWork(null); try { localStorage.removeItem(GANG_WORK_KEY); } catch {} this.sys.refreshMarkers(); }
}
