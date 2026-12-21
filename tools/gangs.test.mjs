import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { GANGS, SAFE_HOUSES, gangAt, clampReputation, reputationLabel } from '../js/gangData.js';
import { GAME_VERSION, CHANGELOG } from '../js/release.js';

test('three named gangs have finite territories and three unique members each', () => {
  assert.deepEqual(GANGS.map(gang => gang.id), ['rooie-dorp', 'wolfskuil', 'kakkers']);
  for (const gang of GANGS) {
    assert.ok(gang.name.length > 0);
    assert.ok([gang.x, gang.z, gang.entryX, gang.entryZ, gang.radius].every(Number.isFinite));
    assert.equal(gang.members.length, 3);
    assert.equal(new Set(gang.members.map(member => member.name)).size, 3);
    for (const member of gang.members) {
      assert.ok(member.name.length > 0);
      assert.equal(member.offset.length, 2);
      assert.ok(member.offset.every(Number.isFinite));
    }
    assert.equal(gangAt(gang.x, gang.z)?.id, gang.id);
  }
  assert.equal(gangAt(-1000, -1000), null);
});

test('the requested Jeffrey, Jerry and Rickey names are present', () => {
  const names = GANGS.flatMap(gang => gang.members.map(member => member.name));
  for (const name of ['Jeffrey', 'Jerry', 'Rickey']) assert.ok(names.includes(name), name);
});

test('safe houses include the requested address and label Jelmer as fictional', () => {
  assert.deepEqual(SAFE_HOUSES.map(house => house.id), ['jelmer', 'lijsterbesstraat-111']);
  const jelmer = SAFE_HOUSES.find(house => house.id === 'jelmer');
  const lijsterbes = SAFE_HOUSES.find(house => house.id === 'lijsterbesstraat-111');
  assert.equal(jelmer.fictional, true);
  assert.equal(lijsterbes.address, 'Lijsterbesstraat 111, Nijmegen');
  assert.ok(Math.abs(lijsterbes.x - 13912.74) < 0.001);
  assert.ok(Math.abs(lijsterbes.z - 11871.52) < 0.001);
  for (const house of SAFE_HOUSES) assert.ok([house.x, house.z, house.radius].every(Number.isFinite));
});

test('reputation is clamped and has clear labels', () => {
  assert.equal(clampReputation(500), 100);
  assert.equal(clampReputation(-500), -100);
  assert.equal(clampReputation(NaN), 0);
  assert.equal(reputationLabel(25), 'bevriend');
  assert.equal(reputationLabel(-25), 'vijandig');
  assert.equal(reputationLabel(0), 'neutraal');
});

test('release version and changelog describe the current feature release', () => {
  assert.match(GAME_VERSION, /^\d+\.\d+\.\d+$/);
  assert.equal(CHANGELOG[0].version, GAME_VERSION);
  assert.ok(CHANGELOG[0].changes.some(change => change.includes('Rooie Dorp')));
  assert.ok(CHANGELOG[0].changes.some(change => change.includes('Lijsterbesstraat 111')));
  assert.ok(CHANGELOG[0].changes.some(change => change.includes('RU-studiepui')));
  assert.ok(CHANGELOG[0].changes.some(change => change.includes('gymnasium-easter-eggs')));
  assert.ok(CHANGELOG[0].changes.some(change => change.includes('versienummer')));
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes(`Versie ${GAME_VERSION}`));
  assert.ok(html.includes('id="changelog"'));
  assert.ok(fs.existsSync(new URL('../CHANGELOG.md', import.meta.url)));
});
