// Hand-made models of landmarks that the generic building blocks cannot show.
// Positions and sizes from OpenStreetMap (© OpenStreetMap contributors) and 3D BAG.
import * as THREE from 'three';

// areas where the generic 3D BAG blocks are left out (world x/z)
export const LANDMARK_ZONES = [
  { x0: 11727, x1: 11812, z0: 10039, z1: 10099 },   // Stevenskerk
  { x0: 12239, x1: 12258, z0: 10042, z1: 10060 },   // Sint-Nicolaaskapel
  { x0: 12298, x1: 12311, z0: 10106, z1: 10121 },   // Barbarossa-ruïne
  { x0: 12434, x1: 12448, z0: 10120, z1: 10135 },   // Belvédère
  { x0: 11404, x1: 11421, z0: 10122, z1: 10139 },   // Kruittoren (Kronenburgertoren)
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

// the Kruittoren in the Kronenburgerpark: a round medieval tower, 30 m with its roof (OSM: height 30)
function kruittoren(scene, T) {
  const cx = 11412.5, cz = 10130.3, g0 = T.heightAt(cx, cz) - 0.5, r = 6.3;
  const brick = new THREE.MeshLambertMaterial({ map: brickTex('#8a4f3a') });
  const slits = new THREE.MeshLambertMaterial({ map: canvasTex(128, 256, (g, w, h) => {
    g.fillStyle = '#8a4f3a'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 6) { g.fillStyle = `rgba(0,0,0,${0.04 + Math.random() * 0.06})`; g.fillRect(0, y, w, 1); }
    g.fillStyle = '#1a1512'; g.fillRect(58, 60, 12, 70); g.fillRect(52, 160, 24, 40);
    g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(50, 200, 28, 4);
  }) });
  const roof = new THREE.MeshLambertMaterial({ map: slateTex() });
  const grp = new THREE.Group();
  grp.add(prism(ngon(cx, cz, r, 24), g0, g0 + 20, slits, r * 2 * Math.PI / 8, 10));
  // corbelled parapet with battlements
  grp.add(octStage(cx, cz, g0 + 20, g0 + 21.2, r, r + 0.6, brick, 24));
  grp.add(prism(ngon(cx, cz, r + 0.6, 24), g0 + 21.2, g0 + 22.4, brick, 4, 4));
  for (const [x, z] of ngon(cx, cz, r + 0.45, 24).filter((_, k) => k % 2 === 0)) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.0, 1.1), brick); m.position.set(x, g0 + 22.9, z); grp.add(m);
  }
  // a conical slate roof inside the battlements, with a small spire
  grp.add(octStage(cx, cz, g0 + 22.2, g0 + 29.2, r - 0.3, 0.25, roof, 24));
  grp.add(octStage(cx, cz, g0 + 29.2, g0 + 30.5, 0.12, 0.02, new THREE.MeshLambertMaterial({ color: 0x333333 }), 6));
  scene.add(grp);
}

// De Pannenkoekenboot, moored at the Waalkade (OSM): a white river boat with two decks and a sun deck
function pannenkoekenboot(scene, T) {
  const cx = 12157, cz = 9885;
  const lvl = T.waterAt(cx, cz) || T.heightAt(cx, cz) + 0.5;
  const h = Math.atan2(450, -90);           // along the Waalkade
  const g = new THREE.Group();
  const white = new THREE.MeshLambertMaterial({ color: 0xf4f2ec }), blue = new THREE.MeshLambertMaterial({ color: 0x1e3f73 });
  const glass = new THREE.MeshPhongMaterial({ color: 0x24323f, shininess: 90, specular: 0x8899aa });
  const red = new THREE.MeshLambertMaterial({ color: 0xc8322b }), wood = new THREE.MeshLambertMaterial({ color: 0x8a5a2b });
  const box = (w, hh, d, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), m); b.position.set(x, y, z); g.add(b); return b; };
  // hull with a pointed bow
  const hull = new THREE.Shape();
  hull.moveTo(-4, -24); hull.lineTo(4, -24); hull.lineTo(4, 18); hull.quadraticCurveTo(3.6, 24, 0, 27); hull.quadraticCurveTo(-3.6, 24, -4, 18); hull.closePath();
  const hg = new THREE.ExtrudeGeometry(hull, { depth: 2.6, bevelEnabled: false });
  hg.rotateX(Math.PI / 2); hg.translate(0, 2.0, 0);
  g.add(new THREE.Mesh(hg, white));
  const band = new THREE.Mesh(new THREE.ExtrudeGeometry(hull, { depth: 0.6, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, 0.0, 0), blue);
  band.scale.set(1.01, 1, 1.01); g.add(band);
  // two decks of dining rooms with long windows
  box(7.4, 2.6, 36, white, 0, 3.3, -3); box(7.45, 1.3, 35, glass, 0, 3.5, -3);
  box(7.0, 2.4, 26, white, 0, 5.8, -6); box(7.05, 1.2, 25, glass, 0, 6.0, -6);
  box(3.2, 1.6, 3.2, glass, 0, 7.8, 5);     // wheelhouse
  box(3.4, 0.2, 3.6, white, 0, 8.7, 5);
  // sun deck: railing, parasols, flags
  for (const s of [-3.4, 3.4]) box(0.08, 0.9, 25, white, s, 7.5, -6);
  for (let k = 0; k < 4; k++) {
    const z = -15 + k * 5.5;
    box(0.08, 2.2, 0.08, wood, 0, 8.1, z);
    const um = new THREE.Mesh(new THREE.ConeGeometry(1.6, 0.7, 8), k % 2 ? red : new THREE.MeshLambertMaterial({ color: 0xf2b51c }));
    um.position.set(0, 9.3, z); g.add(um);
  }
  box(0.06, 3, 0.06, wood, 0, 7.5, -23); box(0.04, 0.6, 1.0, red, 0, 8.7, -23.5);
  // name boards on both sides
  const sign = canvasTex(512, 64, (c, w, hh) => {
    c.fillStyle = '#1e3f73'; c.fillRect(0, 0, w, hh);
    c.fillStyle = '#f2b51c'; c.font = '800 40px Barlow, Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('De Pannenkoekenboot', w / 2, hh / 2 + 2);
  }, false);
  for (const s of [-1, 1]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(14, 1.75), new THREE.MeshBasicMaterial({ map: sign }));
    m.position.set(s * 3.56, 7.6 - 0.4, -6); m.rotation.y = s * Math.PI / 2; g.add(m);
  }
  g.position.set(cx, lvl - 1.2, cz);
  g.rotation.y = h;
  scene.add(g);
}

// Orient Plaza (Kerkenbos), after a photo of the building: cream walls with tall round-arched
// windows between red pilasters, a green tiled roof skirt with a red fascia, a set-back upper
// storey with small red-framed windows, a green hipped pagoda roof with upturned corners and a
// small turret, a red entrance awning with the name and purple flags.
const at3 = (m, x, y, z) => { m.position.set(x, y, z); return m; };
function orientPlaza(scene, T, o) {
  if (!o || !o.rect) return;
  const R = o.rect;
  // the long side runs from R[0] to R[1]
  const cx = R.reduce((s, p) => s + p[0], 0) / 4, cz = R.reduce((s, p) => s + p[1], 0) / 4;
  const ux = (R[1][0] - R[0][0]), uz = (R[1][1] - R[0][1]), Lu = Math.hypot(ux, uz);
  const vx = (R[3][0] - R[0][0]), vz = (R[3][1] - R[0][1]), Lv = Math.hypot(vx, vz);
  const ang = Math.atan2(ux, uz);                    // local +z along the long side
  let xs = Math.min(Lu, Lv), zs = Math.max(Lu, Lv);
  const long = Lu >= Lv;
  const rot = long ? ang : Math.atan2(vx, vz);
  LANDMARK_ZONES.push({ x0: Math.min(...R.map(p => p[0])) - 1, x1: Math.max(...R.map(p => p[0])) + 1, z0: Math.min(...R.map(p => p[1])) - 1, z1: Math.max(...R.map(p => p[1])) + 1 });
  const g0 = (o.ground || T.heightAt(cx, cz)) - 0.3;
  const H1 = 8.4, H2 = 11.4, top = o.top ? o.top - g0 : 14.2;
  const arch = new THREE.MeshLambertMaterial({ map: canvasTex(128, 256, (g, w, h) => {
    g.fillStyle = '#efe9dc'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#b3121b'; g.fillRect(0, 0, 12, h); g.fillRect(w - 12, 0, 12, h);      // red pilasters
    g.fillStyle = '#2a3440'; g.beginPath(); g.moveTo(26, h - 14); g.lineTo(26, 92); g.arc(64, 92, 38, Math.PI, 0); g.lineTo(102, h - 14); g.closePath(); g.fill();
    g.strokeStyle = '#efe9dc'; g.lineWidth = 3; g.beginPath(); g.moveTo(64, 56); g.lineTo(64, h - 14); g.moveTo(26, 150); g.lineTo(102, 150); g.stroke();
    g.fillStyle = 'rgba(160,190,210,.25)'; g.fillRect(30, 100, 30, 120);
  }) });
  const upper = new THREE.MeshLambertMaterial({ map: canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#efe9dc'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#b3121b'; g.fillRect(36, 30, 56, 64); g.fillStyle = '#26303a'; g.fillRect(42, 36, 44, 52);
    g.fillStyle = '#b3121b'; g.fillRect(62, 36, 4, 52);
  }) });
  const tiles = new THREE.MeshLambertMaterial({ map: canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#1f6f63'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 12) { g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(x, 0, 4, h); g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x + 9, 0, 3, h); }
    for (let y = 0; y < h; y += 16) { g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, y, w, 2); }
  }), side: THREE.DoubleSide });
  const red = new THREE.MeshLambertMaterial({ color: 0xb3121b }), white = new THREE.MeshLambertMaterial({ color: 0xefe9dc });
  const grp = new THREE.Group();
  // walls of a centred rectangle in local coordinates (x across, z along)
  const ring = (hx, hz) => [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]];
  grp.add(prism(ring(xs / 2, zs / 2), 0, H1, arch, 4.4, H1));
  const capTop = (hx, hz, y, mat) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(hx * 2, hz * 2), mat); m.rotation.x = -Math.PI / 2; m.position.y = y; grp.add(m); };
  // red fascia and the green roof skirt, sloping in to the upper storey
  grp.add(prism(ring(xs / 2 + 0.15, zs / 2 + 0.15), H1 - 0.5, H1, red, 4, 1));
  const skirt = (hx0, hz0, y0, hx1, hz1, y1) => {
    const P = [], U = [];
    const a = ring(hx0, hz0), b = ring(hx1, hz1);
    for (let k = 0; k < 4; k++) {
      const p0 = a[k], p1 = a[(k + 1) % 4], q0 = b[k], q1 = b[(k + 1) % 4];
      P.push(p0[0], y0, p0[1], p1[0], y0, p1[1], q1[0], y1, q1[1], p0[0], y0, p0[1], q1[0], y1, q1[1], q0[0], y1, q0[1]);
      const L0 = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) / 3;
      U.push(0, 0, L0, 0, L0, 1, 0, 0, L0, 1, 0, 1);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
    geo.computeVertexNormals();
    grp.add(new THREE.Mesh(geo, tiles));
  };
  skirt(xs / 2 + 1.6, zs / 2 + 1.6, H1 - 0.3, xs / 2 - 3, zs / 2 - 3, H1 + 1.4);
  // the set-back upper storey and the hipped pagoda roof
  grp.add(prism(ring(xs / 2 - 3, zs / 2 - 3), H1 + 1.2, H2, upper, 3.2, H2 - H1));
  grp.add(prism(ring(xs / 2 - 2.85, zs / 2 - 2.85), H2 - 0.4, H2, red, 4, 1));
  const ridgeH = Math.max(H2 + 2.2, top - 0.8);
  skirt(xs / 2 - 1.6, zs / 2 - 1.6, H2 - 0.2, 0.6, zs / 2 - 1.6 - (xs / 2 - 2.2), ridgeH);
  capTop(0.6, zs / 2 - 1.6 - (xs / 2 - 2.2), ridgeH, tiles);
  const gold = new THREE.MeshPhongMaterial({ color: 0xd4a73a, shininess: 80, specular: 0xffe7a0 });
  // upturned corners on both roofs
  for (const [hx, hz, y] of [[xs / 2 + 1.6, zs / 2 + 1.6, H1 - 0.3], [xs / 2 - 1.6, zs / 2 - 1.6, H2 - 0.2]]) {
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const c = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.5, 6), tiles);
      c.position.set(sx * hx, y + 0.45, sz * hz); c.rotation.set(sz * 0.8, 0, -sx * 0.8); grp.add(c);
    }
  }
  // the turret in the middle of the ridge with a spike, and spikes at the ridge ends
  const tur = new THREE.Mesh(new THREE.ConeGeometry(2.4, 2.0, 4, 1), tiles); tur.rotation.y = Math.PI / 4; tur.position.y = ridgeH + 1.3; grp.add(tur);
  grp.add(prism(ring(1.3, 1.3), ridgeH, ridgeH + 0.4, red, 2, 1));
  for (const z of [0, -(zs / 2 - 1.6 - (xs / 2 - 2.2)), zs / 2 - 1.6 - (xs / 2 - 2.2)]) {
    const sp = new THREE.Mesh(new THREE.ConeGeometry(0.12, z === 0 ? 1.6 : 1.0, 6), gold); sp.position.set(0, ridgeH + (z === 0 ? 3.0 : 0.5), z); grp.add(sp);
  }
  // entrance on the side facing the car park: red awning with the name, purple flags
  const toPark = Math.atan2(o.park[0] - cx, o.park[1] - cz) - rot;
  const side = Math.abs(Math.sin(toPark)) > Math.abs(Math.cos(toPark)) ? [Math.sign(Math.sin(toPark)), 0] : [0, Math.sign(Math.cos(toPark))];
  const ex = side[0] * (xs / 2 + 1.6), ez = side[1] * (zs / 2 + 1.6);
  const aw = new THREE.Group();
  aw.add(at3(new THREE.Mesh(new THREE.BoxGeometry(7, 0.5, 3.2), red), 0, 3.6, 0));
  for (const s of [-3.3, 3.3]) aw.add(at3(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 3.4, 8), white), s, 1.7, 1.4));
  const name = canvasTex(512, 64, (g, w, h) => { g.fillStyle = '#b3121b'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffffff'; g.font = 'italic 600 44px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Orient Plaza', w / 2, h / 2 + 2); }, false);
  const nm = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 0.85), new THREE.MeshBasicMaterial({ map: name })); nm.position.set(0, 3.6, 1.62); aw.add(nm);
  aw.position.set(ex - side[0] * 1.4, 0, ez - side[1] * 1.4);
  aw.rotation.y = Math.atan2(side[0], side[1]);
  grp.add(aw);
  const purple = new THREE.MeshLambertMaterial({ color: 0x7a2a7a, side: THREE.DoubleSide });
  for (let k = 0; k < 3; k++) {
    const f = new THREE.Group();
    f.add(at3(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 8, 6), white), 0, 4, 0));
    f.add(at3(new THREE.Mesh(new THREE.PlaneGeometry(0.9, 2.6), purple), 0.5, 6.4, 0));
    const along = (k - 1) * 2.2 + 8;
    f.position.set(side[0] ? side[0] * (xs / 2 + 9) : along, 0, side[1] ? side[1] * (zs / 2 + 9) : along);
    grp.add(f);
  }
  grp.position.set(cx, g0, cz);
  grp.rotation.y = rot;
  scene.add(grp);
}

// name boards on the Radboud University buildings, and the big sign on top of the Erasmus tower
function signTex(text, bg, fg, w = 1024, h = 128, font = 'Barlow Condensed, Arial Narrow, Arial, sans-serif') {
  return canvasTex(w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.fillStyle = fg; let fs = h * 0.72; g.font = `800 ${fs}px ${font}`;
    while (g.measureText(text).width > w * 0.92 && fs > 10) { fs -= 4; g.font = `800 ${fs}px ${font}`; }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 4);
  }, false);
}
function faculties(scene, T, list) {
  for (const f of list || []) {
    const r = f.r; if (!r || r.length < 3) continue;
    const cx = r.reduce((s, p) => s + p[0], 0) / r.length, cz = r.reduce((s, p) => s + p[1], 0) / r.length;
    let best = null;
    for (let k = 0; k < r.length - 1; k++) {
      const L = Math.hypot(r[k + 1][0] - r[k][0], r[k + 1][1] - r[k][1]);
      if (!best || L > best.L) best = { L, a: r[k], b: r[k + 1] };
    }
    const { L, a, b } = best;
    const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
    let nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L;
    if ((mx - cx) * nx + (mz - cz) * nz < 0) { nx = -nx; nz = -nz; }
    const g0 = f.ground ?? T.heightAt(mx + nx * 3, mz + nz * 3);
    const h = Math.min((f.top ?? g0 + f.levels * 3.6) - g0, f.levels * 3.9 + 2);
    const w = Math.min(L * 0.7, f.n.length * 0.75 + 3), hh = w / 8;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, hh), new THREE.MeshBasicMaterial({ map: signTex(f.n, '#20262c', '#ffffff') }));
    m.position.set(mx + nx * 0.4, g0 + Math.max(3.5, h - hh - 1.2), mz + nz * 0.4);
    m.rotation.y = Math.atan2(nx, nz);
    scene.add(m);
    if (f.n === 'Erasmusgebouw' && f.top) {
      const tex = signTex('RADBOUD UNIVERSITEIT', '#be311e', '#ffffff', 1024, 96);
      for (const s of [1, -1]) {
        const big = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(L * 0.9, 34), Math.min(L * 0.9, 34) * 96 / 1024), new THREE.MeshBasicMaterial({ map: tex }));
        const [tx, tz] = f.topxy || [cx, cz];
        big.position.set(tx + nx * s * 0.15, f.top + 2.4, tz + nz * s * 0.15);
        big.rotation.y = Math.atan2(nx * s, nz * s);
        scene.add(big);
      }
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, Math.min(L * 0.9, 34)), new THREE.MeshLambertMaterial({ color: 0x555a60 }));
      frame.position.set(...(f.topxy ? [f.topxy[0], f.top + 0.6, f.topxy[1]] : [cx, f.top + 0.6, cz])); frame.rotation.y = Math.atan2(nx, nz) + Math.PI / 2; scene.add(frame);
    }
  }
}

// De Grote Kerk in Elst (1484): brick hall church with a tall west tower and a slate spire, 51 m (3D BAG)
function elstChurch(scene, T, c) {
  if (!c || !c.rect) return;
  const R = c.rect;
  // long side from R[0] to R[1]; the tower sits at the west end (the smaller x)
  let A = R[0], B = R[1], C = R[2], D = R[3];
  const len01 = Math.hypot(B[0] - A[0], B[1] - A[1]), len12 = Math.hypot(C[0] - B[0], C[1] - B[1]);
  if (len12 > len01) { [A, B, C, D] = [B, C, D, A]; }
  const L = Math.hypot(B[0] - A[0], B[1] - A[1]), W = Math.hypot(C[0] - B[0], C[1] - B[1]);
  const cx = (A[0] + B[0] + C[0] + D[0]) / 4, cz = (A[1] + B[1] + C[1] + D[1]) / 4;
  let dx = (B[0] - A[0]) / L, dz = (B[1] - A[1]) / L;
  if (dx > 0) { dx = -dx; dz = -dz; }                // local +x points west
  LANDMARK_ZONES.push({ x0: Math.min(...R.map(p => p[0])) - 1, x1: Math.max(...R.map(p => p[0])) + 1, z0: Math.min(...R.map(p => p[1])) - 1, z1: Math.max(...R.map(p => p[1])) + 1 });
  const g0 = (c.ground ?? T.heightAt(cx, cz)) - 0.5, topH = (c.top ? c.top - g0 : 52);
  const grp = new THREE.Group();
  const wallMat = new THREE.MeshLambertMaterial({ map: gothicTex('#8e5b44', '#26303a') });
  const plainMat = new THREE.MeshLambertMaterial({ map: brickTex('#8e5b44'), side: THREE.DoubleSide });
  const roofMat = new THREE.MeshLambertMaterial({ map: slateTex(), side: THREE.DoubleSide });
  const towerMat = new THREE.MeshLambertMaterial({ map: gothicTex('#86503b', '#1c2126') });
  const hw = Math.min(W / 2, 11), x0 = -L / 2, x1 = L / 2;
  const ts = Math.min(10.5, W * 0.48), shaft = Math.max(28, topH * 0.68);
  // nave and aisles (east of the tower), then a narrower choir with a five-sided end
  const naveEnd = x1 - 16;
  grp.add(prism(rect(x0 + 0.5, -hw, naveEnd, hw), 0, 13, wallMat, 8, 13));
  grp.add(gable(x0 + 0.5, -hw, naveEnd, hw, 13, 25, true, roofMat, plainMat));
  const ch = hw * 0.68;
  grp.add(prism([[naveEnd, -ch], [x1 - 4, -ch], [x1, -ch * 0.45], [x1, ch * 0.45], [x1 - 4, ch], [naveEnd, ch]], 0, 12, wallMat, 8, 12));
  grp.add(gable(naveEnd, -ch, x1 - 4, ch, 12, 21, true, roofMat, plainMat));
  const apse = new THREE.Mesh(new THREE.ConeGeometry(ch * 1.05, 8, 6), roofMat); apse.position.set(x1 - 3, 16, 0); grp.add(apse);
  // the west tower: brick shaft with buttresses and a slate spire with four small corner spires
  const tx = x0 - ts / 2 + 0.5;
  grp.add(prism(rect(tx - ts / 2, -ts / 2, tx + ts / 2, ts / 2), 0, shaft, towerMat, ts, shaft / 3));
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) grp.add(prism(rect(tx + sx * ts / 2 - 1, sz * ts / 2 - 1, tx + sx * ts / 2 + 1, sz * ts / 2 + 1), 0, shaft * 0.82, plainMat, 4, 4, plainMat));
  grp.add(octStage(tx, 0, shaft, shaft + 1, ts * 0.72, ts * 0.72, plainMat));
  grp.add(octStage(tx, 0, shaft + 1, topH - 1.5, ts * 0.62, 0.12, roofMat));
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) grp.add(octStage(tx + sx * ts * 0.4, sz * ts * 0.4, shaft + 1, shaft + 6, 0.7, 0.05, roofMat, 6));
  const gold = new THREE.MeshPhongMaterial({ color: 0xd4a73a, shininess: 90 });
  const cock = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6), gold); cock.position.set(tx, topH - 1.2, 0); grp.add(cock);
  const cross = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.6, 0.1), gold); cross.position.set(tx, topH - 0.2, 0); grp.add(cross);
  grp.position.set(cx, g0, cz);
  grp.rotation.y = Math.atan2(-dz, dx);
  scene.add(grp);
}

export function buildLandmarks(scene, terrain, lm = {}) {
  faculties(scene, terrain, lm.faculties);
  elstChurch(scene, terrain, lm.church);
  orientPlaza(scene, terrain, lm.orient);
  pannenkoekenboot(scene, terrain);
  kruittoren(scene, terrain);
  stevenskerk(scene, terrain);
  nicolaaskapel(scene, terrain);
  barbarossa(scene, terrain);
  belvedere(scene, terrain);
}
