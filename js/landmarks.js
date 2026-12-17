// Hand-made models of landmarks that the generic building blocks cannot show.
// Positions and sizes from OpenStreetMap (© OpenStreetMap contributors) and 3D BAG.
import * as THREE from 'three';

// areas where the generic 3D BAG blocks are left out (world x/z)
export const LANDMARK_ZONES = [
  { x0: 11727, x1: 11812, z0: 10039, z1: 10099 },   // Stevenskerk
  { x0: 12239, x1: 12258, z0: 10042, z1: 10060 },   // Sint-Nicolaaskapel
  { x0: 12298, x1: 12311, z0: 10106, z1: 10121 },   // Barbarossa-ruïne
  { x0: 12434, x1: 12448, z0: 10120, z1: 10135 },   // Belvédère
];

export function inLandmark(x, z) {
  return LANDMARK_ZONES.some(r => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1);
}

function canvasTex(w, h, draw, repeat = true) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

// a gothic window bay: wall with a tall pointed window with tracery
function gothicTex(wall, glass) {
  return canvasTex(128, 256, (g, w, h) => {
    g.fillStyle = wall; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 6) { g.fillStyle = `rgba(0,0,0,${0.04 + Math.random() * 0.05})`; g.fillRect(0, y, w, 1); }
    g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, 0, 10, h); g.fillRect(w - 10, 0, 10, h); // buttresses
    const x0 = 34, x1 = 94, top = 40, bot = 214, mid = (x0 + x1) / 2;
    g.fillStyle = glass;
    g.beginPath(); g.moveTo(x0, bot); g.lineTo(x0, top + 30);
    g.quadraticCurveTo(x0, top, mid, top - 8); g.quadraticCurveTo(x1, top, x1, top + 30); g.lineTo(x1, bot); g.closePath(); g.fill();
    g.strokeStyle = wall; g.lineWidth = 4;
    g.beginPath(); g.moveTo(mid, top); g.lineTo(mid, bot); g.moveTo(x0, 120); g.lineTo(x1, 120); g.stroke();
    g.beginPath(); g.arc(mid, top + 26, 12, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(x0 - 3, bot + 3); g.lineTo(x1 + 3, bot + 3); g.stroke();
  });
}
const slateTex = () => canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = '#4a5059'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 16) for (let x = (y / 16) % 2 ? -8 : 0; x < w; x += 16) {
    g.fillStyle = `hsl(215,8%,${26 + Math.random() * 10}%)`; g.fillRect(x + 1, y + 1, 14, 14);
  }
});
const brickTex = (base) => canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = '#7d6e60'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 8) for (let x = (y / 8) % 2 ? -8 : 0; x < w; x += 16) {
    const c = new THREE.Color(base).offsetHSL(0, 0, (Math.random() - 0.5) * 0.08);
    g.fillStyle = '#' + c.getHexString(); g.fillRect(x + 1, y + 1, 14, 6);
  }
});

// walls of a closed polygon (x,z pairs), with UVs in metres / (su, sv)
function prism(pts, y0, y1, mat, su = 1, sv = 1, cap = null) {
  const P = [], U = [], N = [];
  let u = 0;
  for (let k = 0; k < pts.length; k++) {
    const [ax, az] = pts[k], [bx, bz] = pts[(k + 1) % pts.length];
    const len = Math.hypot(bx - ax, bz - az);
    const nx = (bz - az) / len, nz = -(bx - ax) / len;
    P.push(ax, y0, az, bx, y1, bz, bx, y0, bz, ax, y0, az, ax, y1, az, bx, y1, bz);
    U.push(u / su, y0 / sv, (u + len) / su, y1 / sv, (u + len) / su, y0 / sv, u / su, y0 / sv, u / su, y1 / sv, (u + len) / su, y1 / sv);
    for (let q = 0; q < 6; q++) N.push(nx, 0, nz);
    u += len;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  const grp = new THREE.Group();
  grp.add(new THREE.Mesh(g, mat));
  if (cap) {
    const shape = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
    const cg = new THREE.ShapeGeometry(shape);
    cg.rotateX(-Math.PI / 2);
    cg.translate(0, y1, 0);
    grp.add(new THREE.Mesh(cg, cap));
  }
  return grp;
}

const ngon = (cx, cz, r, n, rot = 0) => Array.from({ length: n }, (_, k) => {
  const a = rot + k / n * Math.PI * 2;
  return [cx + Math.cos(a) * r, cz + Math.sin(a) * r];
});
const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

// gable roof over an axis-aligned rectangle; ridge along x (alongX) or z
function gable(x0, z0, x1, z1, yE, yR, alongX, roofMat, wallMat) {
  const grp = new THREE.Group();
  const P = [], U = [];
  const quad = (a, b, c, d, uv) => { P.push(...a, ...b, ...c, ...a, ...c, ...d); U.push(...uv[0], ...uv[1], ...uv[2], ...uv[0], ...uv[2], ...uv[3]); };
  if (alongX) {
    const zm = (z0 + z1) / 2, L = x1 - x0, S = Math.hypot(zm - z0, yR - yE) / 3;
    quad([x0, yE, z0], [x0, yR, zm], [x1, yR, zm], [x1, yE, z0], [[0, 0], [0, S], [L / 3, S], [L / 3, 0]]);
    quad([x1, yE, z1], [x1, yR, zm], [x0, yR, zm], [x0, yE, z1], [[0, 0], [0, S], [L / 3, S], [L / 3, 0]]);
  } else {
    const xm = (x0 + x1) / 2, L = z1 - z0, S = Math.hypot(xm - x0, yR - yE) / 3;
    quad([x1, yE, z0], [xm, yR, z0], [xm, yR, z1], [x1, yE, z1], [[0, 0], [0, S], [L / 3, S], [L / 3, 0]]);
    quad([x0, yE, z1], [xm, yR, z1], [xm, yR, z0], [x0, yE, z0], [[0, 0], [0, S], [L / 3, S], [L / 3, 0]]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  g.computeVertexNormals();
  grp.add(new THREE.Mesh(g, roofMat));
  // gable ends
  const T = [];
  if (alongX) { const zm = (z0 + z1) / 2; T.push(x0, yE, z1, x0, yR, zm, x0, yE, z0, x1, yE, z0, x1, yR, zm, x1, yE, z1); }
  else { const xm = (x0 + x1) / 2; T.push(x0, yE, z0, xm, yR, z0, x1, yE, z0, x1, yE, z1, xm, yR, z1, x0, yE, z1); }
  const tg = new THREE.BufferGeometry();
  tg.setAttribute('position', new THREE.Float32BufferAttribute(T, 3));
  tg.setAttribute('uv', new THREE.Float32BufferAttribute(T.map((v, i) => (i % 3 === 1 ? v / 4 : v / 4)).filter((_, i) => i % 3 !== 2), 2));
  tg.computeVertexNormals();
  grp.add(new THREE.Mesh(tg, wallMat));
  return grp;
}

// a stack of lathe-like octagonal stages for the tower top
function octStage(cx, cz, y0, y1, r0, r1, mat, n = 8) {
  const g = new THREE.CylinderGeometry(r1, r0, y1 - y0, n, 1, false, Math.PI / n);
  const m = new THREE.Mesh(g, mat);
  m.position.set(cx, (y0 + y1) / 2, cz);
  return m;
}

function stevenskerk(scene, T) {
  const g0 = T.heightAt(11760, 10070) - 0.5;
  const wallMat = new THREE.MeshLambertMaterial({ map: gothicTex('#8c6a55', '#2a3440') });
  const plainMat = new THREE.MeshLambertMaterial({ map: brickTex('#8a5d47'), side: THREE.DoubleSide });
  const roofMat = new THREE.MeshLambertMaterial({ map: slateTex(), side: THREE.DoubleSide });
  const stone = new THREE.MeshLambertMaterial({ color: 0xd8d2c4 });
  const stoneWin = new THREE.MeshLambertMaterial({ map: gothicTex('#d8d2c4', '#262c33') });
  const lead = new THREE.MeshLambertMaterial({ color: 0x55626b });
  const gold = new THREE.MeshPhongMaterial({ color: 0xd4a73a, shininess: 90, specular: 0xffe7a0 });
  const grp = new THREE.Group();
  const E = g0 + 15, R = g0 + 31;
  // nave with aisles (hall church), west of the crossing and the choir
  grp.add(prism(rect(11741, 10057, 11800, 10083), g0, E, wallMat, 8, 15));
  grp.add(gable(11741, 10057, 11800, 10083, E, R, true, roofMat, plainMat));
  // transept, full width of the church
  grp.add(prism(rect(11768, 10042, 11786, 10097), g0, E, wallMat, 8, 15));
  grp.add(gable(11768, 10042, 11786, 10097, E, R - 2, false, roofMat, plainMat));
  // choir with a five-sided end
  const choir = [[11800, 10062], [11805, 10062], [11809.5, 10066], [11810.5, 10070], [11809.5, 10074], [11805, 10078], [11800, 10078]];
  grp.add(prism(choir, g0, E, wallMat, 8, 15));
  const apex = new THREE.Mesh(new THREE.ConeGeometry(8.6, R - 4 - E, 7, 1, false), roofMat);
  apex.position.set(11803, (E + R - 4) / 2, 10070); grp.add(apex);
  // the tower: square brick shaft with corner buttresses
  const tx = 11735.7, tz = 10070.3, h = g0;
  grp.add(prism(rect(tx - 5.6, tz - 5.6, tx + 5.6, tz + 5.6), h, h + 38, new THREE.MeshLambertMaterial({ map: gothicTex('#8f5f48', '#1e2228') }), 11.2, 19));
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    grp.add(prism(rect(tx + sx * 5.6 - 1.2, tz + sz * 5.6 - 1.2, tx + sx * 5.6 + 1.2, tz + sz * 5.6 + 1.2), h, h + 34, plainMat, 4, 4, plainMat));
  }
  // balustrade, octagonal stone lantern, second lantern, dome, small lantern, spire (top at 71 m)
  grp.add(octStage(tx, tz, h + 38, h + 39.2, 7.2, 7.2, stone));
  const oct1 = prism(ngon(tx, tz, 5.2, 8, Math.PI / 8), h + 39.2, h + 50, stoneWin, 4, 11);
  grp.add(oct1);
  grp.add(octStage(tx, tz, h + 50, h + 51, 6, 6, stone));
  grp.add(prism(ngon(tx, tz, 3.8, 8, Math.PI / 8), h + 51, h + 57.5, stoneWin, 3, 7));
  grp.add(octStage(tx, tz, h + 57.5, h + 58.2, 4.6, 4.6, stone));
  grp.add(octStage(tx, tz, h + 58.2, h + 61.5, 4.2, 2.6, lead));
  grp.add(octStage(tx, tz, h + 61.5, h + 63.5, 2.6, 1.0, lead));
  grp.add(prism(ngon(tx, tz, 1.0, 8), h + 63.5, h + 66, stone));
  grp.add(octStage(tx, tz, h + 66, h + 70.2, 1.2, 0.08, lead));
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 8), gold);
  ball.position.set(tx, h + 69, tz); grp.add(ball);
  const cross = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.6, 0.12), gold); cross.position.set(tx, h + 70.8, tz); grp.add(cross);
  // corner pinnacles on the balustrade
  for (const [px, pz] of ngon(tx, tz, 6.6, 8, Math.PI / 8)) grp.add(octStage(px, pz, h + 39.2, h + 42.5, 0.35, 0.05, stone, 4));
  scene.add(grp);
}

function nicolaaskapel(scene, T) {
  const cx = 12248.6, cz = 10051.2, g0 = T.heightAt(cx, cz) - 0.5;
  const tuff = new THREE.MeshLambertMaterial({ map: brickTex('#a49a88') });
  const win = new THREE.MeshLambertMaterial({ map: gothicTex('#a49a88', '#2b2f35') });
  const roof = new THREE.MeshLambertMaterial({ map: slateTex() });
  const grp = new THREE.Group();
  grp.add(prism(ngon(cx, cz, 7.2, 16), g0, g0 + 8, win, 5.6, 8));
  grp.add(octStage(cx, cz, g0 + 8, g0 + 12.5, 7.6, 3.6, roof, 16));
  grp.add(prism(ngon(cx, cz, 3.6, 8), g0 + 12.5, g0 + 18.5, tuff, 3, 6));
  grp.add(octStage(cx, cz, g0 + 18.5, g0 + 26, 4.0, 0.1, roof, 8));
  scene.add(grp);
}

function barbarossa(scene, T) {
  const cx = 12304.3, cz = 10113.5, g0 = T.heightAt(cx, cz) - 0.5;
  const tuff = new THREE.MeshLambertMaterial({ map: brickTex('#9c9282'), side: THREE.DoubleSide });
  // the ruin: a half-round apse with a broken top
  const pts = [];
  for (let k = 0; k <= 10; k++) { const a = Math.PI * 0.5 + k / 10 * Math.PI; pts.push([cx + Math.cos(a) * 4.6, cz + Math.sin(a) * 4.6]); }
  const grp = new THREE.Group();
  for (let k = 0; k < pts.length - 1; k++) {
    const hgt = 7 + Math.sin(k * 1.7) * 1.5 + (k % 3) * 0.7;
    const m = prism([pts[k], pts[k + 1], [pts[k + 1][0] + 0.01, pts[k + 1][1] + 0.9], [pts[k][0] + 0.01, pts[k][1] + 0.9]], g0, g0 + hgt, tuff, 3, 3);
    grp.add(m);
  }
  scene.add(grp);
}

function belvedere(scene, T) {
  const cx = 12440.8, cz = 10127.7, g0 = T.heightAt(cx, cz) - 0.5;
  const brick = new THREE.MeshLambertMaterial({ map: brickTex('#8f4c38') });
  const win = new THREE.MeshLambertMaterial({ map: gothicTex('#8f4c38', '#20262c') });
  const grp = new THREE.Group();
  grp.add(prism(ngon(cx, cz, 5.2, 8, Math.PI / 8), g0, g0 + 22, win, 4, 7));
  // battlements
  const tops = ngon(cx, cz, 5.0, 16);
  for (let k = 0; k < 16; k += 2) {
    const [x, z] = tops[k];
    const m = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.4, 1.4), brick);
    m.position.set(x, g0 + 22.7, z); grp.add(m);
  }
  grp.add(octStage(cx, cz, g0 + 22, g0 + 22.4, 5.4, 5.4, brick));
  scene.add(grp);
}

export function buildLandmarks(scene, terrain) {
  stevenskerk(scene, terrain);
  nicolaaskapel(scene, terrain);
  barbarossa(scene, terrain);
  belvedere(scene, terrain);
}
