// Street furniture from OpenStreetMap: benches, bins, traffic lights, bus stops, bike racks,
// post boxes, artworks, memorials and fountains, drawn as instanced low-poly models per tile.
import * as THREE from 'three';
import { Scatter } from './scatter.js';
import { streetPick, spotRandom } from './welvaartData.js';

function part(geo, x, y, z, color, rx = 0, ry = 0, rz = 0) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
  const c = new THREE.Color(color), n = g.attributes.position.count, col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.deleteAttribute('uv');
  return g;
}
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const C = (r, h, s = 8) => new THREE.CylinderGeometry(r, r, h, s);
function merge(parts) {
  const P = [], N = [], Cc = [];
  for (const g of parts) { P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); Cc.push(...g.attributes.color.array); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3));
  return g;
}

// every model faces +z (towards the street)
let GEO = null;
function geometries() {
  if (GEO) return GEO;
  const wood = '#8a6238', black = '#1e1f22', grey = '#8c9094', steel = '#b9bec2';
  const bike = (color) => [
    part(new THREE.TorusGeometry(0.33, 0.035, 5, 14), 0, 0.36, 0.52, '#151515', 0, Math.PI / 2),
    part(new THREE.TorusGeometry(0.33, 0.035, 5, 14), 0, 0.36, -0.52, '#151515', 0, Math.PI / 2),
    part(B(0.05, 0.05, 0.95), 0, 0.62, 0, color), part(B(0.05, 0.5, 0.05), 0, 0.58, -0.22, color),
    part(B(0.05, 0.55, 0.05), 0, 0.6, 0.42, color), part(B(0.5, 0.04, 0.04), 0, 0.88, 0.44, black),
    part(B(0.16, 0.05, 0.25), 0, 0.86, -0.24, black), part(B(0.28, 0.04, 0.34), 0, 0.74, -0.62, '#333'),
  ];
  GEO = [
    // 0 bench
    merge([part(B(1.8, 0.07, 0.45), 0, 0.45, 0, wood), part(B(1.8, 0.35, 0.06), 0, 0.72, -0.22, wood, -0.15),
      ...[-0.8, 0.8].flatMap(x => [part(B(0.06, 0.45, 0.06), x, 0.22, 0.18, black), part(B(0.06, 0.75, 0.06), x, 0.37, -0.2, black)])]),
    // 1 waste basket on a post
    merge([part(C(0.05, 1.0), 0, 0.5, -0.25, grey), part(C(0.24, 0.75, 10), 0, 0.75, 0, '#2f5d3a'), part(C(0.26, 0.06, 10), 0, 1.14, 0, '#24452c')]),
    // 2 traffic light: pole, head with red, amber and green
    merge([part(C(0.07, 3.3), 0, 1.65, 0, grey), part(B(0.36, 1.0, 0.28), 0, 2.9, 0.12, black),
      part(C(0.1, 0.05, 10), 0, 3.22, 0.27, '#ff2a1a', Math.PI / 2), part(C(0.1, 0.05, 10), 0, 2.9, 0.27, '#5a4010', Math.PI / 2),
      part(C(0.1, 0.05, 10), 0, 2.58, 0.27, '#1d3a22', Math.PI / 2), part(B(0.3, 0.3, 0.12), 0, 1.1, 0.1, '#e8e2c0')]),
    // 3 bus stop: shelter with glass, roof, bench and the stop sign
    merge([part(B(4.0, 2.3, 0.04), 0, 1.25, -0.75, '#aac4cc'), part(B(0.04, 2.3, 1.4), -1.98, 1.25, 0, '#aac4cc'),
      part(B(4.3, 0.1, 1.7), 0, 2.45, 0, '#3b4148'), ...[-2, 2].map(x => part(B(0.08, 2.4, 0.08), x, 1.2, -0.75, steel)),
      part(B(1.6, 0.06, 0.35), 0.6, 0.5, -0.5, '#3b4148'), part(B(1.4, 0.9, 0.05), 1.2, 1.2, -0.72, '#f2c318'),
      part(C(0.05, 2.8), 2.6, 1.4, 0.6, grey), part(B(0.5, 0.5, 0.04), 2.6, 2.6, 0.6, '#f2c318'), part(B(0.36, 0.36, 0.045), 2.6, 2.6, 0.6, '#1d2f5a')]),
    // 4 one parked bike (racks repeat it)
    merge(bike('#e6e6e6')),
    // 5 post box
    merge([part(C(0.05, 0.8), 0, 0.4, 0, grey), part(B(0.5, 0.8, 0.38), 0, 1.15, 0, '#ff6a13'), part(B(0.52, 0.06, 0.4), 0, 1.57, 0, '#d45208'), part(B(0.3, 0.04, 0.02), 0, 1.35, 0.2, '#222')]),
    // 6 artwork: plinth and an abstract bronze shape
    merge([part(B(1.4, 1.0, 1.4), 0, 0.5, 0, '#b8b2a6'), part(new THREE.TorusKnotGeometry(0.55, 0.16, 40, 6), 0, 1.9, 0, '#8a6a3a')]),
    // 7 memorial: stone block with a darker plaque
    merge([part(B(1.6, 0.3, 1.0), 0, 0.15, 0, '#9a9690'), part(B(1.1, 1.6, 0.4), 0, 1.1, 0, '#a7a39b'), part(B(0.7, 0.5, 0.04), 0, 1.3, 0.22, '#3a3530')]),
    // 8 fountain: basin, water and a jet
    merge([part(C(2.2, 0.6, 18), 0, 0.3, 0, '#b8b2a6'), part(C(2.0, 0.05, 18), 0, 0.55, 0, '#4f7f9a'), part(C(0.25, 0.8, 8), 0, 0.9, 0, '#b8b2a6'),
      part(C(0.08, 2.2, 6), 0, 2.2, 0, '#d8ecf4'), part(new THREE.SphereGeometry(0.35, 8, 6), 0, 3.3, 0, '#d8ecf4')]),
  ];
  return GEO;
}
const MAT = new THREE.MeshLambertMaterial({ vertexColors: true });
const BIKE_COLOURS = ['#2a2d33', '#7a1c1c', '#1d3f6b', '#2f5d3a', '#bbbbbb', '#6a4a2a', '#111', '#c8b28a'];

// nearest street to a point in a tile: direction along it and the side the point is on
function nearestRoad(roads, x, z) {
  let best = 625, out = null;
  for (const r of roads) {
    if (r.kind === 7 || r.kind === 6) continue;
    const p = r.pts;
    for (let q = 0; q + 5 < p.length; q += 3) {
      const ax = p[q], az = p[q + 2], ex = p[q + 3] - ax, ez = p[q + 5] - az, l2 = ex * ex + ez * ez || 1;
      const s = Math.min(1, Math.max(0, ((x - ax) * ex + (z - az) * ez) / l2));
      const dx = x - (ax + ex * s), dz = z - (az + ez * s), d = dx * dx + dz * dz;
      if (d < best) { best = d; const l = Math.sqrt(l2); out = { ux: ex / l, uz: ez / l, nx: dx, nz: dz, d: Math.sqrt(d) }; }
    }
  }
  return out;
}

export function buildProps(world, t, meshes) {
  const list = world.propsByTile?.get(t.j * 17 + t.i);
  if (!list || !list.length) return;
  const G = geometries();
  const per = G.map(() => []);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
  const lite = world.lite;
  for (const [type, x, z, extra] of list) {
    if (lite && (type === 1 || type === 0) && Math.random() < 0.5) continue;
    const y = world.surfaceAt(x, z, world.terrain.heightAt(x, z) + 3);
    const rd = nearestRoad(t.data.roads, x, z);
    // face the street; without one nearby, a fixed random turn
    let h = rd ? Math.atan2(-rd.nx, -rd.nz) : (x * 7.3 + z * 3.1) % 6.28;
    if (rd && rd.d < 0.3) h = Math.atan2(rd.uz, -rd.ux);
    if (type === 2 && rd) h = Math.atan2(-rd.ux, -rd.uz);           // traffic lights look along the road
    if (type === 4) {
      // a row of bikes along the street, each one at right angles to it
      const n = lite ? Math.min(extra, 5) : extra;
      const ux = rd ? rd.ux : 1, uz = rd ? rd.uz : 0;
      for (let k = 0; k < n; k++) {
        const o = (k - (n - 1) / 2) * 0.65;
        e.set(0, Math.atan2(rd ? rd.nx : 0, rd ? rd.nz : 1) + (k % 2 ? 0.08 : -0.06), 0); q.setFromEuler(e);
        p.set(x + ux * o, y, z + uz * o); m.compose(p, q, one);
        per[4].push(m.clone(), BIKE_COLOURS[(Math.abs(Math.floor(x * 13 + k * 7))) % BIKE_COLOURS.length]);
      }
      continue;
    }
    e.set(0, h, 0); q.setFromEuler(e); p.set(x, y, z); m.compose(p, q, one);
    per[type].push(m.clone(), null);
  }
  per.forEach((arr, type) => {
    const n = arr.length / 2;
    if (!n) return;
    const mats = arr.filter((_, k) => !(k % 2)), cols = type === 4 ? arr.filter((_, k) => k % 2).map(c => new THREE.Color(c)) : null;
    meshes.push(...new Scatter([{ geo: G[type], range: lite ? 220 : 350 }], MAT, mats, cols).meshes);
  });
}

// ---------------------------------------------------------- rich and poor streets
// Along the streets of each tile, what the buurt can afford (welvaartData.js): litter, rubbish bags, a stray
// shopping trolley, a tagged junction box and an old sofa out for collection in poorer buurten; hedges, flower boxes,
// ornamental lanterns and charging points in richer ones. Every spot always gets the same thing.
let STREET_GEO = null;
function streetGeometries() {
  if (STREET_GEO) return STREET_GEO;
  const black = '#1b1c1f', green = '#3f6b34';
  STREET_GEO = [
    // 0 litter: a can, a crisp bag, a paper and a cup
    merge([part(C(0.035, 0.12, 6), 0.2, 0.035, 0.1, '#c8102e', 0, 0, Math.PI / 2), part(B(0.22, 0.03, 0.16), -0.25, 0.015, -0.1, '#f2c12e', 0, 0.6),
      part(B(0.2, 0.01, 0.28), 0.05, 0.006, -0.35, '#eeeeea', 0, -0.4), part(C(0.045, 0.1, 6), -0.05, 0.05, 0.32, '#f4f4f0'), part(B(0.12, 0.02, 0.1), 0.45, 0.01, -0.25, '#3a7bd5', 0, 1.1)]),
    // 1 rubbish bags by the kerb
    merge([part(new THREE.SphereGeometry(0.34, 6, 4), 0, 0.28, 0, black), part(new THREE.SphereGeometry(0.28, 6, 4), 0.48, 0.22, 0.1, '#26282c'),
      part(new THREE.SphereGeometry(0.24, 6, 4), 0.2, 0.18, -0.38, black), part(B(0.08, 0.1, 0.08), 0, 0.62, 0, black)]),
    // 2 a shopping trolley, a bit askew
    merge([part(B(0.55, 0.42, 0.85), 0, 0.72, 0, '#9aa3a8'), part(B(0.5, 0.04, 0.8), 0, 0.5, 0, '#6d757a'), part(B(0.56, 0.05, 0.05), 0, 1.0, -0.48, '#c8102e'),
      ...[[-0.24, -0.38], [0.24, -0.38], [-0.24, 0.38], [0.24, 0.38]].map(([x, z]) => part(C(0.05, 0.08, 6), x, 0.05, z, black)),
      part(B(0.04, 0.5, 0.04), -0.24, 0.3, 0.38, '#9aa3a8'), part(B(0.04, 0.5, 0.04), 0.24, 0.3, 0.38, '#9aa3a8')]),
    // 3 a grey junction box covered in tags
    merge([part(B(0.9, 1.25, 0.45), 0, 0.62, 0, '#8e9490'), part(B(0.7, 0.28, 0.02), -0.05, 0.85, 0.23, '#e8336b', 0, 0, 0.12),
      part(B(0.5, 0.2, 0.02), 0.12, 0.5, 0.23, '#2fb35a', 0, 0, -0.2), part(B(0.35, 0.12, 0.02), -0.2, 0.3, 0.23, '#111111'), part(B(0.25, 0.35, 0.02), 0.3, 1.0, 0.23, '#f2a71a')]),
    // 4 an old sofa out for bulky-waste collection
    merge([part(B(1.8, 0.4, 0.8), 0, 0.3, 0, '#7a5a3a'), part(B(1.8, 0.55, 0.22), 0, 0.72, -0.3, '#6b4d31', -0.12), part(B(0.22, 0.6, 0.8), -0.85, 0.45, 0, '#6b4d31'),
      part(B(0.22, 0.6, 0.8), 0.85, 0.45, 0, '#6b4d31'), part(B(0.7, 0.12, 0.6), 0.35, 0.56, 0.05, '#8c6b48', 0, 0.2, 0.15)]),
    // 5 a clipped hedge, along the street
    merge([part(B(3.2, 1.05, 0.7), 0, 0.53, 0, green), part(B(3.1, 0.08, 0.6), 0, 1.08, 0, '#4d7d40')]),
    // 6 a wooden flower box
    merge([part(B(1.2, 0.45, 0.5), 0, 0.23, 0, '#8a6238'), part(B(1.1, 0.12, 0.4), 0, 0.5, 0, '#3e5f2e'),
      ...[-0.4, -0.15, 0.1, 0.35].map((x, k) => part(new THREE.SphereGeometry(0.11, 5, 3), x, 0.62, (k % 2 ? 0.08 : -0.08), ['#e8336b', '#f2a71a', '#ffffff', '#8a4fd8'][k]))]),
    // 7 an ornamental street lantern
    merge([part(C(0.12, 0.3, 8), 0, 0.15, 0, black), part(C(0.05, 2.7, 6), 0, 1.6, 0, black), part(B(0.36, 0.42, 0.36), 0, 3.12, 0, '#f6e6b0'),
      part(new THREE.ConeGeometry(0.3, 0.25, 4), 0, 3.46, 0, black, 0, Math.PI / 4), part(B(0.42, 0.05, 0.42), 0, 2.9, 0, black)]),
    // 8 a charging point for an electric car
    merge([part(B(0.32, 1.25, 0.22), 0, 0.63, 0, '#f2f2ee'), part(B(0.22, 0.08, 0.02), 0, 1.0, 0.115, '#2fb35a'), part(B(0.16, 0.16, 0.02), 0, 0.75, 0.115, '#22262b'),
      part(B(0.05, 0.4, 0.05), 0.2, 0.55, 0.05, black, 0, 0, -0.4)]),
  ];
  return STREET_GEO;
}
// buildings near a point, from a coarse grid per tile, so a hedge does not stand in a living room
function buildingGrid(buildings) {
  const grid = new Map();
  for (const b of buildings || []) {
    for (let gx = Math.floor(b.minx / 40); gx <= Math.floor(b.maxx / 40); gx++) for (let gz = Math.floor(b.minz / 40); gz <= Math.floor(b.maxz / 40); gz++) {
      const k = gx * 100000 + gz; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(b);
    }
  }
  return grid;
}
function inside(ring, x, z) {
  let c = false;
  for (let i = 0, j = ring.length / 2 - 1; i < ring.length / 2; j = i++) {
    const ax = ring[j * 2], az = ring[j * 2 + 1], bx = ring[i * 2], bz = ring[i * 2 + 1];
    if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) c = !c;
  }
  return c;
}
function blocked(grid, x, z, r) {
  for (const b of grid.get(Math.floor(x / 40) * 100000 + Math.floor(z / 40)) || []) {
    if (x < b.minx - r || x > b.maxx + r || z < b.minz - r || z > b.maxz + r) continue;
    if (b.rings?.[0] && (inside(b.rings[0], x, z) || inside(b.rings[0], x + r, z) || inside(b.rings[0], x - r, z) || inside(b.rings[0], x, z + r) || inside(b.rings[0], x, z - r))) return true;
  }
  return false;
}
// the streets themselves in a coarse grid, to keep things off side streets and crossings
function roadGrid(roads) {
  const grid = new Map();
  for (const r of roads) for (let k = 0; k + 5 < r.pts.length; k += 3) {
    const s = [r.pts[k], r.pts[k + 2], r.pts[k + 3], r.pts[k + 5], r.width / 2];
    for (let gx = Math.floor((Math.min(s[0], s[2]) - 12) / 40); gx <= Math.floor((Math.max(s[0], s[2]) + 12) / 40); gx++) for (let gz = Math.floor((Math.min(s[1], s[3]) - 12) / 40); gz <= Math.floor((Math.max(s[1], s[3]) + 12) / 40); gz++) {
      const key = gx * 100000 + gz; if (!grid.has(key)) grid.set(key, []); grid.get(key).push(s);
    }
  }
  return grid;
}
function onRoad(grid, x, z, r) {
  for (const [ax, az, bx, bz, hw] of grid.get(Math.floor(x / 40) * 100000 + Math.floor(z / 40)) || []) {
    const dx = bx - ax, dz = bz - az, f = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    if (Math.hypot(x - ax - dx * f, z - az - dz * f) < hw + r) return true;
  }
  return false;
}
const SIGHT = [90, 170, 220, 220, 220, 280, 170, 280, 200];       // how far away each thing is still drawn, in metres
const ROOM = [0.3, 0.6, 0.6, 0.5, 1, 1.7, 0.7, 0.3, 0.3];       // half the size of each thing, in metres
export function buildStreetWealth(world, t, meshes) {
  if (!world.welvaartAt || !t.data?.roads) return;
  const G = streetGeometries(), per = G.map(() => []), grid = buildingGrid(t.data.buildings), streets = roadGrid(t.data.roads), placed = [];
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), big = new THREE.Vector3(1.7, 1.7, 1.7), p = new THREE.Vector3();
  const step = world.lite ? 14 : 9, cache = new Map();
  const scoreAt = (x, z) => { const k = Math.floor(x / 60) * 1000 + Math.floor(z / 60); if (!cache.has(k)) cache.set(k, world.welvaartAt(x, z)); return cache.get(k); };
  for (const r of t.data.roads) {
    if ((r.kind !== 2 && r.kind !== 3) || r.bridge) continue;
    const pts = r.pts, hw = r.width / 2;
    let carry = step / 2;
    for (let k = 0; k + 5 < pts.length; k += 3) {
      const ax = pts[k], az = pts[k + 2], ex = pts[k + 3] - ax, ez = pts[k + 5] - az, len = Math.hypot(ex, ez);
      if (len < 0.01) continue;
      const ux = ex / len, uz = ez / len;
      for (let d = carry; d < len; d += step) {
        const cx = ax + ux * d, cz = az + uz * d;
        const s = scoreAt(cx, cz);
        if (s === null || s === undefined) continue;
        const type = streetPick(s, spotRandom(cx, cz, 1), spotRandom(cx, cz, 2));
        if (type < 0) continue;
        const side = spotRandom(cx, cz, 3) < 0.5 ? 1 : -1;
        const off = hw + (type === 5 ? 3.4 : type === 7 || type === 8 ? 1.0 : 1.6);
        const x = cx - uz * off * side, z = cz + ux * off * side;
        const room = ROOM[type];
        if (blocked(grid, x, z, Math.max(0.5, room)) || onRoad(streets, x, z, room)) continue;
        if (placed.some(o => Math.abs(o[0] - x) < 5 && Math.abs(o[1] - z) < 5 && Math.hypot(o[0] - x, o[1] - z) < o[2] + room + 0.4)) continue;
        placed.push([x, z, room]);
        const y = world.surfaceAt(x, z, world.terrain.heightAt(x, z) + 3);
        // face the street; hedges and sofas run along it; loose things lie at any angle
        let h = Math.atan2(uz * side, -ux * side);
        if (type === 0 || type === 1 || type === 2) h = spotRandom(cx, cz, 4) * 6.28;
        e.set(0, h, 0); q.setFromEuler(e); p.set(x, y, z); m.compose(p, q, type === 0 ? big : one);
        per[type].push(m.clone());
      }
      carry = ((carry - len) % step + step) % step;
    }
  }
  per.forEach((arr, type) => {
    if (!arr.length) return;
    const [im] = new Scatter([{ geo: G[type], range: SIGHT[type] * (world.lite ? 0.7 : 1) }], MAT, arr).meshes;
    im.userData.welvaart = true;
    meshes.push(im);
  });
}
