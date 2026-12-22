import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { TIERS, tier, areaKey, priceFactor, localPrice, priceNote, heatFactor, tipFactor, describe, STREET, STREET_POOR, STREET_RICH, streetPick, spotRandom } from '../js/welvaartData.js';

const read = async (f) => JSON.parse(await readFile(new URL('../data/' + f, import.meta.url), 'utf8'));

test('the CBS file matches the buurten on the map', async () => {
  const { buurten, bron, nederland } = await read('welvaart.json'), meta = await read('meta.json');
  const keys = new Set(meta.areas.map(areaKey));
  assert.ok(JSON.stringify(bron).includes('CBS'));
  assert.ok(nederland.woz > 0 && nederland.ink > 0);
  for (const [k, d] of Object.entries(buurten)) {
    assert.ok(keys.has(k), k);
    if (d.s !== undefined && d.s !== null) assert.ok(d.s >= 0 && d.s <= 1, k);
  }
  const scored = [...keys].filter(k => tier(buurten[k]?.s));
  assert.ok(scored.length > keys.size * 0.85);
  assert.ok(buurten['Nijmegen|Hunnerberg'].s > buurten['Nijmegen|Stadscentrum'].s);
  assert.ok(buurten['Nijmegen|Stadscentrum'].s > buurten['Nijmegen|Meijhorst'].s);
});
test('every score has a step, a missing one has none', () => {
  assert.equal(tier(0), TIERS[0]); assert.equal(tier(1), TIERS.at(-1)); assert.equal(tier(0.5).id, 'gewoon');
  for (const s of [null, undefined, NaN, '0.5']) assert.equal(tier(s), null);
});
test('prices, police and tips rise with the buurt and are normal without figures', () => {
  assert.equal(priceFactor(0), 0.8); assert.equal(priceFactor(1), 1.3);
  assert.equal(localPrice(100, 0), 80); assert.equal(localPrice(100, 1), 130); assert.equal(localPrice(1, 0), 1);
  for (const f of [priceFactor, heatFactor, tipFactor]) {
    assert.equal(f(null), 1); assert.equal(f(undefined), 1);
    for (let s = 0; s < 1; s += 0.05) assert.ok(f(s + 0.05) >= f(s));
  }
  assert.match(priceNote(0), /20% goedkoper/); assert.match(priceNote(1), /30% duurder/); assert.equal(priceNote(null), 'gewone prijzen');
});
test('describe leaves out what is not known', () => {
  assert.equal(describe(null), ''); assert.equal(describe({ woz: 250000 }), 'gem. WOZ € 250.000');
});
test('rubbish lies in poorer streets, hedges stand in richer ones, average streets stay as they are', () => {
  const at = (s) => { const seen = new Set(); for (let i = 0; i < 40; i++) for (let j = 0; j < 40; j++) seen.add(streetPick(s, i / 40, j / 40)); seen.delete(-1); return [...seen].sort(); };
  assert.deepEqual(at(0.05), [...new Set(STREET_POOR)].sort()); assert.deepEqual(at(0.95), [...new Set(STREET_RICH)].sort());
  assert.deepEqual(at(0.5), []); assert.deepEqual(at(null), []);
  assert.ok([...STREET_POOR, ...STREET_RICH].every(i => STREET[i]));
  assert.equal(spotRandom(10, 20, 1), spotRandom(10, 20, 1)); assert.ok(spotRandom(-3, 9) >= 0 && spotRandom(-3, 9) < 1);
});
