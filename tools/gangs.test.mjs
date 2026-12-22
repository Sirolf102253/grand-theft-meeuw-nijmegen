import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { GANGS, SAFE_HOUSES, gangAt, clampReputation, reputationLabel } from '../js/gangData.js';
import { GAME_VERSION, CHANGELOG } from '../js/release.js';

test('twelve named gangs have finite territories and three unique members each', () => {
  assert.deepEqual(GANGS.map(gang => gang.id), ['rooie-dorp', 'wolfskuil', 'kakkers', 'dukenburg', 'lindenberg', 'goffert', 'lent', 'oosterhout', 'elst', 'beuningen', 'wijchen', 'ooijpolder']);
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

test('extra gangs cover Dukenburg, Lindenberg and Goffert with distinct identities', () => {
  const expected = new Map([
    ['dukenburg', ['Dukenburgse Duivers', ['Sem', 'Moos', 'Yori']]],
    ['lindenberg', ['Lindenbergse Lintjes', ['Lotte', 'Bram', 'Noor']]],
    ['goffert', ['Goffertse Grijpers', ['Ties', 'Fien', 'Mo']]],
  ]);
  for (const [id, [name, members]] of expected) {
    const gang = GANGS.find(candidate => candidate.id === id);
    assert.ok(gang, id);
    assert.equal(gang.name, name);
    assert.deepEqual(gang.members.map(member => member.name), members);
    assert.ok(gang.motto.length > 10);
    assert.ok(gang.lines.length >= 3);
    assert.ok(gang.lines.every(line => line.length > 20));
  }
  assert.equal(new Set(GANGS.map(gang => gang.short)).size, GANGS.length);
  assert.equal(new Set(GANGS.flatMap(gang => gang.members.map(member => member.name))).size, GANGS.length * 3);
  for (let i = 0; i < GANGS.length; i++) for (let j = i + 1; j < GANGS.length; j++) {
    const a = GANGS[i], b = GANGS[j];
    assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > a.radius + b.radius, `${a.id} overlapt ${b.id}`);
  }
});

test('six village gangs have distinct identities and home coordinates', () => {
  const expected = new Map([
    ['lent', ['Lentse Brugwachters', 11768, 8050]],
    ['oosterhout', ['Oosterhoutse Knooppunters', 9086, 6457]],
    ['elst', ['Elsterse Appelaars', 10504, 2310]],
    ['beuningen', ['Beuningse Baksteencowboys', 5082, 9028]],
    ['wijchen', ['Wijchense Kasteelgeesten', 2609, 14624]],
    ['ooijpolder', ['Persingse Polderpiraten', 15689, 10760]],
  ]);
  for (const [id, [name, x, z]] of expected) {
    const gang = GANGS.find(candidate => candidate.id === id);
    assert.ok(gang, id);
    assert.equal(gang.name, name);
    assert.equal(gang.x, x);
    assert.equal(gang.z, z);
    assert.ok(gang.motto.length > 10);
    assert.ok(gang.lines.length >= 3);
  }
});

test('the requested Jeffrey, Jerry and Rickey names are present', () => {
  const names = GANGS.flatMap(gang => gang.members.map(member => member.name));
  for (const name of ['Jeffrey', 'Jerry', 'Rickey']) assert.ok(names.includes(name), name);
});

test('safe houses use real addresses and validated street entrances', () => {
  assert.deepEqual(SAFE_HOUSES.map(house => house.id), ['jelmer', 'lijsterbesstraat-111', 'berg-en-dalseweg-196', 'platolaan-494', 'henriette-roland-holstlaan-50']);
  const expected = new Map([
    ['jelmer', ['Frankrijkstraat 1, 6663MB Lent', 11839.782, 7633.798, 11834.008, 7603.005]],
    ['lijsterbesstraat-111', ['Lijsterbesstraat 111, Nijmegen', 13912.61, 11858.68, 13912.74, 11871.52]],
    ['berg-en-dalseweg-196', ['Berg en Dalseweg 196, 6522CD Nijmegen', 13254.314, 11268.245, 13274.4, 11255]],
    ['platolaan-494', ['Platolaan 494, 6525KG Nijmegen', 12178.875, 13028.014, 12180.568, 13013.794]],
    ['henriette-roland-holstlaan-50', ['Henriëtte Roland Holstlaan 50, 6662LC Elst', 10627.395, 2801.787, 10621.31, 2815.718]],
  ]);
  for (const [id, [address, houseX, houseZ, x, z]] of expected) {
    const house = SAFE_HOUSES.find(candidate => candidate.id === id);
    assert.ok(house, id);
    assert.equal(house.address, address);
    for (const [key, value] of Object.entries({ houseX, houseZ, x, z })) assert.ok(Math.abs(house[key] - value) < 0.001, `${id} ${key}`);
    assert.ok([house.x, house.z, house.radius].every(Number.isFinite));
  }
  assert.equal(SAFE_HOUSES.find(house => house.id === 'jelmer').fictional, undefined);
});

test('reputation is clamped and has clear labels', () => {
  assert.equal(clampReputation(500), 100);
  assert.equal(clampReputation(-500), -100);
  assert.equal(clampReputation(NaN), 0);
  assert.equal(reputationLabel(25), 'bevriend');
  assert.equal(reputationLabel(-25), 'vijandig');
  assert.equal(reputationLabel(0), 'neutraal');
});

test('release version and changelog describe current and previous feature releases', () => {
  assert.match(GAME_VERSION, /^\d+\.\d+\.\d+$/);
  assert.equal(CHANGELOG[0].version, GAME_VERSION);
  assert.ok(CHANGELOG[0].title.length > 0);
  assert.ok(CHANGELOG[0].changes.length > 0);
  const addressRelease = CHANGELOG.find(entry => entry.version === '1.12.0');
  assert.ok(addressRelease);
  for (const text of ['Frankrijkstraat 1', 'Berg en Dalseweg 196', 'Platolaan 494', 'Henriëtte Roland Holstlaan 50']) {
    assert.ok(addressRelease.changes.some(change => change.includes(text)), text);
  }
  const gangRelease = CHANGELOG.find(entry => entry.version === '1.3.0');
  assert.ok(gangRelease?.title.toLowerCase().includes('bendes'));
  for (const text of ['Dukenburg', 'Lindenberg', 'Goffert']) assert.ok(gangRelease.changes.some(change => change.includes(text)), text);
  const meeuwpoepRelease = CHANGELOG.find(entry => entry.version === '1.2.0');
  assert.ok(meeuwpoepRelease?.title.includes('Meeuwpoep'));
  const previous = CHANGELOG.find(entry => entry.version === '1.1.0');
  assert.ok(previous);
  for (const text of ['Rooie Dorp', 'Lijsterbesstraat 111', 'RU-studiepui', 'gymnasium-easter-eggs', 'versienummer']) {
    assert.ok(previous.changes.some(change => change.includes(text)), text);
  }
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes(`Versie ${GAME_VERSION}`));
  assert.ok(html.includes('id="changelog"'));
  assert.ok(fs.existsSync(new URL('../CHANGELOG.md', import.meta.url)));
});
