import test from 'node:test';
import assert from 'node:assert/strict';
import { STATIONS, ADS, NEWS, FILLERS, SMALL_ADS, RAMPS, CAMERAS, NEONS, HORNS, headline, frontPage, stuntPay, speedingFine, onWalkStreet, readExtras } from '../js/extrasData.js';

test('five radio stations that can all play and talk', () => {
  assert.equal(STATIONS.length, 5);
  assert.equal(new Set(STATIONS.map(s => s.style)).size, 5);
  for (const s of STATIONS) { assert.ok(s.bpm > 60 && s.bpm < 180); assert.equal(s.chords.length, 4); assert.ok(s.lines.length >= 4); }
  assert.ok(ADS.some(a => a.includes('Huulbessem')));
  assert.ok(!/patat/i.test(JSON.stringify([STATIONS, ADS, NEWS, FILLERS, SMALL_ADS])));
});

test('headlines are filled in and the front page is never empty', () => {
  assert.equal(headline('stunt', { n: 42, plek: 'Lent' }).title, 'Auto vliegt 42 meter bij Lent');
  assert.equal(headline('niets'), null);
  for (const kind of Object.keys(NEWS)) assert.ok(!/[{}]/.test(JSON.stringify(Object.values(headline(kind)))), kind);
  assert.equal(frontPage([], 3).length, 4);
  const page = frontPage([{ title: 'a' }, { title: 'b' }], 1);
  assert.deepEqual(page.slice(0, 2).map(n => n.title), ['b', 'a']);
  assert.equal(new Set(page.map(n => n.title)).size, 4);
});

test('stunts pay for a first jump and for a longer one', () => {
  assert.equal(stuntPay(5, 0), 0);
  assert.ok(stuntPay(30, 0) > 100);
  assert.equal(stuntPay(30, 30), 0);
  assert.ok(stuntPay(40, 30) > 0);
  assert.equal(new Set(RAMPS.map(r => r.id)).size, 8);
});

test('speed cameras forgive three km/h and no more', () => {
  assert.equal(CAMERAS.length, 11);
  assert.equal(speedingFine(50), 0);
  assert.equal(speedingFine(53.9), 0);
  assert.ok(speedingFine(56) > 0);
  assert.ok(speedingFine(120) > speedingFine(70));
  assert.equal(speedingFine(400), 400);
});

test('the Broerstraat is for walking', () => {
  assert.ok(onWalkStreet(11879.5, 10260.9));
  assert.equal(onWalkStreet(11700, 10260), null);
});

test('damaged storage gives a fresh start', () => {
  for (const text of [null, '{', '[]', '5', '{"news":5,"stunts":7,"pimp":3,"day":"x"}']) assert.deepEqual(readExtras(text), readExtras(null));
  const s = readExtras(JSON.stringify({ day: 4, station: 'meeuw', stunts: { lent: 30, onzin: 9 }, news: [{ kind: 'stunt', title: 'x', text: 'y', day: 2 }, { kind: '__proto__', title: 'x', text: 'y' }], pimp: { neon: NEONS[0][1], horn: HORNS[0].id } }));
  assert.equal(s.day, 4); assert.equal(s.station, 'meeuw'); assert.deepEqual(s.stunts, { lent: 30 }); assert.equal(s.news.length, 1); assert.equal(s.pimp.horn, 'jacob');
});
