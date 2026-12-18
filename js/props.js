// Street furniture from OpenStreetMap: benches, bins, traffic lights, bus stops, bike racks,
// post boxes, artworks, memorials and fountains, drawn as instanced low-poly models per tile.
import * as THREE from 'three';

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
    const im = new THREE.InstancedMesh(G[type], MAT, n);
    const col = new THREE.Color();
    for (let k = 0; k < n; k++) {
      im.setMatrixAt(k, arr[k * 2]);
      if (type === 4) { col.set(arr[k * 2 + 1]); im.setColorAt(k, col); }
    }
    im.computeBoundingSphere();
    meshes.push(im);
  });
}
