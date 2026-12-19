// Hand-made models of landmarks that the generic building blocks cannot show.
// Positions and sizes from OpenStreetMap (© OpenStreetMap contributors) and 3D BAG.
import * as THREE from 'three';

let solarShuttle = null;

// areas where the generic 3D BAG blocks are left out (world x/z)
export const LANDMARK_ZONES = [
  { x0: 11727, x1: 11812, z0: 10039, z1: 10099 },   // Stevenskerk
  { x0: 12239, x1: 12258, z0: 10042, z1: 10060 },   // Sint-Nicolaaskapel
  { x0: 12298, x1: 12311, z0: 10106, z1: 10121 },   // Barbarossa-ruïne
  { x0: 12434, x1: 12448, z0: 10120, z1: 10135 },   // Belvédère
  { x0: 11404, x1: 11421, z0: 10122, z1: 10139 },   // Kruittoren (Kronenburgertoren)
  { x0: 11826, x1: 11850, z0: 10076, z1: 10100 },   // De Waag (Boterwaag)
  { x0: 12012, x1: 12036, z0: 10372, z1: 10384 },   // Mariënburgkapel
  { x0: 11080, x1: 11089, z0: 10605, z1: 10615 },   // a sliver of the station tower in the building data
];

export function inLandmark(x, z) {
  return LANDMARK_ZONES.some(r => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1);
}

export const TIPPELZONE = {
  label: 'Nieuwe Markt · tippelzone', hours: '20:00–02:00',
  x: 11241.6, z: 10024.7,
  path: [[11253.5, 10007.7], [11253.1, 10009.1], [11252.4, 10012.6], [11248.3, 10026.8], [11245.3, 10035.1], [11242.3, 10043.4], [11239.3, 10051.6], [11236.3, 10059.9], [11233.3, 10068.2], [11229.9, 10078.7], [11226.4, 10089.3], [11224.2, 10098.5], [11221.9, 10107.7], [11220.1, 10116.0], [11218.4, 10124.2], [11216.6, 10132.4], [11214.9, 10140.7], [11213.1, 10148.9], [11211.4, 10157.2], [11209.6, 10165.4], [11207.9, 10173.7], [11206.1, 10181.9], [11204.4, 10190.2], [11202.6, 10198.4]],
};
export function inTippelzone(x, z) {
  const p = TIPPELZONE.path;
  for (let i = 0; i < p.length - 1; i++) {
    const ax = p[i][0], az = p[i][1], ex = p[i + 1][0] - ax, ez = p[i + 1][1] - az;
    const l2 = ex * ex + ez * ez || 1;
    const s = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / l2));
    if ((x - ax - ex * s) ** 2 + (z - az - ez * s) ** 2 <= 100) return true;
  }
  return false;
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

// romanesque bays: red brick with a round-arched leaded window, optionally a second, lower row
function romanTex(brick, rows) {
  return canvasTex(128, 256, (g, w, h) => {
    g.fillStyle = brick; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 5) for (let x = (y / 5) % 2 ? -6 : 0; x < w; x += 12) {
      const c = new THREE.Color(brick).offsetHSL(0, (Math.random() - 0.5) * 0.08, (Math.random() - 0.5) * 0.1);
      g.fillStyle = '#' + c.getHexString(); g.fillRect(x + 1, y + 1, 10, 3);
    }
    const win = (cy, hw, hh) => {
      g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.arc(64, cy - hh / 2, hw + 6, Math.PI, 0); g.lineTo(64 + hw + 6, cy + hh / 2 + 4); g.lineTo(64 - hw - 6, cy + hh / 2 + 4); g.fill();
      g.fillStyle = '#1e2429'; g.beginPath(); g.arc(64, cy - hh / 2, hw, Math.PI, 0); g.lineTo(64 + hw, cy + hh / 2); g.lineTo(64 - hw, cy + hh / 2); g.fill();
      g.strokeStyle = 'rgba(160,170,170,.35)'; g.lineWidth = 1;
      for (let d = -40; d < 40; d += 7) { g.beginPath(); g.moveTo(64 - hw, cy + d); g.lineTo(64 + hw, cy + d + hw * 2); g.moveTo(64 + hw, cy + d); g.lineTo(64 - hw, cy + d + hw * 2); g.stroke(); }
      g.fillStyle = '#9d9585'; g.fillRect(64 - hw - 6, cy + hh / 2 + 2, hw * 2 + 12, 6);
    };
    // rows[] = centre heights as a fraction of the texture, from the top
    for (const r of rows) win(h * r, 15, 46);
  });
}
const stoneTex = (base) => canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let k = 0; k < 160; k++) {
    const c = new THREE.Color(base).offsetHSL(0, 0, (Math.random() - 0.5) * 0.16);
    g.fillStyle = '#' + c.getHexString();
    g.fillRect(Math.random() * w, Math.random() * h, 8 + Math.random() * 16, 5 + Math.random() * 8);
  }
});

// Sint-Nicolaaskapel (11th century): sixteen-sided brick chapel, a low slate roof, an
// octagonal drum with a steep slate spire, and a square stone gatehouse on the west side
function nicolaaskapel(scene, T) {
  const cx = 12248.6, cz = 10051.2, g0 = T.heightAt(cx, cz) - 0.4;
  const body = new THREE.MeshLambertMaterial({ map: romanTex('#9a5a44', [0.28, 0.7]) });
  const drum = new THREE.MeshLambertMaterial({ map: romanTex('#97563f', [0.62]) });
  const roof = new THREE.MeshLambertMaterial({ map: slateTex(), side: THREE.DoubleSide });
  const stone = new THREE.MeshLambertMaterial({ map: stoneTex('#8e877a'), side: THREE.DoubleSide });
  const gate = new THREE.MeshLambertMaterial({ map: canvasTex(128, 128, (g, w, h) => {
    const s = stoneTex('#8e877a').image; g.drawImage(s, 0, 0);
    g.fillStyle = '#8c4a36'; g.beginPath(); g.arc(64, 70, 30, Math.PI, 0); g.lineTo(94, 128); g.lineTo(34, 128); g.fill();
    g.fillStyle = '#2a1c16'; g.beginPath(); g.arc(64, 72, 24, Math.PI, 0); g.lineTo(88, 128); g.lineTo(40, 128); g.fill();
    g.fillStyle = '#9a1c1c'; g.fillRect(46, 80, 36, 48);
    g.fillStyle = '#9a1c1c'; g.fillRect(56, 14, 16, 22);
  }, false) });
  const grp = new THREE.Group();
  const lift = (m) => { m.position.y += g0; return m; };
  // the sixteen-sided body, 8.5 m, one window bay per side
  grp.add(lift(prism(ngon(cx, cz, 7.2, 16), 0, 8.5, body, 2.81, 8.5)));
  grp.add(octStage(cx, cz, g0 + 8.5, g0 + 11.6, 7.7, 3.9, roof, 16));
  // drum: grey stone below, red brick above, small round-arched windows; then the spire with its cross
  grp.add(octStage(cx, cz, g0 + 11.4, g0 + 12.6, 3.8, 3.8, stone, 8));
  grp.add(lift(prism(ngon(cx, cz, 3.8, 8, Math.PI / 8), 12.6, 17.8, drum, 2.9, 5.2)));
  grp.add(octStage(cx, cz, g0 + 17.8, g0 + 18.3, 4.25, 4.25, roof, 8));
  grp.add(octStage(cx, cz, g0 + 18.3, g0 + 26.2, 4.2, 0.08, roof, 8));
  const iron = new THREE.MeshLambertMaterial({ color: 0x2a2a2a });
  for (const [w, h, d, y] of [[0.08, 1.6, 0.08, 27.0], [0.8, 0.07, 0.07, 27.3]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), iron); m.position.set(cx, g0 + y, cz); grp.add(m); }
  // gatehouse on the west: rubble stone, a gable to the front, the red door in a round arch
  const x1 = cx - 6.3, x0 = x1 - 4.6, z0 = cz - 2.7, z1 = cz + 2.7;
  grp.add(prism(rect(x0, z0, x1, z1), g0, g0 + 8.2, stone, 3, 3));
  grp.add(gable(x0 - 0.2, z0 - 0.2, x1 + 0.2, z1 + 0.2, g0 + 8.2, g0 + 11.4, true, roof, stone));
  const door = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 5.4), gate);
  door.rotation.y = -Math.PI / 2; door.position.set(x0 - 0.03, g0 + 2.7, cz); grp.add(door);
  scene.add(grp);
}

// Barbarossa ruin: what is left of the 12th-century chapel of the imperial palace,
// a broken brick wall with a gallery of round arches on small columns, between big trees
function barbarossa(scene, T) {
  const cx = 12304.3, cz = 10113.5, g0 = T.heightAt(cx, cz) - 0.4;
  const tex = canvasTex(256, 192, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    // wall outline with a broken top
    g.fillStyle = '#8a5240';
    g.beginPath(); g.moveTo(0, h);
    const top = [[0, 70], [40, 66], [60, 40], [110, 30], [140, 6], [170, 12], [190, 46], [215, 58], [240, 84], [256, 96]];
    for (const [x, y] of top) g.lineTo(x, y);
    g.lineTo(w, h); g.closePath(); g.fill();
    for (let y = 0; y < h; y += 4) for (let x = (y / 4) % 2 ? -5 : 0; x < w; x += 10) {
      g.globalCompositeOperation = 'source-atop';
      const c = new THREE.Color(Math.random() < 0.25 ? '#8e877a' : '#8a5240').offsetHSL(0, 0, (Math.random() - 0.5) * 0.12);
      g.fillStyle = '#' + c.getHexString(); g.fillRect(x + 1, y + 1, 8, 2.5);
    }
    g.globalCompositeOperation = 'destination-out';
    const arch = (x, y, wd, ht) => { g.beginPath(); g.arc(x, y, wd / 2, Math.PI, 0); g.lineTo(x + wd / 2, y + ht); g.lineTo(x - wd / 2, y + ht); g.fill(); };
    // upper gallery: arches on columns; lower: a door and a few windows
    for (const x of [96, 124, 152, 180]) arch(x, 64, 20, 34);
    arch(70, 118, 22, 36); arch(150, 120, 24, 40); arch(200, 118, 20, 34);
    arch(36, 150, 20, 42);
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#c9c2b2';
    for (const x of [110, 138, 166]) g.fillRect(x - 3, 62, 6, 38);
  }, false);
  const mat = new THREE.MeshLambertMaterial({ map: tex, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide });
  const grp = new THREE.Group();
  // a shallow polygon of wall faces, like the remaining part of the apse
  const pts = [];
  for (let k = 0; k <= 4; k++) { const a = Math.PI * (0.62 + k * 0.19); pts.push([cx + Math.cos(a) * 6.5, cz + Math.sin(a) * 6.5]); }
  let u = 0;
  const L = pts.slice(1).reduce((acc, p, k) => acc + Math.hypot(p[0] - pts[k][0], p[1] - pts[k][1]), 0);
  for (let k = 0; k < pts.length - 1; k++) {
    const [ax, az] = pts[k], [bx, bz] = pts[k + 1], len = Math.hypot(bx - ax, bz - az);
    for (const off of [0, 0.9]) {
      const nx = (bz - az) / len * off, nz = -(bx - ax) / len * off;
      const geo = new THREE.BufferGeometry();
      const y0 = g0, y1 = g0 + 11;
      geo.setAttribute('position', new THREE.Float32BufferAttribute([ax + nx, y0, az + nz, bx + nx, y0, bz + nz, bx + nx, y1, bz + nz, ax + nx, y0, az + nz, bx + nx, y1, bz + nz, ax + nx, y1, az + nz], 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute([u / L, 0, (u + len) / L, 0, (u + len) / L, 1, u / L, 0, (u + len) / L, 1, u / L, 1], 2));
      geo.computeVertexNormals();
      grp.add(new THREE.Mesh(geo, mat));
    }
    u += len;
  }
  // the lower block on the left with its own flat top
  const bx = pts[0][0], bz = pts[0][1];
  grp.add(prism(rect(bx - 3.2, bz - 2.4, bx + 0.6, bz + 1.4), g0, g0 + 5.2, new THREE.MeshLambertMaterial({ map: brickTex('#86503d') }), 3, 3, new THREE.MeshLambertMaterial({ color: 0x6d6a64 })));
  scene.add(grp);
}

// Museum Het Valkhof: the leaning column sculpture on the square in front of it
function valkhofMuseum(scene, T) {
  const x = 12322, z = 10222, g0 = T.heightAt(x, z);
  const col = new THREE.Mesh(new THREE.BoxGeometry(1.1, 17, 1.1), new THREE.MeshLambertMaterial({ map: canvasTex(32, 256, (g, w, h) => {
    g.fillStyle = '#9aa19c'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 16) { g.fillStyle = '#6f7672'; g.fillRect(0, y, w, 2); }
    g.fillStyle = '#4f6a5c'; g.fillRect(0, h - 40, w, 40);
  }, false) }));
  col.geometry.translate(0, 8.5, 0);
  col.position.set(x, g0, z); col.rotation.z = 0.32; col.rotation.y = 0.4;
  scene.add(col);
  // the Kelfkensbos square: dark brick paving in a herringbone pattern, from the museum to the street
  const tex = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#4a4240'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 16) for (let x = 0; x < w; x += 16) {
      const c = new THREE.Color('#5d5350').offsetHSL(0, 0, (Math.random() - 0.5) * 0.08); g.fillStyle = '#' + c.getHexString();
      if (((x + y) / 16) % 2) g.fillRect(x + 1, y + 1, 30, 6); else g.fillRect(x + 1, y + 1, 6, 30);
    }
  });
  const poly = [[12294, 10262], [12336, 10252], [12352, 10208], [12366, 10180], [12318, 10168], [12288, 10200]];
  const inPoly = (px, pz) => { let ins = false; for (let k = 0, m = poly.length - 1; k < poly.length; m = k++) { const [ax, az] = poly[m], [cx2, cz2] = poly[k]; if ((az > pz) !== (cz2 > pz) && px < (cx2 - ax) * (pz - az) / (cz2 - az) + ax) ins = !ins; } return ins; };
  const P = [], U = [], C = 3;
  const y = (px, pz) => T.heightAt(px, pz) + 0.14;
  for (let gx = 12286; gx < 12368; gx += C) for (let gz = 10166; gz < 10264; gz += C) {
    if (!inPoly(gx + C / 2, gz + C / 2)) continue;
    const q = [[gx, gz], [gx + C, gz], [gx + C, gz + C], [gx, gz + C]];
    for (const i of [0, 2, 1, 0, 3, 2]) { P.push(q[i][0], y(q[i][0], q[i][1]), q[i][1]); U.push(q[i][0] / 4, q[i][1] / 4); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  geo.computeVertexNormals();
  scene.add(new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: tex, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 })));
}

// Stedelijk Gymnasium Nijmegen (Kronenburgersingel): name on the facade, the stone by the entrance, students' bikes
function gymnasium(scene, T) {
  const grp = new THREE.Group();
  // the tall five-bay block faces the Kronenburgersingel to the east
  const ax = 11296.2, az = 10141.0, bx = 11292.0, bz = 10161.5;
  const len = Math.hypot(bx - ax, bz - az), tx = (bx - ax) / len, tz = (bz - az) / len;
  let nx = -tz, nz = tx;
  if ((ax - 11265) * nx + (az - 10150) * nz < 0) { nx = -nx; nz = -nz; }
  const g0 = T.heightAt(ax + nx * 3, az + nz * 3);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(9, 0.9), new THREE.MeshBasicMaterial({ map: canvasTex(1024, 100, (g, w, h) => {
    g.fillStyle = '#e9e2cf'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#26303a'; g.font = '700 58px Barlow, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('STEDELIJK GYMNASIUM NIJMEGEN', w / 2, h / 2 + 2);
  }, false) }));
  const mx = ax + tx * len * 0.5 + nx * 0.25, mz = az + tz * len * 0.5 + nz * 0.25;
  sign.position.set(mx, g0 + 3.4, mz);
  sign.lookAt(mx + nx, g0 + 3.4, mz + nz);
  grp.add(sign);
  // the stone block by the entrance
  const stone = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.4, 0.9), new THREE.MeshLambertMaterial({ color: 0x9a9890 }));
  stone.position.set(mx + nx * 3 + tx * 4, g0 + 1.2, mz + nz * 3 + tz * 4); stone.rotation.y = Math.atan2(nx, nz); grp.add(stone);
  // a long row of students' bikes
  const frame = new THREE.MeshLambertMaterial({ color: 0x222222 });
  const cols = [0x1c1c1c, 0x7a1c1c, 0x1d3f6b, 0x2f5d3a, 0xbbbbbb, 0x6b2d5c];
  const wheel = new THREE.TorusGeometry(0.33, 0.03, 5, 14);
  for (let k = 0; k < 26; k++) {
    const d = -k * 0.7 + 8, px = mx + tx * d + nx * 4.5, pz = mz + tz * d + nz * 4.5;
    const b = new THREE.Group();
    for (const o of [-0.5, 0.5]) { const w = new THREE.Mesh(wheel, frame); w.position.set(0, 0.34, o); w.rotation.y = Math.PI / 2; b.add(w); }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 1.0), new THREE.MeshLambertMaterial({ color: cols[k % cols.length] })); bar.position.y = 0.62; b.add(bar);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.24), frame); seat.position.set(0, 0.86, -0.25); b.add(seat);
    b.position.set(px, T.heightAt(px, pz), pz); b.rotation.y = Math.atan2(nx, nz) + (Math.random() - 0.5) * 0.15;
    grp.add(b);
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

// Zweefvliegveld Malden: two mown grass runways with white markers, a hangar, a windsock and a glider
function zweefvliegveld(scene, T) {
  const grp = new THREE.Group();
  const mown = new THREE.MeshLambertMaterial({ map: canvasTex(64, 256, (g, w, h) => {
    for (let y = 0; y < h; y += 32) { g.fillStyle = (y / 32) % 2 ? '#7fa152' : '#8db35c'; g.fillRect(0, y, w, 32); }
    for (let k = 0; k < 400; k++) { g.fillStyle = `rgba(40,60,20,${Math.random() * 0.15})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
  }), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  const white = new THREE.MeshLambertMaterial({ color: 0xf2f2ee });
  const strip = (ax, az, bx, bz, wd) => {
    const len = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / len, uz = (bz - az) / len, nx = -uz * wd / 2, nz = ux * wd / 2;
    const P = [], U = [], step = 20;
    for (let d = 0; d < len; d += step) {
      const d2 = Math.min(len, d + step);
      const p = [[d, -1], [d2, -1], [d2, 1], [d, 1]].map(([t, s]) => [ax + ux * t + nx * s, az + uz * t + nz * s, t]);
      if (p.some(q => q[1] > 16995)) continue;
      const y = (q) => T.heightAt(q[0], q[1]) + 0.08;
      for (const i of [0, 2, 1, 0, 3, 2]) { const q = p[i]; P.push(q[0], y(q), q[1]); U.push(i === 0 || i === 3 ? 0 : 1, q[2] / 40); }
      // white markers along both edges
      for (const s of [-1, 1]) {
        const mx = ax + ux * d + nx * s, mz = az + uz * d + nz * s;
        if (mz > 16995) continue;
        const m = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.3, 0.5), white);
        m.position.set(mx, T.heightAt(mx, mz) + 0.15, mz); m.rotation.y = Math.atan2(ux, uz); grp.add(m);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
    geo.computeVertexNormals();
    grp.add(new THREE.Mesh(geo, mown));
  };
  strip(12615, 16698, 13358, 17212, 50);
  strip(13258, 16632, 12910, 17352, 50);
  // hangar with a big door, beside the runways
  const hx = 12800, hz = 16640, hg = T.heightAt(hx, hz);
  const hangar = new THREE.Mesh(new THREE.BoxGeometry(34, 8, 18), new THREE.MeshLambertMaterial({ map: canvasTex(256, 64, (g, w, h) => {
    g.fillStyle = '#9aa3a6'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 6) { g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(x, 0, 2, h); }
    g.fillStyle = '#5d666b'; g.fillRect(40, 18, 176, 46);
    g.fillStyle = '#2b5d9c'; g.font = '700 14px Barlow, Arial, sans-serif'; g.textAlign = 'center'; g.fillText('ZWEEFVLIEGVELD MALDEN', w / 2, 13);
  }, false) }));
  hangar.position.set(hx, hg + 4, hz); hangar.rotation.y = Math.atan2(743, 514) + Math.PI / 2; grp.add(hangar);
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(9.5, 9.5, 34, 16, 1, false, 0, Math.PI), new THREE.MeshLambertMaterial({ color: 0x7d878b, side: THREE.DoubleSide }));
  roof.rotation.set(0, hangar.rotation.y, Math.PI / 2); roof.scale.set(1, 1, 0.35); roof.position.set(hx, hg + 8, hz); grp.add(roof);
  // windsock
  const wx = 12700, wz = 16690, wg = T.heightAt(wx, wz);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 7, 6), new THREE.MeshLambertMaterial({ color: 0xdddddd }));
  pole.position.set(wx, wg + 3.5, wz); grp.add(pole);
  const sock = new THREE.Mesh(new THREE.ConeGeometry(0.5, 3, 10, 1, true), new THREE.MeshLambertMaterial({ color: 0xff6a00, side: THREE.DoubleSide }));
  sock.rotation.z = -Math.PI / 2 - 0.2; sock.position.set(wx + 1.5, wg + 6.6, wz); grp.add(sock);
  // a parked glider: long thin white wings
  const gl = new THREE.Group();
  gl.add(new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.8, 7), white));
  gl.add(new THREE.Mesh(new THREE.BoxGeometry(17, 0.12, 1.0), white));
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.4, 0.9), white); fin.position.set(0, 0.9, -3.2); gl.add(fin);
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.45, 1.6), new THREE.MeshPhongMaterial({ color: 0x223344, shininess: 90 })); canopy.position.set(0, 0.5, 1.6); gl.add(canopy);
  const gx = 12760, gz = 16700; gl.position.set(gx, T.heightAt(gx, gz) + 0.5, gz); gl.rotation.set(0, 0.6, 0.06); grp.add(gl);
  scene.add(grp);
}

// Marikenstraat: a street on two levels. The raised gallery along the west side, three blue
// footbridges across, and stairs down at both ends are real floors you can walk on (W.addDeck);
// below them the street carries on. Tall white light columns stand along the lower street.
function marikenstraat(scene, T, W) {
  const grp = new THREE.Group();
  const concrete = new THREE.MeshLambertMaterial({ color: 0x8d8a84, side: THREE.DoubleSide });
  const paving = new THREE.MeshLambertMaterial({ map: canvasTex(64, 64, (g, w, h) => {
    g.fillStyle = '#9b958c'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 16) for (let x = 0; x < w; x += 16) { g.fillStyle = `hsl(35,6%,${52 + Math.random() * 8}%)`; g.fillRect(x + 1, y + 1, 14, 14); }
  }), side: THREE.DoubleSide });
  const railMat = new THREE.MeshLambertMaterial({ map: canvasTex(128, 32, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.fillStyle = '#3c4146';
    for (let x = 0; x < w; x += 8) g.fillRect(x, 0, 3, h);
    g.fillRect(0, 0, w, 4); g.fillRect(0, h - 3, w, 3);
  }), transparent: true, alphaTest: 0.5, side: THREE.DoubleSide });
  const blue = new THREE.MeshLambertMaterial({ color: 0x2a3f7a, side: THREE.DoubleSide });
  const H = 4.6, HW = 1.6;
  const up = [[11988.5, 10355.2], [12015.5, 10302.1], [12031.6, 10261.3], [12052.5, 10212.8]];
  // the gallery floor follows the street below at a constant height
  const pts = [];
  for (let k = 0; k + 1 < up.length; k++) {
    const [ax, az] = up[k], [bx, bz] = up[k + 1], len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(len / 3));
    for (let q = 0; q < n; q++) { const x = ax + (bx - ax) * q / n, z = az + (bz - az) * q / n; pts.push([x, z]); }
  }
  pts.push(up[up.length - 1]);
  const ys = pts.map(([x, z]) => T.heightAt(x, z) + H);
  for (let k = 0; k < 3; k++) for (let q = 1; q + 1 < ys.length; q++) ys[q] = (ys[q - 1] + ys[q] * 2 + ys[q + 1]) / 4;
  const galleryY = (x, z) => {
    let best = Infinity, y = ys[0];
    for (let q = 0; q + 1 < pts.length; q++) {
      const [ax, az] = pts[q], [bx, bz] = pts[q + 1], ex = bx - ax, ez = bz - az, l2 = ex * ex + ez * ez || 1;
      const t = Math.min(1, Math.max(0, ((x - ax) * ex + (z - az) * ez) / l2));
      const d = Math.hypot(ax + ex * t - x, az + ez * t - z);
      if (d < best) { best = d; y = ys[q] + (ys[q + 1] - ys[q]) * t; }
    }
    return y;
  };
  // floor, edges, railings and piers along the strip
  const F = [], FU = [], S = [], R = [], RU = [];
  const quad = (arr, a, b, c, d) => arr.push(...a, ...b, ...c, ...a, ...c, ...d);
  let run = 0;
  for (let q = 0; q + 1 < pts.length; q++) {
    const [ax, az] = pts[q], [bx, bz] = pts[q + 1], len = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / len, uz = (bz - az) / len;
    const nx = uz, nz = -ux, ya = ys[q], yb = ys[q + 1];
    const L = (x, z, y, s) => [x + nx * HW * s, y, z + nz * HW * s];
    quad(F, L(ax, az, ya, -1), L(bx, bz, yb, -1), L(bx, bz, yb, 1), L(ax, az, ya, 1));
    FU.push(0, run / 3, 0, (run + len) / 3, 1, (run + len) / 3, 0, run / 3, 1, (run + len) / 3, 1, run / 3);
    for (const sd of [-1, 1]) {
      quad(S, L(ax, az, ya, sd), L(bx, bz, yb, sd), L(bx, bz, yb - 0.4, sd), L(ax, az, ya - 0.4, sd));
      quad(S, L(ax, az, ya - 0.4, -1), L(bx, bz, yb - 0.4, -1), L(bx, bz, yb - 0.4, 1), L(ax, az, ya - 0.4, 1));
      quad(R, L(ax, az, ya, sd), L(bx, bz, yb, sd), L(bx, bz, yb + 1.1, sd), L(ax, az, ya + 1.1, sd));
      RU.push(run / 4, 0, (run + len) / 4, 0, (run + len) / 4, 1, run / 4, 0, (run + len) / 4, 1, run / 4, 1);
    }
    W?.addDeck({ ax, ay: ya - 0.2, az, bx, by: yb - 0.2, bz, hw: HW - 0.1 });
    if (q % 3 === 0) {
      const px = ax + nx * (HW - 0.3), pz = az + nz * (HW - 0.3), g0 = T.heightAt(px, pz);
      const pier = new THREE.Mesh(new THREE.BoxGeometry(0.45, ya - 0.4 - g0, 0.45), concrete);
      pier.position.set(px, (ya - 0.4 + g0) / 2, pz); grp.add(pier);
    }
    run += len;
  }
  const mesh = (P, U, mat) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    if (U) g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
    g.computeVertexNormals();
    grp.add(new THREE.Mesh(g, mat));
  };
  mesh(F, FU, paving); mesh(S, null, concrete); mesh(R, RU, railMat);
  // stairs down at both ends, straight on along the gallery
  for (const [i0, i1] of [[0, 1], [pts.length - 1, pts.length - 2]]) {
    const [ex, ez] = pts[i0], [px, pz] = pts[i1], l = Math.hypot(ex - px, ez - pz), ux = (ex - px) / l, uz = (ez - pz) / l;
    const LEN = 10, top = ys[i0], fx = ex + ux * LEN, fz = ez + uz * LEN, bot = T.heightAt(fx, fz);
    W?.addDeck({ ax: ex, ay: top - 0.2, az: ez, bx: fx, by: bot, bz: fz, hw: 1.3 });
    const steps = 18;
    for (let k = 0; k < steps; k++) {
      const t0 = k / steps, y = top + (bot - top) * (k + 1) / steps;
      const st = new THREE.Mesh(new THREE.BoxGeometry(2.6, Math.max(0.2, y - bot + 0.05), LEN / steps + 0.02), concrete);
      st.position.set(ex + ux * LEN * (t0 + 0.5 / steps), (y + bot) / 2, ez + uz * LEN * (t0 + 0.5 / steps));
      st.rotation.y = Math.atan2(ux, uz); grp.add(st);
    }
    const RS = [], RSU = [];
    for (const sd of [-1, 1]) {
      const ox = uz * 1.3 * sd, oz = -ux * 1.3 * sd;
      quad(RS, [ex + ox, top, ez + oz], [fx + ox, bot, fz + oz], [fx + ox, bot + 1.0, fz + oz], [ex + ox, top + 1.0, ez + oz]);
      RSU.push(0, 0, LEN / 4, 0, LEN / 4, 1, 0, 0, LEN / 4, 1, 0, 1);
    }
    mesh(RS, RSU, railMat);
  }
  // footbridges across the street to the east side, level with the gallery, with blue sides
  for (const [[ax, az], [bx, bz]] of [[[12031.6, 10261.3], [12039.7, 10264.8]], [[12015.5, 10302.1], [12023.9, 10305.8]], [[11997.4, 10340.1], [12004.8, 10343.7]]]) {
    const ux = bx - ax, uz = bz - az, l = Math.hypot(ux, uz), dx = ux / l, dz = uz / l;
    const sx = ax + dx * (HW - 0.2), sz = az + dz * (HW - 0.2), ex = ax + dx * 16, ez = az + dz * 16;
    const y = galleryY(ax, az), mx = (sx + ex) / 2, mz = (sz + ez) / 2, len = Math.hypot(ex - sx, ez - sz), rot = Math.atan2(dx, dz);
    W?.addDeck({ ax: sx, ay: y - 0.2, az: sz, bx: ex, by: y - 0.2, bz: ez, hw: 1.2 });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.35, len), concrete); deck.position.set(mx, y - 0.18, mz); deck.rotation.y = rot; grp.add(deck);
    const top = new THREE.Mesh(new THREE.PlaneGeometry(2.5, len), paving); top.rotation.set(-Math.PI / 2, 0, rot); top.position.set(mx, y + 0.005, mz); grp.add(top);
    const BR = [], BRU = [];
    for (const s of [-1, 1]) {
      const ox = Math.cos(rot) * 1.28 * s, oz = -Math.sin(rot) * 1.28 * s;
      quad(BR, [sx + ox, y, sz + oz], [ex + ox, y, ez + oz], [ex + ox, y + 1.05, ez + oz], [sx + ox, y + 1.05, sz + oz]);
      BRU.push(0, 0, len / 4, 0, len / 4, 1, 0, 0, len / 4, 1, 0, 1);
      const hand = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, len), blue);
      hand.position.set(mx + ox, y + 1.08, mz + oz); hand.rotation.y = rot; grp.add(hand);
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.4, len), blue);
      beam.position.set(mx + ox, y - 0.2, mz + oz); beam.rotation.y = rot; grp.add(beam);
    }
    mesh(BR, BRU, railMat);
  }
  // light columns: white, with a glowing slot
  const white = new THREE.MeshLambertMaterial({ color: 0xf1f1ee });
  const glow = new THREE.MeshBasicMaterial({ color: 0xfff6e0 });
  const main = [[11998.7, 10360.1], [12011.2, 10332.6], [12023.9, 10305.8], [12037.0, 10273.0], [12045.0, 10248.1], [12050.1, 10225.4], [12054.9, 10201.0]];
  for (let k = 0; k + 1 < main.length; k++) {
    const [ax, az] = main[k], [bx, bz] = main[k + 1], len = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / len, uz = (bz - az) / len;
    for (let d = 4; d < len; d += 13) {
      const x = ax + ux * d + uz * 3.2, z = az + uz * d - ux * 3.2, g0 = T.heightAt(x, z);
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.5, 7, 0.5), white); col.position.set(x, g0 + 3.5, z); col.rotation.y = Math.atan2(ux, uz); grp.add(col);
      const slot = new THREE.Mesh(new THREE.BoxGeometry(0.52, 5.2, 0.16), glow); slot.position.set(x, g0 + 4.0, z); slot.rotation.y = Math.atan2(ux, uz) + Math.PI / 2; grp.add(slot);
    }
  }
  scene.add(grp);
}

// Mariken van Nieumeghen (Vera van Hasselt, 1957) on the Grote Markt: bronze, on a stepped stone base
function mariken(scene, T) {
  const x = 11821.7, z = 10109.6, g0 = T.heightAt(x, z);
  const grp = new THREE.Group();
  const stone = new THREE.MeshLambertMaterial({ color: 0x8e9194 });
  [[1.9, 0.55], [1.6, 0.55], [1.3, 0.55], [1.0, 0.55]].forEach(([w, h], k) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, w * 0.75), stone); m.position.set(0, h / 2 + k * h, -(1.9 - w) * 0.25); grp.add(m);
  });
  const bronze = new THREE.MeshPhongMaterial({ color: 0x3d4a3c, shininess: 40, specular: 0x556655 });
  const top = 2.2;
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.36, 0.95, 10), bronze); skirt.position.y = top + 0.75; grp.add(skirt);
  for (const s of [-0.09, 0.09]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.32, 6), bronze); l.position.set(s, top + 0.16, 0); grp.add(l); }
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.19, 0.6, 10), bronze); torso.position.y = top + 1.5; grp.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), bronze); head.scale.set(1, 1.25, 1); head.position.y = top + 1.97; grp.add(head);
  // right hand to her face, left arm down holding a bundle
  const arm1 = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.6, 6), bronze); arm1.position.set(0.1, top + 1.72, 0.12); arm1.rotation.set(-1.2, 0, 0.5); grp.add(arm1);
  const arm2 = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.65, 6), bronze); arm2.position.set(-0.21, top + 1.42, 0); arm2.rotation.z = 0.12; grp.add(arm2);
  const bundle = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.03, 5, 10), bronze); bundle.position.set(-0.25, top + 1.05, 0.06); grp.add(bundle);
  grp.position.set(x, g0, z);
  grp.rotation.y = Math.PI * 0.9;
  scene.add(grp);
}

// a facade drawn on canvas, mapped onto one wall from (ax,az) to (bx,bz), facing out of the building
function facadePlane(ax, az, bx, bz, y0, h, tex, out) {
  const len = Math.hypot(bx - ax, bz - az);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(len, h), new THREE.MeshLambertMaterial({ map: tex, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide }));
  m.position.set((ax + bx) / 2 + out[0] * 0.06, y0 + h / 2, (az + bz) / 2 + out[1] * 0.06);
  m.lookAt(m.position.x + out[0], m.position.y, m.position.z + out[1]);
  return m;
}
// red brick with light stone bands (speklagen), as on the Waag and the Kerkboog
function bandBrick(g, x, y, w, h, scale = 1) {
  g.fillStyle = '#9a4a34'; g.fillRect(x, y, w, h);
  for (let yy = y; yy < y + h; yy += 3 * scale) for (let xx = x + ((yy / (3 * scale)) % 2) * 4 * scale; xx < x + w; xx += 8 * scale) {
    g.fillStyle = `hsl(12,${40 + Math.random() * 12}%,${33 + Math.random() * 8}%)`; g.fillRect(xx, yy, 7 * scale, 2.2 * scale);
  }
  for (let yy = y + 10 * scale; yy < y + h; yy += 18 * scale) { g.fillStyle = '#c4b49a'; g.fillRect(x, yy, w, 2.4 * scale); }
}
function crossWindow(g, x, y, w, h, shutters = true) {
  g.fillStyle = '#e8e2d4'; g.fillRect(x - 3, y - 3, w + 6, h + 6);
  g.fillStyle = '#2a3138'; g.fillRect(x, y, w, h);
  g.fillStyle = 'rgba(150,170,180,.35)'; for (let k = 0; k < 6; k++) g.fillRect(x + 2, y + 2 + k * h / 6, w - 4, 1);
  g.fillStyle = '#e8e2d4'; g.fillRect(x + w / 2 - 2, y, 4, h); g.fillRect(x, y + h * 0.4, w, 4);
  if (shutters) { g.fillStyle = '#a3162a'; g.fillRect(x - w * 0.45 - 4, y, w * 0.42, h * 0.4); g.fillRect(x + w + 4, y, w * 0.42, h * 0.4); }
}
function stepGable(g, cx, base, w, h) {
  // a Renaissance gable with scrolls, finials and a round window
  g.fillStyle = '#9a4a34';
  g.beginPath(); g.moveTo(cx - w / 2, base); g.lineTo(cx - w / 2, base - h * 0.35);
  g.quadraticCurveTo(cx - w * 0.5, base - h * 0.55, cx - w * 0.3, base - h * 0.55); g.lineTo(cx - w * 0.3, base - h * 0.8);
  g.quadraticCurveTo(cx - w * 0.3, base - h * 0.95, cx - w * 0.12, base - h * 0.95); g.lineTo(cx - w * 0.12, base - h);
  g.lineTo(cx + w * 0.12, base - h); g.lineTo(cx + w * 0.12, base - h * 0.95);
  g.quadraticCurveTo(cx + w * 0.3, base - h * 0.95, cx + w * 0.3, base - h * 0.8); g.lineTo(cx + w * 0.3, base - h * 0.55);
  g.quadraticCurveTo(cx + w * 0.5, base - h * 0.55, cx + w / 2, base - h * 0.35); g.lineTo(cx + w / 2, base); g.closePath(); g.fill();
  g.save(); g.clip(); bandBrick(g, cx - w / 2, base - h, w, h); g.restore();
  g.fillStyle = '#d9cdb6';
  for (const [dx, dy] of [[-0.5, 0.35], [0.5, 0.35], [-0.3, 0.8], [0.3, 0.8], [0, 1]]) { g.fillRect(cx + dx * w - 3, base - dy * h - 14, 6, 14); g.beginPath(); g.arc(cx + dx * w, base - dy * h - 16, 4, 0, 7); g.fill(); }
  g.fillStyle = '#2a3138'; g.beginPath(); g.arc(cx, base - h * 0.78, w * 0.07, 0, 7); g.fill();
  g.strokeStyle = '#d9cdb6'; g.lineWidth = 3; g.stroke();
  crossWindow(g, cx - w * 0.12, base - h * 0.5, w * 0.24, h * 0.3);
}

// De Waag (Boterwaag, 1612) on the Grote Markt: brick with stone bands, a steep slate hipped roof with
// dormers and two ornate gables, a double flight of steps to the first floor, red shutters, café umbrellas
function waag(scene, T) {
  const A = [11823.2, 10084.1], B = [11845.3, 10102.5], C = [11852.0, 10095.6], D = [11833.9, 10074.0];
  const L = Math.hypot(B[0] - A[0], B[1] - A[1]), ux = (B[0] - A[0]) / L, uz = (B[1] - A[1]) / L;
  const nx = -uz, nz = ux;   // out of the front, towards the market
  const Dp = 14, g0 = T.heightAt((A[0] + C[0]) / 2, (A[1] + C[1]) / 2) - 0.3, E = 9.6, R = 19;
  const grp = new THREE.Group();
  const P = (a, d, y = 0) => [A[0] + ux * a - nx * d, g0 + y, A[1] + uz * a - nz * d];
  const front = canvasTex(1024, 352, (g, w, h) => {
    bandBrick(g, 0, 0, w, h, 2.2);
    g.fillStyle = '#b8ae9c'; g.fillRect(0, h - 30, w, 30);                       // stone plinth
    // ground floor: arched windows and the big arched door on the right
    for (let k = 0; k < 6; k++) {
      const x = 70 + k * 120, y = h - 125;
      g.fillStyle = '#d9cdb6'; g.beginPath(); g.arc(x + 30, y + 8, 38, Math.PI, 0); g.fill();
      g.fillStyle = '#2a3138'; g.fillRect(x, y, 60, 90); g.beginPath(); g.arc(x + 30, y + 2, 30, Math.PI, 0); g.fill();
    }
    g.fillStyle = '#d9cdb6'; g.beginPath(); g.arc(850, h - 150, 72, Math.PI, 0); g.fill();
    g.fillStyle = '#e0781f'; g.beginPath(); g.arc(850, h - 150, 62, Math.PI, 0); g.fill();
    g.fillStyle = '#3a2418'; g.fillRect(790, h - 150, 120, 120);
    g.fillStyle = '#fff'; g.font = '700 22px Georgia, serif'; g.textAlign = 'center'; g.fillText('De Waagh', 850, h - 175);
    // first floor: cross windows with red shutters, coats of arms
    for (let k = 0; k < 7; k++) crossWindow(g, 60 + k * 132 + (k > 3 ? 20 : 0), 92, 56, 92);
    g.fillStyle = '#d8b24a'; for (const x of [300, 560]) { g.beginPath(); g.arc(x, 150, 18, 0, 7); g.fill(); }
    g.fillStyle = '#d9cdb6'; g.fillRect(0, 0, w, 14); g.fillRect(0, 196, w, 8);   // cornice and string course
  }, false);
  const side = canvasTex(512, 352, (g, w, h) => {
    bandBrick(g, 0, 0, w, h, 2.2); g.fillStyle = '#b8ae9c'; g.fillRect(0, h - 30, w, 30);
    for (let k = 0; k < 3; k++) { crossWindow(g, 60 + k * 150, 92, 56, 92); crossWindow(g, 60 + k * 150, 230, 56, 80, false); }
    g.fillStyle = '#d9cdb6'; g.fillRect(0, 0, w, 14);
  }, false);
  const corners = [P(0, 0), P(L, 0), P(L, Dp), P(0, Dp)];
  const out = [[nx, nz], [ux, uz], [-nx, -nz], [-ux, -uz]];
  corners.forEach((c, k) => {
    const d = corners[(k + 1) % 4];
    grp.add(facadePlane(c[0], c[2], d[0], d[2], g0, E, k % 2 ? side : front, out[k]));
  });
  // hipped slate roof
  const roofMat = new THREE.MeshLambertMaterial({ map: slateTex(), side: THREE.DoubleSide });
  const r0 = P(Dp / 2, Dp / 2, R), r1 = P(L - Dp / 2, Dp / 2, R);
  const e = corners.map(c => [c[0], g0 + E, c[2]]);
  const tri = [e[0], e[1], r1, e[0], r1, r0, e[1], e[2], r1, e[2], e[3], r0, e[2], r0, r1, e[3], e[0], r0].flat();
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(tri, 3));
  rg.setAttribute('uv', new THREE.Float32BufferAttribute(tri.flatMap((v, i) => i % 3 === 0 ? [v / 3] : i % 3 === 1 ? [v / 3] : []), 2));
  rg.computeVertexNormals(); grp.add(new THREE.Mesh(rg, roofMat));
  // two ornate gables standing up from the front eaves, and small dormers with red shutters
  const gableTex = canvasTex(256, 384, (g, w, h) => { g.clearRect(0, 0, w, h); stepGable(g, w / 2, h, w, h); }, false);
  for (const a of [0.24, 0.6]) {
    const c0 = P(L * a - 2.6, -0.1, E), c1 = P(L * a + 2.6, -0.1, E);
    const gp = facadePlane(c0[0], c0[2], c1[0], c1[2], g0 + E - 0.2, 7.8, gableTex, [nx, nz]); grp.add(gp);
    const back = new THREE.Mesh(new THREE.BoxGeometry(5.2, 5, 4), new THREE.MeshLambertMaterial({ color: 0x8c4532 }));
    const p = P(L * a, 2.2, E + 2.4); back.position.set(p[0], p[1], p[2]); back.rotation.y = Math.atan2(ux, uz) + Math.PI / 2; grp.add(back);
  }
  const dormer = canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#e8e2d4'; g.fillRect(0, 0, w, h); crossWindow(g, 18, 10, 28, 44); }, false);
  for (const a of [0.08, 0.42, 0.8, 0.93]) {
    const p = P(L * a, 2.4, E + 2.6);
    const dm = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.9, 1.6), new THREE.MeshLambertMaterial({ map: dormer }));
    dm.position.set(p[0], p[1], p[2]); dm.rotation.y = Math.atan2(ux, uz) + Math.PI / 2; grp.add(dm);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(1.25, 1.6, 4), roofMat); cap.position.set(p[0], p[1] + 1.75, p[2]); cap.rotation.y = Math.atan2(ux, uz) + Math.PI / 4; grp.add(cap);
  }
  // the double flight of steps up to the first floor, with a balustrade
  const stone = new THREE.MeshLambertMaterial({ color: 0xb8ae9c });
  for (const [a0, dir] of [[0.08, 1], [0.42, -1]]) {
    for (let k = 0; k < 10; k++) {
      const a = L * a0 + dir * k * 0.55, p = P(a, -1.3, 0);
      const st = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.36 * (k + 1), 1.9), stone);
      st.position.set(p[0], g0 + 0.18 * (k + 1), p[2]); st.rotation.y = Math.atan2(ux, uz) + Math.PI / 2; grp.add(st);
    }
  }
  const land = P(L * 0.25, -1.3, 3.6);
  const landing = new THREE.Mesh(new THREE.BoxGeometry(L * 0.12, 0.3, 2.2), stone); landing.position.set(land[0], land[1], land[2]); landing.rotation.y = Math.atan2(ux, uz) + Math.PI / 2; grp.add(landing);
  const bal = new THREE.Mesh(new THREE.BoxGeometry(L * 0.36, 0.9, 0.15), stone);
  const bp = P(L * 0.25, -2.3, 4.1); bal.position.set(bp[0], bp[1], bp[2]); bal.rotation.y = Math.atan2(ux, uz) + Math.PI / 2; grp.add(bal);
  // the terrace: red umbrellas over tables
  const red = new THREE.MeshLambertMaterial({ color: 0xa8141c, side: THREE.DoubleSide }), dark = new THREE.MeshLambertMaterial({ color: 0x2b2b2b });
  for (let k = 0; k < 6; k++) {
    const p = P(2.5 + k * (L - 5) / 5, -6.5, 0);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 5), dark); pole.position.set(p[0], g0 + 1.3, p[2]); grp.add(pole);
    const top = new THREE.Mesh(new THREE.ConeGeometry(2.4, 0.7, 4, 1, true), red); top.position.set(p[0], g0 + 2.65, p[2]); top.rotation.y = Math.atan2(ux, uz) + Math.PI / 4; grp.add(top);
    const tb = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.05, 0.8), new THREE.MeshLambertMaterial({ color: 0x8a6a48 })); tb.position.set(p[0] + 0.6, g0 + 0.75, p[2]); grp.add(tb);
  }
  scene.add(grp);
}

// Kerkboog: the gate from the Grote Markt to the Stevenskerk, two pointed arches on a column in grey stone,
// golden plaques, brick above with red-shuttered windows and a Renaissance gable
function kerkboog(scene, T) {
  // the gate faces east onto the market, with the church behind it to the west (3D BAG outline)
  const A = [11810.1, 10103.1], B = [11814.5, 10092.2], Bk = [11803.2, 10087.7], Ak = [11798.8, 10098.5];
  const g0 = T.heightAt((A[0] + Bk[0]) / 2, (A[1] + Bk[1]) / 2) - 0.3, E = 12.5;
  const grp = new THREE.Group();
  const L = Math.hypot(B[0] - A[0], B[1] - A[1]), ux = (B[0] - A[0]) / L, uz = (B[1] - A[1]) / L;
  const nx = (A[0] + B[0]) / 2 - (Ak[0] + Bk[0]) / 2, nz = (A[1] + B[1]) / 2 - (Ak[1] + Bk[1]) / 2, nl = Math.hypot(nx, nz);
  const front = canvasTex(512, 1024, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const gy = h * 0.4;                                     // top of the walls, gable above
    bandBrick(g, 0, gy, w, h * 0.6, 2);
    g.fillStyle = '#8e8a82'; g.fillRect(0, h * 0.62, w, h * 0.38);
    for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.08})`; g.fillRect(Math.random() * w, h * 0.62 + Math.random() * h * 0.38, 30, 12); }
    // two pointed arches with a column between: cut out, so you can walk through
    const arch = (cx, r, top) => { g.beginPath(); g.moveTo(cx - r, h); g.lineTo(cx - r, h * 0.82); g.quadraticCurveTo(cx - r, top + 30, cx, top); g.quadraticCurveTo(cx + r, top + 30, cx + r, h * 0.82); g.lineTo(cx + r, h); g.fill(); };
    // moulded stone frames around the two pointed arches, then the openings themselves
    g.fillStyle = '#b9b2a2'; for (const cx of [w * 0.29, w * 0.71]) arch(cx, 92, h * 0.665);
    g.fillStyle = '#6e6a62'; for (const cx of [w * 0.29, w * 0.71]) arch(cx, 84, h * 0.68);
    g.globalCompositeOperation = 'destination-out';
    for (const cx of [w * 0.29, w * 0.71]) arch(cx, 76, h * 0.695);
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#c9c2b2'; g.fillRect(w / 2 - 18, h * 0.72, 36, h * 0.28); g.fillStyle = '#d8d0bf'; g.fillRect(w / 2 - 26, h * 0.715, 52, 14);
    // golden plaques and the windows with red shutters
    g.fillStyle = '#c8a23a'; g.fillRect(w * 0.12, h * 0.6, w * 0.22, 26); g.fillRect(w * 0.66, h * 0.6, w * 0.22, 26);
    for (let k = 0; k < 3; k++) crossWindow(g, w * 0.14 + k * w * 0.3, h * 0.45, 70, 110);
    g.fillStyle = '#d9cdb6'; g.fillRect(0, h * 0.42, w, 6); g.fillRect(0, h * 0.58, w, 6);
    stepGable(g, w / 2, gy + 4, w * 0.92, gy - 10);
  }, false);
  const out = [nx / nl, nz / nl];
  const plane = facadePlane(A[0], A[1], B[0], B[1], g0, E * 1.75, front, out); grp.add(plane);
  const back = facadePlane(Ak[0], Ak[1], Bk[0], Bk[1], g0, E * 1.75, front, [-out[0], -out[1]]); grp.add(back);
  // side walls above the passage, and the roof between the two gables
  const brick = new THREE.MeshLambertMaterial({ map: brickTex('#8f4a36'), side: THREE.DoubleSide });
  for (const [p, q] of [[A, Ak], [B, Bk]]) grp.add(prism([p, q, [q[0] + 0.01, q[1] + 0.01], [p[0] + 0.01, p[1] + 0.01]], g0, g0 + E, brick, 3, 3));
  const roofMat = new THREE.MeshLambertMaterial({ map: slateTex(), side: THREE.DoubleSide });
  const ridge = (p, q) => [(p[0] + q[0]) / 2, g0 + E + 6.5, (p[1] + q[1]) / 2];
  const r0 = ridge(A, B), r1 = ridge(Ak, Bk);
  const tri = [[A[0], g0 + E, A[1]], [Ak[0], g0 + E, Ak[1]], r1, [A[0], g0 + E, A[1]], r1, r0, [B[0], g0 + E, B[1]], r0, r1, [B[0], g0 + E, B[1]], r1, [Bk[0], g0 + E, Bk[1]]].flat();
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(tri, 3));
  rg.setAttribute('uv', new THREE.Float32BufferAttribute(tri.flatMap((v, i) => i % 3 === 0 ? [v / 3] : i % 3 === 1 ? [v / 3] : []), 2));
  rg.computeVertexNormals(); grp.add(new THREE.Mesh(rg, roofMat));
  // the vault over the passage
  const vault = prism([A, B, Bk, Ak], g0 + 7.1, g0 + 7.2, brick, 3, 3, new THREE.MeshLambertMaterial({ color: 0x3a3632, side: THREE.DoubleSide }));
  grp.add(vault);
  scene.add(grp);
}

// Mariënburgkapel (1431), next to the library: a slender Gothic brick chapel with buttresses,
// tall pointed windows, a steep slate roof and a small spire on the ridge
function marienburgkapel(scene, T) {
  const p0 = [12008.95, 10372.15], p1 = [12037.6, 10387.05];
  const L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), ux = (p1[0] - p0[0]) / L, uz = (p1[1] - p0[1]) / L, W = 9.4;
  const g0 = T.heightAt((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2) - 0.3, E = 11, R = 21;
  const grp = new THREE.Group();
  const wall = new THREE.MeshLambertMaterial({ map: gothicTex('#94523c', '#252b31') });
  const plain = new THREE.MeshLambertMaterial({ map: brickTex('#8d4c38'), side: THREE.DoubleSide });
  const roof = new THREE.MeshLambertMaterial({ map: slateTex(), side: THREE.DoubleSide });
  // the nave, a five-sided east end, and the roof (built along the local x axis, then turned into place)
  const apse = [[L - 2.6, -W / 2], [L, -W / 4], [L + 0.4, 0], [L, W / 4], [L - 2.6, W / 2]];
  grp.add(prism([[0, -W / 2], ...apse, [0, W / 2]], g0, g0 + E, wall, 4.6, 11));
  grp.add(gable(0, -W / 2, L - 2.6, W / 2, g0 + E, g0 + R, true, roof, plain));
  const cone = new THREE.Mesh(new THREE.ConeGeometry(W * 0.58, R - E, 5, 1, true), roof);
  cone.rotation.y = Math.PI / 2; cone.scale.set(1, 1, 1); cone.position.set(L - 2.6, g0 + (E + R) / 2, 0); grp.add(cone);
  // buttresses between the windows
  for (let a = 2.3; a < L - 1; a += 4.6) for (const s of [-1, 1]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.9, E - 1, 1.2), plain);
    b.position.set(a, g0 + (E - 1) / 2, s * (W / 2 + 0.5)); grp.add(b);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.3, 1.3), new THREE.MeshLambertMaterial({ color: 0xc9c0ae }));
    cap.position.set(a, g0 + E - 0.85, s * (W / 2 + 0.5)); cap.rotation.x = s * 0.5; grp.add(cap);
  }
  // a slender spire on the ridge, towards the west end
  const lead = new THREE.MeshLambertMaterial({ color: 0x4f5960 });
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 2.2, 8), lead); drum.position.set(L * 0.22, g0 + R + 0.4, 0); grp.add(drum);
  const spire = new THREE.Mesh(new THREE.ConeGeometry(1.0, 7, 8), lead); spire.position.set(L * 0.22, g0 + R + 5, 0); grp.add(spire);
  const gold = new THREE.MeshPhongMaterial({ color: 0xd4a73a, shininess: 90 });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.25, 8, 6), gold); ball.position.set(L * 0.22, g0 + R + 8.7, 0); grp.add(ball);
  grp.position.set(p0[0], 0, p0[1]);
  grp.rotation.y = Math.atan2(-uz, ux);
  scene.add(grp);
}

// Station Nijmegen (1954, Van Ravesteyn): the tall brick clock tower and the new entrance under a wide,
// curved canopy with the name of the town on top
// the hands of the station clocks, set from the game's clock
const towerClocks = [];
export function setTowerClocks(hours) {
  const h = ((hours % 12) + 12) % 12, m = hours % 1;
  for (const c of towerClocks) { c.hr.rotation.z = -h / 12 * Math.PI * 2; c.mn.rotation.z = -m * Math.PI * 2; }
}
function station(scene, T) {
  const grp = new THREE.Group();
  const tx = 11103.5, tz = 10640.5, g0 = T.heightAt(tx, tz) - 0.3, H = 32, S = 7;
  const brick = new THREE.MeshLambertMaterial({ map: canvasTex(128, 256, (g, w, h) => {
    g.fillStyle = '#6e3626'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 4) for (let x = (y / 4) % 2 ? -5 : 0; x < w; x += 10) { g.fillStyle = `hsl(10,${38 + Math.random() * 10}%,${24 + Math.random() * 7}%)`; g.fillRect(x + 1, y + 1, 8, 2.5); }
    g.fillStyle = 'rgba(0,0,0,.35)'; for (const x of [30, 62, 94]) g.fillRect(x, 40, 6, 170);
  }) });
  // the shaft, a stone band under the clocks, the clock storey and a crown of ornaments
  grp.add(prism(rect(tx - S / 2, tz - S / 2, tx + S / 2, tz + S / 2), g0, g0 + H - 6, brick, 7, 26));
  const stone = new THREE.MeshLambertMaterial({ color: 0xcfc6b4 });
  grp.add(prism(rect(tx - S / 2 - 0.25, tz - S / 2 - 0.25, tx + S / 2 + 0.25, tz + S / 2 + 0.25), g0 + H - 6, g0 + H - 5.6, stone, 3, 3));
  const clockTex = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#6e3626'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#e9e4d8'; g.fillRect(30, 30, 196, 196);
    g.fillStyle = '#2d4d7a'; g.fillRect(44, 44, 168, 168);
    g.fillStyle = '#f4f1ea'; g.beginPath(); g.arc(128, 128, 70, 0, 7); g.fill();
    g.strokeStyle = '#1d2a3a'; g.lineWidth = 5;
    for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; g.beginPath(); g.moveTo(128 + Math.sin(a) * 58, 128 - Math.cos(a) * 58); g.lineTo(128 + Math.sin(a) * 68, 128 - Math.cos(a) * 68); g.stroke(); }
    g.lineWidth = 7; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + 34, 128 - 20); g.moveTo(128, 128); g.lineTo(128 - 8, 128 - 56); g.stroke();
  }, false);
  grp.add(prism(rect(tx - S / 2, tz - S / 2, tx + S / 2, tz + S / 2), g0 + H - 5.6, g0 + H, brick, 7, 26));
  // four dials whose hands show the time of the game
  const dial = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#e9e4d8'; g.fillRect(24, 24, 208, 208);
    g.fillStyle = '#2d4d7a'; g.fillRect(36, 36, 184, 184);
    g.fillStyle = '#f4f1ea'; g.beginPath(); g.arc(128, 128, 78, 0, 7); g.fill();
    g.strokeStyle = '#1d2a3a'; g.lineWidth = 6;
    for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2, r0 = k % 3 ? 64 : 56; g.beginPath(); g.moveTo(128 + Math.sin(a) * r0, 128 - Math.cos(a) * r0); g.lineTo(128 + Math.sin(a) * 74, 128 - Math.cos(a) * 74); g.stroke(); }
  }, false);
  const dialMat = new THREE.MeshLambertMaterial({ map: dial, transparent: true, alphaTest: 0.5 });
  const handMat = new THREE.MeshLambertMaterial({ color: 0x1d2a3a });
  const hand = (w, l) => { const g = new THREE.BoxGeometry(w, l, 0.05); g.translate(0, l / 2 - 0.12, 0); return new THREE.Mesh(g, handMat); };
  for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const face = new THREE.Group();
    face.position.set(tx + nx * (S / 2 + 0.03), g0 + H - 2.8, tz + nz * (S / 2 + 0.03));
    face.rotation.y = Math.atan2(nx, nz);
    face.add(new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.6), dialMat));
    const hr = hand(0.2, 1.05), mn = hand(0.13, 1.5);
    hr.position.z = 0.04; mn.position.z = 0.08;
    face.add(hr, mn);
    towerClocks.push({ hr, mn });
    grp.add(face);
  }
  void clockTex;
  grp.add(prism(rect(tx - S / 2 - 0.3, tz - S / 2 - 0.3, tx + S / 2 + 0.3, tz + S / 2 + 0.3), g0 + H, g0 + H + 0.6, stone, 3, 3, stone));
  for (let k = 0; k < 16; k++) {
    const side = Math.floor(k / 4), t = (k % 4 + 0.5) / 4 - 0.5;
    const [ox, oz] = [[t * S, -S / 2], [S / 2, t * S], [-t * S, S / 2], [-S / 2, -t * S]][side];
    const orn = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.1, 0.6), stone); orn.position.set(tx + ox, g0 + H + 1.1, tz + oz); grp.add(orn);
    const top = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6), stone); top.position.set(tx + ox, g0 + H + 1.9, tz + oz); grp.add(top);
  }
  // the entrance: glass front under a wide canopy with a curved cream edge
  const a = [11117.0, 10628.0], b = [11126.0, 10566.0];
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len, nx = -uz, nz = ux;
  const out = nx > 0 ? [nx, nz] : [-nx, -nz];
  const gy = T.heightAt((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) - 0.2;
  const glass = canvasTex(512, 128, (g, w, h) => {
    g.fillStyle = '#2b3a46'; g.fillRect(0, 0, w, h);
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(170,200,215,.45)'); gr.addColorStop(1, 'rgba(40,60,70,.1)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1b2227'; for (let x = 0; x < w; x += 32) g.fillRect(x, 0, 3, h); g.fillRect(0, 54, w, 3);
    g.fillStyle = 'rgba(255,230,180,.35)'; for (let x = 8; x < w; x += 64) g.fillRect(x, 70, 18, 50);
  });
  glass.repeat.set(len / 16, 1);
  const front = new THREE.Mesh(new THREE.PlaneGeometry(len, 6.5), new THREE.MeshLambertMaterial({ map: glass, side: THREE.DoubleSide }));
  front.position.set((a[0] + b[0]) / 2 + out[0] * 0.3, gy + 3.25, (a[1] + b[1]) / 2 + out[1] * 0.3);
  front.lookAt(front.position.x + out[0], front.position.y, front.position.z + out[1]); grp.add(front);
  const cream = new THREE.MeshLambertMaterial({ color: 0xd8cfb5, side: THREE.DoubleSide });
  const dark = new THREE.MeshLambertMaterial({ color: 0x3d3a36, side: THREE.DoubleSide });
  const D = 11, cy = gy + 7;
  const slab = new THREE.Mesh(new THREE.BoxGeometry(len + 6, 0.5, D), dark);
  slab.position.set((a[0] + b[0]) / 2 + out[0] * D / 2, cy, (a[1] + b[1]) / 2 + out[1] * D / 2);
  slab.rotation.y = Math.atan2(out[0], out[1]); grp.add(slab);
  // the curved edge: a band that swoops up towards the ends
  const P = [];
  const n = 24;
  for (let k = 0; k <= n; k++) {
    const t = k / n - 0.5, x = (a[0] + b[0]) / 2 + ux * t * (len + 6) + out[0] * D, z = (a[1] + b[1]) / 2 + uz * t * (len + 6) + out[1] * D;
    const lift = Math.pow(Math.abs(t) * 2, 3) * 1.6;
    P.push([x, cy - 0.7 + lift, z, cy + 0.6 + lift]);
  }
  const E = [];
  for (let k = 0; k < n; k++) {
    const p = P[k], q = P[k + 1];
    E.push(p[0], p[1], p[2], q[0], q[1], q[2], q[0], q[3], q[2], p[0], p[1], p[2], q[0], q[3], q[2], p[0], p[3], p[2]);
  }
  const eg = new THREE.BufferGeometry(); eg.setAttribute('position', new THREE.Float32BufferAttribute(E, 3)); eg.computeVertexNormals();
  grp.add(new THREE.Mesh(eg, cream));
  for (let k = 1; k < 6; k++) {
    const t = k / 6 - 0.5, x = (a[0] + b[0]) / 2 + ux * t * len + out[0] * (D - 1.5), z = (a[1] + b[1]) / 2 + uz * t * len + out[1] * (D - 1.5);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, cy - gy, 8), dark); col.position.set(x, (cy + gy) / 2, z); grp.add(col);
  }
  // the name of the town on the canopy
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(12, 2.2), new THREE.MeshLambertMaterial({ map: canvasTex(512, 96, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.fillStyle = '#26368a'; g.font = '700 80px Barlow, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Nijmegen', w / 2, h / 2 + 4);
  }, false), transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, emissive: 0x0a1230 }));
  const sp = [(a[0] + b[0]) / 2 + out[0] * 4 + ux * 6, cy + 1.6, (a[1] + b[1]) / 2 + out[1] * 4 + uz * 6];
  sign.position.set(...sp); sign.lookAt(sp[0] + out[0], sp[1], sp[2] + out[1]); grp.add(sign);
  scene.add(grp);
}

// Keizer Karelplein: the big roundabout with a fountain in the middle of its green island
function keizerKarelplein(scene, T) {
  const cx = 11551, cz = 10722, g0 = T.heightAt(cx, cz);
  const grp = new THREE.Group();
  const stone = new THREE.MeshLambertMaterial({ color: 0xbdb6a8 });
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(13, 13.4, 0.7, 40, 1, true), stone); rim.position.set(cx, g0 + 0.35, cz); grp.add(rim);
  const top = new THREE.Mesh(new THREE.RingGeometry(12.4, 13.2, 40), stone); top.rotation.x = -Math.PI / 2; top.position.set(cx, g0 + 0.71, cz); grp.add(top);
  const water = new THREE.Mesh(new THREE.CircleGeometry(12.5, 40), new THREE.MeshPhongMaterial({ color: 0x3f7f96, shininess: 90, specular: 0x99bbcc, transparent: true, opacity: 0.9 }));
  water.rotation.x = -Math.PI / 2; water.position.set(cx, g0 + 0.5, cz); grp.add(water);
  // jets: a ring of plumes around a tall one in the middle
  const jetMat = new THREE.MeshLambertMaterial({ color: 0xeaf4f8, transparent: true, opacity: 0.65, depthWrite: false });
  const jets = [];
  const jet = (x, z, h, r) => { const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 8, 1, true), jetMat); m.position.set(x, g0 + 0.5 + h / 2, z); m.rotation.x = Math.PI; grp.add(m); jets.push(m); };
  jet(cx, cz, 9, 1.1);
  for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; jet(cx + Math.cos(a) * 7.5, cz + Math.sin(a) * 7.5, 3.5, 0.45); }
  grp.userData.jets = jets;
  grp.onBeforeRender = () => {};
  const t0 = performance.now();
  const anim = () => { const t = (performance.now() - t0) / 1000; jets.forEach((m, i) => { m.scale.y = 0.85 + 0.15 * Math.sin(t * 2.3 + i); }); requestAnimationFrame(anim); };
  requestAnimationFrame(anim);
  scene.add(grp);
}

// Goffertstadion (NEC): the pitch with its markings, four stands in red, green and black under
// cantilevered roofs, floodlights in the corners, and the name on the main entrance
function goffertstadion(scene, T) {
  const A = [10094.7, 12935.0], B = [10010.0, 12855.0], C = [9957.2, 12910.6];
  const L = Math.hypot(B[0] - A[0], B[1] - A[1]), Wd = Math.hypot(C[0] - B[0], C[1] - B[1]);
  const ux = (B[0] - A[0]) / L, uz = (B[1] - A[1]) / L, vx = (C[0] - B[0]) / Wd, vz = (C[1] - B[1]) / Wd;
  const cx = (A[0] + C[0]) / 2, cz = (A[1] + C[1]) / 2, g0 = T.heightAt(cx, cz);
  const grp = new THREE.Group();
  // pitch: mowing stripes and the lines of a 105 x 68 field
  const pitchTex = canvasTex(1024, 680, (g, w, h) => {
    for (let k = 0; k < 18; k++) { g.fillStyle = k % 2 ? '#3f8a3a' : '#4a9a42'; g.fillRect(k * w / 18, 0, w / 18 + 1, h); }
    const sx = w / L, sy = h / Wd, ox = (L - 105) / 2 * sx, oy = (Wd - 68) / 2 * sy;
    g.strokeStyle = '#f4f4f0'; g.lineWidth = 3;
    g.strokeRect(ox, oy, 105 * sx, 68 * sy);
    g.beginPath(); g.moveTo(w / 2, oy); g.lineTo(w / 2, oy + 68 * sy); g.stroke();
    g.beginPath(); g.arc(w / 2, h / 2, 9.15 * sx, 0, 7); g.stroke();
    for (const side of [0, 1]) {
      const x0 = side ? ox + 105 * sx : ox, dir = side ? -1 : 1;
      g.strokeRect(Math.min(x0, x0 + dir * 16.5 * sx), h / 2 - 20.15 * sy, 16.5 * sx, 40.3 * sy);
      g.strokeRect(Math.min(x0, x0 + dir * 5.5 * sx), h / 2 - 9.15 * sy, 5.5 * sx, 18.3 * sy);
      g.fillStyle = '#f4f4f0'; g.fillRect(x0 - (side ? 6 : 0), h / 2 - 3.66 * sy, 6, 7.32 * sy);
    }
  }, false);
  const pitch = new THREE.Mesh(new THREE.PlaneGeometry(L, Wd), new THREE.MeshLambertMaterial({ map: pitchTex, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }));
  pitch.rotation.x = -Math.PI / 2; pitch.rotation.z = -Math.atan2(uz, ux) * 1; pitch.position.set(cx, g0 + 0.2, cz);
  pitch.rotation.set(-Math.PI / 2, 0, Math.atan2(-uz, ux));
  grp.add(pitch);
  // goals
  const white = new THREE.MeshLambertMaterial({ color: 0xf4f4f0 });
  for (const sgn of [-1, 1]) {
    const gx = cx + ux * sgn * 52.5, gz = cz + uz * sgn * 52.5;
    for (const o of [-3.66, 3.66]) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.44, 0.12), white); post.position.set(gx + vx * o, g0 + 1.42, gz + vz * o); grp.add(post); }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 7.44), white); bar.position.set(gx, g0 + 2.64, gz); bar.rotation.y = Math.atan2(vx, vz); grp.add(bar);
  }
  // stands: seats rising away from the pitch, a back wall and a roof
  const seatTex = canvasTex(256, 128, (g, w, h) => {
    const cols = ['#b5121b', '#b5121b', '#1d7a34', '#111111'];
    for (let y = 0; y < h; y += 8) for (let x = 0; x < w; x += 32) { g.fillStyle = cols[Math.floor(x / 64) % cols.length]; g.fillRect(x, y, 31, 6); g.fillStyle = '#5a5a5a'; g.fillRect(x, y + 6, 32, 2); }
  });
  const seats = new THREE.MeshLambertMaterial({ map: seatTex, side: THREE.DoubleSide });
  const concrete = new THREE.MeshLambertMaterial({ color: 0x9c9a95, side: THREE.DoubleSide });
  const roofMat = new THREE.MeshLambertMaterial({ color: 0xd9dcdc, side: THREE.DoubleSide });
  const P = [], U = [], Pc = [], Pr = [];
  const quad = (arr, a, b, c, d) => arr.push(...a, ...b, ...c, ...a, ...c, ...d);
  const stand = (ox, oz, tx, tz, nx, nz, len, gap, depth, h1, roofY) => {
    // ox,oz: middle of the pitch edge; t: along the edge; n: away from the pitch
    const p = (s, d, y) => [ox + tx * s + nx * d, g0 + y, oz + tz * s + nz * d];
    const half = len / 2;
    quad(P, p(-half, gap, 1), p(half, gap, 1), p(half, gap + depth, h1), p(-half, gap + depth, h1));
    U.push(0, 0, len / 8, 0, len / 8, depth / 4, 0, 0, len / 8, depth / 4, 0, depth / 4);
    quad(Pc, p(-half, gap, 0), p(half, gap, 0), p(half, gap, 1), p(-half, gap, 1));
    quad(Pc, p(-half, gap + depth, 0), p(half, gap + depth, 0), p(half, gap + depth, roofY), p(-half, gap + depth, roofY));
    for (const s of [-half, half]) quad(Pc, p(s, gap, 0), p(s, gap + depth, 0), p(s, gap + depth, roofY), p(s, gap + depth * 0.15, roofY - 2));
    quad(Pr, p(-half - 1, gap - 2, roofY - 1.2), p(half + 1, gap - 2, roofY - 1.2), p(half + 1, gap + depth + 0.5, roofY), p(-half - 1, gap + depth + 0.5, roofY));
  };
  stand(cx + vx * Wd / 2, cz + vz * Wd / 2, ux, uz, vx, vz, L - 6, 3, 18, 11, 17);          // main stand, entrance side
  stand(cx - vx * Wd / 2, cz - vz * Wd / 2, ux, uz, -vx, -vz, L - 6, 3, 15, 9, 15);
  stand(cx + ux * L / 2, cz + uz * L / 2, vx, vz, ux, uz, Wd - 6, 3, 13, 8, 13);
  stand(cx - ux * L / 2, cz - uz * L / 2, vx, vz, -ux, -uz, Wd - 6, 3, 13, 8, 13);
  const mk = (arr, uv, mat) => { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3)); if (uv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.computeVertexNormals(); grp.add(new THREE.Mesh(geo, mat)); };
  mk(P, U, seats); mk(Pc, null, concrete); mk(Pr, null, roofMat);
  // floodlights in the four corners
  const pole = new THREE.MeshLambertMaterial({ color: 0x8a8f94 });
  const lamp = new THREE.MeshBasicMaterial({ color: 0xfffbe8 });
  for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const x = cx + ux * a * (L / 2 + 14) + vx * b * (Wd / 2 + 14), z = cz + uz * a * (L / 2 + 14) + vz * b * (Wd / 2 + 14);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.7, 34, 8), pole); m.position.set(x, g0 + 17, z); grp.add(m);
    const head = new THREE.Mesh(new THREE.BoxGeometry(5, 3, 0.6), lamp); head.position.set(x, g0 + 34.5, z); head.lookAt(cx, g0, cz); grp.add(head);
  }
  // the entrance: red letters on the main building and the flag on its little tower
  const ex = (9946.6 + 10002.0) / 2, ez = (12968.2 + 12991.4) / 2, fx = 10002.0 - 9946.6, fz = 12991.4 - 12968.2, fl = Math.hypot(fx, fz);
  let nx = -fz / fl, nz = fx / fl; if ((ex + nx - cx) ** 2 + (ez + nz - cz) ** 2 < (ex - cx) ** 2 + (ez - cz) ** 2) { nx = -nx; nz = -nz; }
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(14, 1.4), new THREE.MeshLambertMaterial({ map: canvasTex(512, 52, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.fillStyle = '#d2101e'; g.font = '800 44px Barlow, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('GOFFERTSTADION', w / 2, h / 2 + 2);
  }, false), transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, emissive: 0x220000 }));
  // centred under the little tower, on the facade about 13 m in front of it
  // standing on the roof edge, facing the approach road
  const sn = [-0.42, 0.91], sy = T.heightAt(9975, 12977) + 12.3;
  sign.position.set(9975 + sn[0] * 11, sy, 12977 + sn[1] * 11); sign.lookAt(9975 + sn[0] * 40, sy, 12977 + sn[1] * 40); grp.add(sign);
  const tx = 9975, tz = 12977, tg = T.heightAt(tx, tz);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 7, 6), pole); mast.position.set(tx, tg + 22.5, tz); grp.add(mast);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.5), new THREE.MeshLambertMaterial({ map: canvasTex(48, 30, (g) => { g.fillStyle = '#c8102e'; g.fillRect(0, 0, 48, 10); g.fillStyle = '#1d8a3a'; g.fillRect(0, 10, 48, 10); g.fillStyle = '#111'; g.fillRect(0, 20, 48, 10); }, false), side: THREE.DoubleSide }));
  flag.position.set(tx + 1.25, tg + 25.2, tz); grp.add(flag);
  const t0 = performance.now();
  const wave = () => { flag.rotation.y = Math.sin((performance.now() - t0) / 400) * 0.35; requestAnimationFrame(wave); };
  requestAnimationFrame(wave);
  scene.add(grp);
}

// the police headquarters on the Stieltjesstraat: the word on the roof edge, facing the street
function politiebureau(scene, T) {
  const a = [11218.3, 10396.0], b = [11191.2, 10446.3];
  const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, ex = b[0] - a[0], ez = b[1] - a[1], l = Math.hypot(ex, ez);
  const nx = -ez / l, nz = ex / l;   // away from the building
  const out = (mx + nx - 11190) ** 2 + (mz + nz - 10386) ** 2 > (mx - 11190) ** 2 + (mz - 10386) ** 2 ? [nx, nz] : [-nx, -nz];
  const y = T.heightAt(mx, mz) + 16.2;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(13, 2.2), new THREE.MeshLambertMaterial({ map: canvasTex(512, 88, (g, w, h) => {
    g.fillStyle = '#16336e'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#c8102e'; g.fillRect(0, h - 10, w, 10);
    g.fillStyle = '#ffffff'; g.font = '800 62px Barlow, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('POLITIE', w / 2, h / 2 - 3);
  }, false), side: THREE.DoubleSide, emissive: 0x0a1428 }));
  sign.position.set(mx + out[0] * 0.6, y, mz + out[1] * 0.6); sign.lookAt(mx + out[0] * 10, y, mz + out[1] * 10);
  scene.add(sign);
  // the blue lamp by the door
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), new THREE.MeshBasicMaterial({ color: 0x3060ff }));
  lamp.position.set(mx + out[0] * 0.5 + (ex / l) * 6, T.heightAt(mx, mz) + 3.4, mz + out[1] * 0.5 + (ez / l) * 6);
  scene.add(lamp);
}

// Stadhuis Nijmegen (Burchtstraat): the post-war brick tower with its green copper onion dome
function stadhuis(scene, T) {
  const grp = new THREE.Group();
  const tx = 11987, tz = 10229, g0 = T.heightAt(tx, tz) - 0.3, H = 27, S = 5.6;
  const brick = new THREE.MeshLambertMaterial({ map: canvasTex(128, 256, (g, w, h) => {
    g.fillStyle = '#7a3a2a'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 4) for (let x = (y / 4) % 2 ? -5 : 0; x < w; x += 10) { g.fillStyle = `hsl(12,${40 + Math.random() * 10}%,${27 + Math.random() * 8}%)`; g.fillRect(x + 1, y + 1, 8, 2.5); }
    // tall louvred openings and a band of tracery under the top
    g.fillStyle = '#2a1a16'; for (const x of [34, 84]) { g.fillRect(x, 26, 12, 56); g.beginPath(); g.arc(x + 6, 26, 6, Math.PI, 0); g.fill(); }
    g.fillStyle = '#d9cfbb'; g.fillRect(0, 8, w, 4); g.fillRect(0, 96, w, 3);
    for (let x = 4; x < w; x += 16) { g.beginPath(); g.arc(x + 4, 104, 5, 0, Math.PI * 2); g.strokeStyle = '#d9cfbb'; g.lineWidth = 2; g.stroke(); }
  }) });
  grp.add(prism(rect(tx - S / 2, tz - S / 2, tx + S / 2, tz + S / 2), g0, g0 + H, brick, S, H / 2));
  const stone = new THREE.MeshLambertMaterial({ color: 0xd9cfbb });
  grp.add(prism(rect(tx - S / 2 - 0.3, tz - S / 2 - 0.3, tx + S / 2 + 0.3, tz + S / 2 + 0.3), g0 + H, g0 + H + 0.5, stone, 3, 3, stone));
  // the copper: an eight-sided drum, the onion, a little lantern and the spike
  const copper = new THREE.MeshLambertMaterial({ color: 0x5f9c82 });
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.3, 2.6, 8), copper); drum.position.set(tx, g0 + H + 1.8, tz); grp.add(drum);
  const prof = [[0.01, 0], [2.4, 0], [2.9, 1.1], [2.8, 2.2], [2.1, 3.2], [1.0, 4.0], [0.45, 4.6], [0.4, 5.0]].map(([r, y]) => new THREE.Vector2(r, y));
  const onion = new THREE.Mesh(new THREE.LatheGeometry(prof, 16), copper); onion.position.set(tx, g0 + H + 3.1, tz); grp.add(onion);
  const lant = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.3, 8), copper); lant.position.set(tx, g0 + H + 8.7, tz); grp.add(lant);
  const cap = new THREE.Mesh(new THREE.LatheGeometry([[0.01, 0], [0.7, 0], [0.5, 0.5], [0.15, 1.0], [0.05, 1.3]].map(([r, y]) => new THREE.Vector2(r, y)), 10), copper); cap.position.set(tx, g0 + H + 9.35, tz); grp.add(cap);
  const gold = new THREE.MeshLambertMaterial({ color: 0xd4a73a });
  const spike = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 2.2, 5), gold); spike.position.set(tx, g0 + H + 11.6, tz); grp.add(spike);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), gold); ball.position.set(tx, g0 + H + 11.2, tz); grp.add(ball);
  scene.add(grp);
}

// café fronts made by hand: a name board, a striped awning and two lanterns on the facade
function cafeFront(scene, T, f) {
  const P = f.at, n = f.n, t = [-n[1], n[0]];
  const y0 = T.heightAt(P[0] + n[0] * 1.5, P[1] + n[1] * 1.5);
  const at = (along, out) => [P[0] + t[0] * along + n[0] * out, P[1] + t[1] * along + n[1] * out];
  const rot = Math.atan2(n[0], n[1]);
  const grp = new THREE.Group();
  const bw = f.board, H = f.height;
  const sign = canvasTex(1024, 160, f.draw, false);
  const plain = new THREE.MeshLambertMaterial({ color: f.color });
  const board = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.84, 0.12), [plain, plain, plain, plain, new THREE.MeshLambertMaterial({ map: sign }), plain]);
  const [bx, bz] = at(0, 0.16);
  board.position.set(bx, y0 + H, bz); board.rotation.y = rot; grp.add(board);
  const stripes = canvasTex(256, 32, (g, w, h) => { for (let x = 0; x < w; x += 32) { g.fillStyle = (x / 32) % 2 ? f.stripes[1] : f.stripes[0]; g.fillRect(x, 0, 32, h); } });
  const W = bw / 2 + 0.2, D = 1.5;
  stripes.repeat.set(W * 2 / 1.2, 1);
  const awnMat = new THREE.MeshLambertMaterial({ map: stripes, side: THREE.DoubleSide });
  const quad = (a, b, c, d) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2));
    g.computeVertexNormals();
    return new THREE.Mesh(g, awnMat);
  };
  const top = y0 + H - 0.45, low = top - 0.45;
  const [l0x, l0z] = at(-W, 0.1), [r0x, r0z] = at(W, 0.1), [l1x, l1z] = at(-W, D), [r1x, r1z] = at(W, D);
  grp.add(quad([l0x, top, l0z], [r0x, top, r0z], [r1x, low, r1z], [l1x, low, l1z]));
  grp.add(quad([l1x, low, l1z], [r1x, low, r1z], [r1x, low - 0.25, r1z], [l1x, low - 0.25, l1z]));
  const frame = new THREE.MeshLambertMaterial({ color: 0x1a1a1a }), glow = new THREE.MeshBasicMaterial({ color: 0xffd27a });
  for (const s of [-1, 1]) {
    const [lx, lz] = at(s * (bw / 2 + 0.35), 0.35);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.4), frame); arm.position.set(lx - n[0] * 0.15, y0 + H + 0.25, lz - n[1] * 0.15); arm.rotation.y = rot; grp.add(arm);
    const cage = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.38, 0.26), frame); cage.position.set(lx, y0 + H + 0.05, lz); grp.add(cage);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.3, 0.2), glow); lamp.position.set(lx, y0 + H + 0.05, lz); grp.add(lamp);
  }
  f.extra?.(grp, at, y0);
  scene.add(grp);
}

// Café Camelot on the Grote Markt: green and gold, and a sword in the stone on the terrace
function camelot(scene, T) {
  cafeFront(scene, T, {
    at: [11888.59, 10126.19], n: [-0.235, 0.972], board: 5.4, height: 3.05, color: 0x123b2a, stripes: ['#7a1f2b', '#efe6d0'],
    draw: (g, w, h) => {
      g.fillStyle = '#123b2a'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#d8b04a'; g.lineWidth = 8; g.strokeRect(10, 10, w - 20, h - 20);
      g.fillStyle = '#e7c35a'; g.font = '700 92px Georgia, "Times New Roman", serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('CAFÉ CAMELOT', w / 2 + 34, h / 2 + 6);
      g.beginPath(); g.moveTo(70, 112); g.lineTo(70, 62); g.lineTo(92, 86); g.lineTo(112, 52); g.lineTo(132, 86); g.lineTo(154, 62); g.lineTo(154, 112); g.closePath(); g.fill();
    },
    extra: (grp, at) => {
      const [sx, sz] = at(3.6, 2.2), gy = T.heightAt(sx, sz);
      const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), new THREE.MeshLambertMaterial({ color: 0x8d8a84, flatShading: true }));
      stone.scale.set(1.2, 0.7, 1); stone.position.set(sx, gy + 0.3, sz); grp.add(stone);
      const steel = new THREE.MeshPhongMaterial({ color: 0xcfd5d8, shininess: 120 }), gold = new THREE.MeshLambertMaterial({ color: 0xd4a73a });
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.9, 0.02), steel); blade.position.set(sx, gy + 1.0, sz); grp.add(blade);
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.05, 0.06), gold); guard.position.set(sx, gy + 1.47, sz); grp.add(guard);
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.2, 6), new THREE.MeshLambertMaterial({ color: 0x4a2c16 })); grip.position.set(sx, gy + 1.6, sz); grp.add(grip);
      const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), gold); pommel.position.set(sx, gy + 1.72, sz); grp.add(pommel);
    },
  });
}

// The Black Fox on the Kelfkensbos, where the hard menu lies: a black board with a fox
function blackFox(scene, T) {
  cafeFront(scene, T, {
    at: [12281.37, 10259.37], n: [0.349, -0.937], board: 4.6, height: 3.3, color: 0x0e0e10, stripes: ['#16161a', '#c9c2b2'],
    draw: (g, w, h) => {
      g.fillStyle = '#0e0e10'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#c47a3a'; g.lineWidth = 6; g.strokeRect(12, 12, w - 24, h - 24);
      // a fox head: ears, cheeks and a pointed snout, in copper
      g.fillStyle = '#c47a3a';
      g.beginPath(); g.moveTo(60, 50); g.lineTo(78, 26); g.lineTo(92, 56); g.lineTo(120, 56); g.lineTo(134, 26); g.lineTo(152, 50);
      g.lineTo(150, 92); g.lineTo(106, 134); g.lineTo(62, 92); g.closePath(); g.fill();
      g.fillStyle = '#0e0e10'; g.beginPath(); g.arc(88, 80, 6, 0, 7); g.arc(124, 80, 6, 0, 7); g.fill();
      g.fillStyle = '#efe6d0'; g.font = '700 86px "Barlow Condensed", "Arial Narrow", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('THE BLACK FOX', w / 2 + 60, h / 2 + 4);
    },
  });
}

function solarCart(scene, T) {
  const route = [[11424, 10038.7], [11513.2, 10057.5], [11555, 10067.4], [11598.7, 10078.3], [11655.1, 10099.7], [11677.5, 10106.7]];
  const root = new THREE.Group(); root.name = 'zonnekarretje-hezelstraat';
  const white = new THREE.MeshLambertMaterial({ color: 0xf1f3f4 }), blue = new THREE.MeshLambertMaterial({ color: 0x1676b8 });
  const panel = new THREE.MeshPhongMaterial({ color: 0x173f73, shininess: 110, specular: 0x77aaff });
  const grid = new THREE.MeshBasicMaterial({ color: 0x8fc5e8 }), dark = new THREE.MeshLambertMaterial({ color: 0x20262c });
  const wheels = [], sign = signTex('ZONNEKARRETJE', '#1676b8', '#ffffff', 1024, 160);
  const signMat = new THREE.MeshBasicMaterial({ map: sign, side: THREE.DoubleSide });
  const addCar = (z, lead) => {
    const car = new THREE.Group(); car.position.z = z; root.add(car);
    const length = lead ? 2.3 : 1.8;
    const part = (geo, mat, x, y, zz) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, zz); car.add(m); return m; };
    part(new THREE.BoxGeometry(1.35, 0.35, length), white, 0, 0.65, 0);
    part(new THREE.BoxGeometry(1.42, 0.14, length + 0.08), blue, 0, 0.43, 0);
    for (const x of [-0.72, 0.72]) for (const zz of [-length * 0.32, length * 0.32]) {
      const geo = new THREE.CylinderGeometry(0.28, 0.28, 0.16, 10); geo.rotateZ(Math.PI / 2);
      const wheel = part(geo, dark, x, 0.32, zz); wheels.push(wheel);
    }
    for (const x of [-0.55, 0.55]) for (const zz of [-length * 0.36, length * 0.36]) part(new THREE.BoxGeometry(0.07, 1.35, 0.07), blue, x, 1.48, zz);
    part(new THREE.BoxGeometry(1.55, 0.09, length + 0.25), panel, 0, 2.2, 0);
    for (const x of [-0.5, 0, 0.5]) part(new THREE.BoxGeometry(0.025, 0.018, length + 0.2), grid, x, 2.255, 0);
    for (const zz of [-length * 0.25, 0, length * 0.25]) part(new THREE.BoxGeometry(1.5, 0.018, 0.025), grid, 0, 2.255, zz);
    for (const zz of [-0.35, 0.35]) {
      part(new THREE.BoxGeometry(1.08, 0.16, 0.42), blue, 0, 1.02, zz);
      part(new THREE.BoxGeometry(1.08, 0.5, 0.1), blue, 0, 1.28, zz - 0.2);
    }
    for (const side of [-1, 1]) {
      const face = part(new THREE.PlaneGeometry(length * 0.78, 0.3), signMat, side * 0.681, 0.72, 0); face.rotation.y = side * Math.PI / 2;
    }
    if (lead) {
      part(new THREE.BoxGeometry(0.08, 0.65, 0.08), dark, 0, 1.15, 0.72).rotation.x = -0.35;
      part(new THREE.TorusGeometry(0.2, 0.025, 6, 14), dark, 0, 1.43, 0.62).rotation.x = Math.PI / 2;
      for (const x of [-0.42, 0.42]) part(new THREE.BoxGeometry(0.22, 0.16, 0.05), grid, x, 0.72, length / 2 + 0.03);
    }
  };
  addCar(0, true); addCar(-2.75, false); addCar(-4.85, false);
  scene.add(root);
  const segments = []; let total = 0;
  for (let i = 0; i < route.length - 1; i++) {
    const a = route[i], b = route[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
    segments.push({ ax: a[0], az: a[1], dx: dx / len, dz: dz / len, len, start: total }); total += len;
  }
  solarShuttle = { root, T, segments, total, distance: 0, dir: 1, wait: 0, speed: 1.8, wheels, initialized: false };
  updateLandmarks(0);
}

function manege(scene, T) {
  const x = 12690.5, z = 13135.2, y = T.heightAt(x, z);
  const root = new THREE.Group(); root.name = 'manege-brakkenstein'; root.position.set(x, y, z); root.rotation.y = -Math.PI / 2;
  const postMat = new THREE.MeshLambertMaterial({ color: 0x5a3420 }), frameMat = new THREE.MeshLambertMaterial({ color: 0x1e5aa8 });
  for (const px of [-2.1, 2.1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.5, 0.16), postMat); post.position.set(px, 1.25, 0); root.add(post);
  }
  const board = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.35, 0.16), frameMat); board.position.y = 2.35; root.add(board);
  const tex = canvasTex(1024, 256, (g, w, h) => {
    g.fillStyle = '#1e5aa8'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#ffffff'; g.lineWidth = 10; g.strokeRect(12, 12, w - 24, h - 24);
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '800 92px "Barlow Condensed", Arial, sans-serif'; g.fillText('MANEGE', w / 2, 82);
    g.font = '700 46px Barlow, Arial, sans-serif'; g.fillText('BRAKKENSTEIN · PAARDEN', w / 2, 178);
  }, false);
  for (const side of [-1, 1]) {
    const face = new THREE.Mesh(new THREE.PlaneGeometry(5.05, 1.2), new THREE.MeshBasicMaterial({ map: tex }));
    face.position.set(0, 2.35, side * 0.085); if (side < 0) face.rotation.y = Math.PI; root.add(face);
  }
  scene.add(root);
}

function tippelzone(scene, T) {
  const root = new THREE.Group();
  root.name = 'tippelzone-nieuwe-markt';
  const frame = (index) => {
    const p = TIPPELZONE.path, a = p[Math.max(0, index - 1)], b = p[Math.min(p.length - 1, index + 1)], c = p[index];
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
    return { x: c[0], z: c[1], dx: dx / l, dz: dz / l, nx: -dz / l, nz: dx / l };
  };
  const at = (f, offset) => [f.x + f.nx * offset, f.z + f.nz * offset];
  const frameMat = new THREE.MeshLambertMaterial({ color: 0x17243a });
  const postMat = new THREE.MeshLambertMaterial({ color: 0x727b84 });
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xff5b7f });
  const signTex = canvasTex(1024, 256, (g, w, h) => {
    g.fillStyle = '#17243a'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#d84f7d'; g.lineWidth = 12; g.strokeRect(10, 10, w - 20, h - 20);
    g.fillStyle = '#ffffff'; g.font = '800 88px "Barlow Condensed", "Arial Narrow", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('TIPPELZONE', w / 2, 78);
    g.font = '600 36px Barlow, Arial, sans-serif'; g.fillText('NIEUWE MARKTSTRAAT', w / 2, 151);
    g.fillStyle = '#ffd400'; g.font = '700 42px Barlow, Arial, sans-serif'; g.fillText(TIPPELZONE.hours, w / 2, 207);
  }, false);
  const faceMat = new THREE.MeshBasicMaterial({ map: signTex });
  for (const [index, pathIndex] of [1, 23].entries()) {
    const f = frame(pathIndex), [x, z] = at(f, 7), y = T.heightAt(x, z);
    const sign = new THREE.Group();
    sign.name = `tippelzone-sign-${index + 1}`;
    sign.position.set(x, y, z); sign.rotation.y = Math.atan2(f.dx, f.dz);
    for (const px of [-1.65, 1.65]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.1, 0.1), postMat);
      post.position.set(px, 1.05, 0); sign.add(post);
    }
    const board = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.25, 0.14), frameMat);
    board.position.y = 2.35; sign.add(board);
    for (const side of [1, -1]) {
      const face = new THREE.Mesh(new THREE.PlaneGeometry(4.05, 1.12), faceMat);
      face.position.set(0, 2.35, side * 0.076);
      if (side < 0) face.rotation.y = Math.PI;
      sign.add(face);
    }
    for (const px of [-1.75, 1.75]) {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), lampMat);
      lamp.position.set(px, 3.15, 0); sign.add(lamp);
    }
    root.add(sign);
  }
  const markings = new THREE.Group();
  markings.name = 'tippelzone-markering';
  const markMat = new THREE.MeshBasicMaterial({ color: 0xf4f4f4, transparent: true, opacity: 0.88, depthWrite: false });
  for (let i = 0; i < 6; i++) {
    const f = frame(i), [x, z] = at(f, 1.1);
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.025, 1.7), markMat);
    line.position.set(x, T.heightAt(x, z) + 0.24, z); line.rotation.y = Math.atan2(f.nx, f.nz); markings.add(line);
  }
  for (let i = 0; i < 5; i++) {
    const a = TIPPELZONE.path[i], b = TIPPELZONE.path[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
    const nx = -dz / l, nz = dx / l, x = (a[0] + b[0]) / 2 + nx * 2, z = (a[1] + b[1]) / 2 + nz * 2;
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.025, l), markMat);
    edge.position.set(x, T.heightAt(x, z) + 0.24, z); edge.rotation.y = Math.atan2(dx, dz); markings.add(edge);
  }
  root.add(markings);
  const lights = new THREE.Group();
  lights.name = 'tippelzone-verlichting';
  for (const pathIndex of [2, 4, 6]) {
    const [x, z] = at(frame(pathIndex), 4.5), y = T.heightAt(x, z);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.72, 8), postMat);
    post.position.set(x, y + 0.36, z); lights.add(post);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.16), lampMat);
    lamp.position.set(x, y + 0.76, z); lights.add(lamp);
  }
  root.add(lights);
  scene.add(root);
}

// Café de Fiets on the Grotestraat: a bordeaux board, and a bicycle on the wall above it
function cafeDeFiets(scene, T) {
  cafeFront(scene, T, {
    at: [11933.12, 10110.73], n: [-0.964, -0.267], board: 4.8, height: 3.2, color: 0x5a1422, stripes: ['#5a1422', '#efe6d0'],
    draw: (g, w, h) => {
      g.fillStyle = '#5a1422'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#efe6d0'; g.lineWidth = 6; g.strokeRect(12, 12, w - 24, h - 24);
      g.fillStyle = '#efe6d0'; g.font = 'italic 700 88px Georgia, "Times New Roman", serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('Café de Fiets', w / 2, h / 2 + 6);
    },
    extra: (grp, at, y0) => {
      // an old black bicycle hung flat against the wall, over the board
      const n = [-0.964, -0.267], rot = Math.atan2(n[0], n[1]);
      const bike = new THREE.Group();
      const black = new THREE.MeshLambertMaterial({ color: 0x151515 }), chrome = new THREE.MeshPhongMaterial({ color: 0xc8ccd0, shininess: 90 });
      for (const x of [-0.55, 0.55]) {
        const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.03, 6, 20), black); wheel.position.set(x, 0, 0); bike.add(wheel);
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.05, 6), chrome); hub.rotation.x = Math.PI / 2; hub.position.set(x, 0, 0); bike.add(hub);
      }
      const bar = (x0, y0b, x1, y1) => { const l = Math.hypot(x1 - x0, y1 - y0b), m = new THREE.Mesh(new THREE.BoxGeometry(l, 0.035, 0.035), black); m.position.set((x0 + x1) / 2, (y0b + y1) / 2, 0); m.rotation.z = Math.atan2(y1 - y0b, x1 - x0); bike.add(m); };
      bar(-0.55, 0, -0.05, 0.02); bar(-0.05, 0.02, 0.35, 0.36); bar(-0.05, 0.02, -0.15, 0.4); bar(-0.15, 0.4, 0.35, 0.36); bar(0.35, 0.36, 0.55, 0); bar(-0.55, 0, -0.15, 0.4);
      const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.08), new THREE.MeshLambertMaterial({ color: 0x5a3a1a })); saddle.position.set(-0.17, 0.45, 0); bike.add(saddle);
      const steer = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.45), chrome); steer.position.set(0.38, 0.5, 0); bike.add(steer);
      const [bx, bz] = at(0, 0.18);
      bike.position.set(bx, y0 + 4.25, bz); bike.rotation.y = rot;
      grp.add(bike);
    },
  });
}

// the passage through Station Nijmegen: a tiled floor, light walls with shop windows, a ceiling
// with light strips and a departures board, from the entrance on the Stationsplein to the platforms
function stationHall(scene, T) {
  const A = [11114.6, 10600.6], B = [11093.9, 10607.6];
  const L = Math.hypot(B[0] - A[0], B[1] - A[1]), u = [(B[0] - A[0]) / L, (B[1] - A[1]) / L], v = [-u[1], u[0]];
  const hw = 3.0, H = 4.4, y0 = Math.min(T.heightAt(...A), T.heightAt(...B)) + 0.04;
  const grp = new THREE.Group();
  const at = (s, o, y) => [A[0] + u[0] * s + v[0] * o, y, A[1] + u[1] * s + v[1] * o];
  const quad = (p, mat, uvs = [0, 0, 1, 0, 1, 1, 0, 1]) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([...p[0], ...p[1], ...p[2], ...p[0], ...p[2], ...p[3]], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([uvs[0], uvs[1], uvs[2], uvs[3], uvs[4], uvs[5], uvs[0], uvs[1], uvs[4], uvs[5], uvs[6], uvs[7]], 2));
    g.computeVertexNormals();
    return new THREE.Mesh(g, mat);
  };
  const tiles = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#9a958c'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 32) for (let x = 0; x < w; x += 32) { const c = 200 + Math.random() * 25 | 0; g.fillStyle = `rgb(${c},${c - 4},${c - 10})`; g.fillRect(x + 1, y + 1, 30, 30); } });
  tiles.repeat.set(L / 2, hw);
  grp.add(quad([at(0, -hw, y0), at(L, -hw, y0), at(L, hw, y0), at(0, hw, y0)], new THREE.MeshLambertMaterial({ map: tiles, side: THREE.DoubleSide }), [0, 0, 1, 0, 1, 1, 0, 1]));
  // walls: the real shops of the station hall, three on each side, with a name board and a lit window
  const SHOPS = [
    [['Albert Heijn to go', '#2b5fa6', 'shelves'], ['Etos', '#b0215a', 'bottles'], ['Bruna', '#1d7a4a', 'books']],
    [['Starbucks', '#14532d', 'cups'], ['Smullers', '#c8461e', 'snacks'], ["Julia's", '#7a2a1a', 'pasta']],
  ];
  const wallTex = (shops) => canvasTex(2048, 412, (g, w, h) => {
    g.fillStyle = '#e4e0d8'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#b9b3a8'; g.fillRect(0, h - 14, w, 14);
    const uw = w / shops.length;
    shops.forEach(([name, col, goods], i) => {
      const x0 = i * uw + 18, x1 = (i + 1) * uw - 18;
      // name board
      g.fillStyle = col; g.fillRect(x0, 62, x1 - x0, 70);
      g.fillStyle = '#fff'; g.font = '700 46px "Barlow Condensed", "Arial Narrow", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(name, (x0 + x1) / 2, 98, x1 - x0 - 30);
      // the window, lit from inside, with what they sell
      g.fillStyle = '#26323a'; g.fillRect(x0, 140, x1 - x0, 236);
      g.fillStyle = 'rgba(255,226,176,.6)'; g.fillRect(x0 + 6, 146, x1 - x0 - 12, 224);
      const doorX = x1 - 130; g.fillStyle = '#3a4650'; g.fillRect(doorX, 150, 110, 226); g.fillStyle = 'rgba(200,220,230,.35)'; g.fillRect(doorX + 8, 158, 94, 210);
      const pal = { shelves: ['#e74c3c', '#f1c40f', '#27ae60', '#3498db', '#e67e22'], bottles: ['#f5b7d0', '#9b59b6', '#ecf0f1', '#5dade2'], books: ['#c0392b', '#2c3e50', '#f39c12', '#16a085', '#8e44ad'],
        cups: ['#ffffff', '#6f4e37', '#d9b48f'], snacks: ['#f1c40f', '#e67e22', '#d35400'], pasta: ['#f4d03f', '#c0392b', '#ecf0f1'] }[goods];
      for (let r = 0; r < 3; r++) {
        g.fillStyle = '#5b4a3a'; g.fillRect(x0 + 10, 200 + r * 58, doorX - x0 - 24, 5);
        for (let x = x0 + 16; x < doorX - 24; x += goods === 'books' ? 14 : 22) {
          g.fillStyle = pal[(x * 7 + r * 3) % pal.length];
          if (goods === 'bottles' || goods === 'cups') g.fillRect(x, 200 + r * 58 - 30, 12, 30);
          else g.fillRect(x, 200 + r * 58 - (goods === 'books' ? 40 : 24), goods === 'books' ? 11 : 18, goods === 'books' ? 40 : 24);
        }
      }
    });
  }, false);
  // single-sided, both facing the middle of the passage, so the names read the right way round
  const leftMat = new THREE.MeshLambertMaterial({ map: wallTex(SHOPS[0]) }), rightMat = new THREE.MeshLambertMaterial({ map: wallTex(SHOPS[1]) });
  grp.add(quad([at(0, -hw, y0), at(L, -hw, y0), at(L, -hw, y0 + H), at(0, -hw, y0 + H)], leftMat));
  grp.add(quad([at(L, hw, y0), at(0, hw, y0), at(0, hw, y0 + H), at(L, hw, y0 + H)], rightMat));
  // the ceiling, with strips of light
  const ceil = canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#d8d6d0'; g.fillRect(0, 0, w, h); g.fillStyle = '#fffbe8'; g.fillRect(0, 26, w, 12); });
  ceil.repeat.set(L / 4, 1);
  grp.add(quad([at(0, -hw, y0 + H), at(L, -hw, y0 + H), at(L, hw, y0 + H), at(0, hw, y0 + H)], new THREE.MeshBasicMaterial({ map: ceil, side: THREE.DoubleSide })));
  // a departures board over the passage
  const board = canvasTex(512, 160, (g, w, h) => {
    g.fillStyle = '#0b2a6b'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffd400'; g.font = '700 26px "Barlow Condensed", Arial, sans-serif'; g.fillText('Vertrek', 14, 30);
    g.fillStyle = '#ffffff'; g.font = '600 22px "Barlow Condensed", Arial, sans-serif';
    [['14:04', 'Arnhem Centraal', '1a'], ['14:09', "'s-Hertogenbosch", '3'], ['14:16', 'Venlo', '4a'], ['14:22', 'Zwolle', '1b']].forEach(([t, d, sp], k) => { g.fillText(t, 14, 62 + k * 26); g.fillText(d, 90, 62 + k * 26); g.fillText(sp, 460, 62 + k * 26); });
  }, false);
  const bm = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.8), new THREE.MeshBasicMaterial({ map: board, side: THREE.DoubleSide }));
  const [px, , pz] = at(L * 0.45, 0, 0);
  bm.position.set(px, y0 + H - 0.75, pz); bm.rotation.y = Math.atan2(-u[0], -u[1]);   // readable for who comes in from the Stationsplein
  grp.add(bm);
  scene.add(grp);
}

export function updateLandmarks(dt) {
  const s = solarShuttle;
  if (!s) return;
  if (s.wait > 0) { s.wait = Math.max(0, s.wait - dt); return; }
  s.distance += s.dir * s.speed * dt;
  if (s.distance >= s.total) { s.distance = s.total; s.dir = -1; s.wait = 2; }
  else if (s.distance <= 0) { s.distance = 0; s.dir = 1; s.wait = 2; }
  const d = Math.max(0, Math.min(s.total, s.distance));
  const seg = s.segments.find(q => d <= q.start + q.len) || s.segments[s.segments.length - 1];
  const f = Math.max(0, Math.min(seg.len, d - seg.start));
  const x = seg.ax + seg.dx * f, z = seg.az + seg.dz * f;
  const heading = Math.atan2(seg.dx * s.dir, seg.dz * s.dir);
  if (!s.initialized) { s.root.rotation.y = heading; s.initialized = true; }
  else {
    const dh = Math.atan2(Math.sin(heading - s.root.rotation.y), Math.cos(heading - s.root.rotation.y));
    s.root.rotation.y += dh * Math.min(1, dt * 3);
  }
  s.root.position.set(x, s.T.heightAt(x, z) + 0.08, z);
  for (const wheel of s.wheels) wheel.rotation.x += s.dir * s.speed * dt / 0.28;
}

export function buildLandmarks(scene, terrain, lm = {}, world = null) {
  faculties(scene, terrain, lm.faculties);
  elstChurch(scene, terrain, lm.church);
  orientPlaza(scene, terrain, lm.orient);
  pannenkoekenboot(scene, terrain);
  kruittoren(scene, terrain);
  stevenskerk(scene, terrain);
  nicolaaskapel(scene, terrain);
  barbarossa(scene, terrain);
  belvedere(scene, terrain);
  valkhofMuseum(scene, terrain);
  gymnasium(scene, terrain);
  zweefvliegveld(scene, terrain);
  marikenstraat(scene, terrain, world);
  mariken(scene, terrain);
  waag(scene, terrain);
  marienburgkapel(scene, terrain);
  station(scene, terrain);
  keizerKarelplein(scene, terrain);
  goffertstadion(scene, terrain);
  politiebureau(scene, terrain);
  tippelzone(scene, terrain);
  kerkboog(scene, terrain);
  stadhuis(scene, terrain);
  camelot(scene, terrain);
  blackFox(scene, terrain);
  solarCart(scene, terrain);
  manege(scene, terrain);
  cafeDeFiets(scene, terrain);
  stationHall(scene, terrain);
}
