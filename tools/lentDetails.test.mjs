import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { areaContains, pitchedPanelCorners, LENT_DETAIL } from '../js/lentDetails.js';
import { GAME_VERSION, CHANGELOG } from '../js/release.js';

const meta = JSON.parse(fs.readFileSync(new URL('../data/meta.json', import.meta.url), 'utf8'));
const lent = meta.areas.find(area => area.n === 'Lent');

test('the Lent polygon includes Lent buildings and excludes other town centres', () => {
  for (const [x, z] of [[11768, 8050], [11839.782, 7633.798], [12028, 7933]]) assert.equal(areaContains(lent, x, z), true, `${x},${z}`);
  for (const [x, z] of [[11800, 10150], [10504, 2310], [9086, 6457]]) assert.equal(areaContains(lent, x, z), false, `${x},${z}`);
  assert.equal(areaContains(null, 11768, 8050), false);
  assert.equal(areaContains(lent, NaN, 8050), false);
});

test('Lent detail chances increase the existing roof detail rates', () => {
  assert.ok(LENT_DETAIL.dormerChance > 0.45);
  assert.ok(LENT_DETAIL.chimneyChance > 0.5);
  assert.ok(LENT_DETAIL.solarChance > 0.4);
  for (const value of Object.values(LENT_DETAIL)) assert.ok(value > 0 && value <= 1);
});

test('pitched solar panel corners stay finite and on the roof slope', () => {
  const corners = pitchedPanelCorners({ cx: 100, cz: 200, rx: 1, rz: 0, nx: 0, nz: 1, el: 4, rise: 2, ridge: 10, along: 1, t: 0.5, dt: 0.1 });
  assert.equal(corners.length, 4);
  for (const corner of corners) {
    assert.ok(corner.every(Number.isFinite));
    assert.ok(corner[1] >= 8.12 && corner[1] <= 10.12);
  }
  assert.ok(Math.abs(corners[0][1] - 9.32) < 1e-9);
  assert.ok(Math.abs(corners[2][1] - 8.92) < 1e-9);
  assert.ok(Math.abs(corners[1][0] - corners[0][0] - 1.6) < 1e-9);
  assert.equal(corners[0][2], corners[1][2]);
  assert.equal(corners[2][2], corners[3][2]);
});

test('the world generator wires the Lent zone and all detail types', () => {
  const world = fs.readFileSync(new URL('../js/world.js', import.meta.url), 'utf8');
  for (const text of [
    "meta.areas?.find(area => area.n === 'Lent')",
    'areaContains(this.lentArea, bcx, bcz)',
    'LENT_DETAIL.dormerChance',
    'LENT_DETAIL.chimneyChance',
    'LENT_DETAIL.solarChance',
    'LENT_DETAIL.pitchedSolarChance',
    'pitchedPanelCorners({ cx: Cx',
    'quadUp(...corners)',
  ]) assert.ok(world.includes(text), text);
});

test('the release documents the Lent detail update', () => {
  assert.equal(GAME_VERSION, '1.11.2');
  const entry = CHANGELOG.find(candidate => candidate.version === GAME_VERSION);
  assert.ok(entry);
  for (const text of ['dakkapellen', 'schoorstenen', 'zonnepanelen', 'Lent-polygon']) {
    assert.ok(entry.changes.some(change => change.includes(text)), text);
  }
});
