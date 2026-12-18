// Vehicles: low-poly models and arcade physics for car, plane, boat and bird.
import * as THREE from 'three';
import { pushOut, pointInBuilding, passable, SIZE } from './world.js';

const lam = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });
const box = (w, h, d, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return m; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const approach = (v, t, rate) => v + (t - v) * (1 - Math.exp(-rate));
const tmp = [];

function carModel() {
  const g = new THREE.Group();
  const paint = lam(0xd2452f);
  g.userData.paint = paint;
  const dark = lam(0x1d2226);
  const glass = new THREE.MeshPhongMaterial({ color: 0x223040, shininess: 90, specular: 0x99aabb });
  g.add(box(1.82, 0.62, 4.2, paint, 0, 0.68, 0));
  g.add(box(1.6, 0.56, 2.1, glass, 0, 1.25, -0.25));
  g.add(box(1.5, 0.08, 1.9, paint, 0, 1.56, -0.3));
  // club colours, shown with the red-green skin: green right half, black stripes
  const nec = new THREE.Group();
  const green = lam(0x1d8a3a), black = lam(0x111111);
  nec.add(box(0.92, 0.63, 4.22, green, 0.46, 0.68, 0));
  nec.add(box(0.76, 0.085, 1.92, green, 0.38, 1.565, -0.3));
  nec.add(box(0.12, 0.64, 4.23, black, 0, 0.68, 0));
  nec.add(box(0.12, 0.09, 1.93, black, 0, 1.57, -0.3));
  nec.add(box(1.86, 0.08, 4.26, black, 0, 0.98, 0));
  nec.visible = false;
  g.add(nec);
  g.userData.nec = nec;
  g.add(box(1.84, 0.18, 4.25, dark, 0, 0.42, 0));
  const head = new THREE.MeshBasicMaterial({ color: 0xfff6d8 });
  const tail = new THREE.MeshBasicMaterial({ color: 0xd01818 });
  for (const s of [-0.62, 0.62]) {
    g.add(box(0.42, 0.16, 0.06, head, s, 0.8, 2.11));
    g.add(box(0.4, 0.14, 0.06, tail, s, 0.82, -2.11));
  }
  const wheelGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.26, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  const tyre = lam(0x151515);
  g.userData.wheels = [];
  for (const [x, z] of [[-0.86, 1.35], [0.86, 1.35], [-0.86, -1.3], [0.86, -1.3]]) {
    const w = new THREE.Mesh(wheelGeo, tyre); w.position.set(x, 0.34, z); g.add(w); g.userData.wheels.push(w);
  }
  return g;
}

function planeModel() {
  const g = new THREE.Group();
  const white = lam(0xf2f2ee), red = lam(0xc8322b), dark = lam(0x2a3036);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.35, 8, 10), white);
  body.rotation.x = Math.PI / 2; g.add(body);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.65, 1.2, 10), red);
  nose.rotation.x = Math.PI / 2; nose.position.z = 4.6; g.add(nose);
  g.add(box(11, 0.14, 1.6, white, 0, 0.1, 0.8));
  g.add(box(0.8, 0.15, 1.6, red, -5.2, 0.1, 0.8));
  g.add(box(0.8, 0.15, 1.6, red, 5.2, 0.1, 0.8));
  g.add(box(3.6, 0.1, 1.0, white, 0, 0.2, -3.6));
  g.add(box(0.1, 1.5, 1.1, red, 0, 0.85, -3.6));
  g.add(box(1.0, 0.5, 1.4, new THREE.MeshPhongMaterial({ color: 0x223344, shininess: 80 }), 0, 0.6, 1.7));
  const prop = box(2.6, 0.18, 0.05, dark, 0, 0, 5.25);
  g.add(prop); g.userData.prop = prop;
  for (const s of [-1.1, 1.1]) g.add(box(0.12, 0.9, 0.12, dark, s, -0.7, 1.5));
  return g;
}

function boatModel() {
  const g = new THREE.Group();
  const hullShape = new THREE.Shape();
  hullShape.moveTo(-1.3, -3); hullShape.lineTo(1.3, -3); hullShape.lineTo(1.3, 1.8); hullShape.quadraticCurveTo(1.2, 3.2, 0, 4); hullShape.quadraticCurveTo(-1.2, 3.2, -1.3, 1.8); hullShape.closePath();
  const hull = new THREE.Mesh(new THREE.ExtrudeGeometry(hullShape, { depth: 1.1, bevelEnabled: false }), lam(0xf4f1ea));
  hull.rotation.x = Math.PI / 2; hull.position.y = 1.0; g.add(hull);
  const stripe = new THREE.Mesh(new THREE.ExtrudeGeometry(hullShape, { depth: 0.2, bevelEnabled: false }), lam(0x1f4e8c));
  stripe.rotation.x = Math.PI / 2; stripe.position.y = 0.2; stripe.scale.set(1.01, 1.01, 1); g.add(stripe);
  g.add(box(1.8, 0.9, 1.6, lam(0xe9e5dc), 0, 1.45, -0.6));
  g.add(box(1.7, 0.45, 0.08, new THREE.MeshPhongMaterial({ color: 0x223344, shininess: 80 }), 0, 1.7, 0.22));
  g.add(box(0.06, 1.2, 0.06, lam(0x333333), 0, 2.4, -1.2));
  const flag = box(0.03, 0.45, 0.7, lam(0xae1c28), 0, 2.8, -1.55);
  g.add(flag);
  return g;
}

function birdModel() {
  const g = new THREE.Group();
  const white = lam(0xf7f7f4), grey = lam(0x8f9aa3), yellow = lam(0xf0b52a), black = lam(0x1d1d1d);
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.5, 14, 10), white);
  body.scale.set(0.55, 0.5, 1.45); g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.25, 12, 8), white);
  head.position.set(0, 0.12, 0.78); g.add(head);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.32, 6), yellow);
  beak.rotation.x = Math.PI / 2; beak.position.set(0, 0.08, 1.12); g.add(beak);
  for (const s of [-0.12, 0.12]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 4), black); e.position.set(s, 0.2, 0.94); g.add(e); }
  const tail = box(0.42, 0.05, 0.45, white, 0, 0.02, -0.82); g.add(tail);
  g.add(box(0.44, 0.052, 0.12, black, 0, 0.03, -1.0));
  g.userData.wings = [];
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group(); pivot.position.set(s * 0.22, 0.12, 0.08);
    pivot.add(box(1.25, 0.06, 0.78, grey, s * 0.62, 0.0, 0));
    pivot.add(box(1.25, 0.04, 0.2, white, s * 0.62, -0.02, -0.42));
    const outer = new THREE.Group(); outer.position.set(s * 1.23, 0, 0);
    outer.add(box(1.0, 0.05, 0.6, grey, s * 0.5, 0, -0.06));
    outer.add(box(0.45, 0.055, 0.5, black, s * 1.1, 0, -0.1));
    pivot.add(outer); pivot.userData.outer = outer; pivot.userData.side = s;
    g.add(pivot); g.userData.wings.push(pivot);
  }
  g.scale.setScalar(1.5);
  return g;
}

// ------------------------------------------------------------------ base
class Vehicle {
  constructor(world, mesh) {
    this.world = world;
    this.mesh = mesh;
    this.pos = new THREE.Vector3();
    this.heading = 0;
    this.speed = 0;
    this.vy = 0;
    this.pitch = 0;
    this.bank = 0;
    this.message = null;
  }
  forward(out = new THREE.Vector3()) {
    return out.set(Math.sin(this.heading) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.heading) * Math.cos(this.pitch));
  }
  keepInWorld() {
    const m = 20;
    if (this.pos.x < m || this.pos.z < m || this.pos.x > SIZE - m || this.pos.z > SIZE - m) {
      this.pos.x = clamp(this.pos.x, m, SIZE - m);
      this.pos.z = clamp(this.pos.z, m, SIZE - m);
      this.heading += Math.PI;
      this.speed *= 0.3;
      this.message = 'Einde van de kaart: omgekeerd';
    }
  }
  collideBuildings(rad, yFeet) {
    let hit = 0;
    for (const b of this.world.buildingsNear(this.pos.x, this.pos.z, tmp)) {
      if (b.top < yFeet + 0.6 || b.ground > yFeet + 4 || passable(b, this.pos.x, this.pos.z)) continue;
      const po = pushOut(b, this.pos.x, this.pos.z, rad);
      if (!po) continue;
      this.pos.x += po.nx * po.push;
      this.pos.z += po.nz * po.push;
      const fx = Math.sin(this.heading), fz = Math.cos(this.heading);
      hit = Math.max(hit, -(fx * po.nx + fz * po.nz));
    }
    return hit;
  }
}

// ------------------------------------------------------------------ car
export class Car extends Vehicle {
  constructor(world) {
    super(world, carModel());
    this.label = 'Auto';
    this.cam = { dist: 11, height: 4, look: 1.6 };
    this.tilt = new THREE.Quaternion();
    this.safe = new THREE.Vector3();
    this.safeHeading = 0;
    this.safeT = 0;
    this.light = new THREE.SpotLight(0xfff1d0, 0, 90, 0.55, 0.5, 1.2);
    this.light.position.set(0, 1, 2);
    this.light.target.position.set(0, -1, 20);
    this.mesh.add(this.light, this.light.target);
  }
  place(x, z, heading = this.heading) {
    this.pos.set(x, 0, z);
    this.heading = heading;
    this.pos.y = this.world.surfaceAt(x, z, 1e4);
    this.speed = 0; this.vy = 0;
    this.safe.copy(this.pos); this.safeHeading = heading;
  }
  update(dt, inp) {
    const W = this.world;
    const maxV = inp.boost ? 62 : 42;
    const thr = inp.y;
    if (thr > 0.05) this.speed += (this.speed < 0 ? 14 : 7.5 * (1 - this.speed / maxV)) * thr * dt;
    else if (thr < -0.05) this.speed += (this.speed > 0.5 ? 16 : 4.5 * (1 + this.speed / 12)) * thr * dt;
    else this.speed -= Math.sign(this.speed) * Math.min(Math.abs(this.speed), 1.2 * dt);
    if (inp.action) this.speed -= Math.sign(this.speed) * Math.min(Math.abs(this.speed), 18 * dt);
    this.speed -= this.speed * 0.012 * dt * Math.abs(this.speed) * 0.1;
    this.speed = clamp(this.speed, -12, maxV + 2);
    const grounded = this.pos.y - W.surfaceAt(this.pos.x, this.pos.z, this.pos.y + 1.5) < 0.3;
    if (grounded) {
      const steerGain = clamp(Math.abs(this.speed) / 5, 0, 1) * 1.7 / (1 + Math.abs(this.speed) / 22);
      this.heading -= inp.x * steerGain * Math.sign(this.speed || 1) * dt;
    }
    const ox = this.pos.x, oz = this.pos.z;
    this.pos.x += Math.sin(this.heading) * this.speed * dt;
    this.pos.z += Math.cos(this.heading) * this.speed * dt;
    if (grounded && W.holdDeck(ox, oz, this.pos)) this.speed *= 1 - dt * 1.2;
    const hit = this.collideBuildings(1.9, this.pos.y);
    if (hit > 0.25) { this.speed *= Math.max(0, 1 - hit * 1.1); if (hit > 0.6 && Math.abs(this.speed) > 3) this.message = 'Boem! Tegen een gebouw'; }
    this.keepInWorld();
    const ground = W.surfaceAt(this.pos.x, this.pos.z, this.pos.y + 1.5);
    if (this.pos.y > ground + 0.4 || this.vy > 0) {
      this.vy -= 9.81 * dt;
      this.pos.y += this.vy * dt;
      if (this.pos.y <= ground) { this.pos.y = ground; this.vy = 0; }
    } else {
      const prevY = this.pos.y;
      this.pos.y = ground;
      // leave the ground over crests at speed
      const slopeV = (ground - prevY) / Math.max(dt, 1e-3);
      this.vy = slopeV > 2 ? Math.min(slopeV, 8) : 0;
      if (this.vy < 2) this.vy = 0;
    }
    // into the water?
    const wl = W.terrain.waterAt(this.pos.x, this.pos.z);
    if (wl > 0 && this.pos.y < wl - 0.4) {
      this.message = 'Plons! De auto is te water geraakt';
      this.place(this.safe.x, this.safe.z, this.safeHeading);
      return;
    }
    this.safeT += dt;
    if (this.safeT > 1.5 && Math.abs(this.speed) > 2 && wl === 0) {
      this.safeT = 0; this.safe.copy(this.pos); this.safeHeading = this.heading;
    }
    // align with the ground
    const n = new THREE.Vector3();
    const fx = Math.sin(this.heading), fz = Math.cos(this.heading);
    const yF = W.surfaceAt(this.pos.x + fx * 1.6, this.pos.z + fz * 1.6, this.pos.y + 1.5);
    const yB = W.surfaceAt(this.pos.x - fx * 1.6, this.pos.z - fz * 1.6, this.pos.y + 1.5);
    const yL = W.surfaceAt(this.pos.x + fz * 0.9, this.pos.z - fx * 0.9, this.pos.y + 1.5);
    const yR = W.surfaceAt(this.pos.x - fz * 0.9, this.pos.z + fx * 0.9, this.pos.y + 1.5);
    const pitch = Math.atan2(yF - yB, 3.2), roll = Math.atan2(yL - yR, 1.8);
    this.pitch = approach(this.pitch, clamp(pitch, -0.5, 0.5), dt * 10);
    this.bank = approach(this.bank, clamp(roll, -0.4, 0.4), dt * 10);
    n.set(0, 0, 0);
    this.mesh.position.copy(this.pos);
    this.mesh.rotation.set(-this.pitch, this.heading, this.bank, 'YXZ');
    for (const w of this.mesh.userData.wheels) w.rotation.x += this.speed * dt / 0.34;
  }
  kmh() { return Math.abs(this.speed) * 3.6; }
  setNight(v) { this.light.intensity = v > 0.3 ? 60 : 0; }
}

// ------------------------------------------------------------------ boat
export class Boat extends Vehicle {
  constructor(world) {
    super(world, boatModel());
    this.label = 'Boot';
    this.cam = { dist: 16, height: 6, look: 2 };
    this.t = 0;
    this.light = new THREE.SpotLight(0xfff1d0, 0, 120, 0.5, 0.5, 1.2);
    this.light.position.set(0, 2.5, 3);
    this.light.target.position.set(0, -1, 25);
    this.mesh.add(this.light, this.light.target);
  }
  place(x, z, heading = this.heading) {
    const p = this.world.findWater(x, z);
    this.pos.set(p.x, p.level, p.z);
    this.heading = heading; this.speed = 0;
  }
  update(dt, inp) {
    const W = this.world.terrain;
    this.t += dt;
    const maxV = inp.boost ? 26 : 16;
    if (inp.y > 0.05) this.speed += 4 * inp.y * (1 - this.speed / maxV) * dt;
    else if (inp.y < -0.05) this.speed += 6 * inp.y * dt;
    this.speed -= this.speed * 0.25 * dt;
    if (inp.action) this.speed *= Math.exp(-dt * 2);
    this.speed = clamp(this.speed, -5, maxV + 1);
    const turn = clamp(Math.abs(this.speed) / 4, 0.2, 1) * 0.8;
    this.heading -= inp.x * turn * dt * Math.sign(this.speed || 1);
    const nx = this.pos.x + Math.sin(this.heading) * this.speed * dt;
    const nz = this.pos.z + Math.cos(this.heading) * this.speed * dt;
    const lvl = W.waterAt(nx, nz);
    if (lvl > 0 && W.heightAt(nx, nz) < lvl - 0.2) {
      this.pos.x = nx; this.pos.z = nz;
      this.pos.y = approach(this.pos.y, lvl, dt * 3);
    } else {
      if (Math.abs(this.speed) > 4) this.message = 'Aan de grond gelopen';
      this.speed *= -0.3;
    }
    this.keepInWorld();
    const bob = Math.sin(this.t * 1.7) * 0.08 + Math.sin(this.t * 2.9) * 0.05;
    this.pitch = approach(this.pitch, this.speed / 140 + Math.sin(this.t * 1.3) * 0.02, dt * 3);
    this.bank = approach(this.bank, -inp.x * this.speed / 60 + Math.sin(this.t * 1.1) * 0.03, dt * 3);
    this.mesh.position.set(this.pos.x, this.pos.y + bob - 0.25, this.pos.z);
    this.mesh.rotation.set(-this.pitch, this.heading, this.bank, 'YXZ');
  }
  kmh() { return Math.abs(this.speed) * 3.6; }
  setNight(v) { this.light.intensity = v > 0.3 ? 80 : 0; }
}

// ------------------------------------------------------------------ flyers (plane and bird)
class Flyer extends Vehicle {
  constructor(world, mesh, o) {
    super(world, mesh);
    this.o = o;
    this.grounded = false;
  }
  place(x, z, heading = this.heading, alt = this.o.spawnAlt) {
    this.pos.set(x, this.world.terrain.heightAt(x, z) + alt, z);
    this.heading = heading; this.pitch = 0; this.bank = 0;
    this.speed = this.o.cruise;
    this.grounded = false;
  }
  update(dt, inp) {
    const o = this.o, W = this.world;
    if (this.crashT > 0) {
      this.crashT -= dt;
      if (this.crashT <= 0) {
        this.mesh.visible = true;
        this.place(this.pos.x - Math.sin(this.heading) * 300, this.pos.z - Math.cos(this.heading) * 300, this.heading, this.o.spawnAlt);
        this.message = 'Nieuw toestel, opnieuw opgestegen';
      }
      return;
    }
    const targetBank = inp.x * o.maxBank;
    this.bank = approach(this.bank, targetBank, dt * 2.2);
    if (Math.abs(inp.y) > 0.05) this.pitch += inp.y * o.pitchRate * dt;
    else this.pitch -= this.pitch * 0.4 * dt;
    if (inp.up) this.pitch += o.pitchRate * dt;
    if (inp.down) this.pitch -= o.pitchRate * dt;
    this.pitch = clamp(this.pitch, -1.1, 1.1);
    this.heading -= Math.sin(this.bank) * o.turn * dt;
    let target = inp.boost ? o.fast : (inp.slow ? o.slow : o.cruise);
    if (o.flap && inp.action) { target = o.fast; this.pitch = approach(this.pitch, 0.35, dt * 2); }
    this.speed = approach(this.speed, target, dt * 0.6);
    this.speed -= Math.sin(this.pitch) * 9.81 * dt * o.gravityFeel;
    this.speed = clamp(this.speed, o.slow * 0.6, o.fast * 1.3);
    const f = this.forward(new THREE.Vector3());
    this.pos.addScaledVector(f, this.speed * dt);
    // sink when too slow
    if (this.speed < o.stall) this.pos.y -= (o.stall - this.speed) * 0.6 * dt;
    this.keepInWorld();
    // ground and buildings
    let ground = W.surfaceAt(this.pos.x, this.pos.z, this.pos.y + 2);
    const near = W.buildingsNear(this.pos.x, this.pos.z, tmp);
    for (const b of near) {
      if (pointInBuilding(b, this.pos.x, this.pos.z)) {
        if (this.pos.y >= b.top - 2.5) ground = Math.max(ground, b.top);
        else if (o.crash) { this.crash('Tegen een gebouw gevlogen!'); return; }
        else { this.collideBuildings(o.radius, this.pos.y); this.speed *= 0.6; }
      }
    }
    const wl = W.terrain.waterAt(this.pos.x, this.pos.z);
    const lowest = ground + o.clearance;
    if (this.pos.y < lowest) {
      const descending = this.pitch < -0.25 || this.speed > o.landMax;
      if (o.crash && descending) { this.crash(wl > ground ? 'Plons! In het water gestort' : 'Neergestort!'); return; }
      this.pos.y = lowest;
      if (this.pitch < 0) this.pitch = 0;
      this.grounded = true;
      this.speed = approach(this.speed, inp.y > 0.1 || inp.boost || inp.action ? this.speed : 0, dt * 0.8);
      this.bank = approach(this.bank, 0, dt * 6);
    } else this.grounded = this.pos.y < lowest + 0.3;
    this.mesh.position.copy(this.pos);
    this.mesh.rotation.set(-this.pitch, this.heading, this.bank, 'YXZ');
    this.animate(dt, inp);
  }
  crash(msg) {
    if (this.crashT > 0) return;
    // boom first: the wreck stays where it hit for a few seconds, then a new plane takes off
    this.message = msg;
    this.crashT = 3.2;
    this.speed = 0;
    this.mesh.visible = false;
    this.onExplode?.(this.pos.clone(), 1.4);
  }
  kmh() { return this.speed * 3.6; }
  setNight() {}
}

export class Plane extends Flyer {
  constructor(world) {
    super(world, planeModel(), {
      cruise: 55, fast: 95, slow: 30, stall: 24, maxBank: 1.0, pitchRate: 0.9, turn: 0.75,
      gravityFeel: 0.5, clearance: 1.6, landMax: 45, spawnAlt: 260, crash: true, radius: 6,
    });
    this.label = 'Vliegtuig';
    this.cam = { dist: 26, height: 7, look: 2 };
  }
  animate(dt) { this.mesh.userData.prop.rotation.z += dt * (20 + this.speed); }
}

export class Bird extends Flyer {
  constructor(world) {
    super(world, birdModel(), {
      cruise: 13, fast: 24, slow: 6, stall: 5, maxBank: 0.9, pitchRate: 1.3, turn: 1.4,
      gravityFeel: 0.35, clearance: 0.5, landMax: 99, spawnAlt: 60, crash: false, radius: 1.2, flap: true,
    });
    this.label = 'Vogel';
    this.cam = { dist: 8.5, height: 4.5, look: 1 };
    this.phase = 0;
  }
  animate(dt, inp) {
    const flapping = inp.action || inp.boost || this.pitch > 0.15 || this.speed < 9;
    const rate = this.grounded ? 0 : (flapping ? 11 : 0);
    if (rate) this.phase += rate * dt;
    const a = rate ? Math.sin(this.phase) * 0.75 : approach(0, 0, 1) + (this.grounded ? -1.3 : 0.05);
    for (const w of this.mesh.userData.wings) {
      const s = w.userData.side;
      w.rotation.z = approach(w.rotation.z, s * a, Math.min(1, dt * 25));
      w.userData.outer.rotation.z = approach(w.userData.outer.rotation.z, rate ? s * Math.sin(this.phase - 0.6) * 0.5 : (this.grounded ? s * -1.2 : 0), Math.min(1, dt * 25));
    }
  }
}
