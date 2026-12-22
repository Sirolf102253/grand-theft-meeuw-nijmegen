// Open-world layer: walking, getting in and out of cars, traffic, pedestrians,
// police with a wanted level, and courier jobs that pay.
import * as THREE from 'three';
import { roomAtShop } from './pedsData.js';
import { FootPolice } from './police.js';
import { HOLD, OUT, searchTime } from './policeData.js';
import { pushOut, passable, pointInBuilding, SIZE, FAV_CAFES } from './world.js';
import { policeHeliMesh } from './vehicles.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const hashN = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const HORECA = new Set(['cafe', 'pub', 'bar', 'biergarten']);
const tmp = [];

// ------------------------------------------------------------------ geometry helpers
export function coloredBox(w, h, d, x, y, z, color) {
  const g = new THREE.BoxGeometry(w, h, d).toNonIndexed();
  g.translate(x, y, z);
  const c = new THREE.Color(color);
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.deleteAttribute('uv');
  return g;
}
function merge(geos) {
  const P = [], N = [], C = [];
  for (const g of geos) { P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); C.push(...g.attributes.color.array); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.computeBoundingSphere();
  return g;
}
export const vcMat = new THREE.MeshLambertMaterial({ vertexColors: true });

const CAR_COLORS = ['#d8d8d4', '#1c1f24', '#5d6670', '#9aa1a8', '#2b4f8c', '#8a1c1c', '#c9a227', '#2f5d3a', '#e2e0da', '#3a3f46', '#6b2d5c', '#d46a1e'];
export function trafficCarGeo(color, police = false) {
  const body = police ? '#f1f1ee' : color;
  const parts = [
    coloredBox(1.8, 0.62, 4.3, 0, 0.68, 0, body),
    coloredBox(1.62, 0.55, 2.2, 0, 1.25, -0.2, '#1d2630'),
    coloredBox(1.5, 0.07, 2.0, 0, 1.56, -0.25, body),
    coloredBox(1.84, 0.2, 4.34, 0, 0.42, 0, '#202326'),
    ...[[-0.86, 1.35], [0.86, 1.35], [-0.86, -1.3], [0.86, -1.3]].map(([x, z]) => coloredBox(0.26, 0.66, 0.66, x, 0.33, z, '#111')),
    coloredBox(0.4, 0.14, 0.05, -0.6, 0.8, 2.16, '#fff6d8'), coloredBox(0.4, 0.14, 0.05, 0.6, 0.8, 2.16, '#fff6d8'),
    coloredBox(0.4, 0.13, 0.05, -0.6, 0.82, -2.16, '#c01818'), coloredBox(0.4, 0.13, 0.05, 0.6, 0.82, -2.16, '#c01818'),
  ];
  if (police) {
    parts.push(coloredBox(1.82, 0.16, 4.32, 0, 0.78, 0, '#1f4fa8'), coloredBox(1.82, 0.08, 4.32, 0, 0.92, 0, '#f2b51c'));
  }
  return merge(parts);
}

export function personMesh(shirt, trousers = '#2d3440', skin = '#e0b08f', hair = '#3a2a1e', hairStyle = 'kort') {
  const g = new THREE.Group();
  const hairParts = [];
  if (hairStyle !== 'kaal') hairParts.push(coloredBox(0.28, 0.1, 0.28, 0, 1.83, -0.01, hair));
  if (hairStyle === 'lang') hairParts.push(
    coloredBox(0.3, 0.44, 0.1, 0, 1.59, -0.15, hair),
    coloredBox(0.07, 0.34, 0.24, -0.16, 1.62, -0.02, hair),
    coloredBox(0.07, 0.34, 0.24, 0.16, 1.62, -0.02, hair),
  );
  if (hairStyle === 'ponytail') hairParts.push(
    coloredBox(0.13, 0.36, 0.13, 0, 1.56, -0.22, hair),
    coloredBox(0.16, 0.08, 0.12, 0, 1.76, -0.17, hair),
  );
  if (hairStyle === 'krullen') for (const [x, y, z] of [[-0.12, 1.86, 0.08], [0, 1.9, 0.09], [0.12, 1.86, 0.08], [-0.15, 1.82, -0.08], [0.15, 1.82, -0.08], [0, 1.88, -0.13]]) hairParts.push(coloredBox(0.11, 0.11, 0.11, x, y, z, hair));
  const torso = new THREE.Mesh(merge([
    coloredBox(0.46, 0.62, 0.26, 0, 1.18, 0, shirt),
    coloredBox(0.26, 0.26, 0.26, 0, 1.66, 0, skin),
    ...hairParts,
  ]), vcMat);
  g.add(torso);
  const limb = (w, h, color, x, y, hand = null) => {
    const p = new THREE.Group(); p.position.set(x, y, 0);
    const m = new THREE.Mesh(merge([coloredBox(w, h, w, 0, -h / 2, 0, color), ...(hand ? [coloredBox(0.14, 0.16, 0.14, 0, -0.61, 0, hand)] : [])]), vcMat);
    p.add(m); g.add(p); return p;
  };
  // [left, right]: people look towards +z, so their right side is at -x
  g.userData.legs = [limb(0.18, 0.86, trousers, 0.11, 0.87), limb(0.18, 0.86, trousers, -0.11, 0.87)];
  g.userData.arms = [limb(0.13, 0.6, shirt, 0.31, 1.46), limb(0.13, 0.6, shirt, -0.31, 1.46, skin)];
  const rightHand = new THREE.Group();
  rightHand.name = 'RightHand'; rightHand.position.set(0, -0.61, 0);
  g.userData.arms[1].add(rightHand); g.userData.rightHand = rightHand;
  g.userData.hairStyle = hairStyle;
  return g;
}
export function animatePerson(m, phase, amount) {
  const [l, r] = m.userData.legs, [a, b] = m.userData.arms;
  const s = Math.sin(phase) * amount;
  l.rotation.x = s; r.rotation.x = -s; a.rotation.x = -s * 0.8; b.rotation.x = s * 0.8;
}
// ------------------------------------------------------------------ passers-by
export function cylinderPart(rt, rb, h, y, color, segs = 10) {
  const geo = new THREE.CylinderGeometry(rt, rb, h, segs).toNonIndexed();
  geo.translate(0, y, 0);
  const c = new THREE.Color(color), n = geo.attributes.position.count, col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.deleteAttribute('uv');
  return geo;
}
export function addTo(group, geos) { const m = new THREE.Mesh(merge(geos), vcMat); group.add(m); return m; }

function ordinaryPerson() {
  const woman = Math.random() < 0.45, kid = Math.random() < 0.12;
  const skin = pick(SKINS), hair = pick(['#2a1d14', '#a0742c', '#111', '#6b4a2a', '#ccc', '#d8b26a', '#7a2a12']);
  const m = personMesh(pick(SHIRTS), pick(['#2d3440', '#3b3b3b', '#5a4a3a', '#1e2a44', '#6d6d6d', '#3d5a80']), skin, hair);
  if (woman) {
    if (Math.random() < 0.5) addTo(m, [cylinderPart(0.2, 0.32, 0.55, 0.62, pick(['#7a2a4a', '#2a2a2a', '#3d5a80', '#a0522d', '#556b2f']))]);
    addTo(m, [coloredBox(0.3, 0.42, 0.1, 0, 1.6, -0.15, hair)]);
  }
  if (Math.random() < 0.25) addTo(m, [coloredBox(0.08, 0.3, 0.32, 0.36, 0.92, 0, pick(['#5a3a1a', '#222', '#c0392b', '#e0d0b0']))]);
  if (Math.random() < 0.15) addTo(m, [coloredBox(0.3, 0.4, 0.16, 0, 1.25, -0.22, pick(['#1e2a44', '#c0392b', '#27ae60']))]);
  if (kid) m.scale.setScalar(0.62);
  return m;
}

// a rare street musician: long skirt, headscarf and a tambourine
function tambourineWoman() {
  const m = personMesh('#e8b23a', '#7a1f5c', '#c68e6a', '#1a1210');
  addTo(m, [cylinderPart(0.2, 0.42, 0.95, 0.5, '#b0306a', 14), cylinderPart(0.43, 0.43, 0.08, 0.1, '#f0c040', 14),
    coloredBox(0.3, 0.12, 0.3, 0, 1.86, 0, '#c8102e'), coloredBox(0.28, 0.5, 0.1, 0, 1.6, -0.16, '#1a1210')]);
  const t = new THREE.Group(); t.position.set(0, -0.62, 0.05); m.userData.arms[1].add(t);
  t.add(new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.03, 6, 16), new THREE.MeshLambertMaterial({ color: 0x8a5a2b })));
  t.add(new THREE.Mesh(new THREE.CircleGeometry(0.14, 16), new THREE.MeshLambertMaterial({ color: 0xf1e2c0, side: THREE.DoubleSide })));
  const jm = new THREE.MeshPhongMaterial({ color: 0xd4b04a, shininess: 90 });
  for (let k = 0; k < 5; k++) { const j = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 8), jm); const a = k / 5 * Math.PI * 2; j.position.set(Math.cos(a) * 0.15, Math.sin(a) * 0.15, 0); j.rotation.x = Math.PI / 2; t.add(j); }
  m.userData.tambourine = t;
  return m;
}

// an even rarer Roman legionary, a reminder of Noviomagus
export function romanSoldier() {
  const m = personMesh('#a3161a', '#c68e6a', '#c68e6a', '#2a1d14');
  addTo(m, [
    coloredBox(0.5, 0.08, 0.3, 0, 1.38, 0, '#9ea4a8'), coloredBox(0.5, 0.08, 0.3, 0, 1.26, 0, '#8d9397'), coloredBox(0.5, 0.08, 0.3, 0, 1.14, 0, '#9ea4a8'),
    coloredBox(0.56, 0.1, 0.32, 0, 1.47, 0, '#b0b6ba'), cylinderPart(0.25, 0.3, 0.3, 0.74, '#a3161a', 10),
    coloredBox(0.31, 0.16, 0.31, 0, 1.82, 0, '#a9b0b4'), coloredBox(0.06, 0.16, 0.36, 0, 1.96, 0, '#c8102e'), coloredBox(0.33, 0.05, 0.12, 0, 1.74, 0.11, '#a9b0b4'),
    coloredBox(0.2, 0.08, 0.26, -0.11, 0.04, 0.03, '#5a3a1a'), coloredBox(0.2, 0.08, 0.26, 0.11, 0.04, 0.03, '#5a3a1a'),
  ]);
  const shield = new THREE.Mesh(merge([coloredBox(0.06, 1.0, 0.62, 0, 0, 0, '#a3161a'), coloredBox(0.07, 1.04, 0.05, 0, 0, 0.31, '#e0b030'), coloredBox(0.07, 1.04, 0.05, 0, 0, -0.31, '#e0b030'), coloredBox(0.09, 0.16, 0.16, -0.01, 0, 0, '#e0b030')]), vcMat);
  shield.position.set(0.12, -0.45, 0.18); m.userData.arms[0].add(shield);
  const spear = new THREE.Mesh(merge([coloredBox(0.04, 2.0, 0.04, 0, 0.3, 0, '#6b4a2a'), coloredBox(0.05, 0.3, 0.05, 0, 1.4, 0, '#b0b6ba')]), vcMat);
  spear.position.set(0, -0.55, 0.05); m.userData.arms[1].add(spear);
  return m;
}

function nuilert() {
  const m = personMesh('#6b3fa0', '#f2c118', '#e0b08f', '#3b2416');
  addTo(m, [
    coloredBox(0.34, 0.12, 0.34, 0, 1.9, 0, '#6b3fa0'),
    coloredBox(0.42, 0.05, 0.42, 0, 1.84, 0, '#f2c118'),
    coloredBox(0.16, 0.16, 0.2, 0, 1.65, 0.18, '#e0b08f'),
  ]);
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(20,20,28,.85)'; g.fillRect(0, 0, 256, 64);
  g.strokeStyle = '#f2c118'; g.lineWidth = 4; g.strokeRect(2, 2, 252, 60);
  g.fillStyle = '#fff'; g.font = '700 32px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('Nuilert', 128, 34);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  tag.scale.set(2.4, 0.6, 1); tag.position.set(0, 2.35, 0); tag.renderOrder = 8;
  m.add(tag); m.userData.nameTag = tag;
  return m;
}

function cyclist() {
  const g = new THREE.Group();
  const rider = personMesh(pick(SHIRTS), pick(['#2d3440', '#1e2a44', '#3b3b3b']), pick(SKINS), pick(['#2a1d14', '#a0742c', '#111', '#d8b26a']));
  rider.position.set(0, 0.25, -0.05);
  rider.userData.legs.forEach(l => { l.rotation.x = -1.1; });
  rider.userData.arms.forEach(a => { a.rotation.x = -1.0; });
  g.add(rider);
  const frame = pick(['#1c1c1c', '#7a1c1c', '#1d3f6b', '#2f5d3a', '#bbbbbb']);
  const wheel = new THREE.TorusGeometry(0.34, 0.035, 6, 18), wm = new THREE.MeshLambertMaterial({ color: 0x151515 });
  for (const z of [-0.52, 0.52]) { const w = new THREE.Mesh(wheel, wm); w.rotation.y = Math.PI / 2; w.position.set(0, 0.36, z); g.add(w); }
  addTo(g, [coloredBox(0.05, 0.05, 1.0, 0, 0.66, 0, frame), coloredBox(0.05, 0.5, 0.05, 0, 0.6, -0.2, frame), coloredBox(0.05, 0.55, 0.05, 0, 0.62, 0.42, frame),
    coloredBox(0.5, 0.04, 0.04, 0, 0.9, 0.42, '#222'), coloredBox(0.18, 0.05, 0.26, 0, 0.88, -0.22, '#222'), coloredBox(0.3, 0.04, 0.36, 0, 0.75, -0.62, '#333')]);
  g.userData.legs = rider.userData.legs; g.userData.arms = rider.userData.arms;
  return g;
}

function friesCone() {
  return new THREE.Mesh(merge([cylinderPart(0.09, 0.05, 0.2, 0, '#d0302a', 8), coloredBox(0.04, 0.16, 0.04, -0.03, 0.15, 0, '#f5cf4b'), coloredBox(0.04, 0.2, 0.04, 0.02, 0.17, 0.02, '#f5cf4b'), coloredBox(0.04, 0.14, 0.04, 0.04, 0.13, -0.03, '#f5cf4b')]), vcMat);
}

function rubberDuck() {
  const g = new THREE.Group();
  const yellow = new THREE.MeshPhongMaterial({ color: 0xffd21f, shininess: 70, specular: 0x886600 });
  const orange = new THREE.MeshPhongMaterial({ color: 0xff7a1a, shininess: 60 });
  const black = new THREE.MeshPhongMaterial({ color: 0x111111, shininess: 120 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), yellow); body.scale.set(1.25, 0.8, 1.6); body.position.y = 0.45; g.add(body);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.9, 16), yellow); tail.position.set(0, 1.0, -1.55); tail.rotation.x = -0.9; g.add(tail);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.72, 24, 16), yellow); head.position.set(0, 1.75, 0.85); g.add(head);
  const beak = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 10), orange); beak.scale.set(1, 0.35, 1.1); beak.position.set(0, 1.62, 1.5); g.add(beak);
  for (const s of [-0.32, 0.32]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), black); e.position.set(s, 1.98, 1.42); g.add(e); }
  g.scale.setScalar(7);
  return g;
}

// a yellow commuter train carriage, 25 m; cab at the front (+z) if cab
function trainCar(cab) {
  const Y = '#f2c318', B = '#1d2f5a', G = '#3a3f46', W = '#20262c';
  const parts = [
    coloredBox(2.9, 0.5, 24, 0, 0.75, 0, '#222'),
    coloredBox(2.95, 1.25, 24, 0, 1.6, 0, Y),
    coloredBox(2.97, 1.0, 22.6, 0, 2.75, -0.2, W),
    coloredBox(2.95, 0.55, 24, 0, 3.5, 0, Y),
    coloredBox(2.6, 0.35, 23.6, 0, 3.95, 0, G),
    coloredBox(2.98, 0.12, 24, 0, 2.18, 0, B),
  ];
  for (const z of [-7, 4]) for (const s of [-1, 1]) parts.push(coloredBox(0.05, 2.3, 1.4, s * 1.49, 2.0, z, '#e0a800'));
  if (cab) {
    parts.push(coloredBox(2.95, 2.2, 1.6, 0, 2.15, 12.6, Y), coloredBox(2.6, 1.0, 0.25, 0, 2.95, 13.45, W),
      coloredBox(0.4, 0.2, 0.1, -0.9, 1.3, 13.45, '#fff8d0'), coloredBox(0.4, 0.2, 0.1, 0.9, 1.3, 13.45, '#fff8d0'),
      coloredBox(2.6, 0.25, 0.2, 0, 0.9, 13.4, '#c8102e'), coloredBox(0.15, 0.8, 0.9, 0, 4.4, 9, '#111'));
  }
  return merge(parts);
}

function busMesh() {
  const parts = [
    coloredBox(2.5, 0.45, 11.5, 0, 0.65, 0, '#222'),
    coloredBox(2.55, 1.75, 11.5, 0, 1.65, 0, '#e8ecef'),
    coloredBox(2.57, 0.85, 10.8, 0, 2.35, -0.1, '#263b50'),
    coloredBox(2.58, 0.28, 11.5, 0, 1.25, 0, '#ef5ba1'),
    coloredBox(2.35, 0.25, 11.2, 0, 2.95, 0, '#ef5ba1'),
    coloredBox(2.2, 0.85, 0.12, 0, 2.15, 5.79, '#263b50'),
    coloredBox(1.5, 0.35, 0.08, 0, 2.85, 5.87, '#101820'),
    coloredBox(0.35, 0.2, 0.08, -0.75, 0.95, 5.84, '#fff4c2'), coloredBox(0.35, 0.2, 0.08, 0.75, 0.95, 5.84, '#fff4c2'),
  ];
  for (const z of [-3.7, 3.55]) for (const s of [-1, 1]) parts.push(coloredBox(0.28, 0.75, 0.75, s * 1.2, 0.48, z, '#111'));
  for (const z of [-3.5, -1.2, 1.1, 3.4]) for (const s of [-1, 1]) parts.push(coloredBox(0.06, 1.15, 1.65, s * 1.29, 2.15, z, '#9fc4d2'));
  const group = new THREE.Group();
  group.add(new THREE.Mesh(merge(parts), vcMat));
  const c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#ef5ba1'; g.fillRect(0, 0, 512, 128);
  g.fillStyle = '#1676b8'; g.fillRect(0, 0, 24, 128); g.fillRect(24, 104, 488, 24);
  g.fillStyle = '#ffffff'; g.font = 'italic 900 92px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('breng', 276, 60);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const logoMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 });
  group.userData.logoMaterial = logoMat;
  for (const s of [-1, 1]) {
    const logo = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.85), logoMat);
    logo.position.set(s * 1.291, 1.67, -0.25); logo.rotation.y = s * Math.PI / 2; group.add(logo);
  }
  const front = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.45), logoMat); front.position.set(0, 1.55, 5.861); group.add(front);
  const rear = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.45), logoMat); rear.position.set(0, 1.55, -5.761); rear.rotation.y = Math.PI; group.add(rear);
  return group;
}

const SHIRTS = ['#c0392b', '#2e86c1', '#27ae60', '#f1c40f', '#8e44ad', '#ecf0f1', '#34495e', '#e67e22', '#16a085', '#d35400', '#7f8c8d'];
const SKINS = ['#f1c7a6', '#e0b08f', '#c68e6a', '#8d5b3c', '#5c3a24'];
export const PLAYER_SKINS = {
  standaard: { name: 'Nijmeegs blauw', shirt: '#1e5aa8', pants: '#172b4d', skin: '#e0b08f', hair: '#2a1d14', hairStyle: 'kort', car: 0x1e5aa8, bike: '#1e5aa8' },
  nec: { name: 'NEC rood-groen', nec: true, shirt: '#c8102e', pants: '#111111', skin: '#e0b08f', hair: '#2a1d14', car: 0xc8102e, bike: '#c8102e' },
  geel: { name: 'Nijmeegs geel', shirt: '#f2b51c', pants: '#f2b51c', skin: '#e0b08f', hair: '#2a1d14', car: 0xf2b51c, bike: '#f2b51c' },
  romein: { name: 'Romeinse legionair', shirt: '#a52622', pants: '#8c2d24', skin: '#d9a77c', hair: '#3b2416', car: 0x9c2f24, bike: '#9c2f24' },
  nacht: { name: 'Nachtwacht', shirt: '#20242e', pants: '#11141b', skin: '#c68e6a', hair: '#151515', car: 0x20242e, bike: '#20242e' },
  meeuw: { name: 'Meeuwenpak', shirt: '#f2f0e8', pants: '#8c969e', skin: '#e0b08f', hair: '#d7d7d7', car: 0xe7e7df, bike: '#d7d7d7' },
  denim: { name: 'Denim streetwear', shirt: '#35648c', pants: '#1c354d', skin: '#e0b08f', hair: '#2a1d14', hairStyle: 'kort', car: 0x35648c, bike: '#35648c' },
  sport: { name: 'Sportieve training', shirt: '#6c4ba0', pants: '#252b36', skin: '#e0b08f', hair: '#2a1d14', hairStyle: 'ponytail', car: 0x6c4ba0, bike: '#6c4ba0' },
  lingerie_roze: { name: 'Roze bh-set', shirt: '#d94f8a', pants: '#d94f8a', skin: '#e0b08f', hair: '#2a1d14', hairStyle: 'lang', car: 0xd94f8a, bike: '#d94f8a' },
  lingerie_blauw: { name: 'Blauwe bh-set', shirt: '#315b8a', pants: '#172b4d', skin: '#e0b08f', hair: '#2a1d14', hairStyle: 'lang', car: 0x315b8a, bike: '#315b8a' },
  lingerie_zwart: { name: 'Zwarte kanten set', shirt: '#24202a', pants: '#17141d', skin: '#c68e6a', hair: '#151515', hairStyle: 'krullen', car: 0x24202a, bike: '#24202a' },
  lingerie_sport: { name: 'Sport-bh en legging', shirt: '#7b4fa0', pants: '#252b36', skin: '#e0b08f', hair: '#2a1d14', hairStyle: 'ponytail', car: 0x7b4fa0, bike: '#7b4fa0' },
  lingerie_sleep: { name: 'Satijnen slaapset', shirt: '#b78bc2', pants: '#6d4b78', skin: '#e0b08f', hair: '#2a1d14', hairStyle: 'lang', car: 0xb78bc2, bike: '#b78bc2' },
  lingerie_robe: { name: 'Fluwelen ochtendjas', shirt: '#6e3f5d', pants: '#2d2333', skin: '#e0b08f', hair: '#2a1d14', hairStyle: 'lang', car: 0x6e3f5d, bike: '#6e3f5d' },
};
let playerModelFactory = null;
export function setPlayerModelFactory(factory) { playerModelFactory = factory; }
export function playerPerson(id) {
  const look = PLAYER_SKINS[id] || PLAYER_SKINS.standaard;
  if (look.nec) return necPerson();
  if (playerModelFactory) {
    const model = playerModelFactory(look);
    if (model) return model;
  }
  return personMesh(look.shirt, look.pants, look.skin, look.hair, look.hairStyle);
}

export function applyPlayerAccessories(m, active) {
  const old = m.userData.accessoryMesh;
  if (old) { m.remove(old); old.geometry.dispose(); delete m.userData.accessoryMesh; }
  const parts = [];
  if (active.has('sunglasses')) parts.push(
    coloredBox(0.32, 0.07, 0.05, 0, 1.68, 0.15, '#111111'),
    coloredBox(0.04, 0.04, 0.22, -0.15, 1.68, 0.05, '#111111'),
    coloredBox(0.04, 0.04, 0.22, 0.15, 1.68, 0.05, '#111111'),
  );
  if (active.has('backpack')) parts.push(
    coloredBox(0.38, 0.48, 0.18, 0, 1.2, -0.22, '#3b5f8a'),
    coloredBox(0.05, 0.5, 0.03, -0.15, 1.2, 0.15, '#2b405c'),
    coloredBox(0.05, 0.5, 0.03, 0.15, 1.2, 0.15, '#2b405c'),
  );
  if (active.has('chain')) parts.push(
    coloredBox(0.28, 0.05, 0.04, 0, 1.43, 0.15, '#f2c14e'),
    coloredBox(0.08, 0.1, 0.04, 0, 1.36, 0.16, '#f2c14e'),
  );
  if (active.has('cap')) parts.push(
    coloredBox(0.34, 0.12, 0.32, 0, 1.9, -0.01, '#1e5aa8'),
    coloredBox(0.32, 0.04, 0.2, 0, 1.84, 0.19, '#172b4d'),
  );
  if (active.has('beanie')) parts.push(
    coloredBox(0.34, 0.18, 0.34, 0, 1.9, -0.01, '#8a4b36'),
    coloredBox(0.36, 0.06, 0.36, 0, 1.8, -0.01, '#d6a35f'),
  );
  if (active.has('scarf')) parts.push(
    coloredBox(0.4, 0.1, 0.32, 0, 1.46, 0, '#c8102e'),
    coloredBox(0.1, 0.42, 0.06, 0.12, 1.22, 0.17, '#c8102e'),
  );
  if (active.has('headphones')) parts.push(
    coloredBox(0.42, 0.06, 0.08, 0, 1.91, -0.01, '#20242e'),
    coloredBox(0.08, 0.22, 0.16, -0.21, 1.68, 0, '#20242e'),
    coloredBox(0.08, 0.22, 0.16, 0.21, 1.68, 0, '#20242e'),
  );
  if (active.has('apron')) parts.push(
    coloredBox(0.4, 0.52, 0.05, 0, 1.12, 0.16, '#f0e6d2'),
    coloredBox(0.05, 0.36, 0.04, -0.14, 1.46, 0.14, '#f0e6d2'),
    coloredBox(0.05, 0.36, 0.04, 0.14, 1.46, 0.14, '#f0e6d2'),
  );
  if (active.has('bandana')) parts.push(
    coloredBox(0.38, 0.1, 0.32, 0, 1.46, 0, '#ef5ba1'),
    coloredBox(0.12, 0.2, 0.05, 0, 1.34, 0.18, '#ef5ba1'),
  );
  if (active.has('watch')) parts.push(
    coloredBox(0.16, 0.08, 0.16, 0.34, 1.02, 0.02, '#d4b04a'),
    coloredBox(0.1, 0.1, 0.04, 0.34, 1.02, 0.11, '#f4f1ea'),
  );
  if (parts.length) m.userData.accessoryMesh = addTo(m, parts);
}

// ------------------------------------------------------------------ walking player
export class Walker {
  constructor(world) {
    this.world = world;
    this.mesh = personMesh('#1e5aa8', '#172b4d', '#e0b08f', '#2a1d14', 'kort');
    this.mesh.scale.setScalar(1.05);
    this.pos = new THREE.Vector3();
    this.heading = 0; this.speed = 0; this.vy = 0; this.pitch = 0; this.bank = 0;
    this.phase = 0;
    this.label = 'Lopen';
    this.cam = { dist: 5, height: 2.2, look: 1.5 };
    this.message = null;
    this.speedMultiplier = 1;
    this.fallT = 0;
  }
  place(x, z, heading = this.heading) {
    // on your feet at street level, not on top of a bridge or gallery overhead
    this.pos.set(x, this.world.surfaceAt(x, z, this.world.terrain.heightAt(x, z) + 1.6), z);
    this.heading = heading; this.speed = 0; this.vy = 0; this.fallT = 0;
  }
  update(dt, inp) {
    const W = this.world;
    if (this.fallT > 0) this.fallT -= dt;
    const multiplier = (this.speedMultiplier || 1) * (this.fallT > 0 ? 0 : 1);
    const target = (inp.y > 0.05 ? inp.y * (inp.boost ? 7 : 2.4) : (inp.y < -0.05 ? inp.y * 1.6 : 0)) * multiplier * (this.glide || 1);
    this.speed += (target - this.speed) * Math.min(1, dt * 8 * (this.slip || 1));      // slip: on the ice you hardly brake
    // first person: the mouse turns you, left and right step sideways
    const side = this.fp ? inp.x * (inp.boost ? 4.5 : 2.2) * multiplier : 0;
    this.strafe = (this.strafe || 0) + (side - (this.strafe || 0)) * Math.min(1, dt * 10);
    if (!this.fp) this.heading -= inp.x * 2.8 * dt;
    const ox = this.pos.x, oz = this.pos.z;
    this.pos.x += (Math.sin(this.heading) * this.speed - Math.cos(this.heading) * this.strafe) * dt;
    this.pos.z += (Math.cos(this.heading) * this.speed + Math.sin(this.heading) * this.strafe) * dt;
    // railings: on a gallery or bridge you stay on it, unless you jump
    if (this.vy <= 0) W.holdDeck(ox, oz, this.pos);
    for (const b of W.buildingsNear(this.pos.x, this.pos.z, tmp)) {
      if (b.top < this.pos.y + 0.5 || b.ground > this.pos.y + 3 || passable(b, this.pos.x, this.pos.z)) continue;
      const po = pushOut(b, this.pos.x, this.pos.z, 0.4);
      if (po) { this.pos.x += po.nx * po.push; this.pos.z += po.nz * po.push; }
    }
    this.pos.x = clamp(this.pos.x, 20, SIZE - 20); this.pos.z = clamp(this.pos.z, 20, SIZE - 20);
    const g = W.surfaceAt(this.pos.x, this.pos.z, this.pos.y + 0.9);
    if (inp.action && this.pos.y <= g + 0.05) this.vy = 4.6;
    this.vy -= 12 * dt;
    this.pos.y += this.vy * dt;
    if (this.pos.y < g) { this.pos.y = g; this.vy = 0; }
    const wl = W.terrain.waterAt(this.pos.x, this.pos.z);
    if (wl > 0 && this.pos.y < wl - 1.2) { this.pos.y = wl - 1.2; this.speed *= 0.5; this.message = this.message || null; }
    this.phase += dt * (2 + (Math.abs(this.speed) + Math.abs(this.strafe)) * 2.2);
    animatePerson(this.mesh, this.phase, clamp((Math.abs(this.speed) + Math.abs(this.strafe)) / 4, 0, 0.9));
    this.mesh.position.copy(this.pos);
    this.mesh.rotation.set(0, this.heading, this.fallT > 0 ? 1.15 : 0);
  }
  crash(msg) { this.fallT = 1; this.speed *= 0.2; this.message = msg; }
  kmh() { return Math.abs(this.speed) * 3.6; }
  setNight() {}
  setSkin(skin) {
    const old = this.mesh;
    this.mesh = playerPerson(skin);
    this.mesh.scale.setScalar(1.05);
    this.mesh.position.copy(old.position); this.mesh.rotation.copy(old.rotation);
    if (old.parent) { old.parent.add(this.mesh); old.parent.remove(old); }
  }
}

// the player's bicycle: a black Dutch city bike with a rack, ridden upright
function bikeFrame(color = '#1c1c1c') {
  const g = new THREE.Group();
  const wheel = new THREE.TorusGeometry(0.34, 0.035, 6, 18), wm = new THREE.MeshLambertMaterial({ color: 0x151515 });
  g.userData.wheels = [];
  for (const z of [-0.52, 0.52]) {
    const w = new THREE.Group(); w.position.set(0, 0.36, z);
    const t = new THREE.Mesh(wheel, wm); t.rotation.y = Math.PI / 2; w.add(t);
    w.add(new THREE.Mesh(merge([coloredBox(0.02, 0.64, 0.02, 0, 0, 0, '#999'), coloredBox(0.02, 0.02, 0.64, 0, 0, 0, '#999')]), vcMat));
    g.add(w); g.userData.wheels.push(w);
  }
  addTo(g, [coloredBox(0.05, 0.05, 1.0, 0, 0.66, 0, color), coloredBox(0.05, 0.5, 0.05, 0, 0.6, -0.2, color), coloredBox(0.05, 0.55, 0.05, 0, 0.62, 0.42, color),
    coloredBox(0.56, 0.04, 0.04, 0, 0.94, 0.4, '#222'), coloredBox(0.18, 0.06, 0.26, 0, 0.9, -0.22, '#3a2a1a'), coloredBox(0.3, 0.04, 0.4, 0, 0.75, -0.62, '#333'),
    coloredBox(0.16, 0.12, 0.08, 0, 0.82, 0.62, '#eee'), coloredBox(0.08, 0.05, 0.03, 0, 0.82, -0.84, '#d01818')]);
  return g;
}
const BIKE_CAM = { dist: 5.5, height: 2.3, look: 1.5 };
export class Bicycle {
  constructor(world) {
    this.world = world;
    this.label = 'Fiets'; this.kind = null;
    this.cam = BIKE_CAM;
    this.pos = new THREE.Vector3();
    this.heading = 0; this.speed = 0; this.vy = 0; this.pitch = 0; this.bank = 0;
    this.phase = 0; this.fallT = 0; this.safe = new THREE.Vector3(); this.safeT = 0;
    this.message = null;
    this.electricUpgrade = false;
    this.mesh = new THREE.Group();
    this.lean = new THREE.Group(); this.mesh.add(this.lean);
    this.setSkin('standaard');
  }
  // an odd vehicle from kinds.js instead of the plain bike, or null for your bike
  setKind(kind) { if (!kind && !this.kind) return; this.kind = kind; this.label = kind?.name || 'Fiets'; this.cam = kind?.cam || BIKE_CAM; this.setSkin(this.skin); }
  setSkin(skin) {
    this.skin = skin;
    const look = PLAYER_SKINS[skin] || PLAYER_SKINS.standaard, K = this.kind, shown = this.rider?.visible ?? true;
    if (this.rider) this.lean.remove(this.rider);
    if (this.frame) this.lean.remove(this.frame);
    this.frame = K ? K.build(look.bike) : bikeFrame(look.bike); this.lean.add(this.frame);
    this.rider = playerPerson(skin);
    this.rider.position.set(...(K?.seat || [0, 0.25, -0.12])); this.rider.visible = shown;
    this.rider.userData.arms.forEach(a => { a.rotation.x = -1.05; });
    this.lean.add(this.rider);
  }
  place(x, z, heading = this.heading) {
    this.pos.set(x, this.world.surfaceAt(x, z, 1e4), z);
    this.heading = heading; this.speed = 0; this.vy = 0; this.fallT = 0;
    this.safe.copy(this.pos);
  }
  update(dt, inp) {
    const W = this.world, K = this.kind;
    if (this.fallT > 0) {
      // over the handlebars: lie there a moment, then get back on
      this.fallT -= dt;
      this.speed *= Math.exp(-dt * 4);
      this.lean.rotation.z = approachA(this.lean.rotation.z, 1.45, dt * 8);
    } else {
      const maxV = K ? (inp.boost ? K.boost : K.v) : inp.boost ? (this.electricUpgrade ? 16 : 12.5) : 7.5;          // 27 km/h on legs, 45 km/h on the e-bike
      if (inp.y > 0.05) this.speed += (maxV - this.speed) * Math.min(1, dt * (inp.boost && this.electricUpgrade ? 1.25 : 0.9)) * inp.y;
      else if (inp.y < -0.05) this.speed = Math.max(-1.5, this.speed + inp.y * 6 * dt);
      else this.speed -= Math.sign(this.speed) * Math.min(Math.abs(this.speed), 0.6 * dt);
      if (inp.action) this.speed -= Math.sign(this.speed) * Math.min(Math.abs(this.speed), 9 * dt);
      const steer = 2.4 / (1 + Math.abs(this.speed) / 6) * Math.min(1, 0.35 + Math.abs(this.speed) / 3) * (K?.steer ?? 1);
      this.heading -= inp.x * steer * dt;
      this.lean.rotation.z = approachA(this.lean.rotation.z, -inp.x * Math.min(1, Math.abs(this.speed) / 6) * 0.38 * (K?.lean ?? 1), dt * 6);
    }
    const ox = this.pos.x, oz = this.pos.z;
    this.pos.x += Math.sin(this.heading) * this.speed * dt;
    this.pos.z += Math.cos(this.heading) * this.speed * dt;
    if (W.holdDeck(ox, oz, this.pos)) this.speed *= 1 - dt * 1.5;
    for (const b of W.buildingsNear(this.pos.x, this.pos.z, tmp)) {
      // viaducts and decks in the building data that a path runs along do not count as walls
      if (b.top < this.pos.y + 1.6 || b.ground > this.pos.y + 3 || passable(b, this.pos.x, this.pos.z)) continue;
      const po = pushOut(b, this.pos.x, this.pos.z, 0.45);
      if (!po) continue;
      this.pos.x += po.nx * po.push; this.pos.z += po.nz * po.push;
      const hit = -(Math.sin(this.heading) * po.nx + Math.cos(this.heading) * po.nz);
      if (hit > 0.5 && this.speed > 5 && this.fallT <= 0) this.crash(pick(['Au! Over het stuur', 'Tegen de gevel. Lekker bezig', 'Wie heeft die muur hier neergezet?']));
      else this.speed *= 1 - Math.max(0, hit) * 0.5;
    }
    this.pos.x = clamp(this.pos.x, 20, SIZE - 20); this.pos.z = clamp(this.pos.z, 20, SIZE - 20);
    const g = W.surfaceAt(this.pos.x, this.pos.z, this.pos.y + 0.9);
    this.vy -= 12 * dt;
    this.pos.y += this.vy * dt;
    if (this.pos.y < g) {
      if (this.vy < -9 && this.fallT <= 0) this.crash('Klap! Landing niet helemaal gelukt');
      this.pos.y = g; this.vy = 0;
    }
    // a fiets in the river is a Dutch tradition
    const wl = W.terrain.waterAt(this.pos.x, this.pos.z);
    if (wl > 0 && this.pos.y < wl - 0.5) {
      this.message = pick(['Plons! Weer een fiets in de Waal', 'Je fiets ligt nu bij de andere 15.000 op de bodem', 'Glub glub… nieuwe fiets gehaald']);
      // back on dry land: the last safe spot, or else the nearest path or street
      let sx = this.safe.x, sz = this.safe.z;
      if (W.terrain.waterAt(sx, sz) > 0) { const r = W.roadNear(sx, sz, 400, [1, 2, 3, 4, 5]); if (r) { sx = r.x; sz = r.z; } }
      this.place(sx, sz, this.heading);
      return;
    }
    this.safeT += dt;
    if (this.safeT > 1.5 && this.speed > 1.5 && !wl && this.fallT <= 0) { this.safeT = 0; this.safe.copy(this.pos); }
    // pedal round and lean the rider into the climb when pushing hard
    this.phase += this.speed * dt / 0.35;
    const [l, r] = this.rider.userData.legs;
    const kick = K?.still ? 0 : 0.55, sit = K?.still ? -1.35 : -1;
    l.rotation.x = sit + Math.sin(this.phase) * kick; r.rotation.x = sit - Math.sin(this.phase) * kick;
    for (const w of this.frame.userData.wheels) w.rotation.x += this.speed * dt / 0.34;
    const yF = W.surfaceAt(this.pos.x + Math.sin(this.heading) * 0.6, this.pos.z + Math.cos(this.heading) * 0.6, this.pos.y + 0.9);
    const yB = W.surfaceAt(this.pos.x - Math.sin(this.heading) * 0.6, this.pos.z - Math.cos(this.heading) * 0.6, this.pos.y + 0.9);
    this.pitch = approachA(this.pitch, clamp(Math.atan2(yF - yB, 1.2), -0.35, 0.35), dt * 8);
    this.mesh.position.copy(this.pos);
    this.mesh.rotation.set(-this.pitch, this.heading, 0, 'YXZ');
  }
  crash(msg) {
    // a beer bike does not fall over, it just stops
    this.fallT = this.kind?.steady ? 0 : 1.6; this.speed *= 0.2;
    this.message = this.kind?.steady ? `Boem! ${this.kind.name} tegen de gevel` : msg;
    this.onCrash?.();
  }
  kmh() { return Math.abs(this.speed) * 3.6; }
  setNight() {}
}
const approachA = (v, t, rate) => v + (t - v) * Math.min(1, rate);

export function horseMesh(color = '#8b5a2b', rider = null) {
  const g = new THREE.Group();
  const coat = new THREE.MeshLambertMaterial({ color });
  const dark = new THREE.MeshLambertMaterial({ color: '#241a14' });
  const mane = new THREE.MeshLambertMaterial({ color: '#34231a' });
  const leather = new THREE.MeshLambertMaterial({ color: '#5a3420' });
  const blanket = new THREE.MeshLambertMaterial({ color: '#1e5aa8' });
  const part = (geo, mat, x, y, z, parent = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
  const body = part(new THREE.SphereGeometry(0.65, 12, 8), coat, 0, 1.25, 0); body.scale.set(0.88, 0.82, 1.5);
  const chest = part(new THREE.SphereGeometry(0.5, 10, 7), coat, 0, 1.35, 0.65); chest.scale.set(0.9, 1, 0.85);
  const neck = part(new THREE.CylinderGeometry(0.22, 0.34, 0.9, 8), coat, 0, 1.67, 0.67); neck.rotation.x = 0.48;
  for (const [y, z] of [[1.55, 0.42], [1.75, 0.52], [1.95, 0.64]]) part(new THREE.BoxGeometry(0.12, 0.28, 0.18), mane, 0, y, z);
  const head = new THREE.Group(); head.position.set(0, 2.02, 0.94); g.add(head);
  const skull = part(new THREE.SphereGeometry(0.28, 10, 7), coat, 0, 0, 0, head); skull.scale.set(0.78, 0.86, 1.2);
  part(new THREE.BoxGeometry(0.28, 0.22, 0.42), coat, 0, -0.1, 0.34, head);
  for (const s of [-1, 1]) {
    const ear = part(new THREE.ConeGeometry(0.075, 0.28, 4), coat, s * 0.13, 0.31, -0.06, head); ear.rotation.z = s * -0.15;
    part(new THREE.SphereGeometry(0.035, 6, 4), dark, s * 0.19, 0.08, 0.19, head);
  }
  const legs = [];
  for (const [x, z] of [[-0.34, 0.55], [0.34, 0.55], [-0.34, -0.55], [0.34, -0.55]]) {
    const pivot = new THREE.Group(); pivot.position.set(x, 0.98, z);
    part(new THREE.CylinderGeometry(0.085, 0.07, 0.78, 7), coat, 0, -0.39, 0, pivot);
    part(new THREE.BoxGeometry(0.17, 0.16, 0.24), dark, 0, -0.82, 0.04, pivot);
    g.add(pivot); legs.push(pivot);
  }
  const tail = new THREE.Group(); tail.position.set(0, 1.48, -0.88); tail.rotation.x = -0.55;
  part(new THREE.CylinderGeometry(0.07, 0.13, 0.85, 7), mane, 0, -0.4, 0, tail); g.add(tail);
  part(new THREE.BoxGeometry(0.82, 0.12, 0.72), blanket, 0, 1.78, -0.08);
  part(new THREE.BoxGeometry(0.62, 0.14, 0.52), leather, 0, 1.87, -0.08);
  for (const s of [-1, 1]) part(new THREE.BoxGeometry(0.05, 0.55, 0.05), leather, s * 0.46, 1.48, 0.05);
  g.userData.coat = coat; g.userData.legs = legs; g.userData.tail = tail; g.userData.head = head;
  if (rider) {
    rider.position.set(0, 0.82, -0.12);
    rider.userData.legs.forEach((l, i) => { l.rotation.x = -1.15; l.rotation.z = i ? -0.18 : 0.18; });
    rider.userData.arms.forEach(a => { a.rotation.x = -0.75; });
    g.add(rider); g.userData.rider = rider;
  }
  return g;
}

export class Horse {
  constructor(world, color = '#8b5a2b') {
    this.world = world; this.label = 'Paard'; this.cam = { dist: 8.5, height: 4.2, look: 2.0 };
    this.pos = new THREE.Vector3(); this.safe = new THREE.Vector3();
    this.heading = 0; this.speed = 0; this.vy = 0; this.pitch = 0; this.bank = 0; this.phase = 0;
    this.message = null; this.safeT = 0; this.jumpT = 0; this.fallT = 0; this.skin = 'standaard'; this.coatColor = color;
    this.mesh = horseMesh(color, playerPerson(this.skin));
  }
  setCoat(color) { this.coatColor = color; this.mesh.userData.coat.color.set(color); }
  setSkin(skin) {
    const old = this.mesh; this.skin = skin;
    this.mesh = horseMesh(this.coatColor, playerPerson(skin));
    this.mesh.position.copy(old.position); this.mesh.rotation.copy(old.rotation);
    if (old.parent) { old.parent.add(this.mesh); old.parent.remove(old); }
  }
  place(x, z, heading = this.heading) {
    this.pos.set(x, this.world.surfaceAt(x, z, 1e4), z);
    this.heading = heading; this.speed = 0; this.vy = 0; this.fallT = 0; this.safe.copy(this.pos);
    this.mesh.position.copy(this.pos); this.mesh.rotation.set(0, heading, 0);
  }
  update(dt, inp) {
    const W = this.world;
    this.jumpT = Math.max(0, this.jumpT - dt); this.fallT = Math.max(0, this.fallT - dt);
    const maxV = inp.boost ? 13 : 6;
    if (inp.y > 0.05) this.speed += (maxV - this.speed) * Math.min(1, dt * (inp.boost ? 1.25 : 1.8)) * inp.y;
    else if (inp.y < -0.05) this.speed = Math.max(-2, this.speed + inp.y * 7 * dt);
    else this.speed -= Math.sign(this.speed) * Math.min(Math.abs(this.speed), 1.1 * dt);
    const groundNow = W.surfaceAt(this.pos.x, this.pos.z, this.pos.y + 1);
    if (inp.action && this.pos.y <= groundNow + 0.05 && this.jumpT <= 0) { this.vy = 5.2; this.jumpT = 0.8; }
    const steer = 1.9 / (1 + Math.abs(this.speed) / 8) * Math.min(1, 0.25 + Math.abs(this.speed) / 2);
    this.heading -= inp.x * steer * dt * Math.sign(this.speed || 1);
    const ox = this.pos.x, oz = this.pos.z;
    this.pos.x += Math.sin(this.heading) * this.speed * dt; this.pos.z += Math.cos(this.heading) * this.speed * dt;
    if (W.holdDeck(ox, oz, this.pos)) this.speed *= 1 - dt;
    for (const b of W.buildingsNear(this.pos.x, this.pos.z, tmp)) {
      if (b.top < this.pos.y + 0.6 || b.ground > this.pos.y + 3 || passable(b, this.pos.x, this.pos.z)) continue;
      const po = pushOut(b, this.pos.x, this.pos.z, 0.65);
      if (!po) continue;
      this.pos.x += po.nx * po.push; this.pos.z += po.nz * po.push;
      const hit = -(Math.sin(this.heading) * po.nx + Math.cos(this.heading) * po.nz);
      if (hit > 0.45 && Math.abs(this.speed) > 5) this.crash('Voorzichtig, het paard schrikt van de muur!');
      else this.speed *= 1 - Math.max(0, hit) * 0.5;
    }
    this.pos.x = clamp(this.pos.x, 20, SIZE - 20); this.pos.z = clamp(this.pos.z, 20, SIZE - 20);
    const ground = W.surfaceAt(this.pos.x, this.pos.z, this.pos.y + 1);
    this.vy -= 12 * dt; this.pos.y += this.vy * dt;
    if (this.pos.y < ground) { this.pos.y = ground; this.vy = 0; }
    const wl = W.terrain.waterAt(this.pos.x, this.pos.z);
    if (wl > 0 && this.pos.y < wl - 0.35) { this.message = 'Het paard wil niet zwemmen. Terug naar droge grond.'; this.place(this.safe.x, this.safe.z, this.heading); return; }
    this.safeT += dt;
    if (this.safeT > 1.5 && Math.abs(this.speed) > 1.5 && !wl) { this.safeT = 0; this.safe.copy(this.pos); }
    this.phase += dt * (2 + Math.abs(this.speed) * 1.8);
    const stride = Math.sin(this.phase) * Math.min(0.75, Math.abs(this.speed) * 0.09);
    this.mesh.userData.legs.forEach((leg, i) => { leg.rotation.x = (i === 0 || i === 3 ? stride : -stride); });
    this.mesh.userData.tail.rotation.z = Math.sin(this.phase * 0.7) * 0.18;
    this.mesh.userData.head.rotation.x = Math.sin(this.phase * 0.5) * 0.035;
    const yF = W.surfaceAt(this.pos.x + Math.sin(this.heading) * 0.8, this.pos.z + Math.cos(this.heading) * 0.8, this.pos.y + 1);
    const yB = W.surfaceAt(this.pos.x - Math.sin(this.heading) * 0.8, this.pos.z - Math.cos(this.heading) * 0.8, this.pos.y + 1);
    this.pitch = approachA(this.pitch, clamp(Math.atan2(yF - yB, 1.6), -0.35, 0.35), dt * 8);
    this.bank = approachA(this.bank, -inp.x * Math.min(1, Math.abs(this.speed) / 8) * 0.16, dt * 6);
    this.mesh.position.copy(this.pos); this.mesh.rotation.set(-this.pitch, this.heading, this.bank, 'YXZ');
  }
  crash(msg) { this.fallT = 1; this.speed *= 0.2; this.vy = 3.5; this.message = msg; }
  kmh() { return Math.abs(this.speed) * 3.6; }
  setNight() {}
}

// red-and-green halved shirt, black shorts and socks
function necPerson() {
  const m = personMesh('#c8102e', '#111111', '#e0b08f', '#2a1d14');
  const torso = m.children[0];
  torso.geometry = merge([
    coloredBox(0.23, 0.62, 0.26, -0.115, 1.18, 0, '#c8102e'),
    coloredBox(0.23, 0.62, 0.26, 0.115, 1.18, 0, '#1d8a3a'),
    coloredBox(0.47, 0.06, 0.27, 0, 1.47, 0, '#111111'),
    coloredBox(0.26, 0.26, 0.26, 0, 1.66, 0, '#e0b08f'),
    coloredBox(0.28, 0.1, 0.28, 0, 1.83, -0.01, '#2a1d14'),
  ]);
  m.userData.arms[0].children[0].geometry = merge([coloredBox(0.13, 0.6, 0.13, 0, -0.3, 0, '#1d8a3a')]);
  return m;
}

// ------------------------------------------------------------------ the open-world game
export class Game {
  constructor(scene, world, sound, api) {
    this.scene = scene; this.world = world; this.sound = sound; this.api = api;
    this.cars = []; this.peds = []; this.police = [];
    this.ends = new Map(); this.roads = [];
    this.graphT = 0;
    this.stars = 0; this.heat = 0; this.lostT = 0; this.bustT = 0;
    this.officers = new FootPolice(this);
    this.money = 0;
    this.parked = []; this.parkT = 0; this.maxParked = api.touch ? 8 : 14;
    this.dealerCars = new Map();
    this.initCrosses();
    this.mission = null;
    this.maxCars = api.touch ? 9 : 16;
    this.maxPeds = api.touch ? 22 : 40;
    this.trains = []; this.maxTrains = api.touch ? 2 : 3;
    this.buses = []; this.maxBuses = api.touch ? 1 : 2; this.busStopCache = null;
    this.nuilertT = rnd(20, 40);
    this.maxBikes = api.touch ? 5 : 10;
    this.maxIdle = api.touch ? 8 : 16;
    this.fries = 0;
    this.energyT = 0;
    this.tipsy = 0;
    // a giant rubber duck on the Waal by the Waalkade
    this.duck = rubberDuck();
    const dw = world.findWater(12150, 9930);
    this.duckHome = new THREE.Vector3(dw.x, dw.level, dw.z);
    this.duck.position.copy(this.duckHome);
    scene.add(this.duck);
    this.duckT = 0; this.kwakT = 0;
    // flocks of gulls circling over the old town and the river
    this.flocks = [[11813, 10135, 48], [12120, 9985, 34], [12290, 10070, 55], [10333, 9354, 40]].map(([x, z, h]) => ({ x, z, y: world.terrain.heightAt(x, z) + h }));
    const gullGeo = new THREE.BufferGeometry();
    gullGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.3, -1.1, 0.25, -0.1, 0, 0, -0.3, 0, 0, 0.3, 0, 0, -0.3, 1.1, 0.25, -0.1], 3));
    gullGeo.computeVertexNormals();
    this.gulls = new THREE.InstancedMesh(gullGeo, new THREE.MeshLambertMaterial({ color: 0xf2f2ee, side: THREE.DoubleSide }), this.flocks.length * 10);
    this.gulls.frustumCulled = false;
    scene.add(this.gulls);
    this.gullT = 0;
    this.sirenT = 0;
    try { this.money = +(localStorage.getItem('nijmegen3d.money') || 0); } catch {}
    // mission beacon
    const bm = new THREE.MeshBasicMaterial({ color: 0xffd400, transparent: true, opacity: 0.35, depthWrite: false });
    this.beacon = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 120, 24, 1, true), bm);
    this.beacon.visible = false;
    scene.add(this.beacon);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(4, 0.25, 8, 32), new THREE.MeshBasicMaterial({ color: 0xffd400 }));
    ring.rotation.x = Math.PI / 2; this.ring = ring; ring.visible = false; scene.add(ring);
  }

  // ---------------------------------------------------------- road graph from loaded tiles
  buildGraph(px, pz) {
    this.ends.clear(); this.roads = [];
    for (const t of this.world.tiles) {
      if (!t.data || t.data === 'loading' || t.dist > 1100) continue;
      for (const r of t.data.roads) {
        if (r.kind === 6) continue;   // runways; cycle paths and rails are part of the network too
        const p = r.pts, n = p.length / 3;
        if (n < 2) continue;
        if (!r.cum) {
          r.cum = new Float32Array(n);
          for (let k = 1; k < n; k++) r.cum[k] = r.cum[k - 1] + Math.hypot(p[k * 3] - p[k * 3 - 3], p[k * 3 + 2] - p[k * 3 - 1]);
          r.len = r.cum[n - 1];
        }
        if (r.len < 4) continue;
        this.roads.push(r);
        for (const [e, k] of [[0, 0], [1, n - 1]]) {
          const key = Math.round(p[k * 3]) * 100000 + Math.round(p[k * 3 + 2]);
          let a = this.ends.get(key); if (!a) this.ends.set(key, a = []);
          a.push({ r, e });
        }
      }
    }
  }
  sample(r, s, out) {
    const p = r.pts, c = r.cum, n = c.length;
    s = clamp(s, 0, r.len);
    let k = 0;
    while (k < n - 2 && c[k + 1] < s) k++;
    const seg = c[k + 1] - c[k] || 1, f = (s - c[k]) / seg;
    out.x = p[k * 3] + (p[k * 3 + 3] - p[k * 3]) * f;
    out.z = p[k * 3 + 2] + (p[k * 3 + 5] - p[k * 3 + 2]) * f;
    out.y = r.bridge ? p[k * 3 + 1] + (p[k * 3 + 4] - p[k * 3 + 1]) * f : this.world.terrain.heightAt(out.x, out.z);
    out.dx = (p[k * 3 + 3] - p[k * 3]) / seg; out.dz = (p[k * 3 + 5] - p[k * 3 + 2]) / seg;
    return out;
  }
  // continue at the end of a road: pick a connected road, preferring to go straight on
  next(agent, kinds) {
    const r = agent.r, n = r.pts.length / 3;
    const k = agent.dir > 0 ? n - 1 : 0;
    const key = Math.round(r.pts[k * 3]) * 100000 + Math.round(r.pts[k * 3 + 2]);
    const s = this.sample(r, agent.dir > 0 ? r.len - 0.5 : 0.5, {});
    const fx = s.dx * agent.dir, fz = s.dz * agent.dir;
    const opts = (this.ends.get(key) || []).filter(o => o.r !== r && kinds.includes(o.r.kind));
    if (!opts.length) { agent.dir = -agent.dir; return; }
    let best = null, bw = -Infinity;
    for (const o of opts) {
      const q = this.sample(o.r, o.e === 0 ? 0.5 : o.r.len - 0.5, {});
      const d = o.e === 0 ? 1 : -1;
      const w = (q.dx * d * fx + q.dz * d * fz) + Math.random() * 1.2;
      if (w > bw) { bw = w; best = o; }
    }
    agent.r = best.r; agent.dir = best.e === 0 ? 1 : -1; agent.s = best.e === 0 ? 0 : best.r.len;
  }
  randomRoadPoint(px, pz, dMin, dMax, kinds) {
    for (let tries = 0; tries < 40; tries++) {
      const r = pick(this.roads);
      if (!r || !kinds.includes(r.kind)) continue;
      const s = Math.random() * r.len, q = this.sample(r, s, {});
      const d = Math.hypot(q.x - px, q.z - pz);
      if (d >= dMin && d <= dMax) return { r, s, q };
    }
    return null;
  }

  // ---------------------------------------------------------- traffic
  spawnCar(px, pz, police = false) {
    const at = this.randomRoadPoint(px, pz, police ? 140 : 160, police ? 320 : 650, [0, 1, 2, 3]);
    if (!at || (!police && this.closed?.(at.q.x, at.q.z))) return null;
    const color = pick(CAR_COLORS);
    const mesh = new THREE.Mesh(trafficCarGeo(color, police), vcMat);
    const car = { r: at.r, s: at.s, dir: Math.random() < 0.5 ? 1 : -1, speed: 0, mesh, color, police, pos: new THREE.Vector3(at.q.x, at.q.y, at.q.z), heading: 0, hit: 0, honkT: 0 };
    if (police) {
      const red = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.18, 0.3), new THREE.MeshBasicMaterial({ color: 0xff2020 }));
      const blue = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.18, 0.3), new THREE.MeshBasicMaterial({ color: 0x2050ff }));
      red.position.set(-0.35, 1.68, -0.2); blue.position.set(0.35, 1.68, -0.2);
      mesh.add(red, blue); car.lights = [red, blue];
      car.mode = 'road';
    }
    this.scene.add(mesh);
    (police ? this.police : this.cars).push(car);
    return car;
  }
  removeCar(c) {
    this.scene.remove(c.mesh); c.mesh.geometry.dispose();
    const list = c.police ? this.police : this.cars;
    const i = list.indexOf(c); if (i >= 0) list.splice(i, 1);
  }
  driveOnRoad(c, dt, player) {
    const kindsCar = [0, 1, 2, 3];
    const limit = [27, 15, 12, 8][c.r.kind] ?? 10;
    let want = limit;
    // look ahead for other cars and the player
    const fx = Math.sin(c.heading), fz = Math.cos(c.heading);
    const look = 7 + c.speed * 1.1;
    const check = (x, z, rad) => {
      const dx = x - c.pos.x, dz = z - c.pos.z;
      const ahead = dx * fx + dz * fz, side = Math.abs(-dx * fz + dz * fx);
      if (ahead > 0.5 && ahead < look && side < rad) want = Math.min(want, Math.max(0, (ahead - 6) * 0.8));
    };
    for (const o of [...this.cars, ...this.buses]) if (o !== c) check(o.pos.x, o.pos.z, 2.4);
    for (const o of this.peds) if (o.state !== 'down') check(o.pos.x, o.pos.z, 2.6);
    check(player.pos.x, player.pos.z, 2.8);
    if (c.hit > 0) { c.hit -= dt; want = 0; }
    c.speed += clamp(want - c.speed, -9 * dt, 3 * dt);
    if (want < 1 && c.speed < 0.5 && Math.hypot(player.pos.x - c.pos.x, player.pos.z - c.pos.z) < 14) {
      c.honkT -= dt;
      if (c.honkT < 0) { c.honkT = rnd(3, 7); this.sound.horn(); }
    }
    c.s += c.dir * c.speed * dt;
    if (c.s > c.r.len || c.s < 0) this.next(c, kindsCar);
    const q = this.sample(c.r, c.s, tmpS);
    const hx = q.dx * c.dir, hz = q.dz * c.dir;
    const lane = c.r.width >= 5 ? Math.min(c.r.width / 4, 1.9) : 0;
    c.pos.set(q.x - hz * lane, q.y + 0.05, q.z + hx * lane);
    const h = Math.atan2(hx, hz);
    let dh = h - c.heading; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
    c.heading += dh * Math.min(1, dt * 8);
  }
  updateTraffic(dt, player, playerMode) {
    const px = player.pos.x, pz = player.pos.z;
    while (this.cars.length < this.maxCars && this.roads.length) if (!this.spawnCar(px, pz)) break;
    for (const c of [...this.cars]) {
      const away = Math.hypot(c.pos.x - px, c.pos.z - pz);
      if (away > 900 || (away > 60 && this.closed?.(c.pos.x, c.pos.z))) { this.removeCar(c); continue; }
      this.driveOnRoad(c, dt, player);
      c.mesh.position.copy(c.pos);
      c.mesh.rotation.set(0, c.heading, 0);
    }
    // cars knock the player off the bike
    if (playerMode === 'bike' && player.fallT <= 0) {
      for (const c of this.cars) {
        const dx = player.pos.x - c.pos.x, dz = player.pos.z - c.pos.z, d = Math.hypot(dx, dz);
        if (d < 2.3 && Math.abs(player.pos.y - c.pos.y) < 2.5 && Math.abs(c.speed) + Math.abs(player.speed) > 4) {
          player.pos.x += dx / (d || 1) * 1.5; player.pos.z += dz / (d || 1) * 1.5;
          player.vy = 5;
          player.crash(pick(['Aangereden! Hij keek op zijn telefoon', 'Dodehoekongeluk, gelukkig niks gebroken', 'Fietsers hebben ook rechten!']));
          this.sound.crash(0.6); this.sound.scream?.();
          c.speed = 0; c.hit = 3;
          break;
        }
      }
    }
    // collisions with the player's car
    if (playerMode === 'car') {
      for (const c of [...this.cars, ...this.buses, ...this.parked]) {
        const dx = player.pos.x - c.pos.x, dz = player.pos.z - c.pos.z, d = Math.hypot(dx, dz);
        if (d < 3.4 && d > 0.01 && Math.abs(player.pos.y - c.pos.y) < 3) {
          const push = (3.4 - d) / d;
          player.pos.x += dx * push * 0.7; player.pos.z += dz * push * 0.7;
          const impact = Math.abs(player.speed);
          if (impact > 6 && c.hit <= 0) {
            player.damage?.(impact * 1.4);
            this.sound.crash(Math.min(1.2, impact / 25));
            this.api.toast(pick(['Boem! Blikschade', 'Krak! Dat wordt een schadeformulier', 'Au! Rij eens uit je spiegels']));
            this.addHeat(impact > 18 ? 1 : 0.4);
          }
          player.speed *= 0.4; c.hit = 3; c.speed = 0;
        }
      }
    }
  }

  // ---------------------------------------------------------- pedestrians
  spawnPed(px, pz, bike = false, forceType = null) {
    let at = this.randomRoadPoint(px, pz, 15, bike ? 230 : 150, bike ? [4] : [2, 3, 5]);
    if (!at && forceType) {
      const pr = this.roadProjection(px, pz, bike ? [4] : [2, 3, 5], bike ? 230 : 150);
      if (pr) at = { r: pr.r, s: pr.s, q: this.sample(pr.r, pr.s, {}) };
    }
    if (!at) return null;
    let type = 'walk', mesh;
    const roll = Math.random();
    if (forceType === 'nuilert') { type = 'nuilert'; mesh = nuilert(); }
    else if (bike) { type = 'bike'; mesh = cyclist(); }
    else if (roll < 0.025 && this.nuilertT <= 0 && !this.peds.some(p => p.type === 'nuilert')) { type = 'nuilert'; mesh = nuilert(); this.nuilertT = rnd(60, 120); }
    // the musician only plays in the city centre, the legionary only guards the Valkhof
    else if (roll < 0.06 && Math.hypot(at.q.x - 11850, at.q.z - 10150) < 650 && !this.peds.some(p => p.type === 'tamb')) { type = 'tamb'; mesh = tambourineWoman(); }
    else if (roll < 0.3 && Math.hypot(at.q.x - 12290, at.q.z - 10075) < 220 && !this.peds.some(p => p.type === 'roman')) { type = 'roman'; mesh = romanSoldier(); }
    else mesh = ordinaryPerson();
    const side = bike || at.r.kind === 5 ? 0 : (Math.random() < 0.5 ? -1 : 1) * (at.r.width / 2 + 1.1);
    const speed = bike ? rnd(4, 6) : type === 'roman' ? 1.25 : rnd(1.1, 1.6) * (mesh.scale.x < 0.9 ? 1.2 : 1);
    const p = { type, kinds: bike ? [4, 2, 3] : [2, 3, 5], r: at.r, s: at.s, dir: Math.random() < 0.5 ? 1 : -1, side, speed, mesh, pos: new THREE.Vector3(at.q.x, at.q.y, at.q.z), heading: 0, phase: Math.random() * 6, state: 'walk', t: 0, vel: new THREE.Vector3(), talkT: 0 };
    this.scene.add(mesh);
    this.peds.push(p);
    if (type === 'walk' && Math.random() < (this.friesBoost ? 0.4 : 0.12)) this.giveFries(p);
    // people often walk in twos and threes
    if (type === 'walk' && Math.random() < 0.35) {
      for (let k = 1; k <= (Math.random() < 0.4 ? 2 : 1); k++) {
        const m2 = ordinaryPerson();
        const q = { ...p, mesh: m2, s: clamp(p.s - p.dir * k * 1.3, 0, p.r.len), side: p.side ? p.side + Math.sign(p.side) * 0.7 * (k % 2) : 0.7 * k, pos: p.pos.clone(), vel: new THREE.Vector3(), phase: Math.random() * 6, type: 'walk', fries: false };
        this.scene.add(m2); this.peds.push(q);
      }
    }
    return p;
  }
  giveFries(p) {
    const f = friesCone();
    f.position.set(0, -0.62, 0.08);
    p.mesh.userData.arms[1].add(f);
    p.mesh.userData.arms[1].rotation.x = -0.9;
    p.fries = f;
  }
  // people standing in front of shops; the snack bars hand out fries
  spawnIdle(px, pz) {
    const W = this.world, list = [];
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
      const i = Math.floor(px / 1000) + di, j = Math.floor(pz / 1000) + dj;
      for (const s of W.shopsByTile.get(j * 17 + i) || []) if (Math.hypot(s[0] - px, s[1] - pz) < 160) list.push(s);
    }
    // no crowds: a few people at a time, spread over the shops there are
    const standing = this.peds.filter(p => p.idle && !p.gangMember && !p.cop);
    const open = list.filter(s => roomAtShop(s, standing));
    if (!open.length) return null;
    const horeca = open.filter(s => HORECA.has(s[6]));
    const [x, z, nx, nz, , , cat] = horeca.length && Math.random() < 0.55 ? pick(horeca) : pick(open);
    const d = rnd(1.8, 3.6), o = rnd(-2.5, 2.5);
    const pos = new THREE.Vector3(x + nx * d - nz * o, 0, z + nz * d + nx * o);
    if (standing.some(p => Math.hypot(p.pos.x - pos.x, p.pos.z - pos.z) < 1.3)) return null;
    pos.y = W.surfaceAt(pos.x, pos.z, 1e4);
    const mesh = ordinaryPerson();
    const p = { type: 'idle', idle: true, state: 'idle', mesh, pos, heading: Math.random() < 0.6 ? Math.atan2(-nx, -nz) : Math.random() * 6.3, phase: Math.random() * 6, t: 0, vel: new THREE.Vector3(), talkT: 0, speed: 0 };
    this.scene.add(mesh); this.peds.push(p);
    if (cat === 'fast_food' || cat === 'restaurant' && Math.random() < 0.3 || Math.random() < (this.friesBoost ? 0.45 : 0.15)) this.giveFries(p);
    return p;
  }
  // a honk makes everyone nearby jump
  honk(player) {
    let n = 0;
    for (const p of this.peds) {
      if (p.state === 'down') continue;
      const d = Math.hypot(p.pos.x - player.pos.x, p.pos.z - player.pos.z);
      if (d < 25) { p.hopT = 0.5; n++; if (Math.random() < 0.3) { p.state = 'flee'; p.t = 2; } }
    }
    if (n && Math.random() < 0.5) this.api.toast(pick(['Schrik!', 'Toeter niet zo!', 'Mijn hart!', 'Pardon?!', 'Nie zo toetere, jong!']));
  }
  updatePeds(dt, player, playerMode) {
    const px = player.pos.x, pz = player.pos.z;
    while (this.peds.filter(p => p.type !== 'bike' && !p.idle && !p.gangMember && !p.cop).length < this.maxPeds && this.roads.length) if (!this.spawnPed(px, pz)) break;
    this.idleT = (this.idleT || 0) - dt;
    if (this.idleT <= 0) { this.idleT = 0.25; if (this.peds.filter(p => p.idle && !p.gangMember && !p.cop).length < this.maxIdle) this.spawnIdle(px, pz); }
    if (this.peds.filter(p => p.type === 'bike').length < this.maxBikes && this.roads.some(r => r.kind === 4)) this.spawnPed(px, pz, true);
    const threats = playerMode === 'car' || playerMode === 'bike' || playerMode === 'horse' ? [player, ...this.cars] : this.cars;
    for (const p of [...this.peds]) {
      if (p.gangMember || p.cop) continue;
      if (Math.hypot(p.pos.x - px, p.pos.z - pz) > (p.idle ? 220 : 260)) { this.scene.remove(p.mesh); this.peds.splice(this.peds.indexOf(p), 1); continue; }
      if (p.hopT > 0) p.hopT -= dt;
      const pd = Math.hypot(p.pos.x - px, p.pos.z - pz);
      const nuilertHunt = p.type === 'nuilert' && p.state !== 'down' && p.state !== 'flee' && (playerMode === 'foot' || playerMode === 'bike') && pd < 70 && Math.abs(p.pos.y - player.pos.y) < 6;
      if (p.type === 'nuilert') {
        p.attackT = Math.max(0, (p.attackT || 0) - dt);
        if (!nuilertHunt && (p.state === 'chase' || p.state === 'windup')) { p.state = 'walk'; p.mesh.userData.arms[1].rotation.x = 0; }
        if (nuilertHunt && !p.announced) { p.announced = true; this.api.toast(pick(['Nuilert: "Hé, jij daar!"', 'Nuilert: "Ik moet even met je praten!"', 'Daar komt de Nuilert…'])); }
      }
      if (nuilertHunt) {
        const dx = px - p.pos.x, dz = pz - p.pos.z, d = Math.hypot(dx, dz) || 1;
        p.heading = Math.atan2(dx, dz);
        if (p.state === 'windup') {
          p.t -= dt;
          p.mesh.userData.arms[1].rotation.x = -2.8;
          if (p.t <= 0) {
            if (d < 2.8) {
              player.crash?.(pick(['Nuilert geeft je een mep!', 'KLETS! De Nuilert was je voor', 'Au! Nuilert slaat terug']));
              player.pos.x -= dx / d * 1.4; player.pos.z -= dz / d * 1.4;
              if (player.vy !== undefined) player.vy = 4;
              this.sound.crash(0.45);
            } else this.api.toast('Nuilert mist. Loop niet te ver weg!');
            p.state = 'chase'; p.attackT = rnd(1.8, 3.2); p.mesh.userData.arms[1].rotation.x = 0;
          }
        } else {
          p.state = 'chase';
          if (d > 2.1) {
            p.pos.x += dx / d * 3.6 * dt; p.pos.z += dz / d * 3.6 * dt;
            for (const b of this.world.buildingsNear(p.pos.x, p.pos.z, tmp)) {
              if (b.top < p.pos.y + 0.5 || b.ground > p.pos.y + 3 || passable(b, p.pos.x, p.pos.z)) continue;
              const po = pushOut(b, p.pos.x, p.pos.z, 0.35);
              if (po) { p.pos.x += po.nx * po.push; p.pos.z += po.nz * po.push; }
            }
          } else if (p.attackT <= 0) { p.state = 'windup'; p.t = 0.55; this.api.toast('Nuilert haalt uit…'); }
          p.phase += dt * 11;
          animatePerson(p.mesh, p.phase, 0.85);
        }
        p.pos.y = this.world.surfaceAt(p.pos.x, p.pos.z, p.pos.y + 1);
      } else if (p.state === 'down') {
        p.t -= dt;
        p.vel.y -= 14 * dt;
        p.pos.addScaledVector(p.vel, dt);
        if (p.vel.y > 6 && !p.yelled) { p.yelled = true; if (Math.random() < 0.5) this.api.toast(pick(['Wiiiiii!', 'Ik vliieeeg!', 'Niet weer!'])); }
        const g = this.world.surfaceAt(p.pos.x, p.pos.z, p.pos.y + 1);
        if (p.pos.y < g) { p.pos.y = g; p.vel.multiplyScalar(0.5); p.vel.y = Math.abs(p.vel.y) * 0.3; }
        p.mesh.rotation.x += p.spin * dt; p.spin *= 0.97;
        if (p.t < 0) {
          p.state = 'flee'; p.t = p.type === 'nuilert' ? 2.2 : 6; p.mesh.rotation.x = 0;
          this.api.toast(p.type === 'nuilert' ? pick(['Nuilert: "Au! Dat verdiende je!"', 'Nuilert: "Oké, oké, ik ga even liggen!"', 'Nuilert is even uitgeschakeld']) : pick(['Hé, kijk uit!', 'Wegpiraat!', 'Ik bel de politie!', 'Kek uit, gek!', 'Wa doede nou, jong?']));
        }
      } else if (p.state === 'flee') {
        p.t -= dt;
        const sg = p.chase ? -1 : 1;
        const dx = (p.pos.x - px) * sg, dz = (p.pos.z - pz) * sg, l = Math.hypot(dx, dz) || 1;
        p.heading = Math.atan2(dx, dz);
        if (!(p.chase && l < 2)) { p.pos.x += dx / l * 4.5 * dt; p.pos.z += dz / l * 4.5 * dt; }
        p.pos.y = this.world.surfaceAt(p.pos.x, p.pos.z, p.pos.y + 1);
        p.phase += dt * 12;
        if (p.chase) p.mesh.userData.arms[1].rotation.x = -2.6 + Math.sin(p.phase) * 0.5;
        if (p.t < 0) { p.chase = false; if (p.idle) p.state = 'idle'; else { p.state = 'walk'; p.s = clamp(p.s, 0, p.r.len); } }
      } else if (p.state === 'idle') {
        p.phase += dt;
        p.pos.y = this.world.surfaceAt(p.pos.x, p.pos.z, p.pos.y + 1);
        p.mesh.rotation.y = p.heading + Math.sin(p.phase * 0.4) * 0.4;
        for (const th of threats) {
          const d = Math.hypot(p.pos.x - th.pos.x, p.pos.z - th.pos.z);
          if (d < 10 && Math.abs(th.speed) > 6) { p.state = 'flee'; p.t = 2.5; break; }
        }
      } else if (p.state === 'dance') {
        // the tambourine makes everyone dance for a moment
        p.t -= dt; p.phase += dt * 10;
        const [la, ra] = p.mesh.userData.arms; la.rotation.x = -2.6 + Math.sin(p.phase) * 0.5; ra.rotation.x = -2.6 - Math.sin(p.phase) * 0.5;
        p.mesh.position.copy(p.pos); p.mesh.position.y += Math.abs(Math.sin(p.phase * 0.5)) * 0.35;
        p.mesh.rotation.y = p.heading + p.phase * 0.6;
        if (p.t < 0) { p.state = p.idle ? 'idle' : 'walk'; la.rotation.x = ra.rotation.x = 0; }
        continue;
      } else if (p.fare) {
        p.mesh.rotation.y = Math.atan2(px - p.pos.x, pz - p.pos.z);
        p.mesh.position.copy(p.pos);
        continue;
      } else {
        p.s += p.dir * p.speed * dt;
        if (p.s > p.r.len || p.s < 0) { this.next(p, p.kinds); p.side = p.type === 'bike' ? (p.r.kind === 4 ? 0 : -(p.r.width / 2 - 0.8)) : (p.r.kind === 5 ? 0 : Math.sign(p.side || 1) * (p.r.width / 2 + 1.1)); }
        const q = this.sample(p.r, p.s, tmpS);
        const hx = q.dx * p.dir, hz = q.dz * p.dir;
        p.pos.set(q.x - q.dz * p.side, 0, q.z + q.dx * p.side);
        p.pos.y = this.world.surfaceAt(p.pos.x, p.pos.z, q.y + 1) + (p.side && p.type !== 'bike' ? 0.16 : 0);
        // they stay on their patch: turn back when wandering off
        if ((p.type === 'roman' && Math.hypot(p.pos.x - 12290, p.pos.z - 10075) > 260) || (p.type === 'tamb' && Math.hypot(p.pos.x - 11850, p.pos.z - 10150) > 750)) {
          if (!p.turned) { p.dir = -p.dir; p.turned = true; }
        } else p.turned = false;
        // the musician plays, the legionary greets
        const dpl = Math.hypot(p.pos.x - px, p.pos.z - pz);
        // only say so when you actually come across them, close by and at street level
        if ((p.type === 'tamb' || p.type === 'roman') && !p.announced && dpl < 20 && Math.abs(p.pos.y - player.pos.y) < 6) {
          p.announced = true;
          this.api.toast(p.type === 'roman' ? 'Een Romeinse legionair! Noviomagus leeft' : 'Daar staat de tamboerijnvrouw te spelen!');
        }
        if (p.type === 'tamb') {
          p.talkT -= dt;
          const tmb = p.mesh.userData.tambourine;
          if (tmb) { tmb.rotation.z = Math.sin(p.phase * 3) * 0.6; tmb.parent.rotation.x = -1.6 + Math.sin(p.phase * 2.5) * 0.4; }
          if (dpl < 45 && p.talkT < 0) { p.talkT = 0.22 + Math.random() * 0.3; this.sound.tambourine?.(1 - dpl / 45); }
        } else if (p.type === 'roman' && dpl < 6) {
          p.talkT -= dt;
          if (p.talkT < 0) { p.talkT = 12; this.api.toast(pick(['Ave, burger!', 'Waar is de weg naar Castra Herculis?', 'Dit is mijn Valkhof, maat', 'SPQN: Senatus Populusque Noviomagensis'])); }
        }
        p.heading = Math.atan2(hx, hz);
        p.phase += dt * 6;
        // jump aside when a car comes at them
        for (const th of threats) {
          const dx = p.pos.x - th.pos.x, dz = p.pos.z - th.pos.z, d = Math.hypot(dx, dz);
          if (d < 12 && Math.abs(th.speed) > 6) {
            const f = Math.sin(th.heading) * dx + Math.cos(th.heading) * dz;
            if (f > 0) { p.state = 'flee'; p.t = 2.5; break; }
          }
        }
      }
      // hit by the player's car
      if ((playerMode === 'car' || playerMode === 'bike' || playerMode === 'horse') && p.state !== 'down') {
        const dx = p.pos.x - px, dz = p.pos.z - pz, d = Math.hypot(dx, dz);
        const onBike = playerMode === 'bike';
        if (d < (onBike ? 1.3 : 2.2) && Math.abs(player.speed) > 4 && Math.abs(p.pos.y - player.pos.y) < 2.5) {
          p.state = 'down'; p.t = 3.2; p.spin = rnd(6, 12);
          const v = Math.abs(player.speed) * (onBike ? 0.6 : 1);
          if (onBike) {
            p.vel.set(Math.sin(player.heading) * v + dx / d * 2, 4 + v * 0.4, Math.cos(player.heading) * v + dz / d * 2); p.yelled = false;
            player.crash?.(pick(['Tring! Te laat…', 'Fietser 1, voetganger 0', 'Rinkelen had geholpen']));
            this.sound.crash(0.3);
            this.addHeat(0.25);
            continue;
          }
          p.vel.set(Math.sin(player.heading) * v * 0.9 + dx / d * 3, 6 + v * 0.45, Math.cos(player.heading) * v * 0.9 + dz / d * 3); p.yelled = false;
          player.speed *= 0.85;
          if (v > 10) this.api.blood?.(p.pos, 1);
          this.sound.crash(0.5);
          this.api.toast(pick(['Oeps! Die vloog', 'Hela! Voetganger gelanceerd', 'Sorry meneer!']));
          this.addHeat(1);
        }
      }
      if (p.state !== 'down' && p.state !== 'idle' && p.state !== 'windup' && p.type !== 'bike') animatePerson(p.mesh, p.phase, p.state === 'flee' ? 0.9 : 0.5);
      if (p.fries && p.state !== 'down' && !p.chase) p.mesh.userData.arms[1].rotation.x = -0.9;
      if (p.type === 'tamb' && p.mesh.userData.tambourine) p.mesh.userData.arms[1].rotation.x = -1.6 + Math.sin(p.phase * 2.5) * 0.4;
      p.mesh.position.copy(p.pos);
      if (p.hopT > 0) p.mesh.position.y += Math.sin(p.hopT / 0.5 * Math.PI) * 0.9;
      if (p.state !== 'idle') p.mesh.rotation.y = p.heading;
    }
  }

  // ---------------------------------------------------------- police
  addHeat(h) {
    const before = this.stars;
    this.heat = Math.min(5.99, this.heat + h * (this.api.heatFactor?.() ?? 1));   // rich neighbours phone sooner
    this.stars = Math.floor(this.heat);
    this.lostT = 0;
    if (this.stars > before) this.api.toast(this.stars === 1 ? 'De politie is gebeld!' : 'Meer politie op je hielen!');
  }
  updatePolice(dt, player, playerMode) {
    const px = player.pos.x, pz = player.pos.z, onFoot = playerMode === 'foot', O = this.officers;
    this.playerX = px; this.playerZ = pz;
    const want = this.stars === 0 ? 0 : Math.min(5, this.stars + 1);
    if (this.police.length < want && this.roads.length) this.spawnCar(px, pz, true);
    let seen = false, close = false, nearest = Infinity;
    this.sirenT += dt;
    for (const c of [...this.police]) {
      const dx = px - c.pos.x, dz = pz - c.pos.z, d = Math.hypot(dx, dz);
      if (c.out > 0) {
        // parked, with the doors open: its officers are out
        c.speed = 0; c.outT = (c.outT || 0) + dt;
        if (this.stars > 0 && d < (onFoot ? 60 : 160) && (!onFoot || O.sees(c.pos, player.pos, 60))) seen = true;
        if (!onFoot && this.stars > 0 && c.outT > 6 && d > 60) for (const p of [...O.list]) if (p.car === c) O.remove(p);     // no time to wait
      } else if (this.stars === 0) {
        // drive back into traffic and disappear
        this.driveOnRoad(c, dt, player);
        if (d > 400) this.removeCar(c);
      } else {
        // chase: head straight for the player across anything
        const h = Math.atan2(dx, dz);
        let dh = h - c.heading; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
        c.heading += clamp(dh, -2.2 * dt, 2.2 * dt);
        c.outT = 0;
        // after someone on foot: stop at some distance and get out, also when there is no way through for a car
        const target = onFoot ? Math.min(26 + this.stars * 2, Math.sqrt(16 * Math.max(0, d - 15))) : d < 9 ? Math.max(0, Math.abs(player.speed) - 1) : 26 + this.stars * 2;
        c.speed += clamp(target - c.speed, -(onFoot ? 18 : 12) * dt, 7 * dt);
        c.pos.x += Math.sin(c.heading) * c.speed * dt; c.pos.z += Math.cos(c.heading) * c.speed * dt;
        for (const b of this.world.buildingsNear(c.pos.x, c.pos.z, tmp)) {
          const po = pushOut(b, c.pos.x, c.pos.z, 2);
          if (po && b.top > c.pos.y + 0.5) { c.pos.x += po.nx * po.push; c.pos.z += po.nz * po.push; c.heading += 0.6 * dt * Math.sign(Math.random() - 0.5); }
        }
        c.pos.y = this.world.surfaceAt(c.pos.x, c.pos.z, c.pos.y + 1.5);
        if (d > 500) { c.pos.set(px - Math.sin(player.heading) * 250, 0, pz - Math.cos(player.heading) * 250); c.pos.y = this.world.surfaceAt(c.pos.x, c.pos.z, 1e4); }
        c.tryT = (c.tryT || 0) + dt;
        if (c.tryT > 2) { c.stuck = c.lastD !== undefined && c.lastD - d < 5; c.lastD = d; c.tryT = 0; }
        if (onFoot && O.room() > 0 && (d < OUT && c.speed < 8 || c.stuck && d < 70)) { O.getOut(c); c.speed = 0; c.stuck = false; }
        else if (onFoot && c.stuck && d > 70 && !O.sees(c.pos, player.pos, 120)) {
          // no way through: drive round, and turn up in a street nearer by where you are not looking
          const at = this.randomRoadPoint(px, pz, 45, 110, [0, 1, 2, 3]);
          if (at && !O.sees(at.q, player.pos, 120)) { c.pos.set(at.q.x, at.q.y, at.q.z); c.speed = 0; c.heading = Math.atan2(px - at.q.x, pz - at.q.z); c.lastD = undefined; }
          c.stuck = false;
        }
        if (onFoot ? O.sees(c.pos, player.pos, 60) : d < 160) seen = true;
        if (d < 7) close = true;
        if (d < nearest) nearest = d;
        // ramming: the police push your car about and dent it
        if (d < 3.6 && playerMode === 'car') { player.speed *= 0.6; player.damage?.(dt * (6 + this.stars * 4)); }
      }
      const on = Math.floor(this.sirenT * 6) % 2;
      c.lights[0].visible = on === 0; c.lights[1].visible = on === 1;
      c.mesh.position.copy(c.pos);
      c.mesh.rotation.set(0, c.heading, 0);
    }
    // a police helicopter joins in at four stars and keeps you in sight
    if (this.stars >= 4 && !this.copter) {
      this.copter = policeHeliMesh();
      this.copter.position.set(px - Math.sin(player.heading) * 250, player.pos.y + 70, pz - Math.cos(player.heading) * 250);
      this.scene.add(this.copter);
      this.copterLight = new THREE.SpotLight(0xe8f0ff, 0, 160, 0.22, 0.5, 1);
      this.copter.add(this.copterLight); this.scene.add(this.copterLight.target);
      this.api.toast('Politiehelikopter! Die raak je niet zomaar kwijt');
    }
    if (this.copter) {
      const c = this.copter, away = this.stars < 4;
      const tx = away ? c.position.x + (c.position.x - px) : px + Math.sin(this.sirenT * 0.4) * 35;
      const tz = away ? c.position.z + (c.position.z - pz) : pz + Math.cos(this.sirenT * 0.4) * 35;
      const ty = (away ? player.pos.y + 160 : player.pos.y + 45);
      const dx = tx - c.position.x, dy = ty - c.position.y, dz = tz - c.position.z, dl = Math.hypot(dx, dy, dz) || 1, v = Math.min(dl, 38 * dt);
      c.position.x += dx / dl * v; c.position.y += dy / dl * v; c.position.z += dz / dl * v;
      c.rotation.set(-0.12, Math.atan2(dx, dz), 0, 'YXZ');
      c.userData.rotor.rotation.y += dt * 38; c.userData.tail.rotation.x += dt * 60;
      this.copterLight.intensity = this.night ? 1400 : 0;
      this.copterLight.target.position.set(px, player.pos.y, pz);
      const dd = Math.hypot(c.position.x - px, c.position.z - pz);
      if (!away && dd < 300) seen = true;
      if (away && dd > 700) { this.scene.remove(c); this.scene.remove(this.copterLight.target); this.copter = null; }
    }
    if (seen && onFoot) O.report(player);
    O.update(dt, player, playerMode);
    if (O.seen) seen = true;
    this.hunted = this.stars > 0 && seen;
    this.met = this.stars > 0 && (this.met || seen);
    if (this.stars > 0) {
      this.sound.siren?.(dt, this.police.length ? Math.min(...this.police.map(c => Math.hypot(c.pos.x - px, c.pos.z - pz))) : 999);
      if (seen) this.lostT = 0; else this.lostT += dt;
      if (this.lostT > (onFoot ? searchTime(this.stars, this.met) : 14)) { this.heat = 0; this.stars = 0; this.api.toast('Je bent ontsnapt!'); this.sound.ding(); }
      // stopped next to a police car, or held by an officer; their grip slows you down, but you can pull loose
      if (O.holding) player.speed *= Math.exp(-1.6 * Math.min(2, O.holding) * dt);
      const caught = O.holding > 0 || (!onFoot && close && Math.abs(player.speed) < 2.5) || (playerMode === 'bike' && nearest < 3 && Math.abs(player.speed) < 6);
      if (caught) this.bustT += dt; else this.bustT = Math.max(0, this.bustT - dt);
      if (this.bustT > (onFoot ? HOLD : 2.2)) {
        const stars = this.stars;
        const fine = Math.round(Math.min(this.money, 75 * stars + this.money * 0.2));
        this.money -= fine; this.saveMoney();
        this.heat = 0; this.stars = 0; this.bustT = 0;
        const fries = this.fries; this.fries = 0;
        this.sound.horn(); this.sound.siren?.(dt, 999);
        if (this.mission) { this.mission = null; this.friesBoost = false; }
        this.busts = (this.busts || 0) + 1;
        this.api.busted?.({ fine, stars, fries, count: this.busts });
      }
    } else this.sound.siren?.(dt, 999);
  }

  // ---------------------------------------------------------- courier jobs
  areaName(x, z) { return this.api.areaAt(x, z)?.n || 'het buitengebied'; }
  best(key, val) {
    let b = {};
    try { b = JSON.parse(localStorage.getItem('nijmegen3d.best')) || {}; } catch {}
    if (val !== undefined && (b[key] === undefined || val < b[key])) { b[key] = val; try { localStorage.setItem('nijmegen3d.best', JSON.stringify(b)); } catch {} return true; }
    return val === undefined ? b[key] : false;
  }
  startMission(player, type = 'courier') {
    if (this.mission) this.mission = null;
    this.loot?.clearMission();
    if (this.loot?.startMission(player, type)) return;
    if (type === 'race') {
      // checkpoints over the two big Waal bridges and back along the Waalkade
      const cps = [[12443, 9995, 'Waalbrug, zuidkant'], [12245, 9407, 'Waalbrug, Lent'], [10675, 8234, 'De Oversteek, noordkant'], [10110, 9343, 'De Oversteek, zuidkant'], [12290, 10075, 'Finish bij het Valkhof']];
      this.api.startCar(12480, 10045, cps[0]);
      this.mission = { type: 'race', cps, k: 0, x: cps[0][0], z: cps[0][1], t: 0, count: 3.5 };
      this.api.toast('Bruggenrace! Klaar voor de start…');
      return;
    }
    if (type === 'kroeg') {
      // five cafés within reach, each 80 to 450 m from the last
      const all = [];
      for (const list of this.world.shopsByTile.values()) for (const s of list) if (HORECA.has(s[6])) all.push(s);
      const px = player.pos.x, pz = player.pos.z;
      let cur = all.filter(s => Math.hypot(s[0] - px, s[1] - pz) < 1500).sort((a, b) => Math.hypot(a[0] - px, a[1] - pz) - Math.hypot(b[0] - px, b[1] - pz))[0];
      if (!cur) { this.api.toast('Geen café in de buurt. Ga naar de binnenstad!'); return; }
      const stops = [cur];
      while (stops.length < 5) {
        const c = stops[stops.length - 1];
        const next = all.filter(s => !stops.includes(s) && s[7] !== c[7] && Math.hypot(s[0] - c[0], s[1] - c[1]) > 60 && Math.hypot(s[0] - c[0], s[1] - c[1]) < 450);
        if (!next.length) break;
        stops.push(pick(next));
      }
      if (stops.length < 3) { this.api.toast('Te weinig cafés hier. Probeer de binnenstad!'); return; }
      // a proper crawl always takes in one of the classics
      if (!stops.some(s => FAV_CAFES.has(s[7]))) {
        const last = stops[stops.length - 1];
        const fav = all.filter(s => FAV_CAFES.has(s[7])).sort((a, b) => Math.hypot(a[0] - last[0], a[1] - last[1]) - Math.hypot(b[0] - last[0], b[1] - last[1]))[0];
        if (fav && Math.hypot(fav[0] - last[0], fav[1] - last[1]) < 2500) stops.push(fav);
      }
      const at = (s) => [s[0] + s[2] * 3, s[1] + s[3] * 3, s[7] || 'het café'];
      const cps = stops.map(at);
      this.tipsy = 0;
      const extra = Math.hypot(cps[cps.length - 1][0] - cps[cps.length - 2][0], cps[cps.length - 1][1] - cps[cps.length - 2][1]) / 3;
      this.mission = { type: 'kroeg', key: 'kroeg', title: 'Kroegentocht', cps, k: 0, x: cps[0][0], z: cps[0][1], t: 0, limit: 60 + cps.length * 55 + extra };
      this.api.toast(`Kroegentocht! ${cps.length} cafés, eerste stop: ${cps[0][2]}`);
      this.sound.ding();
      return;
    }
    if (type === 'taxi') {
      // you need a car: drive people around town for the meter
      if (this.api.mode() !== 'car') { this.api.toast('Taxi rijden? Zoek eerst een auto (koop, leen of… leen)'); return; }
      this.mission = { type: 'taxi', stage: 'find', fares: 0, earned: 0, t: 0, x: player.pos.x, z: player.pos.z };
      this.pickFare(player);
      return;
    }
    if (type === 'heli') {
      // an accident 1.5 to 3.5 km from the hospital, in a named neighbourhood
      if (!this.api.startHeli()) { this.api.toast('Ga eerst naar het Radboudumc, de heli staat op het dak'); return; }
      const pad = this.api.helipad();
      let dest = null;
      for (let k = 0; k < 40 && !dest; k++) {
        const a = pick(this.api.areas()), ring = a.r[0]; if (!ring) continue;
        const cx = ring.reduce((t, p) => t + p[0], 0) / ring.length, cz = ring.reduce((t, p) => t + p[1], 0) / ring.length;
        const dd = Math.hypot(cx - pad.x, cz - pad.z);
        if (dd > 1500 && dd < 3500 && this.world.terrain.waterAt(cx, cz) === 0) dest = { x: cx, z: cz, n: a.n };
      }
      if (!dest) dest = { x: pad.x + 2000, z: pad.z - 800, n: 'het buitengebied' };
      this.mission = { type: 'heli', stage: 'pickup', x: dest.x, z: dest.z, name: dest.n, t: 0, limit: 240 };
      this.api.toast(`Melding: ongeluk in ${dest.n}! Spatie om op te stijgen, vlieg erheen en land bij het baken`);
      this.sound.siren?.(0.5, 0);
      return;
    }
    if (type === 'klassiek') {
      // the four classics, by bike: Blonde Pater, Samson, Camelot, then out to Café Jos
      const all = [];
      for (const list of this.world.shopsByTile.values()) for (const s of list) if (FAV_CAFES.has(s[7])) all.push(s);
      const cps = ['Blonde Pater', 'Samson', 'Camelot', 'Café Jos'].map(n => all.find(s => s[7] === n)).filter(Boolean).map(s => [s[0] + s[2] * 3, s[1] + s[3] * 3, s[7]]);
      if (cps.length < 2) { this.api.toast('De klassiekers zijn nog niet geladen, probeer het zo nog eens'); return; }
      this.api.startBike(cps[0][0] + 40, cps[0][1] + 30, cps[0]);
      this.tipsy = 0;
      this.mission = { type: 'kroeg', key: 'klassiek', title: 'Klassiekers', cps, k: 0, x: cps[0][0], z: cps[0][1], t: 0, limit: 480 };
      this.api.toast('Nijmeegse klassiekers! Eerst naar de Blonde Pater');
      this.sound.ding();
      return;
    }
    if (type === 'bikerace') {
      // over the Snelbinder, the cycle bridge along the railway, to the station
      const line = (this.world.meta?.bridges || []).filter(b => b.n === 'Snelbinder').flatMap(b => b.p);
      const cps = [[11560, 8904, 'Snelbinder op'], [11425, 9376, 'Boven de Waal'], [11308, 9759, 'Snelbinder af'], [11058, 10560, 'Finish bij het station']];
      if (line.length > 5) this.api.startBike(line[1][0], line[1][2], [line[5][0], line[5][2]], true);
      else this.api.startBike(11581, 8598, cps[0]);
      this.mission = { type: 'race', key: 'bikerace', title: 'Snelbinder-sprint', cps, k: 0, x: cps[0][0], z: cps[0][1], t: 0, count: 3.5, prize: 80, r: 14 };
      this.api.toast('Snelbinder-sprint! Klaar voor de start…');
      return;
    }
    if (type === 'fries') {
      if (this.api.startBird(11813, 10135) === false) return;
      this.friesBoost = true;
      this.mission = { type: 'fries', t: 120, start: this.fries, goal: 5, x: 11813, z: 10135 };
      this.api.toast('Frietroof: jat 5 zakken friet binnen 2 minuten!');
      this.sound.gull();
      return;
    }
    const at = this.randomRoadPoint(player.pos.x, player.pos.z, 200, 650, [2, 3]);
    if (!at) { this.api.toast('Geen klus in de buurt, rij naar de stad'); return; }
    this.mission = { type: 'courier', stage: 'pickup', x: at.q.x, z: at.q.z, t: 0 };
    this.api.toast(`Koeriersklus: haal een pakketje op in ${this.areaName(at.q.x, at.q.z)}`);
    this.sound.ding();
  }
  failMission(msg) { this.loot?.clearMission(); this.mission = null; this.friesBoost = false; this.api.toast(msg); }
  updateRace(dt, player, d) {
    const m = this.mission;
    if (m.count > 0) {
      const before = Math.ceil(m.count);
      m.count -= dt;
      player.speed = 0;
      if (Math.ceil(m.count) !== before) { if (m.count > 0) { this.api.toast(String(Math.ceil(m.count))); this.sound.ding(); } else { this.api.toast('GO!'); this.sound.horn(); } }
      m.text = m.title || 'Bruggenrace'; m.info = 'start over ' + Math.max(0, Math.ceil(m.count));
      return;
    }
    m.t += dt;
    const cp = m.cps[m.k];
    m.text = `${m.k + 1}/${m.cps.length}: ${cp[2]}`;
    m.info = `${Math.floor(m.t / 60)}:${(m.t % 60).toFixed(1).padStart(4, '0')}`;
    if (d < (m.r || 22)) {
      m.k++;
      this.sound.ding();
      if (m.k >= m.cps.length) {
        const rec = this.best(m.key || 'race', m.t);
        const prize = (m.prize || 100) + (rec ? 150 : 0);
        this.money += prize; this.saveMoney();
        this.api.toast(`Finish in ${Math.floor(m.t / 60)}:${(m.t % 60).toFixed(1).padStart(4, '0')}${rec ? ' — nieuw record!' : ''}  + € ${prize}`);
        this.mission = null;
        return;
      }
      m.x = m.cps[m.k][0]; m.z = m.cps[m.k][1];
    }
  }
  // someone on the pavement who waves you down
  pickFare(player) {
    const m = this.mission;
    let p = null;
    const cand = this.peds.filter(q => q.type === 'walk' && q.state === 'walk' && !q.fare && Math.hypot(q.pos.x - player.pos.x, q.pos.z - player.pos.z) > 60 && Math.hypot(q.pos.x - player.pos.x, q.pos.z - player.pos.z) < 400);
    if (cand.length) p = pick(cand);
    if (!p) p = this.spawnPed(player.pos.x, player.pos.z);
    if (!p) { m.who = null; m.stage = 'find'; m.retry = 2; return; }   // nobody around yet: look again shortly
    p.fare = true; p.speed = 0; m.who = p; m.stage = 'find';
    p.mesh.userData.arms[1].rotation.x = -2.8;   // arm up: taxi!
    m.x = p.pos.x; m.z = p.pos.z; m.t = 0;
    this.api.toast(m.fares ? 'Volgende klant zwaait verderop' : 'Taxi! Iemand zwaait naar je, rij erheen');
  }
  updateTaxi(dt, player, d) {
    const m = this.mission;
    m.t += dt;
    if (this.api.mode() !== 'car') { this.failMission(`Uit de taxi gestapt. Dienst voorbij: ${m.fares} ritten, € ${m.earned}`); return; }
    if (m.stage === 'find') {
      const p = m.who;
      if (!p) { m.text = 'Taxi: rij rond, er zwaait vast zo iemand'; m.info = `${m.fares} ritten · € ${m.earned}`; m.retry -= dt; if (m.retry < 0) this.pickFare(player); return; }
      if (!this.peds.includes(p)) { this.pickFare(player); return; }
      m.x = p.pos.x; m.z = p.pos.z;
      m.text = 'Taxi: haal je klant op'; m.info = `${m.fares} ritten · € ${m.earned}`;
      if (d < 7 && Math.abs(player.speed) < 3) {
        this.scene.remove(p.mesh); this.peds.splice(this.peds.indexOf(p), 1);
        let dest = null;
        for (let k = 0; k < 40 && !dest; k++) {
          const a = pick(this.api.areas()), ring = a.r[0]; if (!ring) continue;
          const cx = ring.reduce((t, q) => t + q[0], 0) / ring.length, cz = ring.reduce((t, q) => t + q[1], 0) / ring.length;
          const dd = Math.hypot(cx - player.pos.x, cz - player.pos.z);
          if (dd > 600 && dd < 2200) dest = { x: cx, z: cz, n: a.n, dd };
        }
        if (!dest) { this.pickFare(player); return; }
        Object.assign(m, { stage: 'ride', x: dest.x, z: dest.z, name: dest.n, dd: dest.dd, limit: Math.round(dest.dd / 12 + 30), t: 0, snapped: false });
        this.sound.ding();
        this.api.toast(pick(['"Naar ', '"Breng me even naar ', '"Snel, naar ', '"Graag naar ']) + dest.n + pick(['", zegt de klant', '. En niet via de Waalbrug!"', ', ik heb haast!"', ', alstublieft."']));
      }
    } else {
      const left = m.limit - m.t;
      m.text = `Taxi naar ${m.name}`;
      m.info = left > 0 ? `nog ${Math.ceil(left)} s voor fooi · € ${m.earned}` : `geen fooi meer · € ${m.earned}`;
      if (d < 150 && !m.snapped) { const r = this.world.roadNear(m.x, m.z, 150); if (r) { m.x = r.x; m.z = r.z; m.snapped = true; } }
      if (d < 12 && Math.abs(player.speed) < 3) {
        const fare = Math.round(8 + m.dd / 60), tip = left > 0 ? Math.round(fare * 0.5 * (this.api.tipFactor?.(m.x, m.z) ?? 1)) : 0;
        m.fares++; m.earned += fare + tip;
        this.money += fare + tip; this.saveMoney();
        this.sound.ding(); setTimeout(() => this.sound.ding(), 180);
        this.api.toast(`Ritprijs € ${fare}${tip ? ` + € ${tip} fooi` : ''}. ` + pick(['Dank je wel!', 'Hou het wisselgeld maar', 'Wat een rit!', 'Mijn maag…']));
        this.pickFare(player);
      }
    }
  }
  updateHeli(dt, player, d) {
    const m = this.mission;
    m.t += dt;
    const left = m.limit - m.t;
    m.text = m.stage === 'pickup' ? `Traumaheli: land bij het ongeluk in ${m.name}` : 'Breng de patiënt naar het Radboudumc';
    m.info = `nog ${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`;
    if (left <= 0) { this.failMission('Te laat… de ambulance was er eerder'); return; }
    if (m.stage === 'pickup' && d < 150 && !m.snapped) {
      const r = this.world.roadNear(m.x, m.z, 150);
      if (r) { m.x = r.x; m.z = r.z; m.snapped = true; }
    }
    const landed = player.grounded && Math.abs(player.speed) < 4;
    if (m.stage === 'pickup' && d < 30 && landed) {
      const pad = this.api.helipad();
      m.stage = 'return'; m.x = pad.x; m.z = pad.z;
      this.sound.ding(); this.sound.scream?.();
      this.api.toast('Patiënt aan boord! Snel terug naar het dak van het Radboud');
    } else if (m.stage === 'return' && d < 18 && landed && player.pos.y > (this.api.helipad().y ?? 0) - 1.5) {
      const rec = this.best('heli', m.t);
      const prize = 200 + Math.round(left / 2) + (rec ? 100 : 0);
      this.money += prize; this.saveMoney();
      this.api.toast(`Patiënt afgeleverd in ${Math.floor(m.t / 60)}:${String(Math.floor(m.t % 60)).padStart(2, '0')}${rec ? ' — record!' : ''}  + € ${prize}. Held!`);
      this.sound.ding(); setTimeout(() => this.sound.ding(), 200);
      this.mission = null;
    }
  }
  updateKroeg(dt, player, d) {
    const m = this.mission;
    m.t += dt;
    const left = m.limit - m.t;
    m.text = `${m.title || 'Kroegentocht'} ${m.k + 1}/${m.cps.length}: ${m.cps[m.k][2]}`;
    m.info = `nog ${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`;
    if (left <= 0) { this.failMission(pick(['Sluitingstijd! De barman zet de stoelen op tafel', 'Te laat, de kroeg is dicht. Friet dan maar?'])); return; }
    if (d < 9 && Math.abs(player.speed) < 6) {
      m.k++;
      this.tipsy = Math.min(5, (this.tipsy || 0) + 1);
      this.sound.ding(); setTimeout(() => this.sound.ding(), 180);
      if (m.k >= m.cps.length) {
        const rec = this.best(m.key || 'kroeg', m.t);
        const prize = (m.key === 'klassiek' ? 250 : 40 * m.cps.length) + (rec ? 100 : 0);
        this.money += prize; this.saveMoney();
        this.api.toast(`${m.title || 'Kroegentocht'} voltooid in ${Math.floor(m.t / 60)}:${String(Math.floor(m.t % 60)).padStart(2, '0')}${rec ? ' — record!' : ''}  + € ${prize}. Hik!`);
        this.mission = null;
        return;
      }
      this.api.toast(pick(['Proost!', 'Gezondheid!', 'Eentje dan. Nog eentje.', 'Een Vierdaagse-biertje!', 'Op Nijmegen!', 'Nog een rondje!']) + `  Volgende: ${m.cps[m.k][2]}`);
      m.x = m.cps[m.k][0]; m.z = m.cps[m.k][1];
    }
  }
  updateFriesChallenge(dt, player) {
    const m = this.mission;
    m.t -= dt;
    const got = this.fries - m.start;
    // point at the nearest person holding fries
    let best = null, bd = Infinity;
    for (const p of this.peds) if (p.fries && p.state !== 'down') { const dd = Math.hypot(p.pos.x - player.pos.x, p.pos.z - player.pos.z); if (dd < bd) { bd = dd; best = p; } }
    if (best) { m.x = best.pos.x; m.z = best.pos.z; }
    m.text = `Frietroof: ${got} van ${m.goal}`;
    m.info = `nog ${Math.max(0, Math.ceil(m.t))} s`;
    if (got >= m.goal) {
      const time = 120 - m.t, rec = this.best('fries', time);
      const prize = 150 + (rec ? 100 : 0);
      this.money += prize; this.saveMoney();
      this.friesBoost = false; this.mission = null;
      this.api.toast(`Frietkoning! ${m.goal} zakken in ${Math.round(time)} s${rec ? ' — nieuw record!' : ''}  + € ${prize}`);
      this.sound.ding(); this.sound.gull();
    } else if (m.t <= 0) this.failMission(`Tijd op: ${got} van ${m.goal} zakken. De meeuwen lachen je uit.`);
  }
  updateMission(dt, player) {
    const m = this.mission;
    this.beacon.visible = this.ring.visible = !!m;
    if (!m) return;
    const d = Math.hypot(player.pos.x - m.x, player.pos.z - m.z);
    const gy = this.world.terrain.heightAt(m.x, m.z);
    this.beacon.position.set(m.x, gy + 60, m.z);
    this.ring.position.set(m.x, gy + 1 + Math.sin(performance.now() / 300) * 0.4, m.z);
    if (m.type === 'race') return this.updateRace(dt, player, d);
    if (m.type === 'kroeg') return this.updateKroeg(dt, player, d);
    if (m.type === 'heli') return this.updateHeli(dt, player, d);
    if (m.type === 'taxi') return this.updateTaxi(dt, player, d);
    if (m.type === 'fries') { this.beacon.visible = false; return this.updateFriesChallenge(dt, player); }
    if (m.type === 'quest') return this.quests?.update(dt, player, d);
    if (m.type === 'extra') return m.tick(dt, player, d);
    if (m.type === 'bende') return this.gangs?.updateMission(dt, player, d);
    if (this.loot?.updateMission(dt, player, d)) return;
    m.text = m.stage === 'pickup' ? 'Haal het pakketje op' : `Bezorg in ${m.name}`;
    m.info = m.stage === 'deliver' ? `nog ${Math.floor(m.t / 60)}:${String(Math.floor(m.t % 60)).padStart(2, '0')} · € ${m.reward}` : '';
    if (m.stage === 'deliver') {
      m.t -= dt;
      if (m.t <= 0) { this.failMission('Te laat! De klant heeft afgezegd'); return; }
    }
    if (d < 9) {
      if (m.stage === 'pickup') {
        // a destination 1 to 3 km away, in a named neighbourhood
        let dest = null;
        for (let k = 0; k < 30 && !dest; k++) {
          const a = pick(this.api.areas());
          const ring = a.r[0]; if (!ring) continue;
          const cx = ring.reduce((s, p) => s + p[0], 0) / ring.length, cz = ring.reduce((s, p) => s + p[1], 0) / ring.length;
          const dd = Math.hypot(cx - m.x, cz - m.z);
          if (dd > 1000 && dd < 3000) dest = { x: cx, z: cz, n: a.n, dd };
        }
        if (!dest) dest = { x: clamp(m.x + 1500, 100, SIZE - 100), z: m.z, n: this.areaName(m.x + 1500, m.z), dd: 1500 };
        this.mission = { type: 'courier', stage: 'deliver', x: dest.x, z: dest.z, t: Math.round(dest.dd / 11 + 35), total: 0, name: dest.n, reward: Math.round(dest.dd / 8 / 5) * 5 + 50 };
        this.mission.total = this.mission.t;
        this.api.toast(`Pakketje opgehaald! Bezorg het in ${dest.n}`);
        this.sound.ding();
      } else if (m.stage === 'deliver' && d < 14) {
        const bonus = Math.round(m.t / m.total * m.reward * 0.5 / 5) * 5;
        this.money += m.reward + bonus; this.saveMoney();
        this.api.toast(`Bezorgd! + € ${m.reward}${bonus ? ` en € ${bonus} fooi` : ''}`);
        this.sound.ding(); setTimeout(() => this.sound.ding(), 250);
        this.mission = null;
      }
    } else if (m.stage === 'deliver' && d < 150 && !m.snapped) {
      // move the drop-off onto the nearest street once the area is loaded
      const r = this.world.roadNear(m.x, m.z, 150);
      if (r) { m.x = r.x; m.z = r.z; m.snapped = true; }
    }
  }
  saveMoney() { try { localStorage.setItem('nijmegen3d.money', String(this.money)); } catch {} }

  // ---------------------------------------------------------- entering cars
  nearestTraffic(x, z, maxD) {
    let best = null, bd = maxD;
    for (const c of this.cars) { const d = Math.hypot(c.pos.x - x, c.pos.z - z); if (d < bd) { bd = d; best = c; } }
    return best;
  }
  // a cyclist close by, whose bike the player can take
  nearestCyclist(x, z, maxD) {
    let best = null, bd = maxD;
    for (const p of this.peds) { if (p.type !== 'bike' || p.state === 'down') continue; const d = Math.hypot(p.pos.x - x, p.pos.z - z); if (d < bd) { bd = d; best = p; } }
    return best;
  }
  // the cyclist is left standing on the path, and chases you
  takeBike(p) {
    this.scene.remove(p.mesh);
    this.peds.splice(this.peds.indexOf(p), 1);
    const w = this.spawnPed(p.pos.x, p.pos.z);
    if (w) { w.pos.copy(p.pos); w.state = 'flee'; w.chase = true; w.t = 6; }
    this.addHeat(0.5);
  }
  // a bicycle rack (from OpenStreetMap) within reach
  bikeRackNear(x, z, maxD) {
    const W = this.world, T = 1000, NT = 17;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const list = W.propsByTile?.get((Math.floor(z / T) + b) * NT + Math.floor(x / T) + a);
      if (!list) continue;
      for (const s of list) if (s[0] === 4 && Math.hypot(s[1] - x, s[2] - z) < maxD) return s;
    }
    return null;
  }
  // a driver gets out of a car that the player takes, and is not pleased
  ejectDriver(c) {
    const p = this.spawnPed(c.pos.x, c.pos.z);
    if (!p) return;
    p.pos.set(c.pos.x + Math.cos(c.heading) * 2, c.pos.y, c.pos.z - Math.sin(c.heading) * 2);
    p.state = 'flee'; p.t = 5;
  }

  // as a gull: swoop past someone holding fries to steal them
  stealFries(bird) {
    for (const p of this.peds) {
      if (!p.fries || p.state === 'down') continue;
      const d = Math.hypot(p.pos.x - bird.pos.x, p.pos.y + 1.2 - bird.pos.y, p.pos.z - bird.pos.z);
      if (d > 3.2) continue;
      p.fries.parent.remove(p.fries); p.fries = null;
      p.state = 'flee'; p.chase = true; p.t = 6;
      this.fries++;
      this.money += 5; this.saveMoney();
      this.sound.gull(); this.sound.scream?.();
      this.api.toast(pick(['MIJN FRIET!!', 'Hé! Rotmeeuw!', 'Die was met mayo!', 'Kom terug met mijn friet!', 'Mien friet! Rotbeest!']) + `  (+€ 5, ${this.fries} gejat)`);
      // every stolen portion makes the gull a bit rounder and slower
      const fat = 1 + Math.min(0.7, this.fries * 0.05);
      bird.mesh.scale.setScalar(1.5 * fat);
      bird.o.cruise = Math.max(8, 13 - this.fries * 0.3);
      if (this.fries === 5) setTimeout(() => this.api.toast('Je meeuw wordt wel erg rond…'), 2500);
      break;
    }
  }
  updateDuck(dt, player, playerMode) {
    this.duckT += dt; this.kwakT -= dt;
    const d = this.duck, h = this.duckHome;
    d.position.set(h.x + Math.sin(this.duckT * 0.05) * 30, h.y - 1 + Math.sin(this.duckT * 1.3) * 0.4, h.z + Math.cos(this.duckT * 0.05) * 12);
    d.rotation.set(Math.sin(this.duckT * 0.9) * 0.05, this.duckT * 0.08 + (d.userData.spin || 0), Math.sin(this.duckT * 1.1) * 0.06);
    if (d.userData.spin) d.userData.spin *= 0.98;
    const dx = player.pos.x - d.position.x, dz = player.pos.z - d.position.z, dist = Math.hypot(dx, dz);
    if (dist < 13 && Math.abs(player.pos.y - d.position.y) < 14 && (playerMode === 'boat' || playerMode === 'bird' || playerMode === 'plane')) {
      if (playerMode === 'boat') { player.pos.x += dx / dist * (13 - dist); player.pos.z += dz / dist * (13 - dist); player.speed *= -0.4; }
      if (this.kwakT < 0) { this.kwakT = 1.5; this.sound.kwak?.(); d.userData.spin = (d.userData.spin || 0) + 1.5; this.api.toast(pick(['KWAK!', 'KWAAAK!', 'Kwak kwak!'])); }
    }
  }
  updateGulls(dt) {
    this.gullT += dt;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3();
    let k = 0;
    this.flocks.forEach((f, fi) => {
      for (let i = 0; i < 10; i++) {
        const a = this.gullT * (0.25 + i * 0.02) + i * 0.63 + fi, r = 18 + (i % 5) * 7;
        p.set(f.x + Math.cos(a) * r, f.y + Math.sin(a * 2 + i) * 3 + i * 0.6, f.z + Math.sin(a) * r);
        e.set(0, -a, Math.sin(this.gullT * 9 + i) * 0.4 + 0.35); q.setFromEuler(e);
        const flap = 0.6 + 0.4 * Math.abs(Math.sin(this.gullT * 7 + i * 1.7));
        s.set(1.1, flap * 1.1, 1.1);
        m.compose(p, q, s); this.gulls.setMatrixAt(k++, m);
      }
    });
    this.gulls.instanceMatrix.needsUpdate = true;
  }

  busStops() {
    if (this.busStopCache) return this.busStopCache;
    const list = [];
    for (const props of this.world.propsByTile?.values() || []) for (const s of props) {
      if (s[0] !== 3) continue;
      list.push({ id: list.length, x: s[1], z: s[2], n: `Bushalte ${this.areaName(s[1], s[2])}` });
    }
    return this.busStopCache = list;
  }
  nearestBusStop(x, z, maxD) {
    let best = null, bd = maxD;
    for (const st of this.busStops()) {
      const d = Math.hypot(st.x - x, st.z - z);
      if (d < bd) { bd = d; best = st; }
    }
    return best;
  }
  roadProjection(x, z, kinds, maxD = 60) {
    let best = null, bd = maxD;
    for (const r of this.roads) {
      if (!kinds.includes(r.kind)) continue;
      const p = r.pts;
      for (let k = 0; k + 5 < p.length; k += 3) {
        const dx = p[k + 3] - p[k], dz = p[k + 5] - p[k + 2], l2 = dx * dx + dz * dz || 1;
        const f = clamp(((x - p[k]) * dx + (z - p[k + 2]) * dz) / l2, 0, 1);
        const qx = p[k] + dx * f, qz = p[k + 2] + dz * f, d = Math.hypot(x - qx, z - qz);
        if (d < bd) { bd = d; best = { r, s: r.cum[k / 3] + Math.sqrt(l2) * f, d, x: qx, z: qz }; }
      }
    }
    return best;
  }
  safeTransitPoint(x, z, yMax, heading, refY = null) {
    const y = this.world.surfaceAt(x, z, yMax);
    if (refY !== null && Math.abs(y - refY) > 4) return null;
    const water = this.world.terrain.waterAt(x, z);
    if (water > 0 && y < water + 0.2) return null;
    for (const b of this.world.buildingsNear(x, z, tmp)) {
      if (b.top > y + 0.4 && b.ground < y + 1.8 && pointInBuilding(b, x, z)) return null;
    }
    return { x, z, y, heading };
  }
  transitExitPoint(tr) {
    const stop = tr?.stop;
    if (!stop || tr.stopT <= 0 || Math.abs(tr.speed) > 0.5) return null;
    const train = this.trains.includes(tr), cars = train ? tr.cars : [tr.mesh];
    if (tr.exitCache?.stop === stop) return tr.exitCache.point;
    let best = null, bd = Infinity;
    const consider = (point, sx, sz) => {
      if (!point) return;
      const d = Math.hypot(point.x - sx, point.z - sz);
      if (d < bd) { bd = d; best = point; }
    };
    let nearest = Infinity;
    for (const m of cars) nearest = Math.min(nearest, Math.hypot(m.position.x - stop.x, m.position.z - stop.z));
    if (nearest < (train ? 35 : 18) && (!train || !this.roadProjection(stop.x, stop.z, [7], 2.2))) {
      const yMax = stop.y !== undefined && stop.y !== null ? stop.y + 1.5 : this.world.terrain.heightAt(stop.x, stop.z) + 2.5;
      consider(this.safeTransitPoint(stop.x, stop.z, yMax, tr.heading), stop.x, stop.z);
    }
    for (const m of cars) {
      const h = m.rotation.y, rx = Math.cos(h), rz = -Math.sin(h);
      const side = Math.sign((stop.x - m.position.x) * rx + (stop.z - m.position.z) * rz) || 1;
      for (const off of train ? [2.6, 4.2, 6] : [2.8, 4.2]) {
        const x = m.position.x + rx * off * side, z = m.position.z + rz * off * side;
        if (train && this.roadProjection(x, z, [7], 1.8)) continue;
        consider(this.safeTransitPoint(x, z, m.position.y + 2.5, h, m.position.y), stop.x, stop.z);
      }
    }
    tr.exitCache = { stop, point: best ? { ...best, stop } : null };
    return tr.exitCache.point;
  }
  trainNear(x, z, maxD) {
    for (const tr of this.trains || []) {
      if (!tr.stop || tr.stopT <= 0 || Math.abs(tr.speed) > 0.5 || Math.hypot(x - tr.stop.x, z - tr.stop.z) > maxD + 24) continue;
      if (!this.transitExitPoint(tr)) continue;
      for (const m of tr.cars) {
        const fx = Math.sin(m.rotation.y), fz = Math.cos(m.rotation.y), dx = x - m.position.x, dz = z - m.position.z;
        if (Math.abs(dx * fx + dz * fz) < 30 && Math.abs(dx * fz - dz * fx) < 45) return tr;
      }
    }
    return null;
  }
  busNear(x, z, maxD) {
    for (const bus of this.buses || []) {
      if (!bus.stop || bus.stopT <= 0 || Math.abs(bus.speed) > 0.5) continue;
      if (Math.hypot(x - bus.stop.x, z - bus.stop.z) < maxD + 3 && Math.hypot(bus.pos.x - bus.stop.x, bus.pos.z - bus.stop.z) < 25 && this.transitExitPoint(bus)) return bus;
    }
    return null;
  }
  transitNear(x, z, maxD = 6) {
    const train = this.trainNear(x, z, maxD);
    if (train) return { kind: 'train', vehicle: train, stop: train.stop };
    const bus = this.busNear(x, z, maxD);
    return bus ? { kind: 'bus', vehicle: bus, stop: bus.stop } : null;
  }
  transitDots(x, z, r) {
    const list = [];
    for (const st of this.api.stations?.() || []) if (Math.hypot(st.x - x, st.z - z) < r) list.push({ x: st.x, z: st.z, kind: 'train', n: st.n });
    for (const st of this.busStops()) {
      if (list.length >= 14) break;
      if (Math.hypot(st.x - x, st.z - z) < Math.min(r, 350)) list.push({ x: st.x, z: st.z, kind: 'bus', n: st.n });
    }
    return list;
  }
  busStopAhead(bus) {
    const hx = Math.sin(bus.heading), hz = Math.cos(bus.heading);
    let best = null;
    for (const st of this.busStops()) {
      if (st.id === bus.leaving) continue;
      const dx = st.x - bus.pos.x, dz = st.z - bus.pos.z, d = Math.hypot(dx, dz);
      if (d > 220) continue;
      const along = dx * hx + dz * hz, side = Math.abs(dx * hz - dz * hx);
      if (along < -3 || side > 16) continue;
      if (!best || along < best.d) best = { ...st, d: Math.max(0, along) };
    }
    return best;
  }
  spawnBus(px, pz, playerMode) {
    const waiting = playerMode === 'foot' ? this.nearestBusStop(px, pz, 140) : null;
    let at = null, dir = Math.random() < 0.5 ? 1 : -1;
    if (waiting) {
      const pr = this.roadProjection(waiting.x, waiting.z, [0, 1, 2, 3], 45);
      if (pr) {
        const options = [
          { dir: 1, s: pr.s - rnd(70, 160) },
          { dir: -1, s: pr.s + rnd(70, 160) },
        ].filter(o => o.s >= 0 && o.s <= pr.r.len);
        if (options.length) {
          const o = pick(options); dir = o.dir;
          at = { r: pr.r, s: o.s, q: this.sample(pr.r, o.s, {}) };
        }
      }
    }
    if (!at) {
      at = this.randomRoadPoint(px, pz, 120, 700, [0, 1, 2, 3]);
      if (!at) return null;
      dir = Math.random() < 0.5 ? 1 : -1;
    }
    const mesh = busMesh();
    const bus = { r: at.r, s: at.s, dir, speed: 0, mesh, pos: new THREE.Vector3(at.q.x, at.q.y, at.q.z), heading: Math.atan2(at.q.dx * dir, at.q.dz * dir), stopT: 0, stop: null, leaving: null, hit: 0 };
    mesh.position.copy(bus.pos); mesh.rotation.y = bus.heading;
    this.scene.add(mesh); this.buses.push(bus);
    return bus;
  }
  updateBuses(dt, player, playerMode) {
    const px = player.pos.x, pz = player.pos.z;
    const waiting = playerMode === 'foot' ? this.nearestBusStop(px, pz, 140) : null;
    const nearBus = this.buses.some(bus => Math.hypot(bus.pos.x - px, bus.pos.z - pz) < 500);
    if ((this.buses.length < this.maxBuses || (waiting && !nearBus && this.buses.length < this.maxBuses + 1)) && this.roads.some(r => r.kind >= 0 && r.kind <= 3)) this.spawnBus(px, pz, playerMode);
    for (const bus of [...this.buses]) {
      if (this.ride !== bus && Math.hypot(bus.pos.x - px, bus.pos.z - pz) > 1100) {
        this.scene.remove(bus.mesh); bus.mesh.traverse(o => o.geometry?.dispose()); bus.mesh.userData.logoMaterial?.map?.dispose(); bus.mesh.userData.logoMaterial?.dispose(); this.buses.splice(this.buses.indexOf(bus), 1); continue;
      }
      if (bus.hit > 0) bus.hit -= dt;
      let want = Math.min(13, [27, 15, 12, 8][bus.r.kind] ?? 10);
      if (bus.stopT > 0) {
        bus.stopT -= dt; want = 0;
        if (bus.stopT <= 0) {
          bus.leaving = bus.stop?.id ?? null; bus.stop = null;
          if (this.ride === bus) this.api.toast('De bus vertrekt. Volgende halte…');
        }
      } else {
        const st = this.busStopAhead(bus);
        if (st) {
          want = Math.min(want, Math.sqrt(2 * 1.8 * Math.max(0, st.d - 3)) + 0.4);
          if (st.d < 7 && bus.speed < 2.5) {
            bus.stopT = this.ride === bus ? 14 : 9; bus.stop = st; bus.speed = 0; want = 0;
            if (this.ride === bus) { this.api.toast(`${st.n}. ${this.api.touch ? 'In/Uit' : 'F'}: uitstappen`); this.sound.ding(); }
          }
        }
      }
      const fx = Math.sin(bus.heading), fz = Math.cos(bus.heading);
      for (const other of this.cars) {
        const dx = other.pos.x - bus.pos.x, dz = other.pos.z - bus.pos.z;
        const ahead = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx);
        if (ahead > 0 && ahead < 16 && side < 2.8) want = Math.min(want, Math.max(0, ahead - 6));
      }
      if (bus.hit > 0) want = 0;
      bus.speed += clamp(want - bus.speed, -5 * dt, 2.2 * dt);
      bus.s += bus.dir * bus.speed * dt;
      if (bus.s > bus.r.len || bus.s < 0) this.next(bus, [0, 1, 2, 3]);
      const q = this.sample(bus.r, bus.s, tmpS), hx = q.dx * bus.dir, hz = q.dz * bus.dir;
      const lane = bus.r.width >= 5 ? Math.min(bus.r.width / 4, 1.9) : 0;
      bus.pos.set(q.x - hz * lane, q.y + 0.05, q.z + hx * lane);
      const h = Math.atan2(hx, hz), dh = Math.atan2(Math.sin(h - bus.heading), Math.cos(h - bus.heading));
      bus.heading += dh * Math.min(1, dt * 7);
      bus.mesh.position.copy(bus.pos); bus.mesh.rotation.set(0, bus.heading, 0);
      if ((playerMode === 'foot' || playerMode === 'bike') && this.ride !== bus && bus.speed > 3) {
        const dx = px - bus.pos.x, dz = pz - bus.pos.z, d = Math.hypot(dx, dz);
        if (d < 2.8 && Math.abs(player.pos.y - bus.pos.y) < 3) {
          player.pos.x += dx / (d || 1) * 2; player.pos.z += dz / (d || 1) * 2;
          if (player.vy !== undefined) player.vy = 5;
          player.crash?.('De bus had voorrang…');
          bus.speed *= 0.4; this.sound.crash(0.7);
        }
      }
    }
  }

  // ---------------------------------------------------------- trains on the real railway
  spawnTrain(px, pz) {
    let at = this.randomRoadPoint(px, pz, 350, 1000, [7]);
    if (!at && this.waitingAt) {
      const pr = this.roadProjection(this.waitingAt.x, this.waitingAt.z, [7], 80);
      if (pr) {
        const sign = pr.s > pr.r.len / 2 ? -1 : 1, s = clamp(pr.s + sign * rnd(350, 600), 0, pr.r.len);
        at = { r: pr.r, s, q: this.sample(pr.r, s, {}) };
      }
    }
    if (!at) return null;
    const n = 3 + (Math.random() < 0.4 ? 1 : 0);
    const cars = [];
    for (let k = 0; k < n; k++) {
      const m = new THREE.Mesh(trainCar(k === 0 || k === n - 1), vcMat);
      if (k === n - 1) m.userData.flip = true;
      this.scene.add(m); cars.push(m);
    }
    const tr = { r: at.r, s: at.s, dir: Math.random() < 0.5 ? 1 : -1, speed: 0, target: rnd(24, 33), cars, trail: [], hornT: 0, stopT: 0, pos: new THREE.Vector3(), heading: 0 };
    // waiting on a platform? send this one towards you
    if (this.waitingAt) {
      const q = this.sample(at.r, at.s, {});
      const toward = (this.waitingAt.x - q.x) * q.dx + (this.waitingAt.z - q.z) * q.dz;
      tr.dir = toward > 0 ? 1 : -1;
    }
    // run it a little so the carriages have a trail to follow
    for (let k = 0; k < 130; k++) this.moveTrain(tr, 1);
    this.trains.push(tr);
    return tr;
  }
  moveTrain(tr, dist) {
    tr.s += tr.dir * dist;
    if (tr.s > tr.r.len || tr.s < 0) this.next(tr, [7]);
    const q = this.sample(tr.r, tr.s, tmpS);
    const hx = q.dx * tr.dir, hz = q.dz * tr.dir;
    const off = tr.r.width >= 7 ? 1.75 : 0;          // keep right on double track
    const y = (tr.r.bridge ? q.y : Math.max(q.y, this.world.terrain.heightAt(q.x, q.z))) + 0.45;
    const x = q.x - hz * off, z = q.z + hx * off;
    const last = tr.trail[tr.trail.length - 1];
    if (!last || Math.hypot(x - last[0], z - last[2]) > 1) { tr.trail.push([x, y, z]); if (tr.trail.length > 140) tr.trail.shift(); }
    if (tr.pos.lengthSq()) { const mx = x - tr.pos.x, mz = z - tr.pos.z; if (mx * mx + mz * mz > 1e-4) tr.heading = Math.atan2(mx, mz); }
    tr.pos.set(x, y, z);
  }
  // the nearest station ahead of the train, along its direction of travel, within 450 m
  stationAhead(tr) {
    const list = this.api.stations?.() || [];
    if (!list.length) return null;
    const hx = Math.sin(tr.heading), hz = Math.cos(tr.heading);
    let best = null;
    for (const st of list) {
      if (st.n === tr.leaving) continue;
      const dx = st.x - tr.pos.x, dz = st.z - tr.pos.z, d = Math.hypot(dx, dz);
      if (d > 450) continue;
      const along = dx * hx + dz * hz, side = Math.abs(dx * hz - dz * hx);
      if (along < -2 || side > 60) continue;
      if (!best || along < best.d) best = { n: st.n, x: st.x, z: st.z, y: st.y, d: Math.max(0, along) };
    }
    if (!best) tr.leaving = tr.leaving && list.some(st => st.n === tr.leaving && Math.hypot(st.x - tr.pos.x, st.z - tr.pos.z) < 300) ? tr.leaving : null;
    return best;
  }
  updateTrains(dt, player, playerMode) {
    const px = player.pos.x, pz = player.pos.z;
    // someone on foot near a station gets a train soon
    const st = playerMode === 'foot' ? (this.api.stations?.() || []).find(q => Math.hypot(q.x - px, q.z - pz) < 160) : null;
    this.waitingAt = st || null;
    const nearTrain = this.trains.some(tr => Math.hypot(tr.pos.x - px, tr.pos.z - pz) < 900);
    if ((this.trains.length < this.maxTrains || (st && !nearTrain && this.trains.length < this.maxTrains + 1)) && this.roads.some(r => r.kind === 7)) this.spawnTrain(px, pz);
    for (const tr of [...this.trains]) {
      if (this.ride !== tr && Math.hypot(tr.pos.x - px, tr.pos.z - pz) > 1600) { tr.cars.forEach(m => { this.scene.remove(m); m.geometry.dispose(); }); this.trains.splice(this.trains.indexOf(tr), 1); continue; }
      // stop at stations: brake towards the platform, wait, then pull away
      let want = tr.target;
      if (tr.stopT > 0) {
        tr.stopT -= dt; want = 0;
        if (tr.stopT <= 0) { tr.leaving = tr.atStation; tr.atStation = null; tr.stop = null; if (this.ride === tr) this.api.toast('De trein vertrekt. Volgende station…'); this.sound.trainHorn?.(0.4); }
      } else {
        const st = this.stationAhead(tr);
        if (st) {
          want = Math.min(want, Math.sqrt(2 * 1.1 * Math.max(0, st.d - 4)) + 0.5);
          if (st.d < 9 && tr.speed < 3) {
            tr.stopT = this.ride === tr ? 18 : 14; tr.atStation = st.n; tr.stop = st; tr.speed = 0;
            if (this.ride === tr) { this.api.toast(`Station ${st.n}. ${this.api.touch ? 'In/Uit' : 'F'}: uitstappen`); this.sound.ding(); }
          }
        }
      }
      tr.speed += Math.max(-4 * dt, Math.min(1.2 * dt, want - tr.speed));
      this.moveTrain(tr, tr.speed * dt);
      // place the carriages along the trail behind the front
      let need = 0, k = tr.trail.length - 1, acc = 0;
      tr.cars.forEach((m, i) => {
        need = i * 25.6 + 12;
        while (k > 0 && acc + Math.hypot(tr.trail[k][0] - tr.trail[k - 1][0], tr.trail[k][2] - tr.trail[k - 1][2]) < need) { acc += Math.hypot(tr.trail[k][0] - tr.trail[k - 1][0], tr.trail[k][2] - tr.trail[k - 1][2]); k--; }
        const a = tr.trail[Math.max(0, k)], b = tr.trail[Math.min(tr.trail.length - 1, k + 12)] || a;
        m.position.set(a[0], a[1], a[2]);
        m.rotation.y = Math.atan2(b[0] - a[0], b[2] - a[2]) + (m.userData.flip ? Math.PI : 0);
      });
      // horn when it comes near you
      const d = Math.hypot(tr.pos.x - px, tr.pos.z - pz);
      tr.hornT -= dt;
      if (d < 120 && tr.hornT < 0) { tr.hornT = 9; this.sound.trainHorn?.(1 - d / 140); }
      // anything on the track gets hit
      if ((playerMode === 'car' || playerMode === 'foot' || playerMode === 'bike') && this.ride !== tr) {
        for (const m of tr.cars) {
          const dx = px - m.position.x, dz = pz - m.position.z;
          const fx = Math.sin(m.rotation.y), fz = Math.cos(m.rotation.y);
          const along = dx * fx + dz * fz, side = dx * fz - dz * fx;
          if (Math.abs(along) < 13 && Math.abs(side) < 2.2 && Math.abs(player.pos.y - m.position.y) < 4) {
            const push = Math.sign(side || 1);
            player.pos.x += fz * push * 6; player.pos.z -= fx * push * 6;
            if (player.vy !== undefined) player.vy = 9;
            player.speed = 0;
            this.sound.crash(1.2); this.sound.trainHorn?.(1);
            this.api.toast(pick(['Aangereden door de Sprinter!', 'Pas op voor de trein!', 'De Sprinter wint altijd']));
            tr.speed *= 0.5;
            break;
          }
        }
      }
    }
  }

  reset() {
    this.loot?.clearMission();
    for (const tr of this.trains || []) tr.cars.forEach(m => this.scene.remove(m));
    this.trains = [];
    for (const bus of this.buses || []) this.scene.remove(bus.mesh);
    this.buses = []; this.ride = null;
    for (const c of [...this.cars, ...this.police]) this.removeCar(c);
    this.officers.reset();
    for (const p of this.peds) this.scene.remove(p.mesh);
    this.peds = [];
    for (const c of [...this.parked]) this.removeParked(c);
    this.dealerCars.clear();
    this.heat = 0; this.stars = 0; this.mission = null;
    this.energyT = 0; this.tipsy = 0; this.nuilertT = rnd(20, 40);
  }

  // ---------------------------------------------------------- cars to find, steal or buy
  // parked cars along the kerb near the player, and cars on show in front of the dealers
  updateParked(dt, player) {
    this.parkT -= dt;
    if (this.parkT > 0) return;
    this.parkT = 1;
    const px = player.pos.x, pz = player.pos.z, W = this.world, tmpB = [];
    const free = (x, z) => !W.buildingsNear(x, z, tmpB).some(b => pointInBuilding(b, x, z)) && !this.parked.some(c => Math.hypot(c.pos.x - x, c.pos.z - z) < 5.5);
    const add = (x, z, heading, extra = {}) => {
      const color = extra.color || pick(CAR_COLORS);
      const mesh = new THREE.Mesh(trafficCarGeo(color), vcMat);
      const y = W.surfaceAt(x, z, 1e4);
      mesh.position.set(x, y, z); mesh.rotation.y = heading;
      this.scene.add(mesh);
      const c = { pos: new THREE.Vector3(x, y, z), heading, color, mesh, speed: 0, hit: 0, ...extra };
      this.parked.push(c);
      return c;
    };
    for (const c of [...this.parked]) {
      if (Math.hypot(c.pos.x - px, c.pos.z - pz) > (c.dealer ? 700 : 420)) this.removeParked(c);
    }
    let tries = 0;
    while (this.parked.filter(c => !c.dealer).length < this.maxParked && tries++ < 10) {
      const at = this.randomRoadPoint(px, pz, 30, 350, [2, 3]);
      if (!at || at.r.width < 4.4) continue;
      const side = Math.random() < 0.5 ? -1 : 1, off = at.r.width / 2 + 1.0;
      const x = at.q.x - at.q.dz * off * side, z = at.q.z + at.q.dx * off * side;
      if (!free(x, z)) continue;
      add(x, z, Math.atan2(at.q.dx, at.q.dz) + (side > 0 ? 0 : Math.PI));
    }
    // three cars on show in front of each dealer close by
    for (const list of W.shopsByTile.values()) for (const s of list) {
      if (s[6] !== 'car' || Math.hypot(s[0] - px, s[1] - pz) > 500 || !W.shopGeometry(s)) continue;
      const key = s[0] + ',' + s[1];
      if (this.dealerCars.get(key)?.some(c => this.parked.includes(c))) continue;
      const cars = [];
      for (const k of [-1, 0, 1]) {
        const x = s[0] + s[2] * 5 - s[3] * k * 3.2, z = s[1] + s[3] * 5 + s[2] * k * 3.2;
        if (!free(x, z)) continue;
        cars.push(add(x, z, Math.atan2(s[2], s[3]) + 0.5 * k, { dealer: s[7] || 'de dealer', price: 300 + Math.floor(hashN(x + z) * 5) * 100, color: pick(['#c8102e', '#1c1f24', '#e2e0da', '#2b4f8c', '#c9a227', '#3a3f46']) }));
      }
      this.dealerCars.set(key, cars);
    }
    // police cars parked outside the headquarters on the Stieltjesstraat
    if (Math.hypot(11212 - px, 10425 - pz) < 500 && !this.parked.some(c => c.police)) {
      const ux = (11191.2 - 11218.3) / 57.1, uz = (10446.3 - 10396.0) / 57.1;
      for (const k of [0, 1, 2]) {
        const x = 11218.3 + ux * (14 + k * 6) + 0.88 * 7, z = 10396.0 + uz * (14 + k * 6) + 0.47 * 7;
        if (!free(x, z)) continue;
        const c = add(x, z, Math.atan2(ux, uz), { police: true, color: '#f2f2f2' });
        this.scene.remove(c.mesh); c.mesh.geometry.dispose();
        c.mesh = new THREE.Mesh(trafficCarGeo('#f2f2f2', true), vcMat); c.mesh.position.copy(c.pos); c.mesh.rotation.y = c.heading; this.scene.add(c.mesh);
      }
    }
  }
  // garages (OpenStreetMap car_repair) where a quick respray loses the police
  garagesNear(x, z, r) {
    const out = [];
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      for (const s of this.world.shopsByTile.get((Math.floor(z / 1000) + b) * 17 + Math.floor(x / 1000) + a) || []) {
        if (s[6] !== 'car_repair' && s[6] !== 'car_wash') continue;
        const geometry = this.world.shopGeometry(s);
        if (!geometry) continue;
        if (r > 20) { if (Math.hypot(geometry.entryX - x, geometry.entryZ - z) < r) out.push(s); }
        else if (this.world.shopAccess(geometry, x, z, r)) out.push(s);
      }
    }
    return out;
  }
  updateSpray(dt, player, playerMode) {
    this.sprayT = (this.sprayT || 0) - dt;
    if (playerMode !== 'car' || this.sprayT > 0) return;
    const g = this.garagesNear(player.pos.x, player.pos.z, 12)[0];
    if (!g) return;
    if (this.stars === 0) { if (Math.abs(player.speed) < 2 && !this.sprayHint) { this.sprayHint = true; this.api.toast(`Spuiterij ${g[7] || ''}: kom terug als de politie je zoekt`); } return; }
    if (Math.abs(player.speed) > 4) return;
    this.sprayT = 8;
    if (this.money < 100) { this.api.toast('Overspuiten kost € 100. Eerst wat verdienen!'); return; }
    this.money -= 100; this.saveMoney();
    this.heat = 0; this.stars = 0;
    const color = pick(['#1d6f3a', '#c8102e', '#1d3f8c', '#e8c21a', '#f2f2ee', '#6b2d5c', '#d46a1e', '#111111']);
    this.api.repaint?.(color);
    this.sound.ding(); this.sound.siren?.(0, 999);
    this.api.toast(pick(['Overgespoten! De politie herkent je niet meer', 'Nieuw kleurtje, nieuwe ik. Sterren weg!', `${g[7] || 'De garage'}: "Wij hebben niks gezien." − € 100`]));
  }
  removeParked(c) {
    this.scene.remove(c.mesh); c.mesh.geometry.dispose();
    const i = this.parked.indexOf(c); if (i >= 0) this.parked.splice(i, 1);
  }
  nearestParked(x, z, maxD) {
    let best = null, bd = maxD;
    for (const c of this.parked) { const d = Math.hypot(c.pos.x - x, c.pos.z - z); if (d < bd) { bd = d; best = c; } }
    return best;
  }
  // take a parked car: bought from the dealer, or broken into
  takeParked(c, buy) {
    this.removeParked(c);
    if (buy) { this.money -= c.price; this.saveMoney(); this.sound.ding(); this.api.toast(`Gekocht bij ${c.dealer} voor € ${c.price}. Rij voorzichtig!`); }
    else if (c.police) { this.addHeat(2.2); this.api.toast(pick(['Politieauto gestolen! Nu wordt het menens', 'Een politieauto lenen. Wat kan er misgaan?'])); }
    else if (c.dealer) { this.addHeat(1.5); this.sound.siren?.(0.5, 0); this.api.toast(pick(['Showroomdiefstal! Het alarm gaat af', 'Proefrit zonder terugkeer…'])); }
    else { this.addHeat(0.5); this.sound.crash(0.15); this.api.toast(pick(['Ruitje ingetikt, contact gestart', 'Opengebroken. Er ligt nog een halve kaasstengel op de stoel', 'Deze stond niet op slot. Dom.'])); }
  }

  // ---------------------------------------------------------- Vierdaagse crosses to collect
  initCrosses() {
    const pl = this.api.places?.() || [];
    const towns = pl.filter(p => p.t === 'woonkern' || p.t === 'deelkern');
    const wijken = pl.filter(p => p.t === 'wijk').sort((a, b) => a.n < b.n ? -1 : 1).filter((p, i) => i % 12 === 0);
    const seen = new Set();
    this.crosses = [];
    for (const p of [...towns, ...wijken]) if (!seen.has(p.n)) { seen.add(p.n); this.crosses.push({ id: p.n, x: p.x, z: p.z, snap: true }); }
    // three up high, for the gull or the plane
    this.crosses.push({ id: 'Stevenstoren', x: 11735.7, z: 10070.3, h: 72.5 }, { id: 'Erasmustoren', x: 12020.8, z: 13274.4, y: 116 }, { id: 'Waalbrugboog', arch: true, x: 12300, z: 9700 });
    try { this.got = new Set(JSON.parse(localStorage.getItem('nijmegen3d.kruisjes')) || []); } catch { this.got = new Set(); }
    const gold = new THREE.MeshPhongMaterial({ color: 0xffc93c, emissive: 0x6a4600, shininess: 110, specular: 0xffffff });
    const cg = merge([coloredBox(0.42, 1.7, 0.16, 0, 0, 0, '#fff'), coloredBox(1.3, 0.42, 0.16, 0, 0.25, 0, '#fff')]);
    this.crossGeo = cg; this.crossMat = gold;
    this.beamGeo = new THREE.CylinderGeometry(0.5, 0.5, 70, 8, 1, true); this.beamGeo.translate(0, 35, 0);
    this.beamMat = new THREE.MeshBasicMaterial({ color: 0xffd65a, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending });
    this.crossT = 0;
  }
  resetCrosses() {
    this.got.clear();
    try { localStorage.removeItem('nijmegen3d.kruisjes'); } catch {}
  }
  updateCrosses(dt, player) {
    this.crossT += dt;
    const px = player.pos.x, pz = player.pos.z;
    for (const c of this.crosses) {
      if (this.got.has(c.id)) { if (c.mesh) { this.scene.remove(c.mesh); c.mesh = null; } continue; }
      const d = Math.hypot(c.x - px, c.z - pz);
      if (d > 700) { if (c.mesh) { this.scene.remove(c.mesh); c.mesh = null; } continue; }
      if (!c.mesh) {
        if (c.snap && !c.snapped) { const r = this.world.roadNear(c.x, c.z, 150); if (!r) continue; c.x = r.x; c.z = r.z; c.snapped = true; }
        if (c.arch) {
          const A = this.world.archZones?.find(a => Math.hypot(a.mx - 12350, a.mz - 9750) < 500);
          if (!A) continue;
          const m = (A.a + A.b) / 2;
          c.x = A.mx + A.ux * m; c.z = A.mz + A.uz * m;
          c.cy = this.world.surfaceAt(c.x, c.z, 1e4) + 0.15 * 244 + 2;
        } else c.cy = c.y ?? (c.h ? this.world.terrain.heightAt(c.x, c.z) + c.h : this.world.surfaceAt(c.x, c.z, 1e4) + 1.5);
        c.mesh = new THREE.Group();
        const cross = new THREE.Mesh(this.crossGeo, this.crossMat); c.mesh.add(cross); c.mesh.userData.cross = cross;
        if (!c.h && !c.y && !c.arch) { const beam = new THREE.Mesh(this.beamGeo, this.beamMat); beam.position.y = -1.5; c.mesh.add(beam); }
        c.mesh.position.set(c.x, c.cy, c.z);
        this.scene.add(c.mesh);
      }
      c.mesh.userData.cross.rotation.y = this.crossT * 2.2;
      c.mesh.userData.cross.position.y = Math.sin(this.crossT * 2 + c.x) * 0.2;
      if (d < 4 && Math.abs(player.pos.y + 1 - c.cy) < 4.5) {
        this.got.add(c.id);
        try { localStorage.setItem('nijmegen3d.kruisjes', JSON.stringify([...this.got])); } catch {}
        const n = this.got.size, all = this.crosses.length;
        const prize = c.snap ? 25 : 100;
        this.money += prize;
        this.sound.ding(); this.sound.tambourine?.(0.8);
        if (n === all) { this.money += 1000; this.api.toast(`Alle ${all} Vierdaagsekruisjes! Je bent officieel een Nijmegenaar  + € 1000`); this.sound.horn(); }
        else this.api.toast(`Vierdaagsekruisje ${n}/${all}${c.snap ? '' : ' — die hing hoog!'}  + € ${prize}`);
        this.saveMoney();
      }
    }
  }
  crossDots(px, pz, r) { return this.crosses.filter(c => !this.got.has(c.id) && Math.hypot(c.x - px, c.z - pz) < r); }

  update(dt, player, playerMode) {
    this.energyT = Math.max(0, this.energyT - dt);
    this.nuilertT = Math.max(0, this.nuilertT - dt);
    this.graphT -= dt;
    if (this.graphT <= 0) { this.graphT = 1.5; this.buildGraph(player.pos.x, player.pos.z); }
    if (!this.roads.length) return;
    const ground = playerMode === 'car' || playerMode === 'foot' || playerMode === 'bike' || playerMode === 'horse';
    const low = player.pos.y - this.world.terrain.heightAt(player.pos.x, player.pos.z) < 90;
    if (ground || this.cars.length) this.updateTraffic(dt, player, playerMode);
    if (ground || low || this.peds.length) this.updatePeds(dt, player, playerMode);
    if (playerMode === 'bird') this.stealFries(player);
    this.updateDuck(dt, player, playerMode);
    this.updateGulls(dt);
    this.updatePolice(dt, player, playerMode);
    this.updateTrains(dt, player, playerMode);
    this.updateBuses(dt, player, playerMode);
    this.updateMission(dt, player);
    this.updateCrosses(dt, player);
    this.updateParked(dt, player);
    this.updateSpray(dt, player, playerMode);
    if (this.tipsy > 0 && this.mission?.type !== 'kroeg') this.tipsy = Math.max(0, this.tipsy - dt / 25);
  }
}
const tmpS = {};
