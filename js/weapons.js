// Slapstick weapons: fists, and five rare finds around Nijmegen. Nobody gets hurt for real:
// people tumble over, get up and are cross with you, and the police take an interest.
import * as THREE from 'three';

export const WEAPONS = {
  vuist: { name: 'Knuisten', icon: '👊', reach: 1.6, power: 1, heat: 0.35 },
  boksbeugel: { name: 'Boksbeugel', icon: '🥊', reach: 1.55, power: 1.65, heat: 0.4, cooldown: 0.28, from: 'lootkisten en de Nuilert' },
  ketting: { name: 'Fietsketting', icon: '⛓️', reach: 3.1, power: 1.45, heat: 0.35, cooldown: 0.55, from: 'lootkisten in de stad' },
  voorhamer: { name: 'Voorhamer', icon: '🔨', reach: 2.55, power: 3.1, heat: 0.95, blood: 1, cooldown: 0.9, from: 'zeldzame wapenkisten' },
  dubbelloop: { name: 'Dubbelloop', icon: '💥', gun: true, pellets: 4, heat: 1.8, blood: 2, cooldown: 0.9, from: 'zeldzame wapenkisten' },
  gladiool: { name: 'Gladiool', icon: '🌺', reach: 2.6, power: 1.2, heat: 0.3, from: 'de Wedren, waar de Vierdaagse finisht' },
  kip: { name: 'Rubberen kip', icon: '🐔', reach: 2.0, power: 1.4, heat: 0.25, from: 'het Goffertpark' },
  kanon: { name: 'Frikandelkanon', icon: '🌭', ranged: true, heat: 0.5, from: 'een snackbar bij de Grote Markt' },
  tamboerijn: { name: 'Tamboerijn', icon: '🪘', area: 11, heat: 0.15, from: 'de tamboerijnvrouw (sla haar en ze laat hem vallen)' },
  gladius: { name: 'Gladius', icon: '🗡️', reach: 2.4, power: 2.3, heat: 0.7, blood: 1, from: 'een Romeinse plek (of de Romein)' },
  keukenmes: { name: 'Keukenmes', icon: '🔪', reach: 1.85, power: 1.55, heat: 0.45, blood: 1, cooldown: 0.38, from: 'Nijmeegs Jopie' },
  broodmes: { name: 'Broodmes', icon: '🔪', reach: 2.05, power: 1.35, heat: 0.4, blood: 1, cooldown: 0.48, from: 'Nijmeegs Jopie' },
  zakmes: { name: 'Zakmes', icon: '🗡️', reach: 1.45, power: 1.25, heat: 0.3, cooldown: 0.28, from: 'Nijmeegs Jopie' },
  vlindermes: { name: 'Vlindermes', icon: '🗡️', reach: 1.8, power: 1.8, heat: 0.55, blood: 1, cooldown: 0.36, from: 'Nijmeegs Jopie' },
  menukaart: { name: 'Loden menukaart', icon: '📜', reach: 2.0, power: 3.8, heat: 0.5, cooldown: 1.25, swingTime: 0.85, from: 'The Black Fox aan het Kelfkensbos · hard en loodzwaar' },
  knuppel: { name: 'Honkbalknuppel', icon: '🏏', reach: 2.3, power: 2.0, heat: 0.8, blood: 1, from: 'de sportvelden bij De Goffert' },
  pistool: { name: 'Pistool', icon: '🔫', gun: true, heat: 1.1, blood: 2, from: 'het Kronenburgerpark' },
  discodel: { name: 'Discodel', icon: '🪩', ranged: true, disco: true, heat: 0.2, from: 'Cafetaria Keizer Karelplein' },
  bosbrandje: { name: 'Draagbaar bosbrandje', icon: '🔥', area: 6, campfire: true, heat: 0.2, cooldown: 1.1, from: 'Bosbrandje & Co op het Esdoornplein' },
  schaamhaarjoint: { name: 'Schaamhaarjoint', icon: '💨', reach: 2.15, power: 0.8, heat: 0.2, cooldown: 0.7, from: 'het Kronenburgerpark bij de Kruittoren' },
};
const ORDER = ['vuist', 'boksbeugel', 'ketting', 'voorhamer', 'dubbelloop', 'gladiool', 'kip', 'menukaart', 'kanon', 'tamboerijn', 'discodel', 'bosbrandje', 'knuppel', 'gladius', 'keukenmes', 'broodmes', 'zakmes', 'vlindermes', 'pistool', 'schaamhaarjoint'];
export const LOOT_WEAPONS = ['boksbeugel', 'ketting', 'voorhamer', 'dubbelloop', 'gladiool', 'kip', 'kanon', 'menukaart', 'knuppel', 'gladius', 'pistool'];
// the gladius always lies where the Romans were; which one changes every visit
export const ROMAN_SITES = [['het Valkhof', 12290, 10075], ['het Kops Plateau', 13977, 11255], ['het Romeinse amfitheater op de Hunerberg', 12881, 11151],
  ['de Romeinse wachtpost in Heumensoord', 12301, 16257], ['De Holdeurn, de Romeinse pannenbakkerij bij Berg en Dal', 16955, 13745]];
const ROMAN = ROMAN_SITES[Math.floor(Math.random() * ROMAN_SITES.length)];
WEAPONS.gladius.from = ROMAN[0] + ' (een Romeinse plek, elke keer een andere)';
// where the rare ones lie, waiting to be found
const SPOTS = [['gladiool', 12016, 10836], ['kip', 9870, 12417], ['kanon', 11801, 10119], ['gladius', ROMAN[1], ROMAN[2]], ['menukaart', 12283, 10255],
  ['discodel', 11507, 10642], ['knuppel', 10125, 13045], ['pistool', 11432, 10152], ['schaamhaarjoint', 11380, 10170]];
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const JOINT_GREEN = '#39ff6a';
const JOINT_EFFECT_TIME = 4;
const greenMaterial = (material) => {
  const clone = material.clone();
  clone.vertexColors = false;
  if (clone.color) clone.color.set(JOINT_GREEN);
  return clone;
};
const setPersonGreen = (mesh, active) => {
  mesh.traverse(o => {
    if (!o.isMesh) return;
    if (active) {
      if (o.userData.jointOriginalMaterial) return;
      o.userData.jointOriginalMaterial = o.material;
      o.material = Array.isArray(o.material) ? o.material.map(greenMaterial) : greenMaterial(o.material);
    } else if (o.userData.jointOriginalMaterial) {
      for (const material of Array.isArray(o.material) ? o.material : [o.material]) material.dispose();
      o.material = o.userData.jointOriginalMaterial;
      delete o.userData.jointOriginalMaterial;
    }
  });
};
const lam = (c) => new THREE.MeshLambertMaterial({ color: c });
const removeGroup = (scene, group) => {
  scene.remove(group);
  group.traverse(o => {
    o.geometry?.dispose();
    if (Array.isArray(o.material)) for (const material of o.material) material.dispose();
    else o.material?.dispose();
  });
};

export function weaponMesh(id) {
  const g = new THREE.Group();
  const add = (geo, mat, x, y, z, rx = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.x = rx; g.add(m); return m; };
  if (id === 'gladiool') {
    add(new THREE.CylinderGeometry(0.02, 0.025, 1.2, 5), lam(0x3f8a2a), 0, -0.6, 0);
    for (let k = 0; k < 7; k++) add(new THREE.SphereGeometry(0.07, 6, 4), lam([0xe8336b, 0xff7a3a, 0xf2c230][k % 3]), (k % 2 ? 0.04 : -0.04), -0.75 - k * 0.09, 0);
  } else if (id === 'kip') {
    add(new THREE.SphereGeometry(0.14, 8, 6), lam(0xf2d21a), 0, -0.45, 0).scale.set(0.8, 1.6, 0.8);
    add(new THREE.SphereGeometry(0.08, 8, 6), lam(0xf2d21a), 0, -0.75, 0.02);
    add(new THREE.ConeGeometry(0.03, 0.08, 5), lam(0xe8641a), 0, -0.78, 0.1, Math.PI / 2);
    add(new THREE.BoxGeometry(0.02, 0.06, 0.06), lam(0xd01818), 0, -0.84, 0.02);
  } else if (id === 'kanon') {
    add(new THREE.CylinderGeometry(0.09, 0.11, 0.7, 10), lam(0x3a3f46), 0, -0.25, 0.2, Math.PI / 2);
    add(new THREE.CylinderGeometry(0.05, 0.05, 0.3, 8), lam(0x8a4a24), 0, -0.25, 0.58, Math.PI / 2);
  } else if (id === 'tamboerijn') {
    add(new THREE.TorusGeometry(0.15, 0.03, 6, 16), lam(0x8a5a2b), 0, -0.62, 0.05);
    add(new THREE.CircleGeometry(0.14, 16), new THREE.MeshLambertMaterial({ color: 0xf1e2c0, side: THREE.DoubleSide }), 0, -0.62, 0.05);
  } else if (id === 'knuppel') {
    add(new THREE.CylinderGeometry(0.05, 0.025, 0.85, 8), lam(0xb88a52), 0, -0.85, 0);
  } else if (id === 'pistool') {
    add(new THREE.BoxGeometry(0.05, 0.08, 0.26), lam(0x1d1f22), 0, -0.62, 0.1);
    add(new THREE.BoxGeometry(0.045, 0.14, 0.06), lam(0x2a2c30), 0, -0.68, 0.0);
  } else if (id === 'schaamhaarjoint') {
    add(new THREE.CylinderGeometry(0.055, 0.055, 0.52, 10), lam(0xf1e6c8), 0, -0.62, 0, Math.PI / 2);
    add(new THREE.CylinderGeometry(0.057, 0.057, 0.14, 10), lam(0xc89b5a), 0, -0.62, -0.28, Math.PI / 2);
    add(new THREE.CylinderGeometry(0.058, 0.058, 0.08, 10), lam(0x557a46), 0, -0.62, 0.25, Math.PI / 2);
    const smoke = [];
    for (let k = 0; k < 3; k++) {
      const puff = add(new THREE.IcosahedronGeometry(0.07 + k * 0.025, 1), new THREE.MeshBasicMaterial({ color: 0xdde4df, transparent: true, opacity: 0.42 - k * 0.08, depthWrite: false }), (k - 1) * 0.06, -0.42 - k * 0.12, 0.25);
      smoke.push(puff);
    }
    g.userData.smoke = smoke;
  } else if (id === 'boksbeugel') {
    add(new THREE.BoxGeometry(0.24, 0.12, 0.12), lam(0xb8c0c8), 0, -0.72, 0.08);
    for (const x of [-0.08, 0, 0.08]) add(new THREE.TorusGeometry(0.045, 0.015, 5, 8), lam(0xd8dde2), x, -0.78, 0.12);
  } else if (id === 'ketting') {
    for (let k = 0; k < 9; k++) {
      const link = add(new THREE.TorusGeometry(0.09, 0.025, 5, 10), lam(0x767d84), 0, -0.25 - k * 0.15, 0);
      link.rotation.y = (k % 2) * Math.PI / 2;
    }
    add(new THREE.BoxGeometry(0.12, 0.18, 0.08), lam(0x4b5157), 0, -1.62, 0);
  } else if (id === 'voorhamer') {
    add(new THREE.CylinderGeometry(0.035, 0.045, 1.15, 7), lam(0x8a5a2b), 0, -0.58, 0);
    add(new THREE.BoxGeometry(0.52, 0.24, 0.25), lam(0x5d6670), 0, -1.12, 0);
  } else if (id === 'dubbelloop') {
    for (const x of [-0.045, 0.045]) add(new THREE.CylinderGeometry(0.035, 0.035, 0.72, 8), lam(0x2a2d33), x, -0.68, 0.22, Math.PI / 2);
    add(new THREE.BoxGeometry(0.16, 0.18, 0.42), lam(0x6b3f24), 0, -0.62, -0.2);
  } else if (id === 'discodel') {
    // a frikandel with a fat stripe of discodip, in its paper tray
    const del = add(new THREE.CylinderGeometry(0.055, 0.055, 0.42, 8), lam(0x7a3e1c), 0, -0.68, 0.08, Math.PI / 2);
    for (let k = 0; k < 4; k++) add(new THREE.BoxGeometry(0.09, 0.03, 0.06), lam(k % 2 ? 0xf28a3a : 0xf2b8c8), 0, -0.63, -0.08 + k * 0.08);
    add(new THREE.BoxGeometry(0.14, 0.04, 0.48), lam(0xf4f1ea), 0, -0.74, 0.08);
    del.userData.del = true;
  } else if (id === 'bosbrandje') {
    const metal = lam(0x3d4245), log = lam(0x6b3f24);
    add(new THREE.CylinderGeometry(0.24, 0.18, 0.28, 10, 1, true), metal, 0, -0.72, 0);
    const rim = add(new THREE.TorusGeometry(0.24, 0.025, 6, 14), metal, 0, -0.58, 0);
    rim.rotation.x = Math.PI / 2;
    for (let k = 0; k < 3; k++) {
      const piece = add(new THREE.CylinderGeometry(0.045, 0.045, 0.42, 7), log, 0, -0.61 + k * 0.035, 0, Math.PI / 2);
      piece.rotation.y = k * Math.PI / 3;
    }
    const handle = add(new THREE.TorusGeometry(0.28, 0.025, 6, 16, Math.PI), metal, 0, -0.5, 0);
    handle.rotation.z = 0;
    const flames = [];
    for (let k = 0; k < 3; k++) {
      const flame = add(new THREE.ConeGeometry(0.09, 0.34 + k * 0.06, 7), new THREE.MeshBasicMaterial({ color: k === 1 ? 0xffd45a : 0xff6a1a, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }), (k - 1) * 0.1, -0.35 - k * 0.025, 0);
      flames.push(flame);
    }
    g.userData.flames = flames;
  } else if (id === 'menukaart') {
    add(new THREE.BoxGeometry(0.06, 0.48, 0.34), lam(0x454a50), 0, -0.82, 0.06);
    add(new THREE.BoxGeometry(0.065, 0.4, 0.26), lam(0xd8cfb4), 0, -0.82, 0.06);
    for (let k = 0; k < 5; k++) add(new THREE.BoxGeometry(0.07, 0.02, 0.18), lam(0x2a2a2a), 0, -0.7 - k * 0.06, 0.06);
    add(new THREE.BoxGeometry(0.09, 0.08, 0.34), lam(0x2d3136), 0, -1.04, 0.06);
    add(new THREE.BoxGeometry(0.07, 0.05, 0.12), lam(0xc8a040), 0, -0.6, 0.06);
  } else if (['keukenmes', 'broodmes', 'zakmes', 'vlindermes'].includes(id)) {
    const bladeLength = { keukenmes: 0.62, broodmes: 0.78, zakmes: 0.38, vlindermes: 0.52 }[id];
    const bladeWidth = id === 'broodmes' ? 0.075 : id === 'zakmes' ? 0.04 : 0.055;
    const steel = new THREE.MeshPhongMaterial({ color: 0xd7dee2, shininess: 140 });
    add(new THREE.BoxGeometry(bladeWidth, bladeLength, 0.025), steel, 0, -0.58 - bladeLength / 2, 0);
    add(new THREE.BoxGeometry(bladeWidth * 1.8, 0.035, 0.06), lam(0x3d434a), 0, -0.56, 0);
    if (id === 'vlindermes') {
      for (const side of [-1, 1]) {
        const handle = add(new THREE.BoxGeometry(0.045, 0.3, 0.06), lam(0x20262d), side * 0.055, -0.36, 0);
        handle.rotation.z = side * 0.18;
      }
    } else {
      add(new THREE.BoxGeometry(id === 'zakmes' ? 0.055 : 0.08, 0.28, 0.07), lam(id === 'keukenmes' ? 0x20262d : 0x6b3f24), 0, -0.36, 0);
    }
    if (id === 'broodmes') for (let k = 0; k < 7; k++) add(new THREE.BoxGeometry(0.025, 0.035, 0.035), steel, bladeWidth / 2 + 0.012, -0.62 - k * 0.1, 0);
  } else if (id === 'gladius') {
    add(new THREE.BoxGeometry(0.05, 0.75, 0.02), new THREE.MeshPhongMaterial({ color: 0xc9d0d4, shininess: 120 }), 0, -0.95, 0);
    add(new THREE.BoxGeometry(0.2, 0.04, 0.05), lam(0xd4a73a), 0, -0.56, 0);
    add(new THREE.CylinderGeometry(0.025, 0.025, 0.16, 6), lam(0x5a3a1a), 0, -0.47, 0);
  }
  return g;
}

const FORWARD_GRIP = new Set(['pistool', 'dubbelloop', 'kanon', 'discodel', 'schaamhaarjoint']);
export function weaponForHand(id, direction = 1) {
  if (id === 'vuist') return null;
  const mesh = weaponMesh(id), wrap = new THREE.Group();
  wrap.add(mesh); wrap.userData.id = id; wrap.userData.flames = mesh.userData.flames || []; wrap.userData.smoke = mesh.userData.smoke || [];
  mesh.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(mesh);
  if (FORWARD_GRIP.has(id)) {
    mesh.position.z -= box.min.z;
    if (direction < 0) wrap.rotation.y = Math.PI;
  } else {
    mesh.position.y -= box.max.y;
    wrap.rotation.x = direction < 0 ? Math.PI / 2 : -Math.PI / 2;
  }
  wrap.position.z = direction < 0 ? 0.025 : -0.025;
  return wrap;
}

const clamp01 = value => Math.max(0, Math.min(1, value));
const ease = value => { const t = clamp01(value); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
export function swingPose(swing, duration = 0.3) {
  const progress = clamp01(1 - Math.max(0, swing) / (duration || 0.3));
  let arm, side, weapon, lunge;
  if (progress < 0.42) {
    const t = ease(progress / 0.42);
    arm = mix(-0.4, -2.4, t); side = mix(0, -0.22, t); weapon = mix(0, -0.18, t); lunge = 0;
  } else if (progress < 0.55) {
    arm = -2.4; side = -0.22; weapon = -0.18; lunge = 0.15;
  } else if (progress < 0.72) {
    const t = ease((progress - 0.55) / 0.17);
    arm = mix(-2.4, 0.85, t); side = mix(-0.22, 0.18, t); weapon = mix(-0.18, 0.32, t); lunge = mix(0.15, 1, t);
  } else {
    const t = ease((progress - 0.72) / 0.28);
    arm = mix(0.85, -0.4, t); side = mix(0.18, 0, t); weapon = mix(0.32, 0, t); lunge = mix(1, 0, t);
  }
  return { progress, arm, side, weapon, lunge };
}

export class Weapons {
  constructor(game, scene, sound, api) {
    this.game = game; this.scene = scene; this.sound = sound; this.api = api;
    this.multiplayer = null;
    try { this.owned = new Set(JSON.parse(localStorage.getItem('nijmegen3d.wapens')) || []); } catch { this.owned = new Set(); }
    if (this.owned.delete('discodel')) this.owned.add('discodel');
    this.owned.add('vuist');
    this.cur = 'vuist'; this.cool = 0; this.swing = 0; this.held = null; this.heldOn = null; this.heldId = null; this.heldHand = null;
    this.pickups = SPOTS.map(([id, x, z]) => ({ id, x, z }));
    this.shots = [];
    this.campfires = [];
    this.greened = new Map();
    this.t = 0;
  }
  save() { try { localStorage.setItem('nijmegen3d.wapens', JSON.stringify([...this.owned])); } catch {} }
  reset() {
    if (this.held) this.held.parent?.remove(this.held);
    for (const q of this.pickups) if (q.mesh) this.scene.remove(q.mesh);
    for (const o of [...this.shots, ...(this.drops || []), ...(this.splats || [])]) this.scene.remove(o.m);
    for (const campfire of [...this.campfires]) this.removeCampfire(campfire);
    for (const p of this.greened.keys()) setPersonGreen(p.mesh, false);
    this.greened.clear();
    this.owned = new Set(['vuist']); this.cur = 'vuist';
    this.cool = 0; this.swing = 0; this.held = null; this.heldOn = null; this.heldId = null; this.heldHand = null;
    this.pickups = SPOTS.map(([id, x, z]) => ({ id, x, z }));
    this.shots = []; this.drops = []; this.splats = []; this.campfires = [];
    this.save();
  }
  get info() { return WEAPONS[this.cur]; }
  cycle() {
    const list = ORDER.filter(id => this.owned.has(id));
    this.cur = list[(list.indexOf(this.cur) + 1) % list.length];
    this.api.toast(`${this.info.icon} ${this.info.name}${list.length === 1 ? ' (vind zeldzame wapens in de stad)' : ''}`);
  }
  // hold the weapon in the right hand of whoever the player is on foot
  equip(walker) {
    const hand = walker.mesh.userData.rightHand || walker.mesh.userData.arms?.[1];
    if (!hand) return;
    if (this.heldOn === walker.mesh && this.heldHand === hand && this.heldId === this.cur) return;
    if (this.held) this.held.parent?.remove(this.held);
    this.held = weaponForHand(this.cur);
    if (this.held) hand.add(this.held);
    this.heldOn = walker.mesh; this.heldHand = hand; this.heldId = this.cur;
  }
  // a little blood: a few red drops and a small splat on the ground that fades away
  blood(pos, amount = 1) {
    const g = this.game;
    this.drops ||= []; this.splats ||= [];
    const mat = this.bloodMat ||= new THREE.MeshLambertMaterial({ color: 0x8a0c10 });
    for (let k = 0; k < 6 * amount; k++) {
      const m = new THREE.Mesh(this.dropGeo ||= new THREE.BoxGeometry(0.07, 0.07, 0.07), mat);
      m.position.set(pos.x, pos.y + 1.2, pos.z);
      this.scene.add(m);
      this.drops.push({ m, v: new THREE.Vector3((Math.random() - 0.5) * 3, 1.5 + Math.random() * 2.5, (Math.random() - 0.5) * 3), t: 0 });
    }
    const gy = g.world.surfaceAt(pos.x, pos.z, pos.y + 1) + 0.04;
    const splat = new THREE.Mesh(new THREE.CircleGeometry(0.35 + 0.25 * amount * Math.random(), 10), new THREE.MeshLambertMaterial({ color: 0x6e0a0d, transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }));
    splat.rotation.x = -Math.PI / 2; splat.position.set(pos.x + (Math.random() - 0.5), gy, pos.z + (Math.random() - 0.5));
    this.scene.add(splat); this.splats.push({ m: splat, t: 0 });
    while (this.splats.length > 30) { const o = this.splats.shift(); this.scene.remove(o.m); o.m.geometry.dispose(); o.m.material.dispose(); }
  }
  knock(p, dx, dz, power, msg) {
    const g = this.game;
    if (p.state === 'down') return;
    p.state = 'down'; p.t = 2.6; p.spin = 6 + Math.random() * 6; p.yelled = true;
    p.vel.set(dx * 4.5 * power, 2.8 + 2.2 * power, dz * 4.5 * power);
    g.loot?.onKnock(p);
    if (p.fries) { p.fries.parent?.remove(p.fries); p.fries = null; g.fries++; }
    // the musician drops her tambourine, the legionary his sword
    if (p.type === 'tamb' && !this.owned.has('tamboerijn') && !this.pickups.some(q => q.id === 'tamboerijn')) this.pickups.push({ id: 'tamboerijn', x: p.pos.x + 1, z: p.pos.z });
    if (p.type === 'roman' && !this.owned.has('gladius') && !this.pickups.some(q => q.id === 'gladius')) this.pickups.push({ id: 'gladius', x: p.pos.x + 1, z: p.pos.z });
    if (msg && Math.random() < 0.7) this.api.toast(msg);
  }
  // is someone in your sights? (for the reticle)
  aimTarget(player) {
    const w = this.info, g = this.game;
    const fx = Math.sin(player.heading), fz = Math.cos(player.heading);
    const range = w.gun ? 45 : w.ranged ? 22 : w.area ? w.area : w.reach + 0.4;
    for (const p of g.peds) {
      if (p.state === 'down') continue;
      const dx = p.pos.x - player.pos.x, dz = p.pos.z - player.pos.z, d = Math.hypot(dx, dz);
      if (d > range || d < 0.3 || Math.abs(p.pos.y - player.pos.y) > 3) continue;
      const cos = (dx * fx + dz * fz) / d;
      if (w.area ? true : cos > (w.gun ? 0.985 - 0.5 / d : w.ranged ? 0.96 : 0.35)) return p;
    }
    return this.multiplayer?.aimTarget(player, this.cur, w) || null;
  }
  attack(player) {
    if (this.cool > 0 || this.multiplayer?.dead) return;
    const w = this.info, g = this.game;
    this.cool = w.ranged ? 0.6 : (w.cooldown || 0.45);
    this.swingDuration = w.swingTime || 0.3; this.swing = this.swingDuration;
    const fx = Math.sin(player.heading), fz = Math.cos(player.heading);
    if (w.campfire) {
      if (this.useCampfire(player, fx, fz, w)) this.multiplayer?.attack(player, this.cur, w);
      return;
    }
    this.multiplayer?.attack(player, this.cur, w);
    if (w.gun) {
      // a shot: the first person in the line of fire within 45 m goes down, bleeding a little
      let best = null, bd = 45;
      for (const p of g.peds) {
        if (p.state === 'down') continue;
        const dx = p.pos.x - player.pos.x, dz = p.pos.z - player.pos.z, d = Math.hypot(dx, dz);
        if (d > bd || d < 0.3) continue;
        if ((dx * fx + dz * fz) / d < 0.985 - 0.5 / d) continue;
        best = p; bd = d;
      }
      this.sound.burst?.('highpass', 2500, 300, 0.22, 1.0); this.sound.tone?.('square', 160, 50, 0.1, 0.4);
      this.flash(player, fx, fz);
      for (const p of g.peds) if (p.state !== 'down' && Math.hypot(p.pos.x - player.pos.x, p.pos.z - player.pos.z) < 30 && p !== best && !p.cop) { p.state = 'flee'; p.t = 4; }
      if (best) {
        const dx = best.pos.x - player.pos.x, dz = best.pos.z - player.pos.z, d = Math.hypot(dx, dz) || 1;
        this.knock(best, dx / d, dz / d, 0.7, pick(['Geraakt!', 'Au! Mijn been!', 'Iemand schiet!']));
        best.t = 4.5;
        this.blood(best.pos, w.blood);
        if (w.pellets) {
          let extra = 0;
          for (const p of g.peds) {
            if (extra >= w.pellets - 1) break;
            if (p === best || p.state === 'down' || Math.hypot(p.pos.x - best.pos.x, p.pos.z - best.pos.z) > 9) continue;
            const px = p.pos.x - player.pos.x, pz = p.pos.z - player.pos.z, pd = Math.hypot(px, pz) || 1;
            this.knock(p, px / pd, pz / pd, 0.55, 'Dubbelloop: meerdere doelwitten geraakt!');
            this.blood(p.pos, w.blood);
            extra++;
          }
        }
        g.addHeat(1.0);
      }
      g.addHeat(w.heat);
      if (Math.random() < 0.3) this.api.toast(pick(['Schoten in de binnenstad! Iedereen rent weg', 'PANG! Dat hoort de hele buurt']));
      return;
    }
    if (w.ranged) {
      // a frikandel, launched in an arc (or a disco ball)
      const m = w.disco ? weaponMesh('discodel') : new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.45, 8), lam(0x7a3e1c));
      if (w.disco) { m.scale.setScalar(1.6); m.children.forEach(c => { c.position.y += 0.68; }); }
      m.rotation.x = Math.PI / 2;
      m.position.set(player.pos.x + fx * 0.8, player.pos.y + 1.4, player.pos.z + fz * 0.8);
      this.scene.add(m);
      this.shots.push({ m, v: new THREE.Vector3(fx * (w.disco ? 14 : 22), w.disco ? 7 : 5.5, fz * (w.disco ? 14 : 22)), t: 0, landed: 0, disco: !!w.disco });
      if (w.disco) {
        // one discodel at a time: the cafetaria fries a new one in a minute
        this.owned.delete('discodel'); this.cur = 'vuist'; this.save();
        this.pickups.push({ id: 'discodel', x: SPOTS.find(q => q[0] === 'discodel')[1], z: SPOTS.find(q => q[0] === 'discodel')[2], later: 60 });
        this.api.toast('Discodel met extra discodip… gooien maar!');
      }
      this.sound.tone?.('square', 180, 60, 0.12, 0.25);
      g.addHeat(w.heat * 0.5);
      return;
    }
    if (w.area) {
      // everyone around starts to dance
      let n = 0;
      for (const p of g.peds) if (p.state !== 'down' && Math.hypot(p.pos.x - player.pos.x, p.pos.z - player.pos.z) < w.area) { p.state = 'dance'; p.t = 4; n++; }
      for (let k = 0; k < 4; k++) setTimeout(() => this.sound.tambourine?.(1), k * 110);
      this.api.toast(n ? pick(['Iedereen danst!', 'Feest op straat!', 'Tsjing tsjing tsjing!']) : 'Tsjing! (niemand om mee te dansen)');
      if (n) g.addHeat(w.heat);
      return;
    }
    let hit = 0, punishable = false;
    for (const p of g.peds) {
      const dx = p.pos.x - player.pos.x, dz = p.pos.z - player.pos.z, d = Math.hypot(dx, dz);
      if (d > w.reach || d < 0.01 || Math.abs(p.pos.y - player.pos.y) > 2) continue;
      if ((dx * fx + dz * fz) / d < 0.35) continue;
      hit++;
      if (p.type !== 'nuilert' && !p.foe && !p.side) punishable = true;       // a gang fight is their own business
      const msg = p.type === 'nuilert' ? pick(['Teruggemeppt! Nuilert gaat even liggen', 'BONK! De Nuilert had dit verdiend', 'Nuilert uitgeschakeld. De politie doet niets']) :
        this.cur === 'kip' ? pick(['PIEP!', 'Geslagen met een rubberen kip. Dit gebeurt echt.', 'Pok pok PIEP']) :
        this.cur === 'gladiool' ? pick(['Bloemetje!', 'Gladiolen in je gezicht', 'Vierdaagse-groeten!']) :
        this.cur === 'gladius' ? pick(['Voor Noviomagus!', 'Veni, vidi, ploink', 'Romeinse les']) :
        this.cur === 'knuppel' ? pick(['Homerun!', 'BONK', 'Die komt hard aan']) :
        this.cur === 'menukaart' ? pick(['KLETS! Deze menukaart weegt lood', 'Vandaag op de kaart: een loodzware dreun', 'Gelamineerd, keihard en loodzwaar', 'Wilt u ook het dessert? De kaart is zwaarder dan de kok']) :
        this.cur === 'schaamhaarjoint' ? pick(['Hatsjie! Groene rook, wegwezen!', 'Schaamhaarjoint! Je wordt groen van de rook.', 'Pffft! Groene rook jaagt iedereen weg.']) :
        pick(['Au!', 'Hé! Waar was dat voor nodig?', 'Ik bel de politie!', 'Mijn bril!', 'Hé gek! Wa doede nou?', 'Au! Bende nie goed wijs, jong?', 'Ik bel de pliesie, heur!', 'Mien bril, jong!']);
      if (this.cur === 'schaamhaarjoint' && p.state !== 'down') {
        p.state = 'flee'; p.t = JOINT_EFFECT_TIME; p.chase = false; p.mesh.rotation.x = 0;
        setPersonGreen(p.mesh, true); this.greened.set(p, JOINT_EFFECT_TIME);
        if (msg && Math.random() < 0.7) this.api.toast(msg);
      } else this.knock(p, dx / d, dz / d, w.power, msg);
      if (w.blood) this.blood(p.pos, w.blood);
    }
    if (this.cur === 'kip') this.sound.tone?.('square', 1400, 2200, 0.18, 0.25);
    if (hit) {
      this.sound.crash?.(0.12 * (this.cur === 'menukaart' ? 3 : this.cur === 'gladius' ? 2 : 1));
      if (punishable) g.addHeat(w.heat);
    } else this.sound.tone?.('sine', 300, 120, 0.08, 0.08);
  }
  removeCampfire(campfire) {
    removeGroup(this.scene, campfire.grp);
    const index = this.campfires.indexOf(campfire);
    if (index >= 0) this.campfires.splice(index, 1);
  }
  useCampfire(player, fx, fz, w) {
    const g = this.game;
    if (this.campfires.length) {
      const campfire = this.campfires[0];
      const distance = Math.hypot(player.pos.x - campfire.x, player.pos.z - campfire.z);
      if (distance < 3.2) {
        this.removeCampfire(campfire);
        this.api.toast('🔥 Bosbrandje opgeruimd en weer draagbaar.');
        this.sound.tone?.('sine', 420, 180, 0.12, 0.12);
      } else this.api.toast('Loop naar je bosbrandje om het op te ruimen.');
      return false;
    }
    const x = player.pos.x + fx * 1.8, z = player.pos.z + fz * 1.8;
    const y = g.world.surfaceAt(x, z, player.pos.y + 3);
    const group = new THREE.Group(), mesh = weaponMesh('bosbrandje');
    mesh.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(mesh);
    mesh.position.y -= bounds.min.y;
    group.add(mesh);
    group.position.set(x, y + 0.03, z);
    const light = new THREE.PointLight(0xff8a3a, 80, 11, 2);
    light.position.y = 1.1;
    group.add(light);
    const smoke = [];
    for (let k = 0; k < 4; k++) {
      const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(0.18, 1), new THREE.MeshLambertMaterial({ color: 0x65605c, transparent: true, opacity: 0.3, depthWrite: false }));
      group.add(puff); smoke.push(puff);
    }
    this.scene.add(group);
    const campfire = { grp: group, mesh, light, smoke, t: 12, x, z, radius: w.area };
    this.campfires.push(campfire);
    let nearby = 0;
    for (const p of g.peds) if (p.state !== 'down' && Math.hypot(p.pos.x - x, p.pos.z - z) < w.area) { p.state = 'flee'; p.t = Math.max(p.t, 2); nearby++; }
    if (nearby) g.addHeat(w.heat);
    this.sound.tone?.('sawtooth', 110, 55, 0.22, 0.12);
    this.api.toast('🔥 Draagbaar bosbrandje uitgezet · G ruimt het weer op.');
    return true;
  }
  updateCampfires(dt, player) {
    for (const campfire of [...this.campfires]) {
      campfire.t -= dt;
      const flames = campfire.mesh.userData.flames || [];
      flames.forEach((flame, k) => { flame.scale.y = 0.8 + Math.sin(this.t * 13 + k * 2.1) * 0.25; flame.rotation.y += dt * (1.5 + k * 0.4); });
      campfire.light.intensity = 75 + Math.sin(this.t * 17) * 12;
      campfire.smoke.forEach((puff, k) => {
        const phase = (this.t * 0.28 + k / campfire.smoke.length) % 1;
        puff.position.set(Math.sin(this.t + k) * 0.14, 0.85 + phase * 2.1, Math.cos(this.t * 0.7 + k) * 0.14);
        puff.scale.setScalar(0.65 + phase * 1.5);
        puff.material.opacity = (1 - phase) * 0.32;
      });
      for (const p of this.game.peds) if (p.state !== 'down' && Math.hypot(p.pos.x - campfire.x, p.pos.z - campfire.z) < campfire.radius) { p.state = 'flee'; p.t = Math.max(p.t, 1.5); }
      if (campfire.t <= 0) {
        const near = Math.hypot(player.pos.x - campfire.x, player.pos.z - campfire.z) < 20;
        this.removeCampfire(campfire);
        if (near) this.api.toast('Het vuur is uitgebrand · G zet het draagbare korfje opnieuw neer.');
      }
    }
    const heldFlames = this.held?.userData.flames || [];
    heldFlames.forEach((flame, k) => { flame.scale.y = 0.8 + Math.sin(this.t * 13 + k * 2.1) * 0.25; flame.rotation.y += dt * (1.5 + k * 0.4); });
  }
  flash(player, fx, fz) {
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffd060 }));
    f.position.set(player.pos.x + fx * 0.9 + fz * 0.3, player.pos.y + 1.35, player.pos.z + fz * 0.9 - fx * 0.3);
    this.scene.add(f); setTimeout(() => { this.scene.remove(f); f.geometry.dispose(); }, 60);
  }
  // the disco ball lands: coloured lights sweep round and everyone nearby dances, police included
  party(pos) {
    const grp = new THREE.Group();
    const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(0.6, 1), new THREE.MeshPhongMaterial({ color: 0xdfe6ee, shininess: 150, specular: 0xffffff, flatShading: true }));
    ball.position.set(0, 4, 0); grp.add(ball);
    const dip = new THREE.Mesh(new THREE.CircleGeometry(1.1, 12), new THREE.MeshLambertMaterial({ color: 0xf2a070, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }));
    dip.rotation.x = -Math.PI / 2; dip.position.y = 0.05; grp.add(dip);
    const cols = [0xff3cac, 0x3cf2ff, 0xfff03c, 0x7cff3c, 0xff7a3c];
    for (let k = 0; k < 10; k++) {
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 1.6, 14, 8, 1, true), new THREE.MeshBasicMaterial({ color: cols[k % cols.length], transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
      beam.geometry.translate(0, -7, 0); beam.position.set(0, 4, 0); beam.rotation.set(1.1, k / 10 * Math.PI * 2, 0, 'YXZ'); grp.add(beam);
    }
    grp.position.copy(pos);
    this.scene.add(grp);
    this.disco = { grp, t: 8, pos: pos.clone() };
    for (let k = 0; k < 8; k++) setTimeout(() => this.sound.tambourine?.(0.8), k * 140);
    this.api.toast(pick(['Discodip overal! Iedereen danst, ook de politie', 'DISCODEL! Feest op straat', 'Spetter! De discodip doet zijn werk']));
  }
  update(dt, player, mode) {
    const g = this.game;
    for (const [p, remaining] of this.greened) {
      const t = remaining - dt;
      if (t > 0) this.greened.set(p, t);
      else { setPersonGreen(p.mesh, false); this.greened.delete(p); }
    }
    if (this.disco) {
      const d = this.disco;
      d.t -= dt; d.grp.rotation.y += dt * 1.6;
      for (const p of g.peds) if (p.state !== 'down' && p.state !== 'dance' && Math.hypot(p.pos.x - d.pos.x, p.pos.z - d.pos.z) < 16) { p.state = 'dance'; p.t = Math.max(1, d.t); }
      for (const c of g.police) if (Math.hypot(c.pos.x - d.pos.x, c.pos.z - d.pos.z) < 20) { c.speed = 0; c.pos.x -= Math.sin(c.heading) * 0.2; c.pos.z -= Math.cos(c.heading) * 0.2; }
      if (d.t < 0) { this.scene.remove(d.grp); this.disco = null; }
    }
    // blood drops fall and disappear, splats fade
    for (const b of [...(this.drops || [])]) {
      b.t += dt; b.v.y -= 12 * dt; b.m.position.addScaledVector(b.v, dt);
      if (b.t > 0.9) { this.scene.remove(b.m); this.drops.splice(this.drops.indexOf(b), 1); }
    }
    for (const sp of [...(this.splats || [])]) {
      sp.t += dt;
      if (sp.t > 20) sp.m.material.opacity = Math.max(0, 0.85 - (sp.t - 20) / 10);
      if (sp.t > 30) { this.scene.remove(sp.m); sp.m.geometry.dispose(); sp.m.material.dispose(); this.splats.splice(this.splats.indexOf(sp), 1); }
    }
    this.t += dt; this.cool -= dt;
    this.updateCampfires(dt, player);
    if (mode === 'foot') {
      this.equip(player);
      if (this.swing > 0) {
        this.swing -= dt;
        const pose = swingPose(this.swing, this.swingDuration), arm = player.mesh.userData.arms[1];
        // the pose is made for the view from your own eyes; on the body, which looks towards +z, sideways is mirrored
        arm.rotation.x = pose.arm; arm.rotation.y = 0; arm.rotation.z = -pose.side;
        if (this.held) this.held.rotation.z = -pose.weapon;
      } else if (this.held) {
        const arm = player.mesh.userData.arms[1];
        arm.rotation.x = -0.4; arm.rotation.y = 0; arm.rotation.z = 0; this.held.rotation.z = 0;
      }
    }
    // rare weapons lying about: a spinning item in a red beam
    const px = player.pos.x, pz = player.pos.z;
    for (const q of [...this.pickups]) {
      if (this.owned.has(q.id)) { if (q.mesh) this.scene.remove(q.mesh); this.pickups.splice(this.pickups.indexOf(q), 1); continue; }
      if (q.later > 0) { q.later -= dt; continue; }
      const d = Math.hypot(q.x - px, q.z - pz);
      if (d < 500 && !q.mesh) {
        const y = g.world.surfaceAt(q.x, q.z, 1e4) + 1.4;
        q.mesh = new THREE.Group();
        const item = weaponMesh(q.id); item.position.y = 0.8; item.scale.setScalar(1.8); q.mesh.add(item); q.mesh.userData.item = item;
        const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 60, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0xff4040, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending }));
        beam.position.y = 29; q.mesh.add(beam);
        q.mesh.position.set(q.x, y, q.z); this.scene.add(q.mesh);
      } else if (d > 600 && q.mesh) { this.scene.remove(q.mesh); q.mesh = null; }
      if (q.mesh) q.mesh.userData.item.rotation.y = this.t * 2;
      if (q.mesh && d < 2.5 && mode === 'foot') {
        this.owned.add(q.id); this.save(); this.cur = q.id;
        this.scene.remove(q.mesh); this.pickups.splice(this.pickups.indexOf(q), 1);
        this.sound.ding(); setTimeout(() => this.sound.ding(), 150);
        this.api.toast(`Zeldzaam wapen: ${WEAPONS[q.id].icon} ${WEAPONS[q.id].name}! ${this.api.touch ? 'Tik op het wapen' : 'X'} wisselt, ${this.api.touch ? 'Slaan' : 'G'} gebruikt`);
      }
    }
    // flying frikandellen
    for (const s of [...this.shots]) {
      s.t += dt;
      if (!s.landed) {
        s.v.y -= 12 * dt;
        s.m.position.addScaledVector(s.v, dt);
        s.m.rotation.z += dt * 12;
        for (const p of g.peds) {
          if (s.disco && p.state !== 'down' && Math.hypot(p.pos.x - s.m.position.x, p.pos.z - s.m.position.z) < 1.4 && Math.abs(p.pos.y + 1 - s.m.position.y) < 1.6) {
            this.api.toast(pick(['Discodel tegen je kop!', 'Hé, discodip op mijn jas!'])); this.party(p.pos); s.landed = 1; s.t = 99; break;
          }
          if (s.disco) continue;
          if (p.state === 'down') continue;
          if (Math.hypot(p.pos.x - s.m.position.x, p.pos.z - s.m.position.z) < 1.2 && Math.abs(p.pos.y + 1 - s.m.position.y) < 1.4) {
            const l = Math.hypot(s.v.x, s.v.z) || 1;
            this.knock(p, s.v.x / l, s.v.z / l, 1.1, pick(['Frikandel in je nek!', 'Speciaal, met uitjes!', 'Pats! Frikandel.']));
            g.addHeat(0.2);
            s.landed = 1; break;
          }
        }
        const gy = g.world.surfaceAt(s.m.position.x, s.m.position.z, s.m.position.y + 1);
        if (s.m.position.y < gy + 0.06) {
          s.m.position.y = gy + 0.06; s.landed = 1; s.m.rotation.set(Math.PI / 2, 0, Math.random() * 6);
          if (s.disco) { this.party(s.m.position); s.t = 99; }
        }
      }
      if (s.t > 6) { this.scene.remove(s.m); s.m.geometry?.dispose(); this.shots.splice(this.shots.indexOf(s), 1); }
    }
  }
  dots(px, pz, r) { return this.pickups.filter(q => Math.hypot(q.x - px, q.z - pz) < r); }
}
