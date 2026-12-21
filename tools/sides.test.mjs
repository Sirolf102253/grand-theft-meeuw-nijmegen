import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dartScore, gerritThrow, HOMES, till, INCOME_HOURS, between, readSides, SECRETS, WAKE } from '../js/sidesData.js';
import { readExtras } from '../js/extrasData.js';

test('the dartboard counts like a dartboard', () => {
  assert.equal(dartScore(0, 0), 50); assert.equal(dartScore(0.07, 0), 25); assert.equal(dartScore(0, 1.2), 0);
  assert.equal(dartScore(0, 0.6), 60); assert.equal(dartScore(0, 0.97), 40); assert.equal(dartScore(0, 0.8), 20);
  assert.equal(dartScore(0.8, 0), 6); assert.equal(dartScore(0, -0.8), 3); assert.equal(dartScore(-0.8, 0), 11);
  let sum = 0; for (let k = 0; k < 3000; k++) sum += dartScore(...gerritThrow());
  assert.ok(sum / 3000 > 12 && sum / 3000 < 32, `Gerrit gooit gemiddeld ${sum / 3000}`);
});

test('a till fills while you are away, but not forever', () => {
  const h = HOMES[0], t = 1e12, hour = 3600e3;
  assert.equal(till(h, t, t), 0); assert.equal(till(h, t, t + hour), h.rate * 60);
  assert.equal(till(h, t, t + hour * 1000), h.rate * 60 * INCOME_HOURS);
  assert.equal(till(h, t, t - hour), 0);                                  // the clock was set back
  for (const q of HOMES) assert.ok(q.price / (q.rate * 60) > 4 && q.price / (q.rate * 60) < 8, q.id);
  assert.equal(new Set(HOMES.map(q => q.id)).size, HOMES.length);
});

test('hours that run past midnight', () => {
  assert.ok(between(23.5, 23, 1.5) && between(1, 23, 1.5) && !between(12, 23, 1.5) && !between(1.5, 23, 1.5));
  assert.ok(between(10, 9, 20) && !between(21, 9, 20));
});

test('only sensible things come back from storage', () => {
  assert.deepEqual(readSides(null), { homes: {}, hair: null, eggs: {}, darts: 0 });
  const s = readExtras(JSON.stringify({ homes: { villa: 5, kasteel: 5, disco: -1 }, hair: { style: 'krullen', color: '#c8102e' }, eggs: { karel: true, ufo: 'ja', x: true }, darts: 3.7 }));
  assert.deepEqual([s.homes, s.hair, s.eggs, s.darts], [{ villa: 5 }, { style: 'krullen', color: '#c8102e' }, { karel: true }, 3]);
  assert.equal(readSides({ hair: { style: 'krullen', color: 'red;' } }).hair, null);
  assert.equal(SECRETS.length, 4); assert.ok(WAKE.length > 3);
  for (const f of ['sides', 'sidesData']) assert.ok(!/patat/i.test(readFileSync(new URL(`../js/${f}.js`, import.meta.url), 'utf8')), f);
});
