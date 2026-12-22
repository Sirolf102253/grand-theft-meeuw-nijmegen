// Police officers on foot. When you are on foot too, a police car stops near you and its officers get out and run after
// you. They only know where you are while one of them sees you; round a corner they follow the way you went and then search
// around the last place. One who gets hold of you arrests you, unless you pull or hit yourself loose. From two stars on
// they can dive at you: jump or turn away in time. The rules are in policeData.js.
import * as THREE from 'three';
import { personMesh, animatePerson, coloredBox, addTo } from './game.js';
import { pushOut, pointInBuilding, passable } from './world.js';
import { BREATH, GRAB, LEAVE, REST, Trail, canTackle, clearLine, lead, officerCount, officerSpeed, sight, steer } from './policeData.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const SAY = {
  out: ['Politie! Blijf staan!', 'Halt! Politie!', 'Staan blijven!'],
  seen: ['Daar!', 'Ik zie je wel!', 'Hier! Deze kant op!'],
  lost: ['Waar ben je?', 'Kwijt… zoeken!', 'Kijk jij achterom?'],
  tired: ['Pff… even…', 'Mijn conditie…', 'Wacht nou!'],
  grab: ['Hebbes!', 'Meekomen jij!'],
  miss: ['Oef!', 'Mis!'],
  hit: ['Au! Dat kost je!', 'Collega’s!'],
};
const bubbles = new Map();
function bubble(text) {
  if (!bubbles.has(text)) {
    const c = document.createElement('canvas'); c.width = 384; c.height = 72;
    const g = c.getContext('2d'); g.font = '700 32px system-ui, sans-serif';
    const w = Math.min(376, g.measureText(text).width + 32);
    g.fillStyle = 'rgba(255,255,255,.94)'; g.beginPath(); g.roundRect((384 - w) / 2, 6, w, 52, 16); g.fill();
    g.fillStyle = '#14233f'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 192, 33, 360);
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
    bubbles.set(text, new THREE.SpriteMaterial({ map, transparent: true, depthTest: false }));
  }
  const s = new THREE.Sprite(bubbles.get(text)); s.scale.set(2.9, 0.54, 1); s.position.y = 2.35; s.renderOrder = 6;
  return s;
}
function officerMesh() {
  const m = personMesh('#18243c', '#141b2b', pick(['#e0b08f', '#eec3a4', '#c98d63', '#8a5a3c']), pick(['#2a1d14', '#a0742c', '#111']), pick(['kort', 'kort', 'ponytail']));
  addTo(m, [coloredBox(0.48, 0.09, 0.28, 0, 1.26, 0, '#e6f04a'), coloredBox(0.48, 0.05, 0.28, 0, 1.04, 0, '#e6f04a'),
    coloredBox(0.3, 0.09, 0.3, 0, 1.86, 0, '#101a30'), coloredBox(0.26, 0.03, 0.12, 0, 1.83, 0.19, '#0a0f1c'), coloredBox(0.48, 0.07, 0.29, 0, 0.9, 0, '#0a0f1c')]);
  return m;
}

export class FootPolice {
  constructor(game) {
    this.game = game; this.world = game.world; this.list = []; this.trail = new Trail(); this.near = [];
    this.known = null; this.holding = 0; this.seen = false; this.sayT = 0; this.vx = 0; this.vz = 0; this.last = null;
    this.blocked = (x, z) => this.wall(x, z);
  }
  // a wall at this point, seen from the height the chase is at
  wall(x, z) {
    const y = this.y;
    for (const b of this.world.buildingsNear(x, z, this.near)) if (b.top > y + 1.2 && b.ground < y + 2 && pointInBuilding(b, x, z) && !passable(b, x, z)) return true;
    return false;
  }
  sees(pos, target, range) {
    const d = Math.hypot(pos.x - target.x, pos.z - target.z);
    if (d > range || Math.abs(pos.y - target.y) > 9) return false;
    this.y = Math.min(pos.y, target.y);
    return d < 3 || clearLine(pos, target, this.blocked);
  }
  room() { return officerCount(this.game.stars, this.game.api.touch) - this.list.length; }
  // up to two officers step out of a car, one on each side
  getOut(car) {
    const n = Math.min(2, this.room());
    for (let k = 0; k < n; k++) {
      const side = k ? -1 : 1, mesh = officerMesh(), pos = new THREE.Vector3(car.pos.x + Math.cos(car.heading) * 1.6 * side, car.pos.y, car.pos.z - Math.sin(car.heading) * 1.6 * side);
      const p = { type: 'agent', cop: true, state: 'chase', mesh, pos, vel: new THREE.Vector3(), heading: car.heading, phase: Math.random() * 6, t: 0, speed: 0, car, side: 0, flank: this.list.length % 2 === 1,
        breath: BREATH * (0.8 + Math.random() * 0.4), rest: 0, pace: 0.96 + Math.random() * 0.08, lookT: Math.random() * 0.2, sees: true, from: this.trail.seq, cool: 2 + Math.random() * 3, outT: 0, stuckT: 0 };
      this.game.scene.add(mesh); this.game.peds.push(p); this.list.push(p); car.out = (car.out || 0) + 1;
    }
    if (n) this.say(this.list[this.list.length - 1], 'out', true);
    return n;
  }
  remove(p) {
    for (const l of [this.list, this.game.peds]) { const i = l.indexOf(p); if (i >= 0) l.splice(i, 1); }
    this.game.scene.remove(p.mesh);
    p.mesh.traverse(o => { if (o.isMesh) o.geometry.dispose(); });
    if (p.car) p.car.out = Math.max(0, (p.car.out || 0) - 1);
  }
  reset() { for (const p of [...this.list]) this.remove(p); this.trail.clear(); this.known = null; this.holding = 0; this.seen = false; this.last = null; }
  // a word above someone's head; not everyone at once
  say(p, what, always = false) {
    if (!always && this.sayT > 0) return;
    this.sayT = 2.5;
    if (p.bubble) p.mesh.remove(p.bubble);
    p.bubble = bubble(pick(SAY[what])); p.bubbleT = 1.8; p.mesh.add(p.bubble);
  }
  // spotted by a car or the helicopter: everyone hears it over the radio
  report(player) { this.known = { x: player.pos.x, z: player.pos.z, seq: this.trail.seq }; }

  update(dt, player, mode) {
    const g = this.game, on = mode === 'foot' && g.stars > 0;
    this.sayT -= dt; this.holding = 0; this.seen = false;
    if (on) {
      this.trail.add(player.pos.x, player.pos.z);
      if (this.last && dt > 0) {
        const f = Math.min(1, dt * 4);
        this.vx += ((player.pos.x - this.last.x) / dt - this.vx) * f; this.vz += ((player.pos.z - this.last.z) / dt - this.vz) * f;
        if (Math.hypot(this.vx, this.vz) > 15) this.vx = this.vz = 0;       // moved by the game, not on foot
      }
      this.last = { x: player.pos.x, z: player.pos.z };
    } else { this.last = null; this.vx = this.vz = 0; if (!this.list.length) { this.trail.clear(); this.known = null; } }
    const range = sight(g.night);
    // look first, so what one sees the others know in the same moment
    if (on) for (const p of this.list) {
      p.lookT -= dt;
      if (p.lookT <= 0) {
        p.lookT = 0.22;
        const now = p.state !== 'down' && this.sees(p.pos, player.pos, range);
        if (now && !p.sees && p.state === 'search') this.say(p, 'seen');
        p.sees = now;
      }
      if (p.sees && p.state !== 'down') { this.seen = true; p.from = this.trail.seq; }
    }
    if (this.seen) this.report(player);
    for (const p of [...this.list]) this.updateOne(p, dt, player, mode, on);
  }
  updateOne(p, dt, player, mode, on) {
    const g = this.game, px = player.pos.x, pz = player.pos.z, d = Math.hypot(px - p.pos.x, pz - p.pos.z);
    if (p.bubble && (p.bubbleT -= dt) <= 0) { p.mesh.remove(p.bubble); p.bubble = null; }
    p.cool -= dt;
    if (d > LEAVE) { this.remove(p); return; }
    // run over by you
    if ((mode === 'car' || mode === 'horse' || mode === 'bike') && p.state !== 'down' && d < (mode === 'bike' ? 1.2 : 2.1) && Math.abs(player.speed) > 4 && Math.abs(p.pos.y - player.pos.y) < 2.5) {
      const v = Math.min(18, Math.abs(player.speed)) * 0.7;
      p.vel.set(Math.sin(player.heading) * v, 3 + v * 0.3, Math.cos(player.heading) * v); p.state = 'down'; p.t = 4; p.spin = 8;
      player.speed *= 0.85; g.sound.crash(0.4); g.addHeat(1);
    }
    if (p.state === 'down') { this.lie(p, dt); return; }
    if (p.state === 'dive') { this.dive(p, dt, player, d); return; }
    if (p.state === 'dance' || p.state === 'flee') {
      p.t = Math.min(p.t, 4) - dt; p.phase += dt * 9;
      if (p.state === 'flee') this.walk(p, dt, Math.atan2(p.pos.x - px, p.pos.z - pz), 5);
      else { const [l, r] = p.mesh.userData.arms; l.rotation.x = -2.6 + Math.sin(p.phase) * 0.5; r.rotation.x = -2.6 - Math.sin(p.phase) * 0.5; p.mesh.rotation.y += dt * 4; }
      if (p.t <= 0) p.state = 'chase';
      return;
    }
    if (!on) { this.goBack(p, dt, d); return; }
    p.outT = 0;

    // ------------------------------------------------ where to
    let target, run = true;
    if (p.sees) {
      p.state = 'chase';
      target = p.flank && d > 6 ? lead(p.pos, player.pos, this.vx, this.vz, 6.5) : { x: px, z: pz };
      if (p.flank && d > 6 && this.wall(target.x, target.z)) target = { x: px, z: pz };
    } else {
      const known = this.known;
      const step = known && this.trail.next(p.pos, p.from, known.seq + 5);      // they hear you a little way round the corner
      if (step) { p.state = 'chase'; p.from = step.seq; target = step; }
      else {
        if (p.state !== 'search') { p.state = 'search'; p.look = null; this.say(p, 'lost'); }
        if (known && (!p.look || Math.hypot(p.look.x - p.pos.x, p.look.z - p.pos.z) < 1.5 || (p.lookFor -= dt) < 0)) {
          const a = Math.random() * 6.28, r = 5 + Math.random() * 18;
          p.look = { x: known.x + Math.sin(a) * r, z: known.z + Math.cos(a) * r }; p.lookFor = 5;
          this.y = p.pos.y; if (this.wall(p.look.x, p.look.z)) p.look = { x: known.x, z: known.z };
        }
        target = p.look || p.pos; run = false;
      }
    }
    // ------------------------------------------------ out of breath
    if (p.rest > 0) { p.rest -= dt; if (p.rest <= 0) p.breath = BREATH * (0.8 + Math.random() * 0.4); }
    else if (run && d > 4) { p.breath -= dt; if (p.breath <= 0) { p.rest = REST; this.say(p, 'tired'); } }
    const full = officerSpeed(g.stars, p.rest > 0) * p.pace;
    let speed = run ? full : 3.4;
    const close = p.sees && Math.abs(player.pos.y - p.pos.y) < 1.6;
    if (close && d < GRAB) {
      // got you: hold on
      if (!p.held) this.say(p, 'grab');
      p.held = true; this.holding++; speed = Math.min(full * 0.75, Math.abs(player.speed) + 0.5);
      p.mesh.userData.arms[0].rotation.x = p.mesh.userData.arms[1].rotation.x = -1.4;
    } else p.held = false;
    if (close && player.fallT <= 0 && canTackle(g.stars, d, p.speed, Math.hypot(this.vx, this.vz), p.cool)) {
      const at = lead(p.pos, player.pos, this.vx * 0.6, this.vz * 0.6, 12);
      p.state = 'dive'; p.t = 0.5; p.cool = 7 + Math.random() * 3; p.heading = Math.atan2(at.x - p.pos.x, at.z - p.pos.z); return;
    }
    const want = Math.atan2(target.x - p.pos.x, target.z - p.pos.z), left = Math.hypot(target.x - p.pos.x, target.z - p.pos.z);
    this.walk(p, dt, want, left < 0.6 ? 0 : speed, !p.held);
  }
  // one step, round buildings, not into the water and not through each other
  walk(p, dt, want, speed, arms = true) {
    const W = this.world;
    this.y = p.pos.y;
    const s = steer(p.pos, want, p.side, this.blocked);
    if (s.side) { p.side = s.side; p.sideT = 1.2; } else if ((p.sideT = (p.sideT || 0) - dt) < 0) p.side = 0;
    const turn = Math.atan2(Math.sin(s.heading - p.heading), Math.cos(s.heading - p.heading));
    p.heading += Math.max(-9 * dt, Math.min(9 * dt, turn));
    p.speed += (speed * (Math.abs(turn) > 1.2 ? 0.5 : 1) - p.speed) * Math.min(1, dt * 6);
    let x = p.pos.x + Math.sin(p.heading) * p.speed * dt, z = p.pos.z + Math.cos(p.heading) * p.speed * dt;
    for (const o of this.list) if (o !== p && o.state !== 'down') {
      const dx = x - o.pos.x, dz = z - o.pos.z, d = Math.hypot(dx, dz);
      if (d < 0.9 && d > 0.01) { x += dx / d * (0.9 - d) * 0.5; z += dz / d * (0.9 - d) * 0.5; }
    }
    for (const b of W.buildingsNear(x, z, this.near)) {
      if (b.top < p.pos.y + 0.5 || b.ground > p.pos.y + 3 || passable(b, x, z)) continue;
      const po = pushOut(b, x, z, 0.4);
      if (po) { x += po.nx * po.push; z += po.nz * po.push; }
    }
    const y = W.surfaceAt(x, z, p.pos.y + 1), water = W.terrain.waterAt(x, z);
    if (water > 0 && y < water - 0.4) { p.speed = 0; p.side = p.side || 1; }       // uniforms do not swim
    else p.pos.set(x, y, z);
    p.phase += dt * (2 + p.speed * 2.2);
    const held = arms ? null : p.mesh.userData.arms.map(a => a.rotation.x);
    animatePerson(p.mesh, p.phase, Math.min(0.95, p.speed / 5));
    if (held) p.mesh.userData.arms.forEach((a, i) => { a.rotation.x = held[i]; });
    p.mesh.position.copy(p.pos); p.mesh.rotation.set(0, p.heading, 0);
  }
  // a dive: brings you down when it lands, and otherwise leaves the officer on the ground
  dive(p, dt, player, d) {
    p.t -= dt;
    const x = p.pos.x + Math.sin(p.heading) * 12 * dt, z = p.pos.z + Math.cos(p.heading) * 12 * dt;
    this.y = p.pos.y;
    if (!this.wall(x, z) && !(this.world.terrain.waterAt(x, z) > 0)) { p.pos.x = x; p.pos.z = z; }
    p.pos.y = this.world.surfaceAt(p.pos.x, p.pos.z, p.pos.y + 1);
    const k = 1 - p.t / 0.5;
    p.mesh.position.copy(p.pos); p.mesh.position.y += Math.sin(Math.min(1, k) * Math.PI) * 0.35; p.mesh.rotation.set(k * 1.35, p.heading, 0);
    for (const a of p.mesh.userData.arms) a.rotation.x = -2.7;
    const hit = d < 1.05 && player.pos.y - p.pos.y < 0.6;
    if (!hit && p.t > 0) return;
    if (hit) { player.crash?.(null); this.game.sound.crash(0.25); } else this.say(p, 'miss');
    p.state = 'down'; p.t = hit ? 0.9 : 1.9; p.spin = 0; p.vel.set(0, 0, 0); p.speed = 0; p.yelled = true;
  }
  // on the ground, after a dive, a blow or a car
  lie(p, dt) {
    p.t -= dt; p.held = false; p.speed = 0;
    p.vel.y -= 14 * dt; p.pos.addScaledVector(p.vel, dt);
    this.y = p.pos.y;
    if (this.wall(p.pos.x, p.pos.z)) { p.pos.x -= p.vel.x * dt; p.pos.z -= p.vel.z * dt; p.vel.x = p.vel.z = 0; }
    const y = this.world.surfaceAt(p.pos.x, p.pos.z, p.pos.y + 1);
    if (p.pos.y < y) { p.pos.y = y; p.vel.y = 0; p.vel.x *= Math.exp(-6 * dt); p.vel.z *= Math.exp(-6 * dt); }
    p.mesh.position.copy(p.pos); p.mesh.position.y += 0.12; p.mesh.rotation.set(1.45, p.heading, 0);
    if (p.t < 0) { p.state = 'chase'; p.sees = false; p.lookT = 0; p.from = Math.max(0, this.trail.seq - 6); if (p.spin) this.say(p, 'hit'); p.spin = 0; }
  }
  // you escaped, were caught, or got into something: back to the car
  goBack(p, dt, d) {
    p.state = 'return'; p.held = false; p.outT += dt;
    const car = p.car && this.game.police.includes(p.car) ? p.car : null;
    if (car) {
      const left = Math.hypot(car.pos.x - p.pos.x, car.pos.z - p.pos.z);
      if (left < 2.8 || p.outT > 14 && d > 30) { this.remove(p); return; }
      this.walk(p, dt, Math.atan2(car.pos.x - p.pos.x, car.pos.z - p.pos.z), this.game.stars > 0 ? 6 : 3.2);
    } else {
      if (p.outT > 8 && d > 25) { this.remove(p); return; }
      this.walk(p, dt, Math.atan2(p.pos.x - this.game.playerX, p.pos.z - this.game.playerZ), 2);
    }
  }
}
