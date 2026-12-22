// The rules of a police chase on foot, without a browser: tested in tools/police.test.mjs.
export const RUN = [0, 6.1, 6.5, 6.9, 7.2, 7.5];       // running speed per star; you sprint 7 metres per second
export const TIRED = 4.6, BREATH = 11, REST = 5;       // seconds an officer keeps running, and how long the breather takes
export const GRAB = 1.35, HOLD = 1.4;                  // how close to grab you, and seconds in their grip before you are arrested
export const OUT = 26;                                 // officers get out of the car within this many metres
export const LEAVE = 110;                              // officers this far behind give up
const clampStars = (s) => Math.min(5, Math.max(0, Math.floor(s) || 0));

export const officerSpeed = (stars, tired = false) => (tired ? TIRED : RUN[clampStars(stars)] || 3);
export const officerCount = (stars, touch = false) => (clampStars(stars) ? Math.min(clampStars(stars) + 1, touch ? 4 : 6) : 0);
export const sight = (night) => (night ? 42 : 62);
// seconds out of sight before they give up; they first get the time to arrive
export const searchTime = (stars, met = true) => (met ? 10 : 35) + clampStars(stars) * 2;
export const canTackle = (stars, d, own, yours, cool) => stars >= 2 && cool <= 0 && d > 1.8 && d < 3.6 && own > 4.5 && yours > 3;

// is there nothing in the way between two points? blocked(x, z) says whether a point is inside a building
export function clearLine(a, b, blocked, step = 1.5) {
  const dx = b.x - a.x, dz = b.z - a.z, n = Math.ceil(Math.hypot(dx, dz) / step);
  for (let k = 1; k < n; k++) if (blocked(a.x + dx * k / n, a.z + dz * k / n)) return false;
  return true;
}
// where to run to cut someone off: where they will be, at most 2.5 seconds ahead
export function lead(from, at, vx, vz, speed) {
  const t = Math.min(2.5, Math.hypot(at.x - from.x, at.z - from.z) / Math.max(1, speed));
  return { x: at.x + vx * t, z: at.z + vz * t };
}
// the direction to walk in: straight on if that is free, otherwise the smallest turn that is, first on the side it already
// went round (side 1 or -1), so nobody dithers in front of a wall
export function steer(pos, want, side, blocked, look = 1.6) {
  const free = (h) => [0.2, 0.5, 1].every(k => !blocked(pos.x + Math.sin(h) * look * k, pos.z + Math.cos(h) * look * k));
  if (free(want)) return { heading: want, side: 0 };
  const first = side || 1;
  for (const turn of [0.5, 1, 1.5, 2, 2.5]) for (const s of side ? [first] : [first, -first]) if (free(want + turn * s)) return { heading: want + turn * s, side: s };
  if (side) for (const turn of [0.5, 1, 1.5, 2, 2.5]) if (free(want - turn * first)) return { heading: want - turn * first, side: -first };
  return { heading: want + Math.PI, side: first };
}

// the way you ran: a point every two metres, so officers can follow you round corners
export class Trail {
  constructor(max = 150, gap = 2) { this.max = max; this.gap = gap; this.points = []; this.seq = 0; }
  clear() { this.points = []; }
  add(x, z) {
    const last = this.points[this.points.length - 1];
    if (last && Math.hypot(x - last.x, z - last.z) < this.gap) return;
    this.points.push({ x, z, seq: ++this.seq });
    if (this.points.length > this.max) this.points.shift();
  }
  // the next point for someone at pos who got as far as point `from`; never past point `until`, which is all they can know
  next(pos, from, until) {
    let best = null, bd = Infinity;
    for (const p of this.points) {
      if (p.seq < from || p.seq > until) continue;
      const d = Math.hypot(p.x - pos.x, p.z - pos.z);
      if (d < 1.8) { best = null; bd = Infinity; continue; }      // been here: look further on
      if (d < bd && (!best || p.seq < best.seq + 4)) { best = p; bd = d; }
    }
    return best;
  }
}
