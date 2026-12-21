import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { EVENTS, ORDER, eventOn, agenda, GLADIOLA, lineLength, lineAt, lineNearest, MARCH, floodMask, widen, FLOOD, ICE_LEVEL, SKATE_LINE, onIce, STALL, TOUR, tourPay } from '../js/eventsData.js';
import { KINDS, KIND_SPOTS, beerPay, icePrice, kidsPay } from '../js/kindsData.js';
import { headline, readExtras } from '../js/extrasData.js';

test('something happens every other day, in turn', () => {
  assert.deepEqual([1, 2, 3, 4, 6, 8, 10].map(eventOn), [null, 'vierdaagse', null, 'arnhem', 'hoogwater', 'vorst', 'vierdaagse']);
  assert.match(agenda(1), /^Morgen/); assert.match(agenda(2), /^Vandaag/);
  for (const id of ORDER) { assert.ok(EVENTS[id].start); assert.ok(headline(id), id); }
  for (const f of ['eventsData', 'kindsData', 'events', 'kinds']) assert.ok(!/patat/i.test(readFileSync(new URL(`../js/${f}.js`, import.meta.url), 'utf8')), f);
});

test('points along the march and back again', () => {
  const len = lineLength(GLADIOLA); assert.ok(len > MARCH * 3);
  for (const s of [0, 700, 1500, len - 1]) { const p = lineAt(GLADIOLA, s), q = lineNearest(GLADIOLA, p.x, p.z); assert.ok(Math.abs(q.s - s) < 0.01 && q.d < 0.01); }
});

test('the flood reaches low ground that touches the river, not a hollow behind a dyke', () => {
  const T = 9, cell = 10, h = new Float32Array(T * T).fill(20), w = new Float32Array(T * T), at = (c, r) => r * T + c;
  for (let c = 0; c < T; c++) { h[at(c, 1)] = 5; w[at(c, 1)] = 8; h[at(c, 2)] = 11; }
  h[at(4, 5)] = 6;
  const m = floodMask({ T, cell, h, w }, FLOOD, [45, 15]);
  assert.equal(m[at(3, 2)], 1); assert.equal(m[at(3, 3)], 0); assert.equal(m[at(4, 5)], 0);
  assert.equal(widen(m, T)[at(3, 3)], 1);
});

test('the ice holds the stall, the skaters and the whole tour', () => {
  assert.ok(ICE_LEVEL > 7.6 && ICE_LEVEL < 8);
  for (const [x, z] of [[STALL.x, STALL.z], ...SKATE_LINE, ...TOUR]) assert.ok(onIce(x, z), `${x},${z}`);
  assert.ok(!onIce(11813, 10135));
  assert.ok(tourPay(100) > tourPay(170) && tourPay(170) > tourPay(400) && tourPay(9999) > 0);
});

test('every odd vehicle has a place to stand and pays sensibly', () => {
  for (const k of Object.values(KINDS)) { assert.ok(k.base === 'bike' || k.base === 'car'); assert.ok(k.boost > k.v); assert.ok(KIND_SPOTS.some(s => s.kind === k.id), k.id); }
  for (const s of KIND_SPOTS) assert.ok(Object.hasOwn(KINDS, s.kind));
  assert.ok(beerPay(100) <= 30); assert.equal(icePrice('zon', true), 0); assert.ok(icePrice('zon') > icePrice('regen'));
  assert.ok(kidsPay(500, 60) > kidsPay(500, 600)); assert.equal(kidsPay(400, 1e6), 30);
});

test('finished events are remembered, rubbish is not', () => {
  assert.deepEqual(readExtras('{"done":{"vorst":8,"arnhem":"x","__proto__":3,"iets":4}}').done, { vorst: 8 });
});
