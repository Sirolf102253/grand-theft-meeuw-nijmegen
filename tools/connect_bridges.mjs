import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { pathToFileURL } from 'node:url';

const TILE = 1000;
export const roadGroup = kind => kind === 7 ? 2 : kind === 4 || kind === 5 ? 1 : 0;
const point = (road, end) => road.pts[end === 0 ? 0 : road.pts.length - 1];
const keyOf = (road, end) => `${road.id}:${end}`;

export function parseRoadBlock(buf, i, j) {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength), ox = i * TILE, oz = j * TILE;
  let o = 0;
  const u32 = () => { const v = dv.getUint32(o, true); o += 4; return v; };
  const u16 = () => { const v = dv.getUint16(o, true); o += 2; return v; };
  const i16 = () => { const v = dv.getInt16(o, true); o += 2; return v; };
  const u8 = () => dv.getUint8(o++);
  const buildings = u32();
  for (let k = 0; k < buildings; k++) {
    u8(); const rings = u8(); o += 6;
    for (let r = 0; r < rings; r++) { const n = u16(); o += n * 4; }
  }
  const trees = u32(); o += trees * 8;
  const roads = [], count = u32();
  for (let k = 0; k < count; k++) {
    const kind = u8(), width = u8() / 4, flags = u8(); o++;
    const name = u32(), n = u16(), pts = [];
    for (let q = 0; q < n; q++) {
      const x = ox + i16() / 10, z = oz + i16() / 10, y = i16() / 10;
      pts.push([x, y, z]);
    }
    roads.push({ id: -1, kind, width: kind === 4 && width > 3 ? 2.6 : width, bridge: !!(flags & 1), name, pts, tile: [i, j] });
  }
  return roads;
}

export function readRoads(root) {
  const roads = [];
  const directory = path.join(root, 'blocks');
  for (const file of fs.readdirSync(directory).filter(f => /^b_\d+_\d+\.json$/.test(f)).sort()) {
    const block = JSON.parse(fs.readFileSync(path.join(directory, file), 'utf8'));
    for (const [key, b64] of Object.entries(block)) {
      if (!b64) continue;
      const [i, j] = key.split('_').map(Number);
      roads.push(...parseRoadBlock(zlib.gunzipSync(Buffer.from(b64, 'base64')), i, j));
    }
  }
  roads.forEach((road, id) => { road.id = id; });
  return roads;
}

export class TerrainGrid {
  constructor(buf) {
    const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
    this.T = dv.getUint32(4, true); this.cell = dv.getFloat32(12, true);
    const T = this.T, raw = new Int16Array(buf.buffer, buf.byteOffset + 16, T * T * 2);
    this.h = new Float32Array(T * T);
    for (let r = 0; r < T; r++) {
      let a = 0;
      for (let c = 0; c < T; c++) { a += raw[r * T + c]; this.h[r * T + c] = a / 10; }
    }
    const N = this.N = T + 1;
    this.g = new Float32Array(N * N);
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) this.g[r * N + c] = this.rawHeightAt(c * this.cell, r * this.cell);
  }
  rawHeightAt(x, z) {
    const T = this.T;
    let fx = x / this.cell - 0.5, fz = z / this.cell - 0.5;
    fx = Math.max(0, Math.min(T - 1.001, fx)); fz = Math.max(0, Math.min(T - 1.001, fz));
    const c = Math.floor(fx), r = Math.floor(fz), tx = fx - c, tz = fz - r, i = r * T + c, h = this.h;
    return (h[i] * (1 - tx) + h[i + 1] * tx) * (1 - tz) + (h[i + T] * (1 - tx) + h[i + T + 1] * tx) * tz;
  }
  heightAt(x, z) {
    const N = this.N, H = this.g;
    const gx = Math.max(0, Math.min(N - 1.000001, x / this.cell)), gz = Math.max(0, Math.min(N - 1.000001, z / this.cell));
    const c = Math.floor(gx), r = Math.floor(gz), u = gx - c, v = gz - r, i = r * N + c;
    if (u + v <= 1) return H[i] + (H[i + 1] - H[i]) * u + (H[i + N] - H[i]) * v;
    return H[i + N + 1] + (H[i + N] - H[i + N + 1]) * (1 - u) + (H[i + 1] - H[i + N + 1]) * (1 - v);
  }
}

export function readTerrain(root) {
  const encoded = fs.readFileSync(path.join(root, 'terrain.txt'), 'utf8').trim();
  return new TerrainGrid(zlib.gunzipSync(Buffer.from(encoded, 'base64')));
}

function direction(road, end) {
  const p = point(road, end), n = road.pts.length;
  const q = road.pts[end === 0 ? Math.min(1, n - 1) : Math.max(0, n - 2)];
  const dx = q[0] - p[0], dz = q[2] - p[2], length = Math.hypot(dx, dz) || 1;
  return [dx / length, dz / length];
}

function compatible(a, ae, b, be) {
  if (a === b || roadGroup(a.kind) !== roadGroup(b.kind)) return false;
  const ap = point(a, ae), bp = point(b, be), distance = Math.hypot(ap[0] - bp[0], ap[2] - bp[2]);
  const radius = roadGroup(a.kind) === 1 ? 14.5 : 12;
  if (distance > radius) return false;
  if (distance <= 0.75) return true;
  const ad = direction(a, ae), bd = direction(b, be);
  return ad[0] * bd[0] + ad[1] * bd[1] < 0.35;
}

function surfaceHeight(road, end, terrain) {
  const p = point(road, end);
  return Math.max(p[1] - (road.kind === 7 && !road.bridge ? 0.6 : 0), terrain.heightAt(p[0], p[2]));
}

export function generateBridgeConnections(roads, terrain) {
  const endpoints = [];
  for (const road of roads) if (road.pts.length) endpoints.push({ road, end: 0 }, { road, end: 1 });
  const bridges = endpoints.filter(e => e.road.bridge), ordinary = endpoints.filter(e => !e.road.bridge);
  const anchors = new Map();
  const makeAnchor = (e, other, y) => {
    const a = point(e.road, e.end), b = point(other.road, other.end);
    return { x: (a[0] + b[0]) / 2, y, z: (a[2] + b[2]) / 2, g: roadGroup(e.road.kind), sx: a[0], sz: a[2], ox: b[0], oz: b[2] };
  };
  let direct = 0;
  for (const e of bridges) {
    let best = null;
    for (const o of ordinary) {
      if (!compatible(e.road, e.end, o.road, o.end)) continue;
      const a = point(e.road, e.end), b = point(o.road, o.end), distance = Math.hypot(a[0] - b[0], a[2] - b[2]);
      if (!best || distance < best.distance) best = { other: o, distance };
    }
    if (!best) continue;
    const y = Math.max(surfaceHeight(best.other.road, best.other.end, terrain), terrain.heightAt(point(e.road, e.end)[0], point(e.road, e.end)[2]));
    anchors.set(keyOf(e.road, e.end), makeAnchor(e, best.other, y)); direct++;
  }
  let propagated = 0;
  for (let pass = 0; pass < 20; pass++) {
    let changed = 0;
    for (const e of bridges) {
      if (anchors.has(keyOf(e.road, e.end))) continue;
      let best = null;
      for (const o of bridges) {
        const anchor = anchors.get(keyOf(o.road, o.end));
        if (!anchor || !compatible(e.road, e.end, o.road, o.end)) continue;
        const a = point(e.road, e.end), b = point(o.road, o.end), distance = Math.hypot(a[0] - b[0], a[2] - b[2]);
        if (!best || distance < best.distance) best = { other: o, anchor, distance };
      }
      if (!best) continue;
      const p = point(e.road, e.end);
      const y = Math.max(best.anchor.y, terrain.heightAt(p[0], p[2]));
      anchors.set(keyOf(e.road, e.end), makeAnchor(e, best.other, y)); changed++; propagated++;
    }
    if (!changed) break;
  }
  const merged = [...anchors.values()];
  const parent = merged.map((_, i) => i);
  const find = i => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  const union = (a, b) => { a = find(a); b = find(b); if (a !== b) parent[b] = a; };
  const owners = new Map();
  merged.forEach((a, i) => {
    for (const [x, z] of [[a.sx, a.sz], [a.ox, a.oz]]) {
      const key = `${a.g}:${x.toFixed(1)}:${z.toFixed(1)}`;
      if (owners.has(key)) union(i, owners.get(key)); else owners.set(key, i);
    }
  });
  const components = new Map();
  merged.forEach((a, i) => { const root = find(i); if (!components.has(root)) components.set(root, []); components.get(root).push(a); });
  for (const component of components.values()) {
    const x = component.reduce((sum, a) => sum + a.x, 0) / component.length;
    const z = component.reduce((sum, a) => sum + a.z, 0) / component.length;
    const y = Math.max(...component.map(a => a.y), terrain.heightAt(x, z));
    for (const a of component) { a.x = x; a.y = y; a.z = z; }
  }
  const list = merged.map(a => [Number(a.x.toFixed(1)), Number(a.y.toFixed(2)), Number(a.z.toFixed(1)), a.g, Number(a.sx.toFixed(1)), Number(a.sz.toFixed(1)), Number(a.ox.toFixed(1)), Number(a.oz.toFixed(1))]);
  list.sort((a, b) => a[4] - b[4] || a[5] - b[5] || a[3] - b[3]);
  return { anchors: list, report: { bridgeEndpoints: bridges.length, direct, propagated, connected: anchors.size, unconnected: bridges.length - anchors.size, connectionGroups: components.size } };
}

export function connectBridgeData(root) {
  const roads = readRoads(root), terrain = readTerrain(root);
  const result = generateBridgeConnections(roads, terrain);
  const metaPath = path.join(root, 'meta.json'), meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
  meta.bridgeConnections = result.anchors;
  fs.writeFileSync(metaPath, JSON.stringify(meta));
  return result.report;
}

const invoked = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (invoked) {
  const root = path.resolve(process.argv[2] || 'data');
  const report = connectBridgeData(root);
  console.log(JSON.stringify(report, null, 2));
}
