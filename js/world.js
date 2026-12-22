// World data: terrain grid, streamed 1 km tiles (aerial, buildings, trees, roads, water).
import * as THREE from 'three';
import { buildLandmarks, inLandmark } from './landmarks.js';
import { buildProps, buildStreetWealth } from './props.js';
import { Scatter } from './scatter.js';

export const SIZE = 17000;
export const TILE = 1000;
export const NT = 17;

// ------------------------------------------------------------------ loading helpers
export async function fetchBytes(url, onProgress) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(url + ' ' + r.status);
  if (!onProgress || !r.body) return new Uint8Array(await r.arrayBuffer());
  const reader = r.body.getReader();
  const parts = [];
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    got += value.length;
    onProgress(got);
  }
  const out = new Uint8Array(got);
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

// Data files are gzip, base64 encoded as text.
export function fromBase64(bytes) {
  const s = new TextDecoder().decode(bytes).trim();
  if (Uint8Array.fromBase64) return Uint8Array.fromBase64(s);
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export async function gunzip(bytes) {
  if (bytes[0] !== 0x1f) bytes = fromBase64(bytes);
  // Some hosts already decoded it; gzip magic is 1f 8b
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return bytes.buffer;
  const s = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return await new Response(s).arrayBuffer();
}

// ------------------------------------------------------------------ terrain grid
// lets a material turn white where it faces up; `snow` is a uniform shared by all of them, k how much stays on
function snowy(mat, snow, k) {
  const before = mat.onBeforeCompile, key = mat.customProgramCacheKey?.() ?? '';
  mat.onBeforeCompile = (sh, r) => {
    before?.call(mat, sh, r);
    sh.uniforms.uSnow = snow;
    sh.vertexShader = 'varying float vSnow;\n' + sh.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n  vSnow = abs(normalize(mat3(modelMatrix) * objectNormal).y);');
    sh.fragmentShader = 'uniform float uSnow;\nvarying float vSnow;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      { float lum = dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.9, 0.96) * (0.82 + 0.35 * lum), uSnow * ${k.toFixed(2)} * smoothstep(0.45, 0.85, vSnow)); }`);
  };
  mat.customProgramCacheKey = () => `${key}snow${k}`;
}

export class Terrain {
  constructor(buf) {
    const dv = new DataView(buf);
    this.T = dv.getUint32(4, true);
    this.cell = dv.getFloat32(12, true);
    const T = this.T;
    const raw = new Int16Array(buf, 16, T * T * 2);
    this.h = new Float32Array(T * T);
    this.w = new Float32Array(T * T);
    for (let r = 0; r < T; r++) {
      let a = 0, b = 0;
      for (let c = 0; c < T; c++) {
        a += raw[r * T + c];
        b += raw[T * T + r * T + c];
        this.h[r * T + c] = a / 10;
        this.w[r * T + c] = b / 10;
      }
    }
    // the ground the player sees is a mesh of triangles on the corners of the cells: keep the
    // heights at those corners, so heightAt follows exactly the same triangles (on slopes too)
    const N = this.N = T + 1;
    this.g = new Float32Array(N * N);
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) this.g[r * N + c] = this.rawHeightAt(c * this.cell, r * this.cell);
  }
  // smooth (bilinear) height between the cell centres of the elevation model
  rawHeightAt(x, z) {
    const T = this.T;
    let fx = x / this.cell - 0.5, fz = z / this.cell - 0.5;
    if (fx < 0) fx = 0; if (fz < 0) fz = 0;
    if (fx > T - 1.001) fx = T - 1.001; if (fz > T - 1.001) fz = T - 1.001;
    const c = fx | 0, r = fz | 0, tx = fx - c, tz = fz - r;
    const h = this.h, i = r * T + c;
    return (h[i] * (1 - tx) + h[i + 1] * tx) * (1 - tz) + (h[i + T] * (1 - tx) + h[i + T + 1] * tx) * tz;
  }
  // the height of the ground mesh: two triangles per cell, split from the top right to the bottom left corner
  heightAt(x, z) {
    const N = this.N, H = this.g;
    let gx = x / this.cell, gz = z / this.cell;
    if (gx < 0) gx = 0; if (gz < 0) gz = 0;
    if (gx > N - 1.000001) gx = N - 1.000001; if (gz > N - 1.000001) gz = N - 1.000001;
    const c = gx | 0, r = gz | 0, u = gx - c, v = gz - r, i = r * N + c;
    if (u + v <= 1) return H[i] + (H[i + 1] - H[i]) * u + (H[i + N] - H[i]) * v;
    return H[i + N + 1] + (H[i + N] - H[i + N + 1]) * (1 - u) + (H[i + 1] - H[i + N + 1]) * (1 - v);
  }
  // is the ground mesh one flat plane over this box? (then nothing on it needs cutting)
  planarOver(minx, minz, maxx, maxz, tol = 0.03) {
    const N = this.N, H = this.g, s = this.cell;
    const c0 = Math.max(0, Math.floor(minx / s)), c1 = Math.min(N - 1, Math.ceil(maxx / s));
    const r0 = Math.max(0, Math.floor(minz / s)), r1 = Math.min(N - 1, Math.ceil(maxz / s));
    const h0 = H[r0 * N + c0], bx = c1 > c0 ? (H[r0 * N + c1] - h0) / (c1 - c0) : 0, bz = r1 > r0 ? (H[r1 * N + c0] - h0) / (r1 - r0) : 0;
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (Math.abs(H[r * N + c] - (h0 + bx * (c - c0) + bz * (r - r0))) > tol) return false;
    return true;
  }
  waterAt(x, z) {
    const c = Math.floor(x / this.cell), r = Math.floor(z / this.cell);
    if (c < 0 || r < 0 || c >= this.T || r >= this.T) return 0;
    return this.w[r * this.T + c];
  }
  normalAt(x, z, out) {
    const e = 4;
    const dx = this.heightAt(x + e, z) - this.heightAt(x - e, z);
    const dz = this.heightAt(x, z + e) - this.heightAt(x, z - e);
    return out.set(-dx / (2 * e), 1, -dz / (2 * e)).normalize();
  }
}

// ------------------------------------------------------------------ bridge decks
// The deck heights come from the AHN surface model and sometimes drop to the ground
// below. Repair them from parallel lanes of the same bridge, then smooth.
let deckIdx = null;
function buildDeckIndex(bridges) {
  deckIdx = new Map();
  for (const b of bridges) {
    const p = b.p;
    for (let k = 0; k < p.length; k++) {
      const a = p[Math.max(0, k - 1)], c = p[Math.min(p.length - 1, k + 1)];
      let dx = c[0] - a[0], dz = c[2] - a[2]; const l = Math.hypot(dx, dz) || 1;
      const key = Math.floor(p[k][0] / 20) * 10000 + Math.floor(p[k][2] / 20);
      let arr = deckIdx.get(key); if (!arr) deckIdx.set(key, arr = []);
      arr.push([p[k][0], p[k][1], p[k][2], dx / l, dz / l]);
    }
  }
}
function fixDeck(xs, ys, zs) {
  const n = ys.length;
  if (deckIdx) for (let k = 0; k < n; k++) {
    const a = Math.max(0, k - 1), c = Math.min(n - 1, k + 1);
    let dx = xs[c] - xs[a], dz = zs[c] - zs[a]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    const cx = Math.floor(xs[k] / 20), cz = Math.floor(zs[k] / 20);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      for (const q of deckIdx.get((cx + i) * 10000 + cz + j) || []) {
        if (Math.abs(q[3] * dx + q[4] * dz) < 0.9) continue;
        if ((q[0] - xs[k]) ** 2 + (q[2] - zs[k]) ** 2 > 400) continue;
        if (q[1] > ys[k] && q[1] - ys[k] < 18) ys[k] = q[1];
      }
    }
  }
  if (n < 5) return;
  const mx = ys.map((_, k) => Math.max(...ys.slice(Math.max(0, k - 2), k + 3)));
  // long bridges have a smooth profile: average over about 70 m, short ones over about 40 m
  const W = n > 18 ? 4 : 2;
  for (let k = 0; k < n; k++) {
    const w = mx.slice(Math.max(0, k - W), k + W + 1);
    ys[k] = w.reduce((a, b) => a + b, 0) / w.length;
  }
  // the ends stay where the measured deck met the ground
}

// the ends of the named bridges, with their smoothed deck height: roads meet them there
let bridgeEnds = [];
const roadGroup = kind => kind === 7 ? 2 : kind === 4 || kind === 5 ? 1 : 0;
function bridgeEndAt(x, z, r, group = -1, bridgeSide = -1) {
  let best = null, bd = r * r, exact = null, ed = Infinity, er = Infinity;
  for (const e of bridgeEnds) {
    if (group >= 0 && e.length > 3 && e[3] >= 0 && e[3] !== group) continue;
    const d = (e[0] - x) ** 2 + (e[2] - z) ** 2;
    if (e.length >= 8) {
      const a = Math.abs(e[4] - x) < 0.11 && Math.abs(e[5] - z) < 0.11;
      const b = Math.abs(e[6] - x) < 0.11 && Math.abs(e[7] - z) < 0.11;
      if (a || b) {
        const role = bridgeSide === 1 ? (a ? 0 : 1) : bridgeSide === 0 ? (b ? 0 : 1) : 0;
        if (role < er || (role === er && d < ed)) { er = role; ed = d; exact = e; }
      }
      continue;
    }
    if (!exact && d < bd) { bd = d; best = e; }
  }
  return exact || best;
}

// ------------------------------------------------------------------ tile parsing
function parseTile(buf, i, j) {
  const dv = new DataView(buf);
  const ox = i * TILE, oz = j * TILE;
  let o = 0;
  const u32 = () => { const v = dv.getUint32(o, true); o += 4; return v; };
  const u16 = () => { const v = dv.getUint16(o, true); o += 2; return v; };
  const i16 = () => { const v = dv.getInt16(o, true); o += 2; return v; };
  const u8 = () => dv.getUint8(o++);

  const buildings = [];
  const nb = u32();
  for (let k = 0; k < nb; k++) {
    const flags = u8(), nr = u8();
    const ground = i16() / 10, eave = i16() / 10, ridge = i16() / 10;
    const rings = [];
    let minx = 1e9, minz = 1e9, maxx = -1e9, maxz = -1e9;
    for (let r = 0; r < nr; r++) {
      const n = u16();
      const ring = new Float32Array(n * 2);
      for (let q = 0; q < n; q++) {
        const x = ox + i16() / 10, z = oz + i16() / 10;
        ring[q * 2] = x; ring[q * 2 + 1] = z;
        if (r === 0) {
          if (x < minx) minx = x; if (x > maxx) maxx = x;
          if (z < minz) minz = z; if (z > maxz) maxz = z;
        }
      }
      rings.push(ring);
    }
    buildings.push({ flags, ground, eave, ridge, rings, minx, minz, maxx, maxz, top: Math.max(eave, ridge) });
  }

  const nt = u32();
  const trees = { n: nt, x: new Float32Array(nt), z: new Float32Array(nt), g: new Float32Array(nt), h: new Float32Array(nt), r: new Float32Array(nt) };
  for (let k = 0; k < nt; k++) trees.x[k] = ox + u16() / 10;
  for (let k = 0; k < nt; k++) trees.z[k] = oz + u16() / 10;
  for (let k = 0; k < nt; k++) trees.g[k] = i16() / 10;
  for (let k = 0; k < nt; k++) trees.h[k] = u8() / 4;
  for (let k = 0; k < nt; k++) trees.r[k] = u8() / 20;

  const roads = [];
  const nrd = u32();
  for (let k = 0; k < nrd; k++) {
    const kind = u8(), width = u8() / 4, flags = u8(); o++;
    const name = u32(), n = u16();
    const pts = new Float32Array(n * 3);
    for (let q = 0; q < n; q++) {
      pts[q * 3] = ox + i16() / 10;
      pts[q * 3 + 2] = oz + i16() / 10;
      pts[q * 3 + 1] = i16() / 10;
    }
    if (flags & 1) {
      const xs = [], ys = [], zs = [];
      for (let q = 0; q < n; q++) { xs.push(pts[q * 3]); ys.push(pts[q * 3 + 1]); zs.push(pts[q * 3 + 2]); }
      fixDeck(xs, ys, zs);
      for (let q = 0; q < n; q++) pts[q * 3 + 1] = ys[q];
      for (const q of [0, n - 1]) {
        const e = bridgeEndAt(pts[q * 3], pts[q * 3 + 2], 4, roadGroup(kind), 1);
        if (e) { if (e.length >= 8) { pts[q * 3] = e[0]; pts[q * 3 + 2] = e[2]; } pts[q * 3 + 1] = e[1]; }
      }
      // a bridge deck never sags below the straight line between its ends: narrow decks over
      // water otherwise pick up the river surface from the elevation model
      if (n > 2) {
        let tot = 0; const cum = [0];
        for (let q = 1; q < n; q++) cum.push(tot += Math.hypot(pts[q * 3] - pts[q * 3 - 3], pts[q * 3 + 2] - pts[q * 3 - 1]));
        const h0 = pts[1], h1 = pts[(n - 1) * 3 + 1];
        for (let q = 1; q < n - 1; q++) pts[q * 3 + 1] = Math.max(pts[q * 3 + 1], h0 + (h1 - h0) * cum[q] / (tot || 1));
      }
    } else {
      // a road that starts or ends at a bridge climbs to the deck over its last 30 m
      // cycle and foot paths often leave a bridge in short pieces: look a bit further and ramp longer
      const slow = kind === 4 || kind === 5, rail = kind === 7, R = rail ? 12 : slow ? 14 : 4, RAMP = slow ? 45 : 30;
      const connected = [];
      for (const [q0, step] of [[0, 1], [n - 1, -1]]) {
        const e = bridgeEndAt(pts[q0 * 3], pts[q0 * 3 + 2], R, roadGroup(kind), 0);
        if (!e) continue;
        const x = e.length >= 8 ? e[0] : pts[q0 * 3], z = e.length >= 8 ? e[2] : pts[q0 * 3 + 2];
        pts[q0 * 3] = x; pts[q0 * 3 + 2] = z;
        const target = e[1] + (rail ? 0.6 : 0);
        connected.push([q0, x, z, target]);
        let acc = 0;
        for (let q = q0; q >= 0 && q < n; q += step) {
          if (q !== q0) acc += Math.hypot(pts[q * 3] - pts[(q - step) * 3], pts[q * 3 + 2] - pts[(q - step) * 3 + 2]);
          if (acc > RAMP) break;
          const t = acc / RAMP, w = 1 - t * t * (3 - 2 * t);
          pts[q * 3 + 1] = pts[q * 3 + 1] + (target - pts[q * 3 + 1]) * w;
        }
      }
      for (const [q, x, z, y] of connected) { pts[q * 3] = x; pts[q * 3 + 2] = z; pts[q * 3 + 1] = y; }
    }
    // TOP10NL puts nearly every cycle path in the 2-4 m class; real ones are 2-3 m
    roads.push({ kind, width: kind === 4 && width > 3 ? 2.6 : width, bridge: flags & 1, name, pts });
  }

  const water = [];
  const nw = u32();
  for (let k = 0; k < nw; k++) {
    const level = i16() / 10, nr = u16();
    const rings = [];
    for (let r = 0; r < nr; r++) {
      const n = u16();
      const ring = new Float32Array(n * 2);
      for (let q = 0; q < n; q++) { ring[q * 2] = ox + i16() / 10; ring[q * 2 + 1] = oz + i16() / 10; }
      rings.push(ring);
    }
    water.push({ level, rings });
  }

  // collision grid of buildings, 50 m cells
  const grid = new Map();
  buildings.forEach((b, idx) => {
    for (let cx = Math.floor(b.minx / 50); cx <= Math.floor(b.maxx / 50); cx++)
      for (let cz = Math.floor(b.minz / 50); cz <= Math.floor(b.maxz / 50); cz++) {
        const key = cx * 1000 + cz;
        let a = grid.get(key);
        if (!a) grid.set(key, a = []);
        a.push(idx);
      }
  });
  // bridge segments for driving over decks
  const decks = [];
  for (const r of roads) {
    if (!r.bridge) continue;
    const p = r.pts;
    for (let q = 0; q + 5 < p.length; q += 3)
      decks.push({ ax: p[q], ay: p[q + 1], az: p[q + 2], bx: p[q + 3], by: p[q + 4], bz: p[q + 5], hw: r.width / 2 + 0.8 });
  }
  return { buildings, trees, roads, water, grid, decks };
}

// ------------------------------------------------------------------ materials
const hashStr = (s) => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return h; };
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

const wallVert = /* glsl */`
attribute vec4 aWall; attribute vec2 aGable;
varying vec3 vColor; varying vec4 vWall; varying vec3 vN; varying vec3 vPos; varying vec2 vGable;
#include <fog_pars_vertex>
void main(){
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  // building parts of the 3D BAG often share a facade plane: give each a fixed, tiny depth priority so they do not flicker
  gl_Position.z -= fract(aWall.w * 0.137) * 3.0e-5 * gl_Position.w;
  vColor = color; vWall = aWall; vN = normal; vPos = position; vGable = aGable;
  #include <fog_vertex>
}`;
const wallFrag = /* glsl */`
uniform vec3 sunDir; uniform vec3 sunCol; uniform vec3 skyCol; uniform vec3 gndCol; uniform float night;
varying vec3 vColor; varying vec4 vWall; varying vec3 vN; varying vec3 vPos; varying vec2 vGable;
#include <fog_pars_fragment>
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
// an anti-aliased rectangle inside a cell: r = x0, x1, y0, y1
float aaBox(vec2 f, vec4 r, vec2 w){
  return smoothstep(r.x - w.x, r.x + w.x, f.x) * (1.0 - smoothstep(r.y - w.x, r.y + w.x, f.x)) *
         smoothstep(r.z - w.y, r.z + w.y, f.y) * (1.0 - smoothstep(r.w - w.y, r.w + w.y, f.y));
}
void main(){
  vec3 n = normalize(vN);
  float diff = max(dot(n, sunDir), 0.0);
  vec3 amb = mix(gndCol, skyCol, n.y * 0.5 + 0.5);
  // the seed is constant per building, but interpolation adds noise that a hash would amplify: round it
  float sd = floor(vWall.w * 4.0 + 0.5);
  float kind = floor(vWall.z + 0.0005), topV = (vWall.z - kind) * 100.0, u = vWall.x, v = vWall.y;
  vec2 px = fwidth(vec2(u, v));
  float detailLod = 1.0 - smoothstep(0.06, 0.28, max(px.x, px.y));
  vec2 gableAA = max(fwidth(vGable), vec2(0.001));
  vec2 gableEdge = smoothstep(vec2(0.45) - gableAA, vec2(0.45) + gableAA, vGable);
  float gableMask = gableEdge.x * gableEdge.y;
  vec3 base = vColor;
  vec2 cell = vec2(0.0); vec2 f; float win = 0.0;
  float frame = 0.0, door = 0.0, shop = 0.0, mull = 0.0, stoneM = 0.0, fascia = 0.0;
  if (kind < 0.5) {            // brick house: framed windows, a front door on the ground floor
    float bay = 2.75 + 0.55 * hash(vec2(sd, 41.0)), fh = 2.75 + 0.4 * hash(vec2(sd, 42.0));
    vec2 c0 = vec2(u / bay + hash(vec2(sd, 43.0)), v / fh), aw = fwidth(c0) * 1.2;
    cell = floor(c0); f = fract(c0);
    win = aaBox(f, vec4(0.24, 0.76, 0.34, 0.84), aw);
    frame = aaBox(f, vec4(0.2, 0.8, 0.3, 0.88), aw) - win;
    mull = win * clamp(step(abs(f.x - 0.5), 0.018) + step(abs(f.y - 0.64), 0.022), 0.0, 1.0) * clamp(1.0 - aw.x * 25.0, 0.0, 1.0);
    float fx = f.x;
    if (cell.y < 0.5 && hash(vec2(cell.x, sd)) < 0.34) {
      door = step(0.3, fx) * step(fx, 0.7) * step(v, 2.25);
      frame = max(frame * (1.0 - door), (step(0.26, fx) * step(fx, 0.74) * step(v, 2.4)) - door);
      win *= 1.0 - step(0.2, fx) * step(fx, 0.8);
    }
    // a stone sill under each window and a row of upright bricks over it
    stoneM = aaBox(f, vec4(0.17, 0.83, 0.25, 0.3), aw) * (1.0 - door);
    base = mix(base, base * 0.78, aaBox(f, vec4(0.2, 0.8, 0.88, 0.95), aw) * (1.0 - door) * gableMask);
    float course = step(0.5, fract(v * 4.0));
    base *= mix(0.965, 0.93 + 0.07 * course, detailLod);
  } else if (kind < 1.5) {     // apartments / offices: floor bands, shop fronts on the ground floor
    float bay = 2.45 + 0.3 * hash(vec2(sd, 44.0)), fh = 2.95 + 0.35 * hash(vec2(sd, 45.0));
    vec2 c1 = vec2(u / bay + hash(vec2(sd, 46.0)), v / fh), aw = fwidth(c1) * 1.2;
    cell = floor(c1); f = fract(c1);
    win = aaBox(f, vec4(0.1, 0.9, 0.28, 0.9), aw);
    mull = win * step(abs(f.y - 0.72), 0.02) * clamp(1.0 - aw.x * 25.0, 0.0, 1.0);
    base *= 0.9 + 0.1 * step(0.12, f.y);
    if (v < 3.4 && hash(vec2(floor(u / 7.0), sd)) > 0.35) {
      shop = step(0.06, fract(u / 7.0)) * step(fract(u / 7.0), 0.94) * step(0.25, v) * step(v, 3.0);
      fascia = step(0.04, fract(u / 7.0)) * step(fract(u / 7.0), 0.96) * step(3.0, v) * step(v, 3.35);
      win = shop;
      cell = vec2(floor(u / 7.0), 0.0);
    }
  } else if (kind > 4.5 && kind < 5.5) {   // Museum Het Valkhof: bands of pale blue glass over a dark glazed ground floor
    float band = fract(v / 1.25), aw2 = fwidth(v / 1.25) * 1.5;
    vec3 pale = mix(vec3(0.78, 0.86, 0.9), skyCol * 1.1, 0.35) * (0.75 + 0.35 * diff) * (0.97 + 0.03 * hash(vec2(floor(u / 3.0), floor(v / 1.25)))) - 0.06 * (1.0 - smoothstep(0.0, fwidth(u / 3.0) * 1.5, min(fract(u / 3.0), 1.0 - fract(u / 3.0))));
    vec3 c5 = mix(pale, pale * 0.82, smoothstep(0.0, aw2, 0.04 - min(band, 1.0 - band)));
    c5 = mix(c5, vec3(0.2, 0.42, 0.62) * (0.7 + 0.4 * diff), step(5.4, v) * step(v, 5.85));
    c5 = mix(c5, vec3(0.62, 0.72, 0.74) * (0.6 + 0.4 * diff), step(9.6, v) * step(v, 9.95));
    if (v < 3.3) {
      float m = step(0.04, fract(u / 1.8)) ;
      c5 = mix(vec3(0.15, 0.16, 0.17), mix(vec3(0.12, 0.26, 0.27), skyCol * 0.5, 0.35) + vec3(1.0, 0.8, 0.5) * night * 0.6, m * step(0.15, v) * step(v, 3.05));
    }
    gl_FragColor = vec4(c5, 1.0);
    #include <colorspace_fragment>
    #include <fog_fragment>
    return;
  } else if (kind > 5.5 && kind < 6.5) {     // Stedelijk Gymnasium: 1950s, light brick between stone piers, a grid of tall windows, grey panels with reliefs
    float bay = 3.5, fh = 3.7;
    vec2 c6 = vec2(u / bay, v / fh), aw = fwidth(c6) * 1.2;
    cell = floor(c6); f = fract(c6);
    float pier = 1.0 - aaBox(f, vec4(0.09, 0.91, -1.0, 2.0), aw);
    win = aaBox(f, vec4(0.13, 0.87, 0.34, 0.95), aw);
    float panel = aaBox(f, vec4(0.13, 0.87, 0.04, 0.32), aw);
    mull = win * clamp(step(abs(f.x - 0.5), 0.012) + step(abs(f.y - 0.62), 0.014), 0.0, 1.0) * clamp(1.0 - aw.x * 25.0, 0.0, 1.0);
    base = mix(base, vec3(0.88, 0.85, 0.77), pier * 0.8);
    vec3 pc = vec3(0.56, 0.57, 0.56);
    float relief = step(0.5, cell.y) * step(cell.y, 1.5) * aaBox(f, vec4(0.38, 0.62, 0.08, 0.29), aw) * step(0.3, hash(vec2(cell.x, 9.0)));
    pc = mix(pc, vec3(0.22, 0.23, 0.24), relief * (0.6 + 0.4 * step(0.5, fract((f.x + f.y) * 9.0))));
    base = mix(base, pc, panel * (1.0 - pier));
    win *= 1.0 - pier;
    stoneM = step(topV - 0.7, v) * step(0.5, topV);
  } else if (kind > 6.5 && kind < 7.5) {   // Marikenstraat: groups of narrow upright windows, shop fronts below
    vec2 c7 = vec2(u / 0.9, v / 3.3), aw = fwidth(c7) * 1.2;
    cell = floor(c7); f = fract(c7);
    float grp = step(0.35, fract(floor(u / 0.9) / 4.0 + 0.1));       // three windows, then brick
    win = aaBox(f, vec4(0.25, 0.75, 0.08, 0.92), aw) * grp * step(4.2, v);
    frame = (aaBox(f, vec4(0.18, 0.82, 0.04, 0.96), aw) - aaBox(f, vec4(0.25, 0.75, 0.08, 0.92), aw)) * grp * step(4.2, v);
    if (v < 4.2) { shop = step(0.45, v) * step(v, 3.5) * step(0.04, fract(u / 6.0)) * step(fract(u / 6.0), 0.96); win = shop; frame = 0.0; cell = vec2(floor(u / 6.0), 0.0); fascia = step(3.5, v) * step(v, 4.05); }
  } else if (kind > 7.5 && kind < 8.5) {   // De Lindenberg: plain brown brick, ribbon windows in orange frames
    float fh = 3.6, fl = floor(v / fh), fy = fract(v / fh);
    vec2 aw = fwidth(vec2(u, v / fh)) * 1.2;
    cell = vec2(floor(u / 2.0), fl); f = vec2(fract(u / 2.0), fy);
    float band = step(0.5, hash(vec2(fl, sd))) + step(fl, 0.5);
    win = smoothstep(0.3 - aw.y, 0.3 + aw.y, fy) * (1.0 - smoothstep(0.72 - aw.y, 0.72 + aw.y, fy)) * clamp(band, 0.0, 1.0) * step(0.15, fract(u / 14.0)) * step(fract(u / 14.0), 0.85);
    mull = win * (1.0 - step(0.03, min(fract(u / 2.0), 1.0 - fract(u / 2.0))));
    stoneM = 0.0;
    frame = clamp(band, 0.0, 1.0) * step(0.15, fract(u / 14.0)) * step(fract(u / 14.0), 0.85) * (smoothstep(0.26, 0.3, fy) * (1.0 - smoothstep(0.76, 0.8, fy))) * (1.0 - win);
  } else if (kind > 10.5 && kind < 11.5) {  // Stadhuis: tall stone cross windows under pediments, statues of emperors between them
    float bay = 3.4, fh = 4.4;
    vec2 c11 = vec2(u / bay, v / fh), aw = fwidth(c11) * 1.2;
    cell = floor(c11); f = fract(c11);
    win = aaBox(f, vec4(0.3, 0.7, 0.16, 0.8), aw);
    float sf = aaBox(f, vec4(0.25, 0.75, 0.12, 0.84), aw) - win;
    mull = win * clamp(step(abs(f.x - 0.5), 0.03) + step(abs(f.y - 0.6), 0.03), 0.0, 1.0);
    // a triangular pediment over each window
    float ped = step(0.86, f.y) * step(abs(f.x - 0.5), (0.99 - f.y) * 2.2) * step(f.y, 0.99);
    // between the windows on the upper floors: a statue in a pale niche
    vec2 g2 = vec2(fract(u / bay + 0.5), f.y);
    float niche = aaBox(g2, vec4(0.42, 0.58, 0.22, 0.78), aw) * step(0.5, cell.y) * step(v, topV - 1.5);
    float body = aaBox(g2, vec4(0.465, 0.535, 0.26, 0.62), aw) + (1.0 - smoothstep(0.15, 0.19, length(vec2((g2.x - 0.5) * bay, (g2.y - 0.68) * fh))));
    stoneM = clamp(sf + ped + niche * 0.6 + step(fract(v / fh), 0.025) * step(0.5, cell.y), 0.0, 1.0);
    // a natural stone plinth
    stoneM = max(stoneM, step(v, 1.1));
    base = mix(base, vec3(0.42, 0.4, 0.36), clamp(body, 0.0, 1.0) * niche * 1.6);
    if (cell.y < 0.5) { win *= step(1.2, v); }
  } else if (kind > 9.5 && kind < 10.5) {   // police HQ: glazed blue tiles and ribbons of windows of uneven length
    vec2 tt = vec2(u / 1.2, v / 0.6), awt = fwidth(tt) * 1.2;
    float tileFade = clamp(1.0 - max(awt.x, awt.y) * 2.0, 0.0, 1.0);
    base *= 1.0 + (hash(floor(tt) + sd) - 0.5) * 0.24 * tileFade;
    base = mix(base, base * 0.68, (1.0 - aaBox(fract(tt), vec4(0.03, 0.97, 0.05, 0.95), awt)) * tileFade);
    float fl = floor(v / 3.6), fy = fract(v / 3.6);
    cell = vec2(floor(u / 6.0), fl); f = vec2(fract(u / 6.0), fy);
    float a0 = 0.05 + 0.25 * hash(vec2(cell.x, fl + sd * 3.0)), a1 = 0.95 - 0.3 * hash(vec2(cell.x + 3.0, fl + sd));
    vec2 aw = fwidth(f) * 1.2;
    win = aaBox(f, vec4(a0, a1, 0.3, 0.8), aw) * step(0.5, v) * step(v, topV - 0.6);
    mull = win * (1.0 - step(0.03, min(fract(u / 1.5), 1.0 - fract(u / 1.5))));
    shop = 0.0;
  } else if (kind > 8.5 && kind < 9.5) {   // station halls: tall round-arched windows in brick
    vec2 c9 = vec2(u / 4.6, v / 7.0), aw = fwidth(c9) * 1.2;
    cell = floor(c9); f = fract(c9);
    float r = length(vec2((f.x - 0.5) * 4.6, (f.y - 0.66) * 7.0));
    win = (aaBox(f, vec4(0.2, 0.8, 0.08, 0.66), aw) + (1.0 - smoothstep(1.38 - aw.x * 4.6, 1.38 + aw.x * 4.6, r)) * step(0.66, f.y)) * step(cell.y, 0.5);
    win = clamp(win, 0.0, 1.0);
    frame = clamp((1.0 - smoothstep(1.62 - aw.x * 4.6, 1.62 + aw.x * 4.6, r)) * step(0.66, f.y) + aaBox(f, vec4(0.16, 0.84, 0.05, 0.66), aw), 0.0, 1.0) * step(cell.y, 0.5) - win;
    mull = win * (1.0 - step(0.02, abs(f.x - 0.5))) ;
    shop = 0.0;
  } else if (kind > 3.5) {     // old town house: tall windows with sills and lintels over a shop or a door
    float bay = 2.3 + 0.8 * hash(vec2(sd, 21.0)), fh = 3.1 + 0.5 * hash(vec2(sd, 22.0));
    float g0 = 3.6;                                              // a taller ground floor
    float vv = v < g0 ? v / g0 * fh : v - g0 + fh;
    vec2 c4 = vec2(u / bay, vv / fh), aw = fwidth(c4) * 1.2;
    cell = floor(c4); f = fract(c4);
    float ww = 0.17 + 0.06 * hash(vec2(sd, 23.0));
    win = aaBox(f, vec4(0.5 - ww, 0.5 + ww, 0.2, 0.84), aw);
    frame = aaBox(f, vec4(0.47 - ww, 0.53 + ww, 0.18, 0.87), aw) - win;
    mull = win * clamp(step(abs(f.x - 0.5), 0.015) + step(abs(f.y - 0.66), 0.02), 0.0, 1.0) * clamp(1.0 - aw.x * 25.0, 0.0, 1.0);
    stoneM = aaBox(f, vec4(0.44 - ww, 0.56 + ww, 0.14, 0.18), aw) + aaBox(f, vec4(0.46 - ww, 0.54 + ww, 0.87, 0.94), aw) * step(0.4, hash(vec2(sd, 24.0)));
    // a string course between the floors
    stoneM = max(stoneM, (1.0 - smoothstep(0.0, aw.y * 1.5 + 0.012, f.y)) * step(0.5, cell.y) * step(0.5, hash(vec2(sd, 25.0))));
    if (cell.y < 0.5) {
      stoneM = 0.0;
      if (hash(vec2(sd, 26.0)) < 0.7) {
        // shop window under the house
        shop = step(0.05, fract(u / 6.5)) * step(fract(u / 6.5), 0.95) * step(0.45, v) * step(v, g0 - 0.6);
        fascia = step(0.03, fract(u / 6.5)) * step(fract(u / 6.5), 0.97) * step(g0 - 0.6, v) * step(v, g0 - 0.12);
        win = shop; frame = 0.0; mull = 0.0;
        cell = vec2(floor(u / 6.5), 0.0);
      } else if (hash(vec2(cell.x, sd)) < 0.3) {
        door = step(0.3, f.x) * step(f.x, 0.7) * step(v, 2.6);
        win *= 1.0 - door; frame *= 1.0 - door;
      }
    }
  } else if (kind < 2.5) {     // industrial: panels and a band of windows
    float panel = step(0.5, fract(u / 1.1));
    base *= mix(0.94, 0.88 + 0.12 * panel, detailLod);
    cell = floor(vec2(u / 4.0, 1.0)); f = fract(vec2(u / 4.0, v));
    win = step(3.2, v) * step(v, 4.2) * step(0.1, f.x) * step(f.x, 0.9);
  } else if (kind < 3.5) {     // greenhouse glass
    vec3 gl = mix(vec3(0.62, 0.70, 0.72), skyCol, 0.4) * (0.6 + 0.6 * diff);
    gl += step(0.95, fract(u / 3.2)) * 0.15;
    gl_FragColor = vec4(gl, 1.0);
    #include <colorspace_fragment>
    #include <fog_fragment>
    return;
  }
  win *= gableMask; frame *= gableMask; door *= gableMask; shop *= gableMask;
  mull *= gableMask; stoneM *= gableMask; fascia *= gableMask;
  // brick bond, visible up close and fading out with distance
  if (kind < 0.5 || (kind > 3.5 && kind < 4.5 && dot(vColor, vec3(0.3, 0.59, 0.11)) < 0.6) || (kind > 5.5 && kind < 9.5) || (kind > 10.5 && kind < 11.5) || (kind < 1.5 && hash(vec2(sd, 3.0)) < 0.35)) {
    vec2 bb = vec2(u / 0.22 + 0.5 * mod(floor(v / 0.075), 2.0), v / 0.075);
    vec2 fb = fract(bb), wb = fwidth(bb);
    float fade = clamp(1.0 - max(wb.x, wb.y) * 1.6, 0.0, 1.0);
    float mortar = 1.0 - smoothstep(0.0, max(wb.x, 0.08), fb.x) * smoothstep(0.0, max(wb.y, 0.15), fb.y);
    base *= 1.0 + (hash(floor(bb)) - 0.5) * 0.16 * fade;
    base = mix(base, vec3(0.72, 0.7, 0.66), mortar * 0.5 * fade);
  }
  base = mix(base, vec3(0.86, 0.84, 0.79), clamp(stoneM, 0.0, 1.0) * (1.0 - win));
  // dark plinth at the foot of the wall, a light cornice or eave board at the top
  if (kind < 1.5 || (kind > 3.5 && kind < 4.5)) {
    base = mix(base, base * 0.55, step(v, 0.45));
    if (topV > 1.5) { float cor = step(topV - (kind < 0.5 ? 0.22 : 0.5), v) * gableMask; base = mix(base, vec3(0.88, 0.86, 0.81), cor); win *= 1.0 - cor; frame *= 1.0 - cor; }
  }
  // balconies on some blocks of flats
  float rail = 0.0;
  if (kind > 0.5 && kind < 1.5 && hash(vec2(sd, 7.0)) < 0.45 && v > 3.4 && topV - v > 1.0) rail = step(f.y, 0.3) * step(0.06, f.x) * step(f.x, 0.94);
  rail *= gableMask * detailLod;
  if (shop < 0.5) win *= step(0.7, v);
  vec3 lit = base * (amb + sunCol * diff);
  vec3 glass = vec3(0.07, 0.09, 0.12) + skyCol * (0.15 + 0.3 * smoothstep(0.3, 0.95, f.y)) + sunCol * diff * 0.12;
  // some windows show curtains or a lit-up room behind them
  float cur = mix(0.32, step(0.68, hash(cell + sd + 1.7)), detailLod) * step(shop, 0.5);
  glass = mix(glass, vec3(0.6, 0.54, 0.44) * (amb + sunCol * 0.25), cur * 0.55);
  float on = step(shop > 0.5 ? 0.15 : 0.5, hash(cell + sd)) * night;
  vec3 warm = vec3(1.0, 0.78, 0.45) * (0.8 + 0.8 * hash(cell + sd + 7.3));
  if (shop > 0.5) {
    // a shop interior behind the glass: shelves of goods against a light back wall, dark mullions
    vec3 interior = vec3(0.62, 0.59, 0.55) * (0.75 + 0.25 * smoothstep(0.5, 2.6, v));
    if (detailLod > 0.01) {
      float row = floor((v - 0.5) / 0.46), fy = fract((v - 0.5) / 0.46), cx = floor(u / 0.24);
      float hh = hash(vec2(cx, row + sd));
      vec3 goods = vec3(hash(vec2(cx, row + sd + 1.0)), hash(vec2(cx + 7.0, row + sd)), hash(vec2(cx, row + sd + 3.0))) * 0.55 + 0.25;
      float item = step(0.14, fy) * step(fy, 0.3 + 0.55 * hh) * step(0.1, fract(u / 0.24)) * step(0.0, row) * step(row, 3.0) * step(0.25, hash(vec2(floor(u / 1.2), sd + row))) * detailLod;
      interior = mix(interior, goods * 0.85, item);
      interior = mix(interior, vec3(0.45, 0.42, 0.38), step(fy, 0.08) * step(0.0, row) * step(row, 3.5) * detailLod);
    }
    vec3 refl = skyCol * (0.5 + 0.3 * smoothstep(0.4, 3.0, v)) + 0.2 * smoothstep(0.4, 0.5, fract(u * 0.4 + v * 0.3 + sd)) * smoothstep(0.6, 0.5, fract(u * 0.4 + v * 0.3 + sd)) * detailLod;
    glass = mix(interior * interior * (0.5 + 0.4 * (amb.r + amb.g + amb.b) / 3.0), refl * refl, 0.26);
    warm = interior * interior * 1.6;
    mull = shop * (1.0 - step(0.025, min(fract(u / 1.9), 1.0 - fract(u / 1.9)))) ;
  }
  mull *= detailLod;
  vec3 col = mix(lit, mix(glass, warm, on), win);
  vec3 frameCol = shop > 0.5 ? vec3(0.14, 0.14, 0.15) : (kind > 7.5 && kind < 8.5 ? vec3(0.85, 0.42, 0.12) : vec3(0.9, 0.88, 0.84));
  col = mix(col, frameCol * (amb + sunCol * diff), clamp(frame + mull, 0.0, 1.0));
  col = mix(col, mix(vec3(0.12, 0.13, 0.14), vColor * 0.5, step(0.5, hash(vec2(sd, 31.0)))) * (amb + sunCol * diff) * 1.3, fascia);
  vec3 doorCol = vec3[4](vec3(0.12, 0.2, 0.14), vec3(0.08, 0.1, 0.18), vec3(0.3, 0.06, 0.05), vec3(0.06, 0.06, 0.06))[int(hash(vec2(cell.x, sd + 2.0)) * 3.99)];
  col = mix(col, doorCol * (amb + sunCol * diff) * 1.6, door);
  col = mix(col, vec3(0.16, 0.17, 0.19) * (amb + sunCol * diff) * 1.5, rail * (0.5 + 0.5 * step(0.5, fract(u * 6.0))));
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

export function makeWallMaterial() {
  return new THREE.ShaderMaterial({
    vertexShader: wallVert, fragmentShader: wallFrag, vertexColors: true, fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      sunDir: { value: new THREE.Vector3(0.4, 0.8, 0.3) }, sunCol: { value: new THREE.Color(1, 1, 1) },
      skyCol: { value: new THREE.Color(0.5, 0.6, 0.7) }, gndCol: { value: new THREE.Color(0.3, 0.3, 0.3) },
      night: { value: 0 },
    }]),
  });
}


// ------------------------------------------------------------------ shop fronts
// One quad per shop: frame and plinth, a glass door, display windows with an interior that fits
// the kind of shop (mannequins, shelves, café tables), reflections, and light at night.
const shopVert = /* glsl */`
attribute vec4 aShop; attribute float aKind;
varying vec3 vColor; varying vec4 vShop; varying float vKind; varying vec3 vN;
#include <fog_pars_vertex>
void main(){
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  vColor = color; vShop = aShop; vKind = aKind; vN = normal;
  #include <fog_vertex>
}`;
const shopFrag = /* glsl */`
uniform vec3 sunDir; uniform vec3 sunCol; uniform vec3 skyCol; uniform vec3 gndCol; uniform float night;
varying vec3 vColor; varying vec4 vShop; varying float vKind; varying vec3 vN;
#include <fog_pars_fragment>
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float box(vec2 p, vec4 r, vec2 w){
  return smoothstep(r.x - w.x, r.x + w.x, p.x) * (1.0 - smoothstep(r.y - w.x, r.y + w.x, p.x)) *
         smoothstep(r.z - w.y, r.z + w.y, p.y) * (1.0 - smoothstep(r.w - w.y, r.w + w.y, p.y));
}
void main(){
  vec3 n = normalize(vN);
  float diff = max(dot(n, sunDir), 0.0);
  vec3 amb = mix(gndCol, skyCol, n.y * 0.5 + 0.5);
  vec3 light = amb + sunCol * diff;
  float u = vShop.x, v = vShop.y, W = vShop.z, sd = floor(vShop.w * 8.0 + 0.5) / 8.0;
  float kind = floor(vKind + 0.5);
  vec2 p = vec2(u, v), aw = fwidth(p) * 0.75 + 0.002;
  const float H = 2.75, FR = 0.16, PL = 0.4, TR0 = 2.22, TR1 = 2.32;
  // door: left, right or in the middle
  float dw = 1.0, ds = hash(vec2(sd, 1.0));
  float d0 = ds < 0.4 ? FR + 0.05 : (ds < 0.75 ? W - FR - 0.05 - dw : (W - dw) * 0.5);
  float d1 = d0 + dw;
  float inDoor = box(p, vec4(d0, d1, 0.0, TR0), aw);
  // window panes between the door and the pilasters, split by mullions about every 1.9 m
  float wl = u < d0 ? FR : d1 + 0.08, wr = u < d0 ? d0 - 0.08 : W - FR;
  float panes = max(1.0, floor((wr - wl) / 1.9 + 0.5)), pw = (wr - wl) / panes;
  float pu = (u - wl) / pw, mul = 1.0 - smoothstep(0.03 / pw, 0.03 / pw + aw.x / pw, min(fract(pu), 1.0 - fract(pu)));
  float inWin = box(p, vec4(wl, wr, PL, TR0), aw) * (1.0 - inDoor) * (1.0 - mul * step(0.0, pu) * step(pu, panes));
  float fx = fract((u - FR) / 0.9);
  float fan = box(p, vec4(FR, W - FR, TR1, H - 0.08), aw) * smoothstep(0.03, 0.03 + aw.x, min(fx, 1.0 - fx) * 0.9);
  // the door: dark frame around a glass leaf with a long handle
  float doorGlass = box(p, vec4(d0 + 0.09, d1 - 0.09, 0.12, TR0 - 0.08), aw);
  float handle = box(p, vec4(ds < 0.4 ? d1 - 0.2 : d0 + 0.14, ds < 0.4 ? d1 - 0.14 : d0 + 0.2, 0.8, 1.4), aw);
  // ---- what is inside
  vec3 wall = mix(vec3(0.6, 0.57, 0.52), vec3(0.72, 0.7, 0.66), hash(vec2(sd, 3.0)));
  vec3 inside = wall * (0.75 + 0.25 * smoothstep(PL, TR0, v));
  inside = mix(inside, vec3(0.42, 0.36, 0.3), smoothstep(0.62, 0.55, v));                 // floor
  if (kind == 1.0) {
    // clothes: mannequins, a rail of garments behind
    float c = floor(u / 0.95), cx = (c + 0.5) * 0.95 + (hash(vec2(c, sd)) - 0.5) * 0.2, x = u - cx;
    vec3 cloth = vec3(hash(vec2(c, sd + 4.0)), hash(vec2(c, sd + 5.0)), hash(vec2(c, sd + 6.0)));
    cloth = mix(vec3(0.15), cloth, 0.75);
    float rail = box(vec2(fract(u / 0.32), v), vec4(0.1, 0.9, 1.15, 1.75), vec2(0.02, aw.y));
    vec3 rc = vec3(hash(vec2(floor(u / 0.32), sd + 9.0)), hash(vec2(floor(u / 0.32), sd + 2.0)), 0.5) * 0.7;
    inside = mix(inside, rc, rail * 0.8);
    float show = step(0.25, hash(vec2(c, sd + 8.0)));
    float head = 1.0 - smoothstep(0.1, 0.1 + aw.x * 2.0, length(vec2(x, (v - 1.78) * 0.85)));
    float torso = box(vec2(x, v), vec4(-0.19, 0.19, 1.02, 1.64), aw);
    float legs = box(vec2(abs(x), v), vec4(0.03, 0.13, 0.6, 1.04), aw);
    inside = mix(inside, vec3(0.92, 0.9, 0.86), head * show);
    inside = mix(inside, cloth, torso * show);
    inside = mix(inside, cloth * 0.45, legs * show);
  } else if (kind == 2.0 || kind == 0.0) {
    // shelves full of goods: fresh colours for food, more muted for other shops
    float sh = floor((v - 0.6) / 0.42), fy = fract((v - 0.6) / 0.42);
    float cellX = floor(u / (kind == 2.0 ? 0.16 : 0.24));
    float h = hash(vec2(cellX, sh + sd * 7.0));
    vec3 goods = kind == 2.0 ? mix(vec3(0.85, 0.55, 0.2), vec3(0.55, 0.75, 0.25), h) : vec3(hash(vec2(cellX, sh + 2.0)), hash(vec2(cellX + 3.0, sh)), hash(vec2(cellX, sh + 5.0))) * 0.6 + 0.25;
    if (kind == 2.0 && h > 0.7) goods = vec3(0.8, 0.2, 0.15);
    float item = step(0.12, fy) * step(fy, 0.25 + 0.55 * h) * step(0.08, fract(u / (kind == 2.0 ? 0.16 : 0.24))) * step(0.0, sh) * step(sh, 3.0);
    float plank = step(fy, 0.1) * step(0.0, sh) * step(sh, 3.5);
    inside = mix(inside, goods, item);
    inside = mix(inside, vec3(0.5, 0.45, 0.4), plank);
  } else if (kind == 3.0) {
    // café or restaurant: warm and dim, tables with chairs, lamps over them
    inside = vec3(0.32, 0.22, 0.14) * (0.8 + 0.4 * smoothstep(PL, TR0, v));
    float c = floor(u / 1.35), x = u - (c + 0.5) * 1.35;
    float table = box(vec2(x, v), vec4(-0.38, 0.38, 0.86, 0.92), aw) + box(vec2(x, v), vec4(-0.04, 0.04, 0.4, 0.88), aw);
    float chair = box(vec2(abs(x), v), vec4(0.44, 0.6, 0.62, 0.66), aw) + box(vec2(abs(x), v), vec4(0.56, 0.6, 0.62, 1.05), aw);
    float lamp = 1.0 - smoothstep(0.09, 0.14, length(vec2(x, (v - 1.95) * 1.4)));
    float cord = box(vec2(x, v), vec4(-0.008, 0.008, 1.95, 2.3), aw);
    inside = mix(inside, vec3(0.18, 0.11, 0.07), clamp(table + chair + cord, 0.0, 1.0));
    inside += vec3(1.0, 0.8, 0.45) * lamp * 1.2;
    inside += vec3(0.25, 0.15, 0.05) * (1.0 - smoothstep(0.0, 0.7, abs(v - 1.6)));
  } else {
    // services: a counter and big posters
    float counter = box(p, vec4(0.0, 1e3, PL, 1.05), aw);
    inside = mix(inside, mix(vec3(0.3), vColor * 1.5, 0.5), counter);
    float c = floor(u / 1.7), x = u - (c + 0.5) * 1.7;
    vec3 pc = mix(vColor * 1.8 + 0.1, vec3(0.95), step(0.5, hash(vec2(c, sd + 1.0))));
    inside = mix(inside, pc, box(vec2(x, v), vec4(-0.4, 0.4, 1.2, 1.95), aw) * step(0.3, hash(vec2(c, sd))));
  }
  // a sale sticker on some windows
  float sale = step(0.72, hash(vec2(floor((u - wl) / pw), sd + 11.0))) * box(vec2(fract((u - wl) / pw) * pw, v), vec4(0.15, 0.75, 1.55, 1.85), aw) * step(kind, 2.5);
  // ---- glass: the interior, dimmer than the street by day, lit at night, with reflections
  float bright = mix(0.62, 1.6, night);
  vec3 glassCol = inside * inside * bright * (0.55 + 0.45 * (amb.r + amb.g + amb.b) / 3.0);   // squared: the colours were picked in sRGB
  float streak = smoothstep(0.35, 0.5, fract((u * 0.45 + v * 0.3) + sd)) * smoothstep(0.65, 0.5, fract((u * 0.45 + v * 0.3) + sd));
  vec3 refl = skyCol * (0.55 + 0.35 * smoothstep(PL, H, v)) + vec3(0.25) * streak;
  glassCol = mix(glassCol, refl * refl, mix(0.3, 0.08, night));
  glassCol = mix(glassCol, vec3(0.85, 0.1, 0.1) * mix(light, vec3(1.2), night), sale);
  // ---- the frame, plinth and door
  vec3 frameCol = mix(vColor, vec3(0.12, 0.12, 0.13), 0.45) * light * 1.3;
  vec3 col = frameCol;
  col = mix(col, vec3(0.3, 0.29, 0.28) * light, step(v, PL) * (1.0 - inDoor));            // stone plinth
  col = mix(col, glassCol, inWin);
  col = mix(col, glassCol * 0.85, fan * mix(0.6, 1.0, night));
  col = mix(col, vec3(0.1, 0.1, 0.11) * light * 1.4, inDoor);
  col = mix(col, glassCol * 0.9, inDoor * doorGlass);
  col = mix(col, vec3(0.75, 0.75, 0.72) * light, inDoor * handle);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;
export function makeShopMaterial(wallMat) {
  const u = wallMat.uniforms;
  return new THREE.ShaderMaterial({
    vertexShader: shopVert, fragmentShader: shopFrag, vertexColors: true, fog: true, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), sunDir: u.sunDir, sunCol: u.sunCol, skyCol: u.skyCol, gndCol: u.gndCol, night: u.night },
  });
}
// the city's best-loved pubs get the full treatment
export const FAV_CAFES = new Set(['Café Jos', 'Camelot', 'Blonde Pater', 'Samson', 'Grand Café Moenen', 'The Black Fox', 'Café de Fiets']);
const SHOP_KIND = {
  clothes: 1, shoes: 1, boutique: 1, fashion: 1, bag: 1, fashion_accessories: 1, jewelry: 1, sports: 1,
  bakery: 2, butcher: 2, greengrocer: 2, supermarket: 2, convenience: 2, deli: 2, cheese: 2, confectionery: 2, chocolate: 2, wine: 2, alcohol: 2, tobacco: 2, florist: 2, pastry: 2, seafood: 2, coffee: 2, tea: 2,
  restaurant: 3, cafe: 3, bar: 3, pub: 3, fast_food: 3, ice_cream: 3, biergarten: 3,
  bank: 4, hairdresser: 4, beauty: 4, optician: 4, pharmacy: 4, chemist: 4, travel_agency: 4, estate_agent: 4, mobile_phone: 4, copyshop: 4, cinema: 4, theatre: 4,
};

function makeGlowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,240,200,1)');
  gr.addColorStop(0.2, 'rgba(255,200,120,0.8)');
  gr.addColorStop(1, 'rgba(255,160,60,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

// ------------------------------------------------------------------ procedural textures
function canvasTexture(size, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const asphaltTexture = () => canvasTexture(256, (g, n) => {
  g.fillStyle = '#e6e6e6'; g.fillRect(0, 0, n, n);
  for (let i = 0; i < 9000; i++) { const v = 170 + Math.random() * 85 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(Math.random() * n, Math.random() * n, 1.5, 1.5); }
  g.strokeStyle = 'rgba(60,60,60,.25)'; g.lineWidth = 1;
  for (let i = 0; i < 5; i++) { g.beginPath(); let x = Math.random() * n, y = Math.random() * n; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (Math.random() - 0.5) * 40; y += (Math.random() - 0.5) * 40; g.lineTo(x, y); } g.stroke(); }
});
const paverTexture = () => canvasTexture(128, (g, n) => {
  g.fillStyle = '#9d988e'; g.fillRect(0, 0, n, n);
  for (let y = 0; y < n; y += 16) for (let x = (y / 16) % 2 ? -8 : 0; x < n; x += 32) {
    const v = 196 + Math.random() * 22 | 0; g.fillStyle = `rgb(${v},${v - 3},${v - 9})`; g.fillRect(x + 1, y + 1, 30, 14);
  }
});
// square paving: brick pavers in a herringbone (open paving) and big grey slabs (closed paving)
const herringboneTexture = () => canvasTexture(256, (g, n) => {
  g.fillStyle = '#6d625a'; g.fillRect(0, 0, n, n);
  const u = n / 16;            // a brick is 2 x 1 units, the pattern repeats every 16 units
  for (let y = -4; y < 20; y++) for (let x = -4; x < 20; x++) {
    const k = ((x + y) % 4 + 4) % 4;
    if (k !== 0 && k !== 2) continue;
    const v = 150 + Math.random() * 40 | 0, r = v + 22 + Math.random() * 14 | 0;
    g.fillStyle = `rgb(${r},${v - 6},${v - 22})`;
    if (k === 0) g.fillRect(x * u + 1, y * u + 1, 2 * u - 2, u - 2); else g.fillRect(x * u + 1, y * u + 1, u - 2, 2 * u - 2);
  }
});
const slabTexture = () => canvasTexture(128, (g, n) => {
  g.fillStyle = '#8f8b84'; g.fillRect(0, 0, n, n);
  for (let y = 0; y < n; y += 32) for (let x = 0; x < n; x += 32) { const v = 196 + Math.random() * 20 | 0; g.fillStyle = `rgb(${v},${v - 2},${v - 6})`; g.fillRect(x + 1, y + 1, 30, 30); }
  for (let i = 0; i < 400; i++) { g.fillStyle = 'rgba(90,90,90,.12)'; g.fillRect(Math.random() * n, Math.random() * n, 1.5, 1.5); }
});
const noiseTexture = (base, spread) => canvasTexture(128, (g, n) => {
  g.fillStyle = base; g.fillRect(0, 0, n, n);
  for (let i = 0; i < 2600; i++) { const v = Math.random(); g.fillStyle = `rgba(${v < 0.5 ? '0,0,0' : '255,255,255'},${Math.random() * spread})`; g.fillRect(Math.random() * n, Math.random() * n, 2, 2); }
});
const roofTileTexture = () => canvasTexture(128, (g, n) => {
  g.fillStyle = '#777'; g.fillRect(0, 0, n, n);
  const rows = 4, cols = 6, rh = n / rows, cw = n / cols;
  for (let r = 0; r < rows; r++) for (let c = -1; c <= cols; c++) {
    const x = c * cw + (r % 2 ? cw / 2 : 0), y = r * rh;
    const grd = g.createLinearGradient(0, y, 0, y + rh);
    const v = 215 + Math.random() * 40 | 0;
    grd.addColorStop(0, `rgb(${v - 70},${v - 70},${v - 70})`); grd.addColorStop(0.25, `rgb(${v},${v},${v})`); grd.addColorStop(1, `rgb(${v - 30},${v - 30},${v - 30})`);
    g.fillStyle = grd; g.fillRect(x + 1, y, cw - 2, rh - 1);
  }
});
const detailTexture = () => canvasTexture(256, (g, n) => {
  const img = g.createImageData(n, n);
  for (let i = 0; i < n * n; i++) {
    const v = 120 + Math.random() * 60 + (Math.random() < 0.08 ? 40 : 0);
    img.data[i * 4] = v * 0.95; img.data[i * 4 + 1] = v; img.data[i * 4 + 2] = v * 0.85; img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  g.globalAlpha = 0.25;
  for (let i = 0; i < 700; i++) { g.fillStyle = Math.random() < 0.5 ? '#fff' : '#555'; g.fillRect(Math.random() * n, Math.random() * n, 1, 2 + Math.random() * 4); }
});
const SHOP_COLORS = {
  restaurant: '#7a1f1f', cafe: '#3d5a3a', bar: '#2b1c3a', pub: '#3a2412', fast_food: '#c8321e', ice_cream: '#e06a9a', bakery: '#8a5a2b',
  clothes: '#111111', shoes: '#1c1c1c', supermarket: '#1d4f9c', convenience: '#1d6f9c', pharmacy: '#1e8a4a', chemist: '#2a9d5a',
  bank: '#13325e', hairdresser: '#8a2a6a', beauty: '#b0477f', bicycle: '#0f7a7a', florist: '#3f7f2a', books: '#5a3d1e', optician: '#334455',
  jewelry: '#6b5a1e', butcher: '#8b1a1a', cinema: '#202020', theatre: '#6a1020',
};
const AWNING = new Set(['restaurant', 'cafe', 'bar', 'pub', 'ice_cream', 'bakery', 'florist', 'butcher', 'greengrocer', 'fast_food', 'deli', 'cheese']);
const flatRoofTexture = () => canvasTexture(256, (g, n) => {
  g.fillStyle = '#cfcfcf'; g.fillRect(0, 0, n, n);
  for (let i = 0; i < 14000; i++) { const v = 150 + Math.random() * 105 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(Math.random() * n, Math.random() * n, 1.3, 1.3); }
  g.fillStyle = 'rgba(0,0,0,.18)';
  for (let x = 0; x < n; x += 64) g.fillRect(x, 0, 2, n);                 // seams of the roofing
  g.fillStyle = 'rgba(255,255,255,.12)';
  for (let x = 2; x < n; x += 64) g.fillRect(x, 0, 1, n);
});
const FLAT_COLORS = ['#8f8c86', '#5a5c60', '#3f4044', '#a7a196', '#d8d7d1', '#6f8a4a', '#7c7a74', '#4d4f53'];
const ROOF_COLORS = ['#a5543a', '#8e432f', '#7a3b2c', '#3a3d42', '#4a4d52', '#2e2f33', '#9b5b3f', '#5b4a44'];
const RODE_DORP_ROOFS = ['#b34a32', '#c25a3c', '#9e3f2d', '#d06a45', '#8f372a'];
const inRodeDorp = (x, z) => x > 13320 && x < 13500 && z > 11160 && z < 11340;

const ROAD_COLORS = ['#4b4e53', '#55585c', '#606266', '#6c6b68', '#8c4a41', '#b8ad92', '#47494c', '#6b5f55'];
const WALL_BRICK = ['#8a4a36', '#9b5a40', '#7a4232', '#a2654a', '#6e3b2c', '#b07a5a', '#8c5a48', '#c9b79c'];
const WALL_FLAT = ['#c8c2b6', '#b5b0a6', '#d8d2c4', '#9c968c', '#bfb4a0', '#8f8a84', '#a85d45', '#e0dcd2'];
// buildings drawn in their own style: Museum Het Valkhof and the Stedelijk Gymnasium
const STYLE_ZONES = [
  { x0: 12330, x1: 12400, z0: 10170, z1: 10265, hMin: 3, hMax: 30, kind: 5, color: '#dfe9ee' },
  { x0: 11205, x1: 11300, z0: 10112, z1: 10252, hMin: 6, hMax: 25, kind: 6, color: '#d6c49c' },
  // Marikenstraat: orange brick with narrow upright windows over the shops, along both sides of the street
  { line: [[11998.7, 10360.1], [12011.2, 10332.6], [12023.9, 10305.8], [12037.0, 10273.0], [12045.0, 10248.1], [12050.1, 10225.4], [12054.9, 10201.0]], d: 24, hMin: 6, hMax: 30, kind: 7, color: '#c4693f' },
  // De Lindenberg, Ridderstraat: brown brick, ribbon windows in orange frames, figures on the roof
  { x0: 12115, x1: 12185, z0: 10090, z1: 10160, hMin: 5, hMax: 25, kind: 8, color: '#7d5a48', sculpt: true },
  // the white main building of the Goffertstadion
  { x0: 9940, x1: 10012, z0: 12938, z1: 12998, hMin: 4, hMax: 16, kind: 1, color: '#e4e4e0' },
  // the police headquarters on the Stieltjesstraat (Jeanne Dekkers, 1998): blue glazed tiles
  { x0: 11160, x1: 11222, z0: 10312, z1: 10448, hMin: 5, hMax: 28, kind: 10, color: '#2a4f8e' },
  // Station Nijmegen: the low brick halls with tall round-arched windows
  { x0: 11080, x1: 11110, z0: 10570, z1: 10620, hMin: 3, hMax: 16, kind: 9, color: '#8a4532' },
  // the Stadhuis on the Burchtstraat: Renaissance brick with stone cross windows, pediments and emperors between them
  { x0: 11952, x1: 12025, z0: 10163, z1: 10254, hMin: 9, hMax: 30, kind: 11, color: '#8a4232' },
];
// cut a convex polygon ([[x, z], ...]) along the edges of the ground mesh, so each piece lies on one
// flat triangle of the terrain: along x = k * cell, z = k * cell and the diagonals (x + z) = k * cell
function splitAt(poly, f, k) {
  const A = [], B = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length], fp = f(p) - k, fq = f(q) - k;
    if (fp <= 0) A.push(p);
    if (fp >= 0) B.push(p);
    if ((fp < 0 && fq > 0) || (fp > 0 && fq < 0)) { const t = fp / (fp - fq), m = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; A.push(m); B.push(m); }
  }
  return [A, B];
}
function sliceFamily(polys, f) {
  const out = [];
  for (let cur of polys) {
    let lo = Infinity, hi = -Infinity;
    for (const p of cur) { const v = f(p); if (v < lo) lo = v; if (v > hi) hi = v; }
    for (let k = Math.floor(lo + 1e-7) + 1; k < hi - 1e-7; k++) {
      const [a, b] = splitAt(cur, f, k);
      if (a.length >= 3) out.push(a);
      cur = b;
      if (cur.length < 3) break;
    }
    if (cur.length >= 3) out.push(cur);
  }
  return out;
}
function sliceToMesh(poly, cell) {
  let pieces = [poly];
  pieces = sliceFamily(pieces, (p) => p[0] / cell);
  pieces = sliceFamily(pieces, (p) => p[1] / cell);
  return sliceFamily(pieces, (p) => (p[0] + p[1]) / cell);
}
// the points where a segment crosses the ground mesh edges, as fractions along it
function meshCuts(ax, az, bx, bz, cell) {
  const ts = [0, 1];
  for (const f of [(x, z) => x / cell, (x, z) => z / cell, (x, z) => (x + z) / cell]) {
    const fa = f(ax, az), fb = f(bx, bz);
    if (Math.abs(fb - fa) < 1e-9) continue;
    for (let k = Math.floor(Math.min(fa, fb)) + 1; k < Math.max(fa, fb); k++) ts.push((k - fa) / (fb - fa));
  }
  return ts.sort((a, b) => a - b);
}
// walkways through buildings: [x0, z0, x1, z1, half width]
export const WALKWAYS = [
  [11131, 10595, 11084, 10611, 3.0],      // Station Nijmegen: from the entrance on the Stationsplein through the hall to the platforms
];
const nearLine = (line, x, z) => {
  let best = Infinity;
  for (let k = 0; k + 1 < line.length; k++) {
    const [ax, az] = line[k], [bx, bz] = line[k + 1], ex = bx - ax, ez = bz - az, l2 = ex * ex + ez * ez || 1;
    const t = Math.min(1, Math.max(0, ((x - ax) * ex + (z - az) * ez) / l2));
    best = Math.min(best, Math.hypot(ax + ex * t - x, az + ez * t - z));
  }
  return best;
};
const WALL_TOWN = ['#8a4a36', '#9b5a40', '#7a4232', '#a2654a', '#6e3b2c', '#e9e3d6', '#ddd3c0', '#f1ede4', '#c9b79c', '#b3563e', '#8e7a68', '#d8cdb8'];
const WALL_IND = ['#8d9399', '#a3a7aa', '#6f7b85', '#b8b1a2', '#7d8a7a', '#c0c4c6'];

// a mesh that stays where it was built: no need to work out its place again every frame
function still(m) {
  if (!m.children.length) { m.updateMatrix(); m.updateMatrixWorld(true); m.matrixAutoUpdate = false; }
  return m;
}
function mergeSimple(geos) {
  const P = [], N = [];
  for (const g0 of geos) {
    const g = g0.index ? g0.toNonIndexed() : g0;
    P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  return g;
}

// ------------------------------------------------------------------ the world
export class World {
  constructor(scene, terrain, meta, base) {
    this.scene = scene;
    this.terrain = terrain;
    this.meta = meta;
    this.base = base;
    this.tiles = [];
    this.archZones = [];
    buildDeckIndex(meta.bridges || []);
    for (const b of meta.bridges || []) {
      const xs = b.p.map(p => p[0]), ys = b.p.map(p => p[1]), zs = b.p.map(p => p[2]);
      fixDeck(xs, ys, zs);
      b.p.forEach((p, k) => { p[1] = ys[k]; });
    }
    // where two named bridge pieces meet they share one height
    bridgeEnds = [];
    for (const b of meta.bridges || []) for (const p of [b.p[0], b.p[b.p.length - 1]]) {
      const e = bridgeEndAt(p[0], p[2], 3);
      if (e) { e[1] = Math.max(e[1], p[1]); p[1] = e[1]; } else bridgeEnds.push([p[0], p[1], p[2]]);
    }
    const connections = meta.bridgeConnections || [];
    if (connections.length) {
      const named = bridgeEnds;
      bridgeEnds = [...connections.map(e => e.slice()), ...named.filter(e => !connections.some(c => Math.hypot(c[4] - e[0], c[5] - e[2]) < 1.5 || Math.hypot(c[6] - e[0], c[7] - e[2]) < 1.5))];
    }
    this.wallMat = makeWallMaterial();
    this.treeCrownMat = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.detailTex = detailTexture();
    this.signMats = [];
    this.shopGlassMat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x000000, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
    this.shopsByTile = new Map();
    this.shopFrontMat = makeShopMaterial(this.wallMat);
    this.shopPropMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    this.treeTrunkMat = new THREE.MeshLambertMaterial({ color: 0x5a4330 });
    this.roadMat = new THREE.MeshLambertMaterial({ vertexColors: true, map: asphaltTexture(), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6 });
    // ground surfaces from the BGT: slabs, pavers, asphalt, brick road, red cycle path (asphalt and brick), green, yard, sand
    const herring = herringboneTexture(), asph = asphaltTexture(), pav = paverTexture();
    this.squareMats = [
      [slabTexture(), 0xc8c2b8, 2.0], [herring, 0xc8c2b8, 2.4], [asph, 0x56595e, 5], [herring, 0x8e857c, 2.4], [asph, 0xa14a3c, 5],
      [pav, 0xb0614d, 1.6], [noiseTexture('#7d9a52', 0.18), 0xffffff, 5], [pav, 0xa9a39a, 1.6], [noiseTexture('#cbb68c', 0.2), 0xffffff, 4],
    ].map(([map, color, uvScale]) => { const m = new THREE.MeshLambertMaterial({ color, map, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -8 }); m.userData.uvScale = uvScale; return m; });
    this.squaresByTile = new Map();
    this.kerbMat = new THREE.MeshLambertMaterial({ color: 0xb9b5ad, side: THREE.DoubleSide });
    this.aoMat = new THREE.MeshBasicMaterial({ color: 0x000000, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -10 });
    this.walkMat = new THREE.MeshLambertMaterial({ color: 0xb9b4aa, map: paverTexture(), side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6 });
    this.roofTileMat = new THREE.MeshLambertMaterial({ vertexColors: true, map: roofTileTexture(), side: THREE.DoubleSide });
    this.flatRoofMat = new THREE.MeshLambertMaterial({ vertexColors: true, map: flatRoofTexture() });
    this.poleMat = new THREE.MeshLambertMaterial({ color: 0x4d5257 });
    {
      const pole = new THREE.CylinderGeometry(0.07, 0.1, 7, 6); pole.translate(0, 3.5, 0);
      const arm = new THREE.BoxGeometry(0.08, 0.08, 1.3); arm.translate(0, 6.95, 0.6);
      const head = new THREE.BoxGeometry(0.28, 0.12, 0.6); head.translate(0, 6.9, 1.25);
      this.poleGeo = mergeSimple([pole, arm, head]);
    }
    // 0 or 1: with frost there is snow on everything that faces up
    this.snow = { value: 0 };
    for (const [m, k] of [[this.roadMat, 0.3], [this.walkMat, 0.55], [this.kerbMat, 0.4], [this.roofTileMat, 0.9], [this.flatRoofMat, 0.94], [this.treeCrownMat, 0.8], ...this.squareMats.map(m => [m, 0.6])]) snowy(m, this.snow, k);
    this.bridgeMat = new THREE.MeshLambertMaterial({ color: 0x9a9890, side: THREE.DoubleSide });
    this.waterMat = new THREE.MeshPhongMaterial({ color: 0x2e5a6e, specular: 0x8899aa, shininess: 80, side: THREE.DoubleSide, transparent: true, opacity: 0.88, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
    this.lampMat = new THREE.PointsMaterial({ size: 9, map: makeGlowTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffc070 });
    {
      // a lumpy, softly shaded crown: a few overlapping noisy blobs, darker underneath
      const lite = matchMedia('(pointer: coarse)').matches;
      this.lite = lite;
      const parts = lite ? [[0, 0, 0, 1]] : [[0, 0, 0, 1], [0.45, 0.25, 0.2, 0.7], [-0.4, 0.2, -0.25, 0.72]];
      const crown = (parts, detail) => {
        const geos = parts.map(([x, y, z, r], i) => {
          const g = new THREE.IcosahedronGeometry(r, detail);
          const p = g.attributes.position;
          for (let k = 0; k < p.count; k++) {
            const px = p.getX(k), py = p.getY(k), pz = p.getZ(k);
            const f = 1 + 0.16 * Math.sin(px * 7.1 + i) * Math.sin(py * 6.3 + 2 * i) * Math.sin(pz * 5.7 - i);
            p.setXYZ(k, px * f + x, py * f + y, pz * f + z);
          }
          g.computeVertexNormals();
          return g.toNonIndexed();
        });
        const P = [], N = [], C = [];
        for (const g of geos) {
          P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array);
          for (let k = 0; k < g.attributes.position.count; k++) { const y = g.attributes.position.getY(k); const v = 0.55 + 0.45 * Math.min(1, Math.max(0, (y + 0.9) / 1.6)); C.push(v, v, v); }
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
        geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
        geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
        return geo;
      };
      // full detail close by, one lump further on, a rough lump in the distance
      const one = lite ? 1 : 1.12;
      this.crownLevels = [
        ...(lite ? [] : [{ geo: crown(parts, 1), range: 130 }]),
        { geo: crown([[0, 0, 0, one]], 1), range: lite ? 150 : 380 },
        { geo: crown([[0, 0, 0, one * 1.08]], 0), range: 6000 },
      ];
    }
    const cone = new THREE.ConeGeometry(1, 2, 7, 2).toNonIndexed();
    const cp = cone.attributes.position, cc = new Float32Array(cp.count * 3);
    for (let k = 0; k < cp.count; k++) { const v = 0.55 + 0.45 * Math.min(1, Math.max(0, (cp.getY(k) + 1) / 2)); cc[k * 3] = cc[k * 3 + 1] = cc[k * 3 + 2] = v; }
    cone.setAttribute('color', new THREE.BufferAttribute(cc, 3));
    this.coneLevels = [{ geo: cone, range: 6000 }];
    this.trunkGeo = new THREE.CylinderGeometry(0.12, 0.18, 1, 5, 1, true);
    this.trunkGeo.translate(0, 0.5, 0);
    this.night = 0;
    this.quality = 1;
    this.queue = [];
    this.texLoader = new THREE.TextureLoader();
    this.anisotropy = 4;
  }

  async init(overviewImg, renderer) {
    this.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    this.overview = new THREE.Texture(overviewImg);
    this.overview.colorSpace = THREE.SRGBColorSpace;
    this.overview.needsUpdate = true;
    for (let j = 0; j < NT; j++) for (let i = 0; i < NT; i++) {
      const t = { i, j, cx: (i + 0.5) * TILE, cz: (j + 0.5) * TILE, lod: 0, group: new THREE.Group(), state: {} };
      const ov = this.overview.clone();
      ov.repeat.set(1 / NT, 1 / NT);
      ov.offset.set(i / NT, 1 - (j + 1) / NT);
      ov.needsUpdate = true;
      t.ovTex = ov;
      t.mat = new THREE.MeshLambertMaterial({ map: ov });
      t.mat.onBeforeCompile = (sh) => {
        sh.uniforms.detailMap = { value: this.detailTex };
        sh.vertexShader = 'varying vec3 vWPos;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
        sh.fragmentShader = 'uniform sampler2D detailMap;\nvarying vec3 vWPos;\nfloat pvHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
          {
            // old town centres: grey, paved ground in the aerial photo becomes brick paving (squares, yards, quays)
            const vec3 PC0 = vec3(11800.0, 10150.0, 950.0), PC1 = vec3(10700.0, 2150.0, 320.0), PC2 = vec3(2350.0, 14450.0, 380.0);
            float zone = max(max(1.0 - smoothstep(PC0.z * 0.85, PC0.z, length(vWPos.xz - PC0.xy)),
                                 1.0 - smoothstep(PC1.z * 0.85, PC1.z, length(vWPos.xz - PC1.xy))),
                                 1.0 - smoothstep(PC2.z * 0.85, PC2.z, length(vWPos.xz - PC2.xy)));
            if (zone > 0.0) {
              vec3 a = diffuseColor.rgb;
              float mx = max(a.r, max(a.g, a.b)), mn = min(a.r, min(a.g, a.b));
              float sat = (mx - mn) / (mx + 1e-3);
              float grn = clamp((a.g - max(a.r, a.b)) * 7.0, 0.0, 1.0);
              float m = zone * (1.0 - smoothstep(0.3, 0.5, sat)) * (1.0 - grn);
              vec2 b = vec2(vWPos.x / 0.21 + 0.5 * mod(floor(vWPos.z / 0.105), 2.0), vWPos.z / 0.105);
              vec2 fb = fract(b), wb = fwidth(b);
              float fade = clamp(1.0 - max(wb.x, wb.y) * 1.3, 0.0, 1.0);
              float joint = 1.0 - smoothstep(0.0, max(wb.x, 0.07), fb.x) * smoothstep(0.0, max(wb.y, 0.14), fb.y);
              vec3 brick = vec3(0.5, 0.45, 0.41) * (0.88 + 0.24 * pvHash(floor(b)));
              vec3 pav = mix(vec3(0.47, 0.43, 0.39), mix(brick, brick * 0.62, joint), fade);
              // keep the light and shadow of the photo
              pav *= 0.72 + 0.6 * (a.r + a.g + a.b) / 3.0;
              diffuseColor.rgb = mix(a, pav, m * 0.92);
            }
          }
          {
            vec3 dtl = texture2D(detailMap, vMapUv * 160.0).rgb;
            float green = clamp((diffuseColor.g - max(diffuseColor.r, diffuseColor.b)) * 7.0, 0.0, 1.0);
            diffuseColor.rgb *= mix(vec3(1.0), dtl * 1.75, 0.3 + 0.3 * green);
            diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.92, 1.12, 0.8) + vec3(0.0, 0.015, 0.0), green * 0.6);
          }`);
      };
      t.mat.customProgramCacheKey = () => 'terrain-detail';
      snowy(t.mat, this.snow, 0.92);
      this.scene.add(t.group);
      this.tiles.push(t);
      this.setTerrain(t, 50);
    }
    this.buildBridgeArches();
    buildLandmarks(this.scene, this.terrain, this.meta.lm || {}, this);
  }

  tileAt(x, z) {
    const i = Math.floor(x / TILE), j = Math.floor(z / TILE);
    if (i < 0 || j < 0 || i >= NT || j >= NT) return null;
    return this.tiles[j * NT + i];
  }

  // ---------------------------------------------------------- terrain mesh
  setTerrain(t, step) {
    if (t.terrainStep === step) return;
    const n = TILE / step;
    const T = this.terrain;
    const verts = (n + 1) * (n + 1);
    const skirt = 4 * (n + 1);
    const pos = new Float32Array((verts + skirt) * 3);
    const nor = new Float32Array((verts + skirt) * 3);
    const uv = new Float32Array((verts + skirt) * 2);
    const v3 = new THREE.Vector3();
    const x0 = t.i * TILE, z0 = t.j * TILE;
    for (let b = 0; b <= n; b++) for (let a = 0; a <= n; a++) {
      const k = b * (n + 1) + a;
      const x = x0 + a * step, z = z0 + b * step;
      pos[k * 3] = x; pos[k * 3 + 1] = T.heightAt(x, z); pos[k * 3 + 2] = z;
      T.normalAt(x, z, v3);
      nor[k * 3] = v3.x; nor[k * 3 + 1] = v3.y; nor[k * 3 + 2] = v3.z;
      uv[k * 2] = a / n; uv[k * 2 + 1] = 1 - b / n;
    }
    const idx = [];
    for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) {
      const k = b * (n + 1) + a;
      idx.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2);
    }
    // skirts hide cracks between neighbouring tiles of different detail
    const edges = [
      Array.from({ length: n + 1 }, (_, a) => a),
      Array.from({ length: n + 1 }, (_, a) => n * (n + 1) + (n - a)),
      Array.from({ length: n + 1 }, (_, b) => (n - b) * (n + 1)),
      Array.from({ length: n + 1 }, (_, b) => b * (n + 1) + n),
    ];
    let s = verts;
    for (const e of edges) {
      const start = s;
      for (const k of e) {
        pos[s * 3] = pos[k * 3]; pos[s * 3 + 1] = pos[k * 3 + 1] - 12; pos[s * 3 + 2] = pos[k * 3 + 2];
        nor[s * 3 + 1] = 1; uv[s * 2] = uv[k * 2]; uv[s * 2 + 1] = uv[k * 2 + 1];
        s++;
      }
      for (let q = 0; q < n; q++) {
        const a = e[q], b = e[q + 1], c = start + q, d = start + q + 1;
        idx.push(a, c, b, b, c, d, a, b, c, b, d, c);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeBoundingSphere();
    if (t.terrainMesh) { t.group.remove(t.terrainMesh); t.terrainMesh.geometry.dispose(); }
    t.terrainMesh = new THREE.Mesh(g, t.mat);
    t.terrainMesh.receiveShadow = false;
    t.group.add(t.terrainMesh);
    t.terrainStep = step;
  }

  // ---------------------------------------------------------- streaming
  update(px, pz, altitude, budgetMs = 6, eye = null) {
    this.eye = eye || [px, this.terrain.heightAt(px, pz) + Math.max(0, altitude), pz];
    const q = this.quality;
    const boost = 1 + Math.min(2.5, Math.max(0, altitude) / 350);
    const L = this.lite ? 0.55 : 1;
    const R = {
      terrain: 1600 * boost * q,
      tex: 1700 * Math.min(boost, 2) * q * (this.lite ? 0.7 : 1),
      build: 2300 * Math.min(boost, 1.8) * q * L,
      trees: 1100 * q * (this.lite ? 0.5 : 1),
      roads: 1900 * Math.min(boost, 1.5) * q * L,
    };
    this.farCull = this.farCull || 0;
    for (const t of this.tiles) {
      const dx = Math.max(Math.abs(px - t.cx) - TILE / 2, 0), dz = Math.max(Math.abs(pz - t.cz) - TILE / 2, 0);
      const d = Math.hypot(dx, dz);
      t.dist = d;
      // terraces and pavement clutter only close by
      if (t.build) for (const m of t.build) { if (m.userData.near) m.visible = d < 260; else if (m.userData.maxD) m.visible = d < m.userData.maxD; }
      if (t.roads) for (const m of t.roads) if (m.userData.maxD) m.visible = d < m.userData.maxD;
      const want = {
        terrain: d < R.terrain || (d < R.roads && this.squaresByTile.has(t.j * NT + t.i)) ? 10 : (d < R.terrain * 2.2 ? 25 : 50),
        tex: d < R.tex, build: d < R.build, trees: d < R.trees, roads: d < R.roads, data: d < Math.max(R.build, R.roads, 600) + 200,
      };
      t.want = want;
      t.group.visible = !this.viewFar || d < this.viewFar;
      // drop what is well out of range (hysteresis)
      if (t.state.tex && d > R.tex + 400) this.dropTex(t);
      // sharp centre photos only close by: on phones just the tile you are in
      const sharpR = this.lite ? 1 : 450;
      t.want.sharp = this.sharp?.has(`${t.i}_${t.j}`) && d < sharpR;
      if (t.state.sharp && t.state.sharp !== 'failed' && d > sharpR + 250) this.dropSharp(t);
      if (t.state.build && d > R.build + 400) this.drop(t, 'build');
      if (t.state.trees && d > R.trees + 300) this.drop(t, 'trees');
      if (t.state.roads && d > R.roads + 400) this.drop(t, 'roads');
      if (t.state.clutter && d > 700) this.drop(t, 'clutter');
      if (t.data && d > Math.max(R.build, R.roads) + 1200 && !t.state.build && !t.state.roads) t.data = null;
    }
    const sorted = [...this.tiles].sort((a, b) => a.dist - b.dist);
    const t0 = performance.now();
    for (const t of sorted) {
      if (performance.now() - t0 > budgetMs) break;
      const w = t.want;
      if (t.terrainStep !== w.terrain) { this.setTerrain(t, w.terrain); continue; }
      if (w.tex && !t.state.tex) this.loadTex(t);
      if (w.sharp && !t.state.sharp) this.loadSharp(t);
      if ((w.build || w.trees || w.roads || w.data) && !t.data) { this.loadData(t); continue; }
      if (!t.data || t.data === 'loading') continue;
      if (w.build && !t.state.build) { this.buildBuildings(t); continue; }
      if (w.roads && !t.state.roads) { this.buildRoads(t); continue; }
      if (w.trees && !t.state.trees) { this.buildTrees(t); continue; }
      if (t.state.roads && t.dist < 450 && !t.state.clutter) { this.buildClutter(t); continue; }
    }
    // small things only as far as you can see them
    for (const t of this.tiles) if (t.group.visible) for (const list of [t.trees, t.roads, t.clutter]) if (list) for (const m of list) m.userData.scatter?.update(...this.eye);
  }

  loading() {
    return this.tiles.filter(t => t.data === 'loading' || t.state.tex === 'loading').length;
  }

  // the 1 km photos come four to a file (2 x 2 km); each tile shows its quarter
  loadTex(t) {
    t.state.tex = 'loading';
    const key = `${t.i >> 1}_${t.j >> 1}`;
    this.quads ||= new Map();
    let q = this.quads.get(key);
    if (!q) {
      q = { users: 0, promise: new Promise((res, rej) => this.texLoader.load(`${this.base}tiles/q_${key}.jpg`, res, undefined, rej)) };
      q.promise.then((b) => { q.img = b.image; }, () => {});      // the map draws these when zoomed in
      this.quads.set(key, q);
    }
    q.users++;
    t.quad = q;
    q.promise.then((base) => {
      if (t.state.tex !== 'loading') return;
      const tex = base.clone();
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = this.anisotropy;
      tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.repeat.set(0.5, 0.5);
      tex.offset.set((t.i & 1) * 0.5, (t.j & 1) ? 0 : 0.5);
      tex.needsUpdate = true;
      t.hiTex = tex;
      t.state.tex = true;
      this.applyMap(t);
    }, () => { t.state.tex = false; q.users--; this.quads.delete(key); });
  }

  // the sharpest photo the tile has loaded: 0.5 m in the centre, 1.3 m elsewhere, 8 m far away
  applyMap(t) {
    const m = t.sharpTex || t.hiTex || t.ovTex;
    if (t.mat.map !== m) { t.mat.map = m; t.mat.needsUpdate = true; }
  }

  dropTex(t) {
    if (t.hiTex) { t.hiTex.dispose(); t.hiTex = null; }
    if (t.quad && --t.quad.users <= 0) {
      t.quad.promise.then(b => b.dispose(), () => {});
      for (const [k, v] of this.quads) if (v === t.quad) this.quads.delete(k);
    }
    t.quad = null;
    t.state.tex = false;
    this.applyMap(t);
  }

  loadSharp(t) {
    t.state.sharp = 'loading';
    this.texLoader.load(`${this.base}tiles/h_${t.i}_${t.j}.jpg`, (tex) => {
      if (t.state.sharp !== 'loading') { tex.dispose(); return; }
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = this.anisotropy;
      tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
      t.sharpTex = tex;
      t.state.sharp = true;
      this.applyMap(t);
    }, undefined, () => { t.state.sharp = 'failed'; });
  }

  dropSharp(t) {
    if (t.sharpTex) { t.sharpTex.dispose(); t.sharpTex = null; }
    t.state.sharp = false;
    this.applyMap(t);
  }

  async loadData(t) {
    t.data = 'loading';
    try {
      const key = `b_${t.i >> 1}_${t.j >> 1}`;
      this.blocks ||= new Map();
      if (!this.blocks.has(key)) this.blocks.set(key, fetch(`${this.base}blocks/${key}.json`).then(r => { if (!r.ok) throw new Error(key + ' ' + r.status); return r.json(); }));
      let block;
      try { block = await this.blocks.get(key); } catch (e) { this.blocks.delete(key); throw e; }
      const b64 = block[`${t.i}_${t.j}`];
      // the BGT surfaces of this tile, if it has any
      const sk = `${t.i}_${t.j}`;
      if (this.surfTiles?.has(sk) && !this.squaresByTile.has(t.j * NT + t.i)) {
        const name = this.surfTiles.get(sk);
        try {
          if (!this.surfBundles.has(name)) this.surfBundles.set(name, fetch(`${this.base}surf/${name}.json`).then(r => { if (!r.ok) throw new Error(name); return r.json(); }));
          const bundle = await this.surfBundles.get(name);
          this.addSurfaces(t.j * NT + t.i, JSON.parse(new TextDecoder().decode(await gunzip(new TextEncoder().encode(bundle[sk])))));
        } catch { /* no surfaces: the drawn strips stay */ this.surfBundles.delete(name); this.surfTiles.delete(sk); }
      }
      t.data = parseTile(await gunzip(new TextEncoder().encode(b64)), t.i, t.j);
      // roads on dikes and ramps lie above the 10 m terrain: drive on their real height
      for (const r of t.data.roads) {
        if (r.bridge || r.kind === 5 || r.kind === 7) continue;
        const p = r.pts;
        for (let q = 0; q + 5 < p.length; q += 3) {
          const tg = Math.max(this.terrain.heightAt(p[q], p[q + 2]), this.terrain.heightAt(p[q + 3], p[q + 5]));
          if (Math.max(p[q + 1], p[q + 4]) < tg + 0.35) continue;
          t.data.decks.push({ ax: p[q], ay: Math.max(p[q + 1], this.terrain.heightAt(p[q], p[q + 2])), az: p[q + 2], bx: p[q + 3], by: Math.max(p[q + 4], this.terrain.heightAt(p[q + 3], p[q + 5])), bz: p[q + 5], hw: r.width / 2 + 0.5 });
        }
      }
      // where a street or path runs through a building (a gateway, a passage, a bridge abutment), let it through
      for (const r of t.data.roads) {
        if (r.kind > 5) continue;
        const p = r.pts, n = p.length / 3;
        for (let q = 0; q + 1 < n; q++) {
          const ax = p[q * 3], az = p[q * 3 + 2], bx = p[q * 3 + 3], bz = p[q * 3 + 5];
          const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 1.5));
          const hit = new Set();
          for (let k = 0; k <= steps; k++) {
            const x = ax + (bx - ax) * k / steps, z = az + (bz - az) * k / steps;
            for (const idx of t.data.grid.get(Math.floor(x / 50) * 1000 + Math.floor(z / 50)) || []) {
              if (hit.has(idx) || !pointInBuilding(t.data.buildings[idx], x, z)) continue;
              hit.add(idx);
              (t.data.buildings[idx].pass ||= []).push([ax, az, bx, bz, Math.max(1.6, r.width / 2 + 0.6)]);
            }
          }
        }
      }
      // gateways modelled as landmarks: walk through the Kerkboog to the Stevenskerk
      for (const b of t.data.buildings) {
        const cx = (b.minx + b.maxx) / 2, cz = (b.minz + b.maxz) / 2;
        if (Math.hypot(cx - 11807, cz - 10095) < 5) (b.pass ||= []).push([11819, 10100.5, 11795, 10091.5, 4.2]);
      }
      // halls you can walk through in reality: the station from the Stationsplein to the platforms
      for (const [ax, az, bx, bz, hw] of WALKWAYS) {
        for (const b of t.data.buildings) {
          if (b.maxx < Math.min(ax, bx) - hw || b.minx > Math.max(ax, bx) + hw || b.maxz < Math.min(az, bz) - hw || b.minz > Math.max(az, bz) + hw) continue;
          let hit = false;
          for (let k = 0; k <= 40 && !hit; k++) hit = pointInBuilding(b, ax + (bx - ax) * k / 40, az + (bz - az) * k / 40);
          if (hit) (b.pass ||= []).push([ax, az, bx, bz, hw]);
        }
      }
      // a long bridge is stored with the tile of its middle: lend its far pieces to the tiles they lie in
      this.foreign ||= new Map();
      for (const [k, list] of this.foreign) this.foreign.set(k, list.filter(e => e.t !== t));
      for (const d of t.data.decks) {
        const o = this.tileAt((d.ax + d.bx) / 2, (d.az + d.bz) / 2);
        if (!o || o === t) continue;
        const k = o.j * NT + o.i;
        let list = this.foreign.get(k); if (!list) this.foreign.set(k, list = []);
        list.push({ t, data: t.data, d });
      }
    } catch (e) {
      console.warn(e);
      t.data = null;
    }
  }

  drop(t, what) {
    const m = t[what];
    if (m) {
      for (const o of m) {
        t.group.remove(o);
        if (o.isInstancedMesh) o.dispose(); else o.geometry?.dispose();
        if (o.userData.ownMat) { o.material.map?.dispose(); o.material.dispose(); }
      }
    }
    t[what] = null;
    t.state[what] = false;
  }

  // ---------------------------------------------------------- buildings
  buildBuildings(t) {
    const T = this.terrain;
    const extraMeshes = [];
    const W = { pos: [], nor: [], col: [], wall: [], gable: [] };
    const R = { pos: [], nor: [], uv: [], col: [] };
    const G = { pos: [], nor: [], uv: [], col: [] };
    const roofCol = new THREE.Color();
    const pushRoof = (A, B, C, D, ridgeDir, slope, base) => {
      // quad A,B on the eave, C,D on the ridge; u along the ridge, v up the slope (metres)
      const uvOf = (p, onRidge) => [((p[0] - base[0]) * ridgeDir[0] + (p[2] - base[1]) * ridgeDir[1]), onRidge ? slope : 0];
      const tri = (p, q, r, tp, tq, tr) => {
        const e1 = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], e2 = [r[0] - p[0], r[1] - p[1], r[2] - p[2]];
        let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
        if (ny < 0) { [q, r] = [r, q]; [tq, tr] = [tr, tq]; nx = -nx; ny = -ny; nz = -nz; }
        const l = Math.hypot(nx, ny, nz) || 1;
        for (const [pt, tt] of [[p, tp], [q, tq], [r, tr]]) {
          G.pos.push(...pt); G.nor.push(nx / l, ny / l, nz / l); G.uv.push(...uvOf(pt, tt)); G.col.push(roofCol.r, roofCol.g, roofCol.b);
        }
      };
      tri(A, B, C, false, false, true); tri(A, C, D, false, true, true);
    };
    const x0 = t.i * TILE, z0 = t.j * TILE;
    const c = new THREE.Color();
    const pushWall = (ax, az, bx, bz, y0, y1a, y1b, u0, ground, kind, seed, col) => {
      const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz);
      if (len < 0.05) return u0;
      const nx = -dz / len, nz = dx / len;
      const P = [ax, y0, az, bx, y0, bz, bx, y1b, bz, ax, y0, az, bx, y1b, bz, ax, y1a, az];
      const U = [u0, y0 - ground, u0 + len, y0 - ground, u0 + len, y1b - ground, u0, y0 - ground, u0 + len, y1b - ground, u0, y1a - ground];
      for (let k = 0; k < 6; k++) {
        W.pos.push(P[k * 3], P[k * 3 + 1], P[k * 3 + 2]);
        W.nor.push(nx, 0, nz);
        W.col.push(col.r, col.g, col.b);
        W.wall.push(U[k * 2], U[k * 2 + 1], kind, seed);
        W.gable.push(1000, 1000);
      }
      return u0 + len;
    };
    const pushTri = (A, B, C) => {
      // A,B,C = [x,y,z]; make it face up
      const e1x = B[0] - A[0], e1y = B[1] - A[1], e1z = B[2] - A[2];
      const e2x = C[0] - A[0], e2y = C[1] - A[1], e2z = C[2] - A[2];
      let nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x;
      if (ny < 0) { [B, C] = [C, B]; nx = -nx; ny = -ny; nz = -nz; }
      const l = Math.hypot(nx, ny, nz) || 1;
      for (const p of [A, B, C]) {
        R.pos.push(p[0], p[1], p[2]);
        R.nor.push(nx / l, ny / l, nz / l);
        R.uv.push(flatUV ? p[0] / 4 : 0.5, flatUV ? p[2] / 4 : 0.5);
        R.col.push(flatCol.r, flatCol.g, flatCol.b);
      }
    };
    const flatCol = new THREE.Color();
    let flatUV = true;
    // distance from a point to the outline of a ring
    const edgeDist = (ring, x, z) => {
      let best = Infinity;
      for (let k = 0, m = ring.length / 2 - 1; k < ring.length / 2; m = k++) {
        const ax = ring[m * 2], az = ring[m * 2 + 1], ex = ring[k * 2] - ax, ez = ring[k * 2 + 1] - az, l2 = ex * ex + ez * ez || 1;
        const s = Math.min(1, Math.max(0, ((x - ax) * ex + (z - az) * ez) / l2));
        best = Math.min(best, Math.hypot(ax + ex * s - x, az + ez * s - z));
      }
      return best;
    };
    const quadUp = (a, b, c, d) => { pushTri(a, b, c); pushTri(a, c, d); };
    const AO = [], AOC = [];
    t.data.buildings.forEach((b, bi) => {
      if (inLandmark((b.minx + b.maxx) / 2, (b.minz + b.maxz) / 2)) return;
      const seed = hash(b.minx * 0.37 + b.minz * 1.31) * 100;
      const outer = b.rings[0];
      const n0 = outer.length / 2;
      // contact shadow: a soft dark band on the ground along the foot of the walls
      if (b.top - b.ground > 2.5 && b.ground < T.heightAt(outer[0], outer[1]) + 1.5 && this.inSurfaceArea((b.minx + b.maxx) / 2, (b.minz + b.maxz) / 2)) {
        let area2 = 0;
        for (let k = 0; k < n0; k++) { const k2 = (k + 1) % n0; area2 += outer[k * 2] * outer[k2 * 2 + 1] - outer[k2 * 2] * outer[k * 2 + 1]; }
        const sgn = area2 > 0 ? 1 : -1, w = Math.min(2.4, 1.1 + (b.top - b.ground) * 0.05);
        for (let k = 0; k < n0; k++) {
          const k2 = (k + 1) % n0;
          const x0 = outer[k * 2], z0 = outer[k * 2 + 1], x1 = outer[k2 * 2], z1 = outer[k2 * 2 + 1];
          const l = Math.hypot(x1 - x0, z1 - z0); if (l < 1.2) continue;
          const nx = (z1 - z0) / l * sgn * w, nz = -(x1 - x0) / l * sgn * w;
          const y0 = T.heightAt(x0, z0) + 0.26, y1 = T.heightAt(x1, z1) + 0.26;
          const y0o = T.heightAt(x0 + nx, z0 + nz) + 0.26, y1o = T.heightAt(x1 + nx, z1 + nz) + 0.26;
          AO.push(x0, y0, z0, x0 + nx, y0o, z0 + nz, x1 + nx, y1o, z1 + nz, x0, y0, z0, x1 + nx, y1o, z1 + nz, x1, y1, z1);
          AOC.push(1, 1, 1, 0.34, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0.34, 1, 1, 1, 0, 1, 1, 1, 0.34);
        }
      }
      let bottom = Infinity;
      for (let k = 0; k < n0; k++) bottom = Math.min(bottom, T.heightAt(outer[k * 2], outer[k * 2 + 1]));
      bottom = Math.min(bottom, b.ground) - 0.8;
      const height = b.top - b.ground;
      const area = (b.maxx - b.minx) * (b.maxz - b.minz);
      let kind, pal;
      const bcx = (b.minx + b.maxx) / 2, bcz = (b.minz + b.maxz) / 2;
      const zone = STYLE_ZONES.find(zn => (zn.line ? nearLine(zn.line, bcx, bcz) < zn.d : bcx > zn.x0 && bcx < zn.x1 && bcz > zn.z0 && bcz < zn.z1) && height > zn.hMin && height < zn.hMax);
      if (zone?.sculpt) this.roofFigures(b, extraMeshes);
      if (zone) { kind = zone.kind; pal = [zone.color]; }
      else if (b.flags & 2) { kind = 3; pal = WALL_IND; }
      else if (b.flags & 1 || (height < 11 && area < 260)) { kind = 0; pal = WALL_BRICK; }
      else if (height < 12 && area > 900) { kind = 2; pal = WALL_IND; }
      else {
        // old town houses: most of the inner city and the odd one elsewhere (Nijmegen, Elst, Wijchen centres)
        const cx = (b.minx + b.maxx) / 2, cz = (b.minz + b.maxz) / 2;
        const old = height > 6 && height < 21 && area < 1200 && hash(seed + 5) < (
          Math.hypot(cx - 11800, cz - 10150) < 950 ? 0.8 : Math.hypot(cx - 10700, cz - 2150) < 400 || Math.hypot(cx - 2350, cz - 14450) < 450 ? 0.5 : 0.15);
        if (old) { kind = 4; pal = WALL_TOWN; } else { kind = 1; pal = WALL_FLAT; }
      }
      c.set(pal[Math.floor(hash(seed) * pal.length)]);
      c.offsetHSL(0, 0, (hash(seed + 1) - 0.5) * 0.06);
      if (b.flags & 1) {
        // gable roof: corners c0..c3, gable ends on edges 0-1 and 2-3
        const p = outer;
        const C = [0, 1, 2, 3].map(k => [p[k * 2], p[k * 2 + 1]]);
        // orient so walls face outward
        const sa = (C[1][0] - C[0][0]) * (C[2][1] - C[0][1]) - (C[2][0] - C[0][0]) * (C[1][1] - C[0][1]);
        let order = [0, 1, 2, 3];
        if (sa > 0) order = [1, 0, 3, 2]; // mirror keeps gable ends on 0-1 / 2-3
        const Q = order.map(k => C[k]);
        const m01 = [(Q[0][0] + Q[1][0]) / 2, (Q[0][1] + Q[1][1]) / 2];
        // the highest point of a roof includes chimneys: keep the pitch at most 45 degrees
        const halfW = Math.hypot(Q[1][0] - Q[0][0], Q[1][1] - Q[0][1]) / 2;
        const ridgeY = Math.min(b.ridge, b.eave + halfW * 1.0);
        const m23 = [(Q[2][0] + Q[3][0]) / 2, (Q[2][1] + Q[3][1]) / 2];
        let u = 0;
        for (let k = 0; k < 4; k++) {
          const a = Q[k], bb = Q[(k + 1) % 4];
          u = pushWall(a[0], a[1], bb[0], bb[1], bottom, b.eave, b.eave, u, b.ground, kind + Math.min(99, b.eave - b.ground) / 100, seed, c);
        }
        // gable triangles (as wall)
        const gableStarts = [0, Math.hypot(Q[1][0] - Q[0][0], Q[1][1] - Q[0][1]) + Math.hypot(Q[2][0] - Q[1][0], Q[2][1] - Q[1][1])];
        let gableIndex = 0;
        for (const [a, bb, m] of [[Q[0], Q[1], m01], [Q[2], Q[3], m23]]) {
          const dx = bb[0] - a[0], dz = bb[1] - a[1], len = Math.hypot(dx, dz);
          const nx = -dz / len, nz = dx / len, u0 = gableStarts[gableIndex++];
          const P = [[a[0], b.eave, a[1]], [bb[0], b.eave, bb[1]], [m[0], ridgeY, m[1]]];
          const U = [[u0, b.eave - b.ground], [u0 + len, b.eave - b.ground], [u0 + len / 2, ridgeY - b.ground]];
          const rise = Math.max(0, ridgeY - b.eave), edge = len * rise / (Math.hypot(len / 2, rise) || 1);
          const D = [[0, edge], [edge, 0], [0, 0]];
          const wallKind = kind + Math.min(99, ridgeY - b.ground) / 100;
          for (let k = 0; k < 3; k++) {
            W.pos.push(...P[k]); W.nor.push(nx, 0, nz); W.col.push(c.r, c.g, c.b); W.wall.push(U[k][0], U[k][1], wallKind, seed); W.gable.push(...D[k]);
          }
        }
        const e = b.eave, r = ridgeY;
        const A0 = [Q[0][0], e, Q[0][1]], A1 = [Q[1][0], e, Q[1][1]], A2 = [Q[2][0], e, Q[2][1]], A3 = [Q[3][0], e, Q[3][1]];
        const M1 = [m01[0], r, m01[1]], M2 = [m23[0], r, m23[1]];
        const roofPalette = inRodeDorp(bcx, bcz) ? RODE_DORP_ROOFS : ROOF_COLORS;
        roofCol.set(roofPalette[Math.floor(hash(seed + 5) * roofPalette.length)]);
        const rdx = m23[0] - m01[0], rdz = m23[1] - m01[1], rl = Math.hypot(rdx, rdz) || 1;
        const half = Math.hypot(Q[1][0] - Q[0][0], Q[1][1] - Q[0][1]) / 2;
        const slope = Math.hypot(half, r - e);
        // a little overhang at the eaves
        const ov = (Pt, M) => { const dx = Pt[0] - M[0], dz = Pt[2] - M[2], l = Math.hypot(dx, dz) || 1; return [Pt[0] + dx / l * 0.35, Pt[1] - 0.18, Pt[2] + dz / l * 0.35]; };
        pushRoof(ov(A1, M1), ov(A2, M2), M2, M1, [rdx / rl, rdz / rl], slope, m01);
        pushRoof(ov(A3, M2), ov(A0, M1), M1, M2, [rdx / rl, rdz / rl], slope, m01);
        // dormer and chimney on some houses
        const rx = rdx / rl, rz = rdz / rl, Cx = (m01[0] + m23[0]) / 2, Cz = (m01[1] + m23[1]) / 2;
        const box = (pts, y0, y1, gnd, k) => {
          let sa = 0;
          for (let q = 0; q < 4; q++) { const [x1, z1] = pts[q], [x2, z2] = pts[(q + 1) % 4]; sa += x1 * z2 - x2 * z1; }
          const P2 = sa > 0 ? [...pts].reverse() : pts;
          let uu = 0;
          for (let q = 0; q < 4; q++) uu = pushWall(P2[q][0], P2[q][1], P2[(q + 1) % 4][0], P2[(q + 1) % 4][1], y0, y1, y1, uu, gnd, k + Math.min(99, y1 - gnd) / 100, seed, c);
        };
        if (hash(seed + 9) < 0.45 && rl > 4.5 && half > 2.6 && r - e > 1.8) {
          const Ex = (A1[0] + A2[0]) / 2 - Cx, Ez = (A1[2] + A2[2]) / 2 - Cz, El = Math.hypot(Ex, Ez) || 1, nx = Ex / El, nz = Ez / El;
          const wD = Math.min(3.2, rl * 0.45), Fx = Cx + nx * El * 0.6, Fz = Cz + nz * El * 0.6;
          const y0 = r - (r - e) * 0.6, yT = Math.min(y0 + 1.5, r - 0.15);
          if (yT - y0 > 0.9) {
            const pts = [[Fx - rx * wD / 2, Fz - rz * wD / 2], [Fx + rx * wD / 2, Fz + rz * wD / 2], [Cx + nx * 0.2 + rx * wD / 2, Cz + nz * 0.2 + rz * wD / 2], [Cx + nx * 0.2 - rx * wD / 2, Cz + nz * 0.2 - rz * wD / 2]];
            box(pts, y0 - 0.2, yT, y0 - 0.35, 0);
            pushRoof([pts[0][0] + nx * 0.15, yT, pts[0][1] + nz * 0.15], [pts[1][0] + nx * 0.15, yT, pts[1][1] + nz * 0.15], [pts[2][0], yT, pts[2][1]], [pts[3][0], yT, pts[3][1]], [rx, rz], El * 0.6, m01);
          }
        }
        if (hash(seed + 11) < 0.5 && rl > 4) {
          const cx = Cx + rx * rl * 0.3, cz = Cz + rz * rl * 0.3, sx = -rz * 0.35, sz = rx * 0.35;
          box([[cx - rx * 0.35 - sx, cz - rz * 0.35 - sz], [cx + rx * 0.35 - sx, cz + rz * 0.35 - sz], [cx + rx * 0.35 + sx, cz + rz * 0.35 + sz], [cx - rx * 0.35 + sx, cz - rz * 0.35 + sz]], r - 1.0, r + 1.1, r - 1.0, 4);
        }
      } else {
        const top = b.eave;
        const parapet = top - b.ground > 6 ? 0.6 : 0;
        const contour = [], holes = [];
        let u = 0;
        b.rings.forEach((ring, ri) => {
          const n = ring.length / 2;
          let sa = 0;
          for (let k = 0; k < n; k++) {
            const k2 = (k + 1) % n;
            sa += ring[k * 2] * ring[k2 * 2 + 1] - ring[k2 * 2] * ring[k * 2 + 1];
          }
          // outer ring: interior must be on the right of each edge; holes the opposite
          const reverse = ri === 0 ? sa > 0 : sa < 0;
          const pts = [];
          for (let k = 0; k < n; k++) {
            const kk = reverse ? n - 1 - k : k;
            pts.push(new THREE.Vector2(ring[kk * 2], ring[kk * 2 + 1]));
          }
          for (let k = 0; k < n; k++) {
            const a = pts[k], bb = pts[(k + 1) % n];
            u = pushWall(a.x, a.y, bb.x, bb.y, bottom, top + parapet, top + parapet, u, b.ground, kind + (kind === 3 ? 0 : Math.min(99, top + parapet - b.ground) / 100), seed, c);
          }
          if (ri === 0) contour.push(...pts); else holes.push(pts);
        });
        let tris;
        try { tris = THREE.ShapeUtils.triangulateShape(contour, holes); } catch { tris = []; }
        const all = contour.concat(...holes);
        flatCol.set(kind === 3 ? '#cfdcdc' : FLAT_COLORS[Math.floor(hash(seed + 3) * FLAT_COLORS.length)]);
        flatUV = true;
        for (const [a, bb, cc] of tris) {
          pushTri([all[a].x, top, all[a].y], [all[bb].x, top, all[bb].y], [all[cc].x, top, all[cc].y]);
        }
        // things on flat roofs: air conditioning, skylights, stair housings, solar panels
        const area = (b.maxx - b.minx) * (b.maxz - b.minz);
        if (kind !== 3 && kind !== 0 && area > 120 && top - b.ground > 5) {
          const ring = b.rings[0];
          const n = Math.min(this.lite ? 3 : 7, Math.floor(area / 160));
          for (let k = 0; k < n; k++) {
            const px = b.minx + hash(seed + k * 3.1) * (b.maxx - b.minx), pz = b.minz + hash(seed + k * 5.7) * (b.maxz - b.minz);
            if (!pointInBuilding(b, px, pz) || edgeDist(ring, px, pz) < 2.2) continue;
            const r = hash(seed + k * 7.3);
            const [w, h, d, kk, cl] = r < 0.5 ? [1.6, 1.1, 1.2, 2, '#b9bcbf'] : r < 0.75 ? [1.5, 0.45, 1.5, 3, '#cfe0e6'] : [3, 2.6, 3.2, 4, null];
            const y0 = top - 0.05, y1 = top + h;
            const pts = [[px - w / 2, pz - d / 2], [px + w / 2, pz - d / 2], [px + w / 2, pz + d / 2], [px - w / 2, pz + d / 2]];
            const P2 = [...pts].reverse();
            let uu = 0;
            const col2 = cl ? new THREE.Color(cl) : c;
            for (let q = 0; q < 4; q++) uu = pushWall(P2[q][0], P2[q][1], P2[(q + 1) % 4][0], P2[(q + 1) % 4][1], y0, y1, y1, uu, y0, kk, seed + k, col2);
            flatCol.set(cl || '#55575c'); flatUV = false;
            quadUp([pts[0][0], y1, pts[0][1]], [pts[1][0], y1, pts[1][1]], [pts[2][0], y1, pts[2][1]], [pts[3][0], y1, pts[3][1]]);
          }
          if (hash(seed + 21) < 0.4 && area > 200) {
            // rows of solar panels tilted to the south (+z)
            flatCol.set('#1f2c48'); flatUV = false;
            let count = 0;
            for (let z = b.minz + 2; z < b.maxz - 2 && count < (this.lite ? 24 : 70); z += 2.3) {
              for (let x = b.minx + 2; x < b.maxx - 2.6 && count < (this.lite ? 24 : 70); x += 1.8) {
                if (!pointInBuilding(b, x + 0.8, z + 0.5) || edgeDist(ring, x + 0.8, z + 0.5) < 1.4 || edgeDist(ring, x, z) < 1 || edgeDist(ring, x + 1.6, z + 1) < 1) continue;
                quadUp([x, top + 0.62, z], [x + 1.6, top + 0.62, z], [x + 1.6, top + 0.3, z + 1.0], [x, top + 0.3, z + 1.0]);
                count++;
              }
            }
          }
          flatCol.set(FLAT_COLORS[Math.floor(hash(seed + 3) * FLAT_COLORS.length)]); flatUV = true;
        }
      }
    });
    const meshes = [];
    if (W.pos.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(W.pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(W.nor, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(W.col, 3));
      g.setAttribute('aWall', new THREE.Float32BufferAttribute(W.wall, 4));
      g.setAttribute('aGable', new THREE.Float32BufferAttribute(W.gable, 2));
      g.computeBoundingSphere();
      meshes.push(new THREE.Mesh(g, this.wallMat));
    }
    if (R.pos.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(R.pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(R.nor, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(R.uv, 2));
      g.setAttribute('color', new THREE.Float32BufferAttribute(R.col, 3));
      g.computeBoundingSphere();
      meshes.push(new THREE.Mesh(g, this.flatRoofMat));
    }
    if (G.pos.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(G.pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(G.nor, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(G.uv, 2));
      g.setAttribute('color', new THREE.Float32BufferAttribute(G.col, 3));
      g.computeBoundingSphere();
      meshes.push(new THREE.Mesh(g, this.roofTileMat));
    }
    if (AO.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(AO, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(AOC, 4));
      g.computeBoundingSphere();
      const m = new THREE.Mesh(g, this.aoMat); m.renderOrder = 1; m.userData.maxD = 700;
      meshes.push(m);
    }
    meshes.push(...extraMeshes);
    meshes.forEach(m => t.group.add(still(m)));
    t.build = meshes;
    t.state.build = true;
  }

  // ---------------------------------------------------------- trees
  // 2 m mask of road surfaces in a tile, so trees measured above a road are left out
  roadMask(t) {
    if (t.data.mask) return t.data.mask;
    const R = 2, n = TILE / R, mask = new Uint8Array(n * n);
    const x0 = t.i * TILE, z0 = t.j * TILE;
    for (const r of t.data.roads) {
      if (r.kind === 5 || r.bridge) continue;
      const hw = r.width / 2 + 0.6, p = r.pts;
      for (let q = 0; q + 5 < p.length; q += 3) {
        const ax = p[q], az = p[q + 2], bx = p[q + 3], bz = p[q + 5];
        const len = Math.hypot(bx - ax, bz - az), steps = Math.max(1, Math.ceil(len / 1.5));
        for (let k = 0; k <= steps; k++) {
          const cx = (ax + (bx - ax) * k / steps - x0) / R, cz = (az + (bz - az) * k / steps - z0) / R, rr = hw / R;
          for (let gz = Math.max(0, Math.floor(cz - rr)); gz <= Math.min(n - 1, Math.ceil(cz + rr)); gz++)
            for (let gx = Math.max(0, Math.floor(cx - rr)); gx <= Math.min(n - 1, Math.ceil(cx + rr)); gx++)
              if ((gx + 0.5 - cx) ** 2 + (gz + 0.5 - cz) ** 2 <= rr * rr) mask[gz * n + gx] = 1;
        }
      }
    }
    return (t.data.mask = mask);
  }

  buildTrees(t) {
    const tr = t.data.trees;
    const mask = this.roadMask(t), mx0 = t.i * TILE, mz0 = t.j * TILE;
    const buckets = [[], [], [], []];
    for (let k = 0; k < tr.n; k++) {
      const gx = Math.floor((tr.x[k] - mx0) / 2), gz = Math.floor((tr.z[k] - mz0) / 2);
      if (gx >= 0 && gz >= 0 && gx < 500 && gz < 500 && mask[gz * 500 + gx]) continue;
      if (Math.hypot(tr.x[k] - 10026, tr.z[k] - 12923) < 82) continue;   // inside the Goffertstadion
      const rh = hash(tr.x[k] * 0.13 + tr.z[k] * 0.71);
      buckets[rh > 0.86 ? 1 : rh > 0.68 ? 2 : rh > 0.46 ? 3 : 0].push(k);
    }
    const meshes = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), col = new THREE.Color(), e = new THREE.Euler();
    // round, tall and wide crowns are the same model stretched, so they go into one mesh
    const trunks = [], round = [[], []], cones = [[], []], shape = [[1, 1], [1, 1], [0.58, 1.35], [1.25, 0.72]];
    for (let type = 0; type < buckets.length; type++) {
      const indices = buckets[type];
      if (!indices.length) continue;
      const [mats, cols] = type === 1 ? cones : round;
      for (let ki = 0; ki < indices.length; ki++) {
        const k = indices[ki], x = tr.x[k], z = tr.z[k], h = Math.max(4, tr.h[k]), g = this.terrain.heightAt(x, z);
        const r = Math.min(Math.max(tr.r[k], 1.6), h * 0.45), rh = hash(x * 0.13 + z * 0.71);
        const ch = type === 1 ? h * 0.42 : type === 2 ? Math.min(h * 0.42, r * 1.8) : type === 3 ? Math.min(h * 0.3, r * 0.95) : Math.min(h * 0.36, r * 1.25);
        const width = type === 1 ? r * 0.7 : type === 2 ? r * 0.62 : type === 3 ? r * 1.25 : r;
        const cy = type === 2 ? g + h - ch * 1.15 : g + h - ch;
        e.set(0, rh * 6.28, 0); q.setFromEuler(e);
        p.set(x, cy, z); s.set(width * shape[type][0], ch * shape[type][1], width * shape[type][0]); mats.push(m.compose(p, q, s).clone());
        const trunkH = Math.max(1, h - ch * (type === 2 ? 1.5 : type === 3 ? 1.1 : 1.3) + 0.5);
        p.set(x, g - 0.2, z); s.set(1 + r * 0.08, trunkH, 1 + r * 0.08); trunks.push(m.compose(p, q, s).clone());
        col.setHSL(type === 1 ? 0.36 : type === 2 ? 0.24 + rh * 0.05 : 0.2 + rh * 0.12, type === 1 ? 0.35 : 0.38 + rh * 0.2, type === 1 ? 0.16 : 0.2 + rh * 0.1);
        cols.push(col.clone());
      }
    }
    if (round[0].length) meshes.push(...new Scatter(this.crownLevels, this.treeCrownMat, ...round).meshes);
    if (cones[0].length) meshes.push(...new Scatter(this.coneLevels, this.treeCrownMat, ...cones).meshes);
    if (trunks.length) meshes.push(...new Scatter([{ geo: this.trunkGeo, range: this.lite ? 300 : 500 }], this.treeTrunkMat, trunks).meshes);
    meshes.forEach(mesh => t.group.add(still(mesh)));
    t.trees = meshes;
    t.state.trees = true;
  }

  // ---------------------------------------------------------- roads, rails, water, street lights
  buildRoads(t) {
    const T = this.terrain;
    const P = [], N = [], C = [];
    const SW = [], SWN = [];
    const B = { pos: [], nor: [] };
    const lamps = [], lampDirs = [];
    const col = new THREE.Color();
    const white = new THREE.Color('#e8e6df');
    const yellowish = new THREE.Color('#d8c88a');
    const quad = (arr, ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz) => arr.push(ax, ay, az, cx, cy, cz, bx, by, bz, ax, ay, az, dx, dy, dz, cx, cy, cz);
    // cycle path points on a 10 m grid: a street gets no sidewalk on a side where a cycle path runs alongside
    const bikeGrid = new Map();
    for (const r of t.data.roads) {
      if (r.kind !== 4) continue;
      const p = r.pts;
      for (let q = 0; q + 5 < p.length; q += 3) {
        const l = Math.hypot(p[q + 3] - p[q], p[q + 5] - p[q + 2]), m = Math.max(1, Math.ceil(l / 3));
        for (let k = 0; k < m; k++) {
          const x = p[q] + (p[q + 3] - p[q]) * k / m, z = p[q + 2] + (p[q + 5] - p[q + 2]) * k / m;
          const key = Math.floor(x / 10) * 100000 + Math.floor(z / 10);
          let c = bikeGrid.get(key); if (!c) bikeGrid.set(key, c = []);
          c.push(x, z);
        }
      }
    }
    const bikeBeside = (x, z, nx, nz, lo, hi) => {
      let best = 0;
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
        const c = bikeGrid.get((Math.floor(x / 10) + a) * 100000 + Math.floor(z / 10) + b);
        if (!c) continue;
        for (let k = 0; k < c.length; k += 2) {
          const rx = c[k] - x, rz = c[k + 1] - z, s = rx * nx + rz * nz;
          if (s > lo && s < hi && Math.abs(rx * nz - rz * nx) < 5 && (!best || s < best)) best = s;
        }
      }
      return best;
    };
    for (const r of t.data.roads) {
      const p = r.pts, n = p.length / 3;
      if (n < 2) continue;
      // car roads draw over cycle paths, cycle paths over footpaths, so overlaps never flicker
      const lift = r.kind === 7 ? 0.25 : r.kind === 4 ? 0.13 : r.kind === 5 ? 0.09 : r.kind === 6 ? 0.18 : 0.2 - r.kind * 0.005;
      const ys = new Float32Array(n);
      // the stored heights come from the 2.5 m ground model and keep dikes and ramps that the 10 m terrain flattens
      const tg = new Float32Array(n);
      for (let k = 0; k < n; k++) { tg[k] = T.heightAt(p[k * 3], p[k * 3 + 2]); ys[k] = r.bridge ? p[k * 3 + 1] : Math.max(tg[k], p[k * 3 + 1] - (r.kind === 7 ? 0.6 : 0)); }
      col.set(ROAD_COLORS[r.kind]);
      // in the centre the BGT surfaces are the streets: draw no strips, pavements or verges for roads on the ground
      const inC = (k) => this.inSurfaceArea(p[k * 3], p[k * 3 + 2], 15);
      let onGround = !r.bridge;
      for (let k = 0; k < n && onGround; k++) if (ys[k] > tg[k] + 0.35) onGround = false;
      const bgt = r.kind <= 5 && onGround && this.squaresByTile.has(t.j * NT + t.i) && inC(0) && inC(n - 1) && inC(n >> 1);
      const hw = (r.kind === 5 ? Math.min(r.width, 2.4) : r.width) / 2;
      const L = [], Rr = [];
      for (let k = 0; k < n; k++) {
        const a = Math.max(0, k - 1), b = Math.min(n - 1, k + 1);
        let dx = p[b * 3] - p[a * 3], dz = p[b * 3 + 2] - p[a * 3 + 2];
        const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
        const x = p[k * 3], z = p[k * 3 + 2];
        const raised = r.bridge || ys[k] > tg[k] + 0.35;
        const yl = raised ? ys[k] : T.heightAt(x - dz * hw, z + dx * hw);
        const yr = raised ? ys[k] : T.heightAt(x + dz * hw, z - dx * hw);
        L.push([x - dz * hw, Math.max(yl, ys[k] - 0.5) + lift, z + dx * hw, -dz, dx]);
        Rr.push([x + dz * hw, Math.max(yr, ys[k] - 0.5) + lift, z - dx * hw, dz, -dx]);
      }
      // in town, pave under the street from facade to facade: pedestrian streets, squares and corners
      if (!bgt && !r.bridge && ((r.kind >= 1 && r.kind <= 3) || r.kind === 5)) {
        let raised = false;
        for (let k = 0; k < n; k++) if (ys[k] > tg[k] + 0.35) raised = true;
        const mx = p[Math.floor(n / 2) * 3], mz = p[Math.floor(n / 2) * 3 + 2];
        let dens = 0;
        const gx = Math.floor(mx / 50), gz = Math.floor(mz / 50);
        for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) dens += (t.data.grid.get((gx + a) * 1000 + gz + b) || []).length;
        if (!raised && dens >= 10) {
          const ext = Math.max(4, hw + 2), maxD = 11, fb = [];
          const facade = (x, z, nx, nz) => {
            for (let d = hw + 0.4; d < hw + maxD; d += 0.8) {
              const qx = x + nx * d, qz = z + nz * d;
              for (const b of this.buildingsNear(qx, qz, fb)) if (b.top - b.ground > 2 && pointInBuilding(b, qx, qz)) return d + 0.4;
            }
            return hw + (r.kind === 5 ? 1.6 : 2.4);
          };
          const E = [];
          for (let k = 0; k < n; k++) {
            const x = p[k * 3], z = p[k * 3 + 2];
            const dl = facade(x, z, L[k][3], L[k][4]), dr = facade(x, z, Rr[k][3], Rr[k][4]);
            E.push([x + L[k][3] * dl, z + L[k][4] * dl, x + Rr[k][3] * dr, z + Rr[k][4] * dr]);
          }
          // carry the paving a little past both ends, into the junctions
          for (const [k, sgn] of [[0, -1], [n - 1, 1]]) {
            const tx = -L[k][4] * sgn, tz = L[k][3] * sgn, e = E[k];
            const f = [e[0] + tx * ext, e[1] + tz * ext, e[2] + tx * ext, e[3] + tz * ext];
            if (sgn < 0) E.unshift(f); else E.push(f);
          }
          const yAt = (x, z) => T.heightAt(x, z) + 0.1;
          for (let k = 0; k < E.length - 1; k++) {
            const a = E[k], b = E[k + 1];
            quad(SW, a[0], yAt(a[0], a[1]), a[1], a[2], yAt(a[2], a[3]), a[3], b[2], yAt(b[2], b[3]), b[3], b[0], yAt(b[0], b[1]), b[1]);
            for (let q = 0; q < 6; q++) SWN.push(0, 1, 0);
          }
          if (r.kind === 5) continue;      // the paving is the street
        }
      }
      if (!bgt) for (let k = 0; k < n - 1; k++) {
        const a = L[k], b = Rr[k], c = Rr[k + 1], d = L[k + 1];
        quad(P, a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], d[0], d[1], d[2]);
        for (let q = 0; q < 6; q++) { N.push(0, 1, 0); C.push(col.r, col.g, col.b); }
      }
      // rounded ends, so paths and side streets meet without square corners sticking out
      if (!bgt && !r.bridge && r.kind >= 2 && r.kind <= 5) {
        for (const [k, s] of [[0, -1], [n - 1, 1]]) {
          const a = L[k], b = Rr[k], cx = (a[0] + b[0]) / 2, cz = (a[2] + b[2]) / 2, cy = (a[1] + b[1]) / 2;
          const tx = -a[4] * s, tz = a[3] * s; // along the road, pointing out of this end
          const SEG = 6;
          for (let q = 0; q < SEG; q++) {
            const a0 = Math.PI * q / SEG, a1 = Math.PI * (q + 1) / SEG;
            const p0 = [cx + (a[3] * Math.cos(a0) + tx * Math.sin(a0)) * hw, cz + (a[4] * Math.cos(a0) + tz * Math.sin(a0)) * hw];
            const p1 = [cx + (a[3] * Math.cos(a1) + tx * Math.sin(a1)) * hw, cz + (a[4] * Math.cos(a1) + tz * Math.sin(a1)) * hw];
            // keep the winding counter-clockwise seen from above
            const cr = (p0[0] - cx) * (p1[1] - cz) - (p0[1] - cz) * (p1[0] - cx);
            if (cr < 0) P.push(cx, cy, cz, p0[0], cy, p0[1], p1[0], cy, p1[1]);
            else P.push(cx, cy, cz, p1[0], cy, p1[1], p0[0], cy, p0[1]);
            for (let v = 0; v < 3; v++) { N.push(0, 1, 0); C.push(col.r, col.g, col.b); }
          }
        }
      }
      // a grass slope under roads on a dike or ramp, down to the terrain
      if (!r.bridge && !bgt) {
        const grass = new THREE.Color('#6b7a46');
        for (const side of [L, Rr]) {
          for (let k = 0; k < n - 1; k++) {
            const a = side[k], b = side[k + 1];
            const ha = a[1] - T.heightAt(a[0], a[2]), hb = b[1] - T.heightAt(b[0], b[2]);
            if (ha < 0.5 && hb < 0.5) continue;
            const ax = a[0] + a[3] * Math.max(0.5, ha) * 1.8, az = a[2] + a[4] * Math.max(0.5, ha) * 1.8;
            const bx = b[0] + b[3] * Math.max(0.5, hb) * 1.8, bz = b[2] + b[4] * Math.max(0.5, hb) * 1.8;
            const ga = T.heightAt(ax, az) - 0.3, gb = T.heightAt(bx, bz) - 0.3;
            if (side === L) quad(P, ax, ga, az, a[0], a[1] - 0.05, a[2], b[0], b[1] - 0.05, b[2], bx, gb, bz);
            else quad(P, a[0], a[1] - 0.05, a[2], ax, ga, az, bx, gb, bz, b[0], b[1] - 0.05, b[2]);
            for (let q = 0; q < 6; q++) { N.push(a[3] * 0.4, 0.9, a[4] * 0.4); C.push(grass.r, grass.g, grass.b); }
          }
        }
      }
      // markings: dashed centre line, solid edge lines on main roads, rails on railways
      {
        const lines = [];
        if (r.kind === 7) for (const o of [-0.75, 0.75, ...(r.width > 7 ? [-3.25, -1.75, 1.75, 3.25] : [])]) lines.push([o, true]);
        else {
          if (r.kind <= (bgt ? 1 : 2) && r.width >= 5.5) lines.push([0, false]);
          if (!bgt && r.kind <= 1 && r.width >= 6) lines.push([-(hw - 0.4), true], [hw - 0.4, true]);
          if (!bgt && r.kind === 0 && r.width >= 10) lines.push([-hw / 3, false], [hw / 3, false]);
          if (r.kind === 4 && r.width >= 2.4 && !bgt) lines.push([0, false]);
        }
        for (const [off, solid] of lines) {
          const cl = r.kind === 7 ? new THREE.Color('#9da0a3') : (r.kind === 0 || solid ? white : yellowish.clone().lerp(white, 0.7));
          for (let k = 0; k < n - 1; k++) {
            const x1 = p[k * 3], z1 = p[k * 3 + 2], x2 = p[k * 3 + 3], z2 = p[k * 3 + 5];
            let dx = x2 - x1, dz = z2 - z1; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
            const frac = solid ? 1 : Math.min(1, (r.kind === 4 ? 1.2 : 3) / l);
            const w = r.kind === 7 ? 0.09 : r.kind === 4 ? 0.06 : (solid ? 0.1 : 0.12);
            const ox = -dz * off, oz = dx * off;
            const ex = x1 + dx * l * frac, ez = z1 + dz * l * frac;
            const y1 = (L[k][1] + Rr[k][1]) / 2 + 0.03, y2 = y1 + ((L[k + 1][1] + Rr[k + 1][1]) / 2 - y1) * frac + 0.03;
            quad(P, x1 + ox - dz * w, y1, z1 + oz + dx * w, x1 + ox + dz * w, y1, z1 + oz - dx * w,
              ex + ox + dz * w, y2, ez + oz - dx * w, ex + ox - dz * w, y2, ez + oz + dx * w);
            for (let q = 0; q < 6; q++) { N.push(0, 1, 0); C.push(cl.r, cl.g, cl.b); }
          }
        }
      }
      // sidewalks with kerbs along streets in built-up areas
      if (!bgt && !r.bridge && r.kind >= 1 && r.kind <= 3 && r.width >= 3.5) {
        const mx = p[Math.floor(n / 2) * 3], mz = p[Math.floor(n / 2) * 3 + 2];
        let dens = 0;
        const gx = Math.floor(mx / 50), gz = Math.floor(mz / 50);
        for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) dens += (t.data.grid.get((gx + a) * 1000 + gz + b) || []).length;
        if (dens >= 8) {
          const cum = [0];
          for (let k = 1; k < n; k++) cum.push(cum[k - 1] + Math.hypot(p[k * 3] - p[k * 3 - 3], p[k * 3 + 2] - p[k * 3 - 1]));
          const total = cum[n - 1], sw = 2.0, kerb = 0.16;
          for (const side of [L, Rr]) {
            const sgn = side === L ? -1 : 1;
            for (let k = 0; k < n - 1; k++) {
              if (cum[k] < 7 || total - cum[k + 1] < 7) continue;
              const a = side[k], b = side[k + 1];
              const bs = bikeBeside((a[0] + b[0]) / 2, (a[2] + b[2]) / 2, a[3], a[4], -1.2, 4.5);
              if (bs) {
                // a grass verge between the street and the cycle path next to it
                const vw = Math.min(3.5, bs - 1.2);
                if (vw > 0.3) {
                  const oa = [a[0] + a[3] * vw, a[1] - 0.06, a[2] + a[4] * vw], ob = [b[0] + b[3] * vw, b[1] - 0.06, b[2] + b[4] * vw];
                  if (sgn < 0) quad(P, ...oa, a[0], a[1] - 0.06, a[2], b[0], b[1] - 0.06, b[2], ...ob);
                  else quad(P, a[0], a[1] - 0.06, a[2], ...oa, ...ob, b[0], b[1] - 0.06, b[2]);
                  for (let q = 0; q < 6; q++) { N.push(0, 1, 0); C.push(0.36, 0.45, 0.24); }
                }
                continue;
              }
              const ia = [a[0], a[1] + kerb, a[2]], ib = [b[0], b[1] + kerb, b[2]];
              const oa = [a[0] + a[3] * sw, a[1] + kerb, a[2] + a[4] * sw], ob = [b[0] + b[3] * sw, b[1] + kerb, b[2] + b[4] * sw];
              if (sgn < 0) quad(SW, ...oa, ...ia, ...ib, ...ob); else quad(SW, ...ia, ...oa, ...ob, ...ib);
              for (let q = 0; q < 6; q++) SWN.push(0, 1, 0);
              quad(SW, a[0], a[1], a[2], b[0], b[1], b[2], ...ib, ...ia);
              for (let q = 0; q < 6; q++) SWN.push(-a[3], 0, -a[4]);
            }
          }
        }
      }
      // bridges: deck sides, parapets, piers
      if (r.bridge) {
        for (const side of [L, Rr]) {
          for (let k = 0; k < n - 1; k++) {
            const a = side[k], b = side[k + 1];
            if (Math.abs(a[1] - b[1]) > 2.5 || Math.hypot(a[0] - b[0], a[2] - b[2]) > 40) continue;
            quad(B.pos, a[0], a[1] - 1.2, a[2], b[0], b[1] - 1.2, b[2], b[0], b[1] + 0.75, b[2], a[0], a[1] + 0.75, a[2]);
            for (let q = 0; q < 6; q++) B.nor.push(a[3], 0, a[4]);
          }
        }
        let acc = 0;
        for (let k = 0; k < n - 1; k++) {
          const seg = Math.hypot(p[k * 3 + 3] - p[k * 3], p[k * 3 + 5] - p[k * 3 + 2]);
          acc += seg;
          if (acc < 45) continue;
          acc = 0;
          const x = p[k * 3], z = p[k * 3 + 2], g = T.heightAt(x, z) - 3, y = ys[k] - 1.2;
          if (y - g < 4 || this.inArch(x, z)) continue;
          const s = Math.min(hw * 0.6, 3);
          for (const [ax, az, bx, bz] of [[-s, -s, s, -s], [s, -s, s, s], [s, s, -s, s], [-s, s, -s, -s]]) {
            quad(B.pos, x + ax, g, z + az, x + bx, g, z + bz, x + bx, y, z + bz, x + ax, y, z + az);
            const nx = (az + bz) / 2, nz = -(ax + bx) / 2, nl = Math.hypot(nx, nz) || 1;
            for (let q = 0; q < 6; q++) B.nor.push(-nx / nl, 0, -nz / nl);
          }
        }
      }
      // street lights
      if (r.kind <= 3 && r.width >= 4) {
        let acc = 17;
        for (let k = 0; k < n - 1; k++) {
          acc += Math.hypot(p[k * 3 + 3] - p[k * 3], p[k * 3 + 5] - p[k * 3 + 2]);
          if (acc < 34) continue;
          acc = 0;
          const side = k % 2 ? L[k] : Rr[k];
          const off = r.width >= 6 ? 1.4 : 0.8;
          lamps.push(side[0] + side[3] * off, side[1] + 7, side[2] + side[4] * off);
          lampDirs.push(Math.atan2(-side[3], -side[4]), side[1]);
        }
      }
    }
    const meshes = [];
    if (P.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
      const uv = new Float32Array(P.length / 3 * 2);
      for (let k = 0; k < P.length / 3; k++) { uv[k * 2] = P[k * 3] / 5; uv[k * 2 + 1] = P[k * 3 + 2] / 5; }
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      g.computeBoundingSphere();
      meshes.push(new THREE.Mesh(g, this.roadMat));
    }
    this.buildSquares(t, meshes);
    if (SW.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(SW, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(SWN, 3));
      const uv = new Float32Array(SW.length / 3 * 2);
      for (let k = 0; k < SW.length / 3; k++) { uv[k * 2] = (SW[k * 3] + SW[k * 3 + 1]) / 1.6; uv[k * 2 + 1] = SW[k * 3 + 2] / 1.6; }
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      g.computeBoundingSphere();
      meshes.push(new THREE.Mesh(g, this.walkMat));
    }
    if (lampDirs.length) {
      const poles = [], mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), pv = new THREE.Vector3();
      for (let k = 0; k < lampDirs.length / 2; k++) {
        e.set(0, lampDirs[k * 2], 0); q.setFromEuler(e);
        pv.set(lamps[k * 3] - Math.sin(lampDirs[k * 2]) * 1.25, lampDirs[k * 2 + 1], lamps[k * 3 + 2] - Math.cos(lampDirs[k * 2]) * 1.25);
        poles.push(mtx.compose(pv, q, one).clone());
      }
      meshes.push(...new Scatter([{ geo: this.poleGeo, range: this.lite ? 350 : 600 }], this.poleMat, poles).meshes);
    }
    if (B.pos.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(B.pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(B.nor, 3));
      g.computeBoundingSphere();
      const m = new THREE.Mesh(g, this.bridgeMat);
      meshes.push(m);
    }
    // water polygons
    const WP = [], WI = [];
    for (const w of t.data.water) {
      const shapePts = [], holes = [];
      w.rings.forEach((ring, ri) => {
        const pts = [];
        for (let k = 0; k < ring.length; k += 2) pts.push(new THREE.Vector2(ring[k], ring[k + 1]));
        if (ri === 0) shapePts.push(...pts); else holes.push(pts);
      });
      let tris;
      try { tris = THREE.ShapeUtils.triangulateShape(shapePts, holes); } catch { continue; }
      const all = shapePts.concat(...holes);
      const base = WP.length / 3;
      for (const v of all) WP.push(v.x, w.level, v.y);
      for (const [a, b, c] of tris) WI.push(base + a, base + c, base + b);
    }
    if (WI.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(WP, 3));
      const nn = new Float32Array(WP.length); for (let k = 1; k < nn.length; k += 3) nn[k] = 1;
      g.setAttribute('normal', new THREE.BufferAttribute(nn, 3));
      g.setIndex(WI);
      g.computeBoundingSphere();
      meshes.push(new THREE.Mesh(g, this.waterMat));
    }
    if (lamps.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(lamps, 3));
      g.computeBoundingSphere();
      const pts = new THREE.Points(g, this.lampMat);
      pts.visible = this.night > 0.3;
      pts.userData.lamps = true;
      meshes.push(pts);
    }
    this.buildShops(t, meshes);
    meshes.forEach(m => t.group.add(still(m)));
    t.roads = meshes;
    t.state.roads = true;
  }
  // street furniture and what lies on the pavement: only close by, and not in the same frame as the roads
  buildClutter(t) {
    const meshes = [];
    buildProps(this, t, meshes);
    buildStreetWealth(this, t, meshes);
    meshes.forEach(m => t.group.add(still(m)));
    t.clutter = meshes;
    t.state.clutter = true;
  }

  // rusty steel figures standing on the roof edge (De Lindenberg)
  roofFigures(b, meshes) {
    this.figTex ||= canvasTexture(256, (g, n) => {
      g.clearRect(0, 0, n, n);
      g.fillStyle = '#9a4a1e';
      const fig = (ox, pose) => {
        g.save(); g.translate(ox, 0);
        g.fillRect(48, 70, 30, 90);                       // body
        g.fillRect(44, 160, 14, 60); g.fillRect(68, 160, 14, 60);   // legs
        g.fillRect(52, 40, 22, 26);                       // head
        if (pose === 0) { g.fillRect(20, 60, 28, 12); g.fillRect(78, 60, 28, 12); g.beginPath(); for (const [x, y] of [[20, 30], [63, 12], [106, 30]]) { g.moveTo(x + 12, y); g.arc(x, y, 12, 0, 7); } g.fill(); }
        else if (pose === 1) { g.fillRect(78, 50, 40, 10); g.fillRect(10, 100, 38, 10); }
        else { g.fillRect(20, 30, 10, 50); g.fillRect(96, 30, 10, 50); g.fillRect(30, 60, 18, 10); g.fillRect(78, 60, 18, 10); }
        g.restore();
      };
      fig(0, 0); fig(128, 1);
    });
    const mat = this.figMat ||= new THREE.MeshLambertMaterial({ map: this.figTex, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide });
    const ring = b.rings[0], n = ring.length / 2;
    const P = [], U = [];
    for (let k = 0; k < n; k += 2) {
      const ax = ring[k * 2], az = ring[k * 2 + 1], bx = ring[((k + 1) % n) * 2], bz = ring[((k + 1) % n) * 2 + 1];
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 6) continue;
      const cx = (ax + bx) / 2, cz = (az + bz) / 2, tx = (bx - ax) / len * 1.4, tz = (bz - az) / len * 1.4, y0 = b.top, y1 = b.top + 2.8;
      const u0 = hash(cx + cz) < 0.5 ? 0 : 0.5;
      P.push(cx - tx, y0, cz - tz, cx + tx, y0, cz + tz, cx + tx, y1, cz + tz, cx - tx, y0, cz - tz, cx + tx, y1, cz + tz, cx - tx, y1, cz - tz);
      U.push(u0, 0, u0 + 0.5, 0, u0 + 0.5, 1, u0, 0, u0 + 0.5, 1, u0, 1);
    }
    // the name in orange letters on the roof edge of the block on the Ridderstraat
    const LX = 12150.1, LZ = 10122.9;
    if (b.top - b.ground > 10) {
      let best = null, bd = 30;
      for (let k = 0; k < n; k++) {
        const ax = ring[k * 2], az = ring[k * 2 + 1], bx = ring[((k + 1) % n) * 2], bz = ring[((k + 1) % n) * 2 + 1];
        const len = Math.hypot(bx - ax, bz - az); if (len < 7) continue;
        const ex = bx - ax, ez = bz - az, t = Math.min(1, Math.max(0, ((LX - ax) * ex + (LZ - az) * ez) / (len * len)));
        const d = Math.hypot(ax + ex * t - LX, az + ez * t - LZ);
        if (d < bd) { bd = d; best = [ax, az, bx, bz, len]; }
      }
      // only on the tallest block close to the entrance
      const tallest = this.buildingsNear(LX, LZ, []).filter(o => o.minx < LX + 30 && o.maxx > LX - 30 && o.minz < LZ + 30 && o.maxz > LZ - 30).sort((p, q) => q.top - p.top)[0];
      if (best && tallest === b) {
        const [ax, az, bx, bz, len] = best;
        const tex = new THREE.CanvasTexture((() => {
          const c = document.createElement('canvas'); c.width = 512; c.height = 160;
          const g = c.getContext('2d');
          g.textAlign = 'center'; g.textBaseline = 'middle';
          g.fillStyle = '#e0781f'; g.font = '700 86px Barlow, Arial, sans-serif'; g.fillText('lindenberg', 256, 58);
          g.fillStyle = '#f4efe6'; g.font = '600 40px Barlow, Arial, sans-serif'; g.fillText('huis voor de kunsten', 256, 128);
          return c;
        })());
        tex.colorSpace = THREE.SRGBColorSpace;
        const w = Math.min(9, len * 0.8), h = w * 160 / 512;
        const sign = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: tex, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, emissive: 0x331a00 }));
        const mx = (ax + bx) / 2, mz = (az + bz) / 2;
        // face away from the building
        let nx = (bz - az) / len, nz = -(bx - ax) / len;
        if (pointInBuilding(b, mx + nx * 2, mz + nz * 2)) { nx = -nx; nz = -nz; }
        sign.position.set(mx + nx * 0.3, b.top + h / 2 + 0.2, mz + nz * 0.3);
        sign.lookAt(mx + nx * 10, b.top + h / 2 + 0.2, mz + nz * 10);
        sign.userData.ownMat = true;
        meshes.push(sign);
      }
    }
    if (!P.length) return;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
    geo.computeVertexNormals();
    meshes.push(new THREE.Mesh(geo, mat));
  }

  setProps(list) {
    this.propsByTile = new Map();
    // artworks that are modelled as landmarks themselves
    const own = [[11821.7, 10109.6]];
    for (const s of list) {
      if ((s[0] === 6 || s[0] === 7) && own.some(([x, z]) => Math.hypot(s[1] - x, s[2] - z) < 6)) continue;
      const key = Math.floor(s[2] / TILE) * NT + Math.floor(s[1] / TILE);
      let a = this.propsByTile.get(key); if (!a) this.propsByTile.set(key, a = []);
      a.push(s);
    }
  }

  // pedestrian areas from the BGT: [open paving?, outer ring, holes...], rings as flat decimetre lists
  // where the BGT surfaces replace the drawn road strips, and which tiles have a surface file
  setSurfaceIndex(index) {
    this.surfaceAreas = index?.areas || [];
    // tile "i_j" -> the bundle file that holds it
    this.surfTiles = new Map(Object.entries(index?.tiles || {}));
    this.surfBundles = new Map();
  }
  inSurfaceArea(x, z, margin = 0) {
    for (const A of this.surfaceAreas || []) if (x > A[0] + margin && x < A[2] - margin && z > A[1] + margin && z < A[3] - margin) return true;
    return false;
  }
  // ground surfaces from the BGT: [class, outer ring, holes...], rings as flat decimetre lists
  addSurfaces(key, list) {
    const a = [];
    for (const q0 of list) a.push([q0[0], ...q0.slice(1).map(r => { const pts = []; for (let k = 0; k + 1 < r.length; k += 2) pts.push([r[k] / 10, r[k + 1] / 10]); return pts; })]);
    this.squaresByTile.set(key, a);
  }
  // lay them on the terrain: triangulate, split big triangles so the paving follows the ground
  buildSquares(t, meshes) {
    const list = this.squaresByTile.get(t.j * NT + t.i);
    if (!list) return;
    const T = this.terrain, out = this.squareMats.map(() => []), K = [];
    // pavements and squares lie a kerb higher than the street; green and yards a little
    const LIFT = [0.22, 0.22, 0.1, 0.1, 0.1, 0.1, 0.13, 0.13, 0.1];
    let lift = 0.1, cut = 0.08;
    const yAt = (x, z) => T.heightAt(x, z) + lift;
    const push = (P, a, b, c) => {
      // counter-clockwise seen from above (y up, z towards the viewer)
      const cr = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      if (Math.abs(cr) < 1e-5) return;
      const [p, q] = cr < 0 ? [b, c] : [c, b];
      P.push(a[0], yAt(a[0], a[1]), a[1], p[0], yAt(p[0], p[1]), p[1], q[0], yAt(q[0], q[1]), q[1]);
    };
    // on flat ground a triangle stays whole; on a slope it is cut along the terrain mesh, so it lies exactly on it
    const tri = (P, a, b, c) => {
      const minx = Math.min(a[0], b[0], c[0]), maxx = Math.max(a[0], b[0], c[0]), minz = Math.min(a[1], b[1], c[1]), maxz = Math.max(a[1], b[1], c[1]);
      // a bump smaller than the lift of the surface stays hidden under it; yards are seldom seen
      if (cut === 0 || T.planarOver(minx, minz, maxx, maxz, cut)) { push(P, a, b, c); return; }
      for (const pc of sliceToMesh([a, b, c], T.cell)) for (let k = 1; k + 1 < pc.length; k++) push(P, pc[0], pc[k], pc[k + 1]);
    };
    for (const sq of list) {
      const [open, outer, ...holes] = sq;
      const V = (r) => { const pts = r.map(([x, z]) => new THREE.Vector2(x, z)); if (pts.length > 2 && pts[0].equals(pts[pts.length - 1])) pts.pop(); return pts; };
      const contour = V(outer), hs = holes.map(V);
      let faces;
      try { faces = THREE.ShapeUtils.triangulateShape(contour, hs); } catch { continue; }
      const all = [...contour, ...hs.flat()];
      const cls = out[open] ? open : 1, P = out[cls];
      lift = LIFT[cls]; cut = cls === 7 ? 0 : lift * (this.lite ? 1.6 : 0.8);
      for (const [i, j, k] of faces) tri(P, [all[i].x, all[i].y], [all[j].x, all[j].y], [all[k].x, all[k].y]);
      // a kerb along the edge of a pavement, down to below the street
      if (cls <= 1) for (const ring of [contour, ...hs]) {
        for (let k = 0; k < ring.length; k++) {
          const a = ring[k], b = ring[(k + 1) % ring.length];
          const ts = T.planarOver(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.max(a.x, b.x), Math.max(a.y, b.y), 0.08) ? [0, 1] : meshCuts(a.x, a.y, b.x, b.y, T.cell);
          for (let q = 0; q + 1 < ts.length; q++) {
            if (ts[q + 1] - ts[q] < 1e-4) continue;
            const x0 = a.x + (b.x - a.x) * ts[q], z0 = a.y + (b.y - a.y) * ts[q];
            const x1 = a.x + (b.x - a.x) * ts[q + 1], z1 = a.y + (b.y - a.y) * ts[q + 1];
            const g0 = T.heightAt(x0, z0), g1 = T.heightAt(x1, z1);
            K.push(x0, g0 + lift, z0, x0, g0 + 0.04, z0, x1, g1 + 0.04, z1, x0, g0 + lift, z0, x1, g1 + 0.04, z1, x1, g1 + lift, z1);
          }
        }
      }
    }
    if (K.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(K, 3));
      g.computeVertexNormals();
      g.computeBoundingSphere();
      const km = new THREE.Mesh(g, this.kerbMat); km.userData.maxD = 450;
      meshes.push(km);
    }
    out.forEach((P, kind) => {
      if (!P.length) return;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      const nrm = new Float32Array(P.length); for (let k = 1; k < P.length; k += 3) nrm[k] = 1;
      g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
      const uv = new Float32Array(P.length / 3 * 2), sc = this.squareMats[kind].userData.uvScale;
      for (let k = 0; k < P.length / 3; k++) { uv[k * 2] = P[k * 3] / sc; uv[k * 2 + 1] = P[k * 3 + 2] / sc; }
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      g.computeBoundingSphere();
      const m = new THREE.Mesh(g, this.squareMats[kind]); m.receiveShadow = false;
      meshes.push(m);
    });
  }

  shopGeometry(shop, tile = this.tileAt(shop[0], shop[1])) {
    if (!tile || !tile.data || tile.data === 'loading') return null;
    this.shopGeometryCache ||= new WeakMap();
    const signature = [];
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) signature.push(this.tileAt(shop[0] + di * 60, shop[1] + dj * 60)?.data || null);
    const cached = this.shopGeometryCache.get(shop);
    if (cached?.data.every((data, i) => data === signature[i])) return cached.geometry;
    const [x, z, nx, nz, len, gr, cat] = shop;
    const name = shop[7] || cat || 'Winkel';
    let geometry = null;
    if (!inLandmark(x - nx * 4, z - nz * 4)) {
      const bx = x - nx * 2.5, bz = z - nz * 2.5;
      const groundHere = this.terrain.heightAt(bx, bz);
      let selected = null;
      for (const b of this.buildingsNear(bx, bz, [])) {
        if (!pointInBuilding(b, bx, bz) || b.ground >= groundHere + 2 || b.top <= groundHere + 3) continue;
        const edge = buildingEdge(b, x, z);
        if (edge.d > 3) continue;
        const ox = edge.inside ? edge.x - x : x - edge.x, oz = edge.inside ? edge.z - z : z - edge.z;
        const align = edge.d < 0.05 ? 1 : (ox * nx + oz * nz) / edge.d;
        if (align < 0.15) continue;
        const score = align * 10 - edge.d;
        if (!selected || score > selected.score) selected = { b, score };
      }
      // many points in the data sit on the wall between two houses, with the door in the neighbour: move those to the street
      const front = selected && this.streetFront(shop, selected.b);
      if (front) return this.keepShopGeometry(shop, signature, this.frontGeometry(shop, front, name));
      if (selected) {
        const ground = gr > 0 ? Math.min(gr, this.terrain.heightAt(x + nx * 2, z + nz * 2) + 0.4) : this.terrain.heightAt(x + nx * 2, z + nz * 2);
        const base = Math.max(ground, this.terrain.heightAt(x + nx * 1.5, z + nz * 1.5)) + 0.05;
        const w = Math.min(len * 0.9, Math.max(3, Math.min(8, name.length * 0.33 + 1.4)));
        const fw = Math.min(len * 0.96, Math.max(5, w + 3.5));
        const tx = -nz, tz = nx;
        const entryX = x + nx * 1.8, entryZ = z + nz * 1.8;
        geometry = { x, z, nx, nz, len, cat, name, base, w, fw, tx, tz, entryX, entryZ, building: selected.b };
      }
    }
    return this.keepShopGeometry(shop, signature, geometry);
  }
  keepShopGeometry(shop, signature, geometry) { this.shopGeometryCache.set(shop, { data: signature, geometry }); return geometry; }
  frontGeometry(shop, f, name) {
    const { x, z, nx, nz, len, b } = f, ground = this.terrain.heightAt(x + nx * 2, z + nz * 2), base = Math.max(ground, this.terrain.heightAt(x + nx * 1.5, z + nz * 1.5)) + 0.05;
    const w = Math.min(len * 0.9, Math.max(3, Math.min(8, name.length * 0.33 + 1.4))), fw = Math.min(len * 0.96, Math.max(5, w + 3.5));
    return { x, z, nx, nz, len, cat: shop[6], name, base, w, fw, tx: -nz, tz: nx, entryX: x + nx * 1.8, entryZ: z + nz * 1.8, building: b };
  }
  // is there a wall in the way just outside this point?
  blockedAt(x, z) {
    const y = this.terrain.heightAt(x, z);
    return this.buildingsNear(x, z, []).some(b => b.top > y + 0.6 && b.ground < y + 3 && pointInBuilding(b, x, z) && !passable(b, x, z));
  }
  // for a shop whose door is inside another building: the nearest free piece of facade, or null if its own place is fine
  streetFront(shop, own) {
    const [x, z, nx, nz] = shop, FAR = 18;
    if (!this.blockedAt(x + nx * 1.8, z + nz * 1.8)) return null;
    const list = new Set([own, ...this.buildingsNear(x + nx * 1.8, z + nz * 1.8, []).filter(b => pointInBuilding(b, x + nx * 1.8, z + nz * 1.8))]);
    this.movedFronts ||= new Map(); let best = null;
    const others = [...(this.shopsByTile.get(Math.floor(z / TILE) * NT + Math.floor(x / TILE)) || [])].filter(o => o !== shop && Math.hypot(o[0] - x, o[1] - z) < FAR * 2).map(o => this.movedFronts.get(o) || { x: o[0], z: o[1] });
    for (const b of list) {
      const ring = b.rings[0], n = ring.length / 2;
      for (let k = 0, m = n - 1; k < n; m = k++) {
        const ax = ring[m * 2], az = ring[m * 2 + 1], ex = ring[k * 2] - ax, ez = ring[k * 2 + 1] - az, l = Math.hypot(ex, ez);
        if (l < 2.6) continue;
        const half = Math.min(l / 2, 2.5), steps = Math.max(1, Math.floor((l - half * 2) / 1.5) + 1);
        for (let q = 0; q < steps; q++) {
          const s = steps === 1 ? l / 2 : half + (l - half * 2) * q / (steps - 1), px = ax + ex / l * s, pz = az + ez / l * s, d = Math.hypot(px - x, pz - z);
          if (d > FAR || (best && d >= best.score)) continue;
          let ox = -ez / l, oz = ex / l; if (pointInBuilding(b, px + ox * 0.3, pz + oz * 0.3)) { ox = -ox; oz = -oz; }
          const score = d + (b === own ? 0 : 1.5) + others.reduce((t, o) => t + Math.max(0, 5 - Math.hypot(o.x - px, o.z - pz)) * 2.5, 0);
          if (best && score >= best.score) continue;
          if ([0.7, 1.8, 3, 4.5].some(r => this.blockedAt(px + ox * r, pz + oz * r))) continue;
          best = { x: px, z: pz, nx: ox, nz: oz, len: Math.min(l, half * 2 + Math.min(s - half, l - half - s) * 2), b, score };
        }
      }
    }
    if (best) this.movedFronts.set(shop, best);
    return best;
  }

  shopAccess(geometry, x, z, maxD = 4) {
    let best = null, bestD = maxD * maxD;
    for (const d of [0.35, 1.1, 1.8, 2.5]) for (const f of [0, -0.45, 0.45, -0.25, 0.25]) {
      const px = geometry.x + geometry.nx * d + geometry.tx * geometry.fw * f;
      const pz = geometry.z + geometry.nz * d + geometry.tz * geometry.fw * f;
      const d2 = (px - x) ** 2 + (pz - z) ** 2;
      if (d2 >= bestD || !this.shopAccessVisible({ entryX: px, entryZ: pz }, x, z)) continue;
      best = { x: px, z: pz, d2 }; bestD = d2;
    }
    return best;
  }

  shopAccessVisible(geometry, x, z) {
    const dx = geometry.entryX - x, dz = geometry.entryZ - z;
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.65));
    for (let k = 1; k <= steps; k++) {
      const px = x + dx * k / steps, pz = z + dz * k / steps;
      const y = this.terrain.heightAt(px, pz);
      if (this.buildingsNear(px, pz, []).some(b => b.top > y + 0.6 && b.ground < y + 3 && pointInBuilding(b, px, pz) && !passable(b, px, pz))) return false;
    }
    return true;
  }

  setShops(list) {
    for (const s of list) {
      const key = Math.floor(s[1] / TILE) * NT + Math.floor(s[0] / TILE);
      let a = this.shopsByTile.get(key); if (!a) this.shopsByTile.set(key, a = []);
      a.push(s);
    }
  }

  // shop fronts: glass, a name board and, for food and flowers, an awning
  buildShops(t, meshes) {
    const list = this.shopsByTile.get(t.j * NT + t.i);
    if (!list || !list.length) return;
    const per = 64;
    for (let a0 = 0; a0 < list.length; a0 += per) {
      const chunk = list.slice(a0, a0 + per);
      const rows = Math.ceil(chunk.length / 2);
      const c = document.createElement('canvas');
      c.width = 1024; c.height = THREE.MathUtils.ceilPowerOfTwo(rows * 64);
      const g = c.getContext('2d');
      const S = [], SU = [], F = [], FN = [], FC = [];
      const SP = [], SA = [], SK = [], SN = [], SC = [], FL = [];
      const col = new THREE.Color();
      chunk.forEach((shop, k) => {
        const geometry = this.shopGeometry(shop, t);
        if (!geometry) return;
        const { x, z, nx, nz, len, cat, name, base, w, fw, tx, tz } = geometry;
        const fav = FAV_CAFES.has(name);
        const bg = SHOP_COLORS[cat] || ['#2a3b4c', '#4b2a2a', '#2a4b3a', '#3c3c3c', '#5a3a1a', '#22446a'][Math.abs(hashStr(name)) % 6];
        // board in the atlas
        const sx = (k % 2) * 512, sy = Math.floor(k / 2) * 64;
        g.fillStyle = bg; g.fillRect(sx, sy, 512, 64);
        g.fillStyle = 'rgba(255,255,255,.15)'; g.fillRect(sx, sy, 512, 4);
        g.fillStyle = cat === 'clothes' || cat === 'shoes' ? '#f4f1ea' : '#fff6e0';
        let fs = 40; g.font = `700 ${fs}px Barlow, Arial, sans-serif`;
        while (g.measureText(name).width > 480 && fs > 16) { fs -= 2; g.font = `700 ${fs}px Barlow, Arial, sans-serif`; }
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(name, sx + 256, sy + 34);
        const u0 = sx / 1024, u1 = (sx + 512) / 1024, v0 = 1 - (sy + 64) / c.height, v1 = 1 - sy / c.height;
        const o = 0.14;
        const L = [x - tx * w / 2 + nx * o, z - tz * w / 2 + nz * o], R = [x + tx * w / 2 + nx * o, z + tz * w / 2 + nz * o];
        const yb = base + 2.8, yt = base + 3.55;
        // seen from outside, left is -t... build both triangles so the text reads correctly from the street
        S.push(R[0], yb, R[1], L[0], yb, L[1], L[0], yt, L[1], R[0], yb, R[1], L[0], yt, L[1], R[0], yt, R[1]);
        SU.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1);
        if (fav) {
          // a sign sticking out from the wall, readable from along the street, on both sides
          const ex = x + tx * (w / 2 + 0.4), ez = z + tz * (w / 2 + 0.4);
          const P0 = [ex + nx * 0.15, ez + nz * 0.15], P1 = [ex + nx * 1.75, ez + nz * 1.75];
          const y0 = base + 3.75, y1 = base + 4.15;
          S.push(P0[0], y0, P0[1], P1[0], y0, P1[1], P1[0], y1, P1[1], P0[0], y0, P0[1], P1[0], y1, P1[1], P0[0], y1, P0[1]);
          SU.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1);
          S.push(P1[0], y0, P1[1], P0[0], y0, P0[1], P0[0], y1, P0[1], P1[0], y0, P1[1], P0[0], y1, P0[1], P1[0], y1, P1[1]);
          SU.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1);
        }
        // the shop front: frame, door and display windows, drawn by the shop shader
        {
          const o2 = 0.07, seed = hash(x * 0.37 + z * 0.11);
          const GL = [x - tx * fw / 2 + nx * o2, z - tz * fw / 2 + nz * o2], GR = [x + tx * fw / 2 + nx * o2, z + tz * fw / 2 + nz * o2];
          const y0 = base - 0.05, y1 = base + 2.75;
          // u runs from the left edge as seen from the street
          SP.push(GR[0], y0, GR[1], GL[0], y0, GL[1], GL[0], y1, GL[1], GR[0], y0, GR[1], GL[0], y1, GL[1], GR[0], y1, GR[1]);
          const k = SHOP_KIND[cat] ?? 0;
          for (const [uu, vv] of [[0, 0], [fw, 0], [fw, 2.8], [0, 0], [fw, 2.8], [0, 2.8]]) { SA.push(uu, vv, fw, seed); SK.push(k); SN.push(nx, 0, nz); }
          col.set(bg);
          for (let q = 0; q < 6; q++) SC.push(col.r, col.g, col.b);
          // things on the pavement: an A-board, a café terrace, flower buckets
          const out = (d, s) => [x + nx * d + tx * s, z + nz * d + tz * s];
          const ground0 = base + 0.12;
          const blk = (cx, cz, wdt, dep, y0b, y1b, c3) => {
            const ax = tx * wdt / 2, az = tz * wdt / 2, bx = nx * dep / 2, bz = nz * dep / 2;
            const P4 = [[cx - ax - bx, cz - az - bz], [cx + ax - bx, cz + az - bz], [cx + ax + bx, cz + az + bz], [cx - ax + bx, cz - az + bz]];
            col.set(c3);
            for (let e = 0; e < 4; e++) {
              const A = P4[e], B = P4[(e + 1) % 4];
              F.push(A[0], y0b, A[1], B[0], y0b, B[1], B[0], y1b, B[1], A[0], y0b, A[1], B[0], y1b, B[1], A[0], y1b, A[1]);
              const ex = B[1] - A[1], ez = -(B[0] - A[0]), el = Math.hypot(ex, ez) || 1;
              for (let q = 0; q < 6; q++) { FN.push(-ex / el, 0, -ez / el); FC.push(col.r * 0.85, col.g * 0.85, col.b * 0.85); }
            }
            F.push(P4[0][0], y1b, P4[0][1], P4[2][0], y1b, P4[2][1], P4[1][0], y1b, P4[1][1], P4[0][0], y1b, P4[0][1], P4[3][0], y1b, P4[3][1], P4[2][0], y1b, P4[2][1]);
            for (let q = 0; q < 6; q++) { FN.push(0, 1, 0); FC.push(col.r, col.g, col.b); }
          };
          const r1 = hash(seed * 91.7);
          if ((k === 3 && len > 2.5) || fav) {
            // a terrace: tables with chairs, a parasol each, glasses of beer and people having a drink
            const nT = Math.min(this.lite ? 3 : 6, fav ? Math.max(4, Math.min(6, Math.floor(fw / 1.8))) : Math.max(2, Math.min(5, Math.floor(fw / 2.2))));
            if (fav) {
              // strings of lights over the terrace, lit at night
              const span = Math.max(fw, 7);
              for (let q = 0; q <= 24; q++) {
                const a = q / 24, sag = Math.sin(a * Math.PI * 3) ** 2 * 0.35;
                const [lx, lz] = out(4.3, (a - 0.5) * span);
                FL.push(lx, ground0 + 2.95 - sag, lz);
                const [mx2, mz2] = out(0.3 + a * 4, (a - 0.5) * span * 0.3);
                FL.push(mx2, ground0 + 3.2 - sag * 0.5, mz2);
              }
            }
            const pal = ['#2d3440', '#7a2a2a', '#1e2a44', '#3b3b3b', '#5a7a3a', '#a0522d', '#c0c0c0', '#24303d', '#8a6a2a'];
            for (let ti = 0; ti < nT; ti++) {
              const along = (ti - (nT - 1) / 2) * Math.min(2.4, fw / nT);
              const row = ti % 2 ? 3.4 : 2.2;
              const [cx, cz] = out(row, along);
              const rs = hash(seed * 13.1 + ti * 7.7);
              blk(cx, cz, 0.7, 0.7, ground0 + 0.72, ground0 + 0.76, rs < 0.5 ? '#d8d4cc' : '#5a4632');
              blk(cx, cz, 0.08, 0.08, ground0, ground0 + 0.72, '#333');
              // glasses of beer (and the odd coffee)
              blk(cx + tx * 0.15, cz + tz * 0.15, 0.08, 0.08, ground0 + 0.76, ground0 + 0.92, rs < 0.75 ? '#e0a020' : '#f2efe6');
              for (const d of [-0.65, 0.65]) {
                const [chx, chz] = [cx + nx * d, cz + nz * d];
                blk(chx, chz, 0.42, 0.42, ground0 + 0.42, ground0 + 0.46, '#4a3a2a');
                blk(chx + nx * Math.sign(d) * 0.2, chz + nz * Math.sign(d) * 0.2, 0.42, 0.05, ground0 + 0.46, ground0 + 0.9, '#4a3a2a');
                if (hash(rs * 31 + d) < (this.lite ? 0.35 : 0.6)) {
                  // someone on the chair: legs, body and head, facing the table
                  const shirt = pal[Math.floor(hash(rs * 17 + d) * pal.length)];
                  blk(chx - nx * Math.sign(d) * 0.12, chz - nz * Math.sign(d) * 0.12, 0.34, 0.3, ground0, ground0 + 0.6, '#2d3440');
                  blk(chx + nx * Math.sign(d) * 0.05, chz + nz * Math.sign(d) * 0.05, 0.42, 0.24, ground0 + 0.6, ground0 + 1.18, shirt);
                  blk(chx + nx * Math.sign(d) * 0.05, chz + nz * Math.sign(d) * 0.05, 0.22, 0.22, ground0 + 1.2, ground0 + 1.44, ['#e0b08f', '#c68e6a', '#8d5a3b', '#f0c8a8'][Math.floor(rs * 4)]);
                }
              }
              blk(cx, cz, 0.05, 0.05, ground0 + 0.76, ground0 + 2.3, '#cfcfcf');
              col.set(ti % 2 ? '#f4f1ea' : bg).offsetHSL(0, 0, ti % 2 ? 0 : 0.12);
              const R = 1.3, top = ground0 + 2.55, rim = ground0 + 2.15;
              const cs = [[R, 0], [0, R], [-R, 0], [0, -R]].map(([a, b]) => [cx + tx * a + nx * b, cz + tz * a + nz * b]);
              for (let e = 0; e < 4; e++) { const A = cs[e], B = cs[(e + 1) % 4]; F.push(cx, top, cz, A[0], rim, A[1], B[0], rim, B[1]); for (let q = 0; q < 3; q++) { FN.push(0, 1, 0); FC.push(col.r, col.g, col.b); } }
            }
          } else if (r1 < 0.45) {
            // an A-board on the pavement
            const [cx, cz] = out(1.3, (r1 - 0.22) * fw);
            blk(cx, cz, 0.55, 0.35, ground0, ground0 + 0.9, r1 < 0.2 ? '#1c1c1c' : bg);
            blk(cx, cz, 0.45, 0.37, ground0 + 0.2, ground0 + 0.8, '#efece4');
          }
          if (cat === 'florist' || cat === 'greengrocer') {
            for (let b = 0; b < 4; b++) {
              const [cx, cz] = out(0.6, (b - 1.5) * 0.6);
              blk(cx, cz, 0.45, 0.4, ground0, ground0 + 0.35, '#6b4a2a');
              blk(cx, cz, 0.4, 0.35, ground0 + 0.35, ground0 + 0.6, ['#d23a5a', '#f2c230', '#e86a2a', '#7ab648', '#c94ad0'][(b + Math.floor(r1 * 5)) % 5]);
            }
          }
        }
        if (AWNING.has(cat)) {
          col.set(bg).offsetHSL(0, 0.05, 0.05);
          const d = 1.4, yA = base + 2.75, yB = base + 2.3;
          const AL = [x - tx * w / 2 + nx * 0.1, z - tz * w / 2 + nz * 0.1], AR = [x + tx * w / 2 + nx * 0.1, z + tz * w / 2 + nz * 0.1];
          const BL = [AL[0] + nx * d, AL[1] + nz * d], BR = [AR[0] + nx * d, AR[1] + nz * d];
          F.push(AR[0], yA, AR[1], AL[0], yA, AL[1], BL[0], yB, BL[1], AR[0], yA, AR[1], BL[0], yB, BL[1], BR[0], yB, BR[1]);
          for (let q = 0; q < 6; q++) { FN.push(nx * 0.6, 0.8, nz * 0.6); FC.push(col.r, col.g, col.b); }
          F.push(BR[0], yB, BR[1], BL[0], yB, BL[1], BL[0], yB - 0.3, BL[1], BR[0], yB, BR[1], BL[0], yB - 0.3, BL[1], BR[0], yB - 0.3, BR[1]);
          for (let q = 0; q < 6; q++) { FN.push(nx, 0, nz); FC.push(col.r * 0.85, col.g * 0.85, col.b * 0.85); }
        }
      });
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
      const sm = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
      const sg = new THREE.BufferGeometry();
      sg.setAttribute('position', new THREE.Float32BufferAttribute(S, 3));
      sg.setAttribute('uv', new THREE.Float32BufferAttribute(SU, 2));
      sg.computeBoundingSphere();
      if (FL.length) {
        const lg = new THREE.BufferGeometry();
        lg.setAttribute('position', new THREE.Float32BufferAttribute(FL, 3));
        lg.computeBoundingSphere();
        const lights = new THREE.Points(lg, this.stringLightMat ||= new THREE.PointsMaterial({ size: 0.45, map: makeGlowTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffd890 }));
        lights.userData.lamps = true;
        lights.visible = (this.night || 0) > 0.3;
        meshes.push(lights);
      }
      const signs = new THREE.Mesh(sg, sm);
      signs.userData.ownMat = true;
      meshes.push(signs);
      const fg = new THREE.BufferGeometry();
      fg.setAttribute('position', new THREE.Float32BufferAttribute(F, 3));
      fg.setAttribute('normal', new THREE.Float32BufferAttribute(FN, 3));
      fg.setAttribute('color', new THREE.Float32BufferAttribute(FC, 3));
      fg.computeBoundingSphere();
      if (F.length) {
        const fm = new THREE.Mesh(fg, this.shopPropMat);
        fm.userData.near = true;
        meshes.push(fm);
      }
      const pg = new THREE.BufferGeometry();
      pg.setAttribute('position', new THREE.Float32BufferAttribute(SP, 3));
      pg.setAttribute('normal', new THREE.Float32BufferAttribute(SN, 3));
      pg.setAttribute('color', new THREE.Float32BufferAttribute(SC, 3));
      pg.setAttribute('aShop', new THREE.Float32BufferAttribute(SA, 4));
      pg.setAttribute('aKind', new THREE.Float32BufferAttribute(SK, 1));
      pg.computeBoundingSphere();
      meshes.push(new THREE.Mesh(pg, this.shopFrontMat));
    }
  }

  setNight(v) {
    this.night = v;
    this.shopGlassMat.emissive.setRGB(v * 0.75, v * 0.55, v * 0.3);
    this.wallMat.uniforms.night.value = v;
    for (const t of this.tiles) for (const m of [...(t.roads || []), ...(t.build || [])]) if (m.userData.lamps) m.visible = v > 0.3;
  }

  // ---------------------------------------------------------- arches of the Waalbrug and De Oversteek
  buildBridgeArches() {
    const groups = {};
    for (const b of this.meta.bridges || []) (groups[b.n] ||= []).push(b);
    const mat = new THREE.MeshLambertMaterial({ color: 0x5f7f8a });
    const matO = new THREE.MeshLambertMaterial({ color: 0xd9dcd8 });
    // real main spans: Waalbrug 244 m (1936), De Oversteek 285 m (2013)
    const spec = { 'Waalbrug': { mat, twin: true, rise: 0.15, span: 244 }, 'De Oversteek': { mat: matO, twin: false, rise: 0.19, span: 285 } };
    for (const [name, s] of Object.entries(spec)) {
      const parts = groups[name];
      if (!parts) continue;
      const pts = parts.flatMap(b => b.p);
      // principal direction
      let mx = 0, mz = 0; for (const p of pts) { mx += p[0]; mz += p[2]; } mx /= pts.length; mz /= pts.length;
      let sxx = 0, sxz = 0, szz = 0;
      for (const p of pts) { const dx = p[0] - mx, dz = p[2] - mz; sxx += dx * dx; sxz += dx * dz; szz += dz * dz; }
      const ang = 0.5 * Math.atan2(2 * sxz, sxx - szz);
      const ux = Math.cos(ang), uz = Math.sin(ang);
      // find the longest run over water along the axis
      let tmin = Infinity, tmax = -Infinity;
      for (const p of pts) { const tt = (p[0] - mx) * ux + (p[2] - mz) * uz; tmin = Math.min(tmin, tt); tmax = Math.max(tmax, tt); }
      let best = [0, 0], cur = null;
      for (let tt = tmin; tt <= tmax; tt += 4) {
        const x = mx + ux * tt, z = mz + uz * tt;
        const wet = this.terrain.waterAt(x, z) > 0;
        if (wet) { if (cur === null) cur = tt; if (tt - cur > best[1] - best[0]) best = [cur, tt]; } else cur = null;
      }
      let [a, b] = best;
      if (b - a < 80) continue;
      { const c = (a + b) / 2; a = c - s.span / 2; b = c + s.span / 2; }
      this.archZones.push({ mx, mz, ux, uz, a: a - 6, b: b + 6, w: 40 });
      const deck = (tt) => {
        const x = mx + ux * tt, z = mz + uz * tt;
        let bestD = Infinity, y = 0;
        for (const p of pts) { const d = (p[0] - x) ** 2 + (p[2] - z) ** 2; if (d < bestD) { bestD = d; y = p[1]; } }
        return y;
      };
      const width = Math.max(...parts.map(p => p.w)) + 6;
      const span = b - a, rise = span * s.rise;
      const offs = s.twin ? [-width / 2 - 1, width / 2 + 1] : [0];
      const grp = new THREE.Group();
      for (const off of offs) {
        const curve = [];
        for (let k = 0; k <= 40; k++) {
          const tt = a + span * k / 40;
          const y = deck(tt) + rise * Math.sin(Math.PI * k / 40);
          curve.push(new THREE.Vector3(mx + ux * tt - uz * off, y, mz + uz * tt + ux * off));
        }
        const c = new THREE.CatmullRomCurve3(curve);
        grp.add(new THREE.Mesh(new THREE.TubeGeometry(c, 80, s.twin ? 1.3 : 2.6, 6), s.mat));
        if (s.twin) {
          // the Waalbrug's arches are trusses: an upper chord, with verticals and diagonals in between
          const depth = (k) => 2.5 + 5.5 * Math.sin(Math.PI * k / 40);
          const upper = curve.map((p, k) => p.clone().setY(p.y + depth(k)));
          grp.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(upper), 80, 1.0, 6), s.mat));
          const parts = [];
          const strut = (p, q, r) => {
            const len = p.distanceTo(q);
            const g = new THREE.CylinderGeometry(r, r, len, 5).toNonIndexed();
            g.applyMatrix4(new THREE.Matrix4().compose(p.clone().add(q).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.clone().sub(p).normalize()), new THREE.Vector3(1, 1, 1)));
            parts.push(g);
          };
          for (let k = 1; k < 40; k++) {
            strut(curve[k], upper[k], 0.35);
            strut(k % 2 ? curve[k] : upper[k], k % 2 ? upper[k + 1] : curve[k + 1], 0.28);
          }
          const P = [], N = [];
          for (const g of parts) { P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); }
          const tg = new THREE.BufferGeometry();
          tg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
          tg.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
          grp.add(new THREE.Mesh(tg, s.mat));
        }
        // hangers
        for (let k = 2; k < 40; k += 2) {
          const top = curve[k];
          const y0 = deck(a + span * k / 40);
          const h = top.y - y0;
          if (h < 3) continue;
          const g = new THREE.CylinderGeometry(0.18, 0.18, h, 4);
          const m = new THREE.Mesh(g, s.mat);
          m.position.set(top.x, y0 + h / 2, top.z);
          grp.add(m);
        }
      }
      if (s.twin) {
        // cross bracing between the two arches
        for (let k = 8; k <= 32; k += 4) {
          const tt = a + span * k / 40;
          const y = deck(tt) + rise * Math.sin(Math.PI * k / 40);
          const g = new THREE.BoxGeometry(1, 1, width + 2);
          const m = new THREE.Mesh(g, s.mat);
          m.position.set(mx + ux * tt, y, mz + uz * tt);
          m.rotation.y = -ang;
          grp.add(m);
        }
      }
      this.scene.add(grp);
    }
  }

  // Nearest open water (deep enough for a boat), searched outward on the 10 m grid.
  findWater(x, z) {
    const T = this.terrain, c = T.cell;
    const ci = Math.floor(x / c), cj = Math.floor(z / c);
    for (let r = 0; r < 600; r++) {
      let best = null, bd = Infinity;
      for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
        if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
        const i = ci + di, j = cj + dj;
        if (i < 2 || j < 2 || i >= T.T - 2 || j >= T.T - 2) continue;
        let ok = true;
        for (let a = -2; a <= 2 && ok; a++) for (let b = -2; b <= 2 && ok; b++) if (!T.w[(j + b) * T.T + i + a]) ok = false;
        if (!ok) continue;
        const d = di * di + dj * dj;
        if (d < bd) { bd = d; best = { x: (i + 0.5) * c, z: (j + 0.5) * c, level: T.w[j * T.T + i] }; }
      }
      if (best) return best;
    }
    return { x, z, level: T.heightAt(x, z) };
  }

  // Nearest road point (kinds 0-3) in loaded tiles, for spawning the car.
  roadNear(x, z, maxD = 400, kinds = null, ok = null) {
    let best = maxD * maxD, out = null;
    for (const t of this.tiles) {
      if (!t.data || t.data === 'loading' || t.dist > maxD) continue;
      for (const r of t.data.roads) {
        if (kinds ? !kinds.includes(r.kind) : r.kind > 3 || r.bridge) continue;
        const p = r.pts;
        for (let q = 0; q + 5 < p.length; q += 3) {
          const d = (p[q] - x) ** 2 + (p[q + 2] - z) ** 2;
          if (d < best && (!ok || ok(p[q], p[q + 2]))) { best = d; out = { x: p[q], z: p[q + 2], heading: Math.atan2(p[q + 3] - p[q], p[q + 5] - p[q + 2]) }; }
        }
      }
    }
    return out;
  }

  inArch(x, z) {
    for (const A of this.archZones) {
      const t = (x - A.mx) * A.ux + (z - A.mz) * A.uz, l = Math.abs(-(x - A.mx) * A.uz + (z - A.mz) * A.ux);
      if (t > A.a && t < A.b && l < A.w) return true;
    }
    return false;
  }

  // ---------------------------------------------------------- queries for physics
  // Highest drivable surface at or below yMax (terrain or bridge deck).
  // floors that are not in the map data: galleries, footbridges and stairs of landmarks
  addDeck(d) {
    this.customDecks ||= new Map();
    const keys = new Set();
    for (const [x, z] of [[d.ax, d.az], [d.bx, d.bz], [(d.ax + d.bx) / 2, (d.az + d.bz) / 2]]) { const t = this.tileAt(x, z); if (t) keys.add(t.j * NT + t.i); }
    for (const k of keys) { let a = this.customDecks.get(k); if (!a) this.customDecks.set(k, a = []); a.push(d); }
  }

  // keeps something on a bridge deck: a step off the side that would drop it more than 1.5 m
  // becomes a slide along the edge (only while on the deck; jumping off still works)
  holdDeck(ox, oz, pos) {
    const here = this.surfaceAt(ox, oz, pos.y + 1);
    if (pos.y - here > 0.4 || here - this.terrain.heightAt(ox, oz) < 2) return false;
    const drop = (x, z) => here - this.surfaceAt(x, z, here + 1) > 1.5;
    if (!drop(pos.x, pos.z)) return false;
    if (!drop(pos.x, oz)) pos.z = oz;
    else if (!drop(ox, pos.z)) pos.x = ox;
    else { pos.x = ox; pos.z = oz; }
    return true;
  }

  surfaceAt(x, z, yMax = Infinity) {
    const room = this.room;                                 // a hidden room, only while you are in it
    if (room && yMax > room.y - 4 && Math.abs(x - room.x) < room.w + 1 && Math.abs(z - room.z) < room.d + 1) return room.y;
    let y = this.terrain.heightAt(x, z);
    // where decks overlap (a bridge, its cycle paths, a square), keep to the one closest to where you are
    const ref = yMax - 1.5;
    let near = Infinity, nearY = null;
    const t = this.tileAt(x, z);
    const test = (d) => {
      const abx = d.bx - d.ax, abz = d.bz - d.az;
      const l2 = abx * abx + abz * abz || 1;
      let s = ((x - d.ax) * abx + (z - d.az) * abz) / l2;
      if (s < -0.05 || s > 1.05) return;
      s = Math.min(1, Math.max(0, s));
      const px = d.ax + abx * s - x, pz = d.az + abz * s - z;
      if (px * px + pz * pz > d.hw * d.hw) return;
      const dy = d.ay + (d.by - d.ay) * s + 0.2;
      if (dy > yMax) return;
      if (dy > y) y = dy;
      const dd = Math.abs(dy - ref);
      if (dd < 0.9 && dd < near) { near = dd; nearY = dy; }
    };
    const check = (tile) => {
      if (!tile) return;
      if (tile.data && tile.data !== 'loading') for (const d of tile.data.decks) test(d);
      const lent = this.foreign?.get(tile.j * NT + tile.i);
      if (lent) for (const e of lent) if (e.t.data === e.data) test(e.d);
      const own = this.customDecks?.get(tile.j * NT + tile.i);
      if (own) for (const d of own) test(d);
    };
    if (t) {
      check(t);
      // neighbours: decks of a bridge may be stored in the next tile
      const fx = x - t.i * TILE, fz = z - t.j * TILE;
      if (fx < 80) check(this.tileAt(x - TILE, z));
      if (fx > TILE - 80) check(this.tileAt(x + TILE, z));
      if (fz < 80) check(this.tileAt(x, z - TILE));
      if (fz > TILE - 80) check(this.tileAt(x, z + TILE));
    }
    if (nearY !== null && Math.abs(y - ref) > near + 0.05) return nearY;
    return y;
  }

  // Buildings near (x,z) as candidates for collision.
  buildingsNear(x, z, out = []) {
    out.length = 0;
    const key = Math.floor(x / 50) * 1000 + Math.floor(z / 50);
    const seen = new Set();
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
      const t = this.tileAt(x + di * 60, z + dj * 60);
      if (!t || !t.data || t.data === 'loading' || seen.has(t)) continue;
      seen.add(t);
      for (const idx of t.data.grid.get(key) || []) out.push(t.data.buildings[idx]);
    }
    return out;
  }

  roadNameNear(x, z, maxD = 18) {
    let best = maxD * maxD, name = 0;
    const seen = new Set();
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
      const tt = this.tileAt(x + di * 40, z + dj * 40);
      if (!tt || !tt.data || tt.data === 'loading' || seen.has(tt)) continue;
      seen.add(tt);
      for (const r of tt.data.roads) {
        if (!r.name || r.kind === 7) continue;
        const p = r.pts;
        for (let q = 0; q + 5 < p.length; q += 3) {
          const ax = p[q], az = p[q + 2], abx = p[q + 3] - ax, abz = p[q + 5] - az;
          const l2 = abx * abx + abz * abz || 1;
          const s = Math.min(1, Math.max(0, ((x - ax) * abx + (z - az) * abz) / l2));
          const dx = ax + abx * s - x, dz = az + abz * s - z, d = dx * dx + dz * dz;
          if (d < best) { best = d; name = r.name; }
        }
      }
    }
    return this.meta.names[name] || '';
  }
}

// point in polygon + push-out for a circle against one building's outer ring
export function pushOut(b, x, z, rad) {
  const ring = b.rings[0];
  const n = ring.length / 2;
  let inside = false, best = Infinity, bx = 0, bz = 0;
  for (let k = 0, m = n - 1; k < n; m = k++) {
    const ax = ring[m * 2], az = ring[m * 2 + 1], cx = ring[k * 2], cz = ring[k * 2 + 1];
    if ((az > z) !== (cz > z) && x < (cx - ax) * (z - az) / (cz - az) + ax) inside = !inside;
    const ex = cx - ax, ez = cz - az, l2 = ex * ex + ez * ez || 1;
    const s = Math.min(1, Math.max(0, ((x - ax) * ex + (z - az) * ez) / l2));
    const px = ax + ex * s, pz = az + ez * s, d = (px - x) ** 2 + (pz - z) ** 2;
    if (d < best) { best = d; bx = px; bz = pz; }
  }
  const d = Math.sqrt(best);
  if (!inside && d >= rad) return null;
  let nx = x - bx, nz = z - bz;
  const l = Math.hypot(nx, nz) || 1;
  nx /= l; nz /= l;
  if (inside) { nx = -nx; nz = -nz; }
  const push = inside ? d + rad : rad - d;
  return { nx, nz, push };
}

// true where a mapped street or path runs through the building at (x, z)
export function passable(b, x, z) {
  if (!b.pass) return false;
  for (const [ax, az, bx, bz, hw] of b.pass) {
    const ex = bx - ax, ez = bz - az, l2 = ex * ex + ez * ez || 1;
    const s = Math.min(1, Math.max(0, ((x - ax) * ex + (z - az) * ez) / l2));
    if ((ax + ex * s - x) ** 2 + (az + ez * s - z) ** 2 < hw * hw) return true;
  }
  return false;
}
export function pointInBuilding(b, x, z) {
  if (x < b.minx || x > b.maxx || z < b.minz || z > b.maxz) return false;
  const ring = b.rings[0];
  const n = ring.length / 2;
  let inside = false;
  for (let k = 0, m = n - 1; k < n; m = k++) {
    const ax = ring[m * 2], az = ring[m * 2 + 1], cx = ring[k * 2], cz = ring[k * 2 + 1];
    if ((az > z) !== (cz > z) && x < (cx - ax) * (z - az) / (cz - az) + ax) inside = !inside;
  }
  return inside;
}

function buildingEdge(b, x, z) {
  const ring = b.rings[0], n = ring.length / 2;
  let best = Infinity, bx = x, bz = z;
  for (let k = 0, m = n - 1; k < n; m = k++) {
    const ax = ring[m * 2], az = ring[m * 2 + 1], cx = ring[k * 2], cz = ring[k * 2 + 1];
    const ex = cx - ax, ez = cz - az, l2 = ex * ex + ez * ez || 1;
    const s = Math.min(1, Math.max(0, ((x - ax) * ex + (z - az) * ez) / l2));
    const px = ax + ex * s, pz = az + ez * s, d = (px - x) ** 2 + (pz - z) ** 2;
    if (d < best) { best = d; bx = px; bz = pz; }
  }
  return { d: Math.sqrt(best), x: bx, z: bz, inside: pointInBuilding(b, x, z) };
}
