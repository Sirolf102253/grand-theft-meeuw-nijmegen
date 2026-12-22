import test from 'node:test'; import assert from 'node:assert/strict';
import { BREATH, RUN, Trail, canTackle, clearLine, lead, officerCount, officerSpeed, searchTime, steer } from '../js/policeData.js';
// a wall from (-5,10) to (5,12)
const wall = (x, z) => x > -5 && x < 5 && z > 10 && z < 12;
test('one star can be outrun, five cannot, and a tired officer always can', () => {
  assert.ok(officerSpeed(1) < 7 && officerSpeed(5) > 7);
  for (let s = 1; s < 5; s++) assert.ok(RUN[s] < RUN[s + 1]);
  for (let s = 1; s <= 5; s++) assert.ok(officerSpeed(s, true) < 7);
  assert.ok(BREATH > 5);
});
test('more stars bring more officers, fewer on a phone', () => {
  assert.equal(officerCount(0), 0); assert.equal(officerCount(1), 2); assert.equal(officerCount(5), 6); assert.equal(officerCount(5, true), 4);
  assert.ok(searchTime(5) > searchTime(1)); assert.ok(searchTime(1, false) > 30, 'time to arrive first');
});
test('they do not see through walls', () => {
  assert.equal(clearLine({ x: 0, z: 0 }, { x: 0, z: 20 }, wall), false);
  assert.equal(clearLine({ x: 8, z: 0 }, { x: 8, z: 20 }, wall), true);
});
test('an officer walks round a wall and arrives', () => {
  const p = { x: 0.5, z: 0 }; let side = 0, keep = 0, steps = 0;
  while (Math.hypot(p.x, p.z - 20) > 1 && steps < 600) {
    const s = steer(p, Math.atan2(0 - p.x, 20 - p.z), side, wall);
    if (s.side) { side = s.side; keep = 12; } else if (--keep < 0) side = 0;
    p.x += Math.sin(s.heading) * 0.3; p.z += Math.cos(s.heading) * 0.3; steps++;
    assert.ok(!wall(p.x, p.z), 'never inside the wall');
  }
  assert.ok(steps < 200, `${steps} steps`);
});
test('the trail leads round the corner, not past what they know', () => {
  const t = new Trail(); for (let k = 0; k <= 10; k++) t.add(k * 2, 0); for (let k = 1; k <= 10; k++) t.add(20, k * 2);
  const p = { x: 0, z: 0 }; let from = 0, n = 0;
  for (; n < 500; n++) { const q = t.next(p, from, 15); if (!q) break; from = q.seq; const d = Math.hypot(q.x - p.x, q.z - p.z) || 1; p.x += (q.x - p.x) / d * 0.3; p.z += (q.z - p.z) / d * 0.3; }
  assert.ok(p.x > 17 && p.z > 4 && p.z < 12, `${p.x} ${p.z}`);
});
test('cutting off aims ahead, but not endlessly', () => {
  assert.deepEqual(lead({ x: 0, z: 0 }, { x: 0, z: 13 }, 7, 0, 6.5), { x: 14, z: 13 });
  assert.equal(lead({ x: 0, z: 0 }, { x: 0, z: 100 }, 7, 0, 6.5).x, 17.5);
});
test('a dive needs two stars, speed and the right distance', () => {
  assert.equal(canTackle(1, 2.5, 6, 6, 0), false); assert.equal(canTackle(2, 2.5, 6, 6, 0), true);
  assert.equal(canTackle(2, 2.5, 6, 0, 0), false); assert.equal(canTackle(2, 6, 6, 6, 0), false); assert.equal(canTackle(2, 2.5, 6, 6, 1), false);
});
