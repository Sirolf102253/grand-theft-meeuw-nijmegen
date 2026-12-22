import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DISCOVERY_RADIUS, placeId, readTravelUnlocks, availableTravelPlaces, discoverTravelPlace } from '../js/travelData.js';
import { SAFE_HOUSES } from '../js/gangData.js';

const SAFE_PLACES = SAFE_HOUSES.map(house => [`Safe house: ${house.name}`, house.x, house.z, 'foot', 'safehouse']);
const PLACES = [
  ['Valkhof', 12290, 10075],
  ['Café Jos', 12843, 11380, 'foot'],
  ['Bende: Lentse Brugwachters', 11768, 8050, 'foot'],
  ...SAFE_PLACES,
];
const safeNames = SAFE_PLACES.map(place => place[0]);
const names = (places) => places.map(place => place[0]);

test('place ids are stable, readable and unique', () => {
  assert.equal(placeId('Café Jos'), 'cafe-jos');
  assert.equal(placeId('RU — Studie & skills'), 'ru-studie-skills');
  assert.equal(new Set(PLACES.map(place => placeId(place[0]))).size, PLACES.length);
});

test('a new game starts with only safe houses as travel and start places', () => {
  const unlocked = readTravelUnlocks(null, PLACES, false);
  assert.equal(safeNames.length, 5);
  assert.deepEqual(names(availableTravelPlaces(PLACES, unlocked)), safeNames);
});

test('an existing game keeps its places during the one-time migration', () => {
  const unlocked = readTravelUnlocks(null, PLACES, true);
  assert.equal(unlocked.size, PLACES.length);
  assert.equal(availableTravelPlaces(PLACES, unlocked).length, PLACES.length);
});

test('saved unlocks are filtered and damaged storage falls back to safe houses', () => {
  const saved = readTravelUnlocks(JSON.stringify(['valkhof', 'bestaat-niet', 42]), PLACES, false);
  assert.deepEqual(names(availableTravelPlaces(PLACES, saved)), ['Valkhof', ...safeNames]);
  for (const text of ['', '{', 'null', '[]', '"verkeerd"']) {
    const unlocked = readTravelUnlocks(text, PLACES, true);
    assert.deepEqual(names(availableTravelPlaces(PLACES, unlocked)), safeNames);
  }
});

test('only the nearest undiscovered place inside the radius unlocks', () => {
  const places = [['Ver', 150, 0], ['Dichtbij', 80, 0], ['Safe', 0, 0, 'foot', 'safehouse']];
  const unlocked = readTravelUnlocks(null, places, false);
  assert.ok(DISCOVERY_RADIUS > 0);
  assert.equal(discoverTravelPlace(places, unlocked, 0, 0)?.[0], 'Dichtbij');
  unlocked.add(placeId('Dichtbij'));
  assert.equal(discoverTravelPlace(places, unlocked, 0, 0)?.[0], 'Ver');
  unlocked.add(placeId('Ver'));
  assert.equal(discoverTravelPlace(places, unlocked, 0, 0), null);
  assert.equal(discoverTravelPlace(places, new Set(), 1000, 1000), null);
  assert.equal(discoverTravelPlace(places, new Set(), NaN, 0), null);
});

test('the game menus and map use the travel progression', () => {
  const main = fs.readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(main.includes("h.x, h.z, 'foot', 'safehouse'"));
  assert.ok(main.includes('const picks = $(\'picks\'), startPlaces = availablePlaces();'));
  assert.ok(main.includes('function buildGotoMenu()'));
  assert.ok(main.includes('if (!playing) return;'));
  assert.ok(!main.includes('for (const [n, x, z, m] of PLACES)'));
  assert.ok(!main.includes("$('map').classList.remove('show');\n    teleport(x, z);"));
  assert.ok(html.includes('id="gotoHint"'));
  assert.ok(html.includes('Reis via Ga naar naar een ontgrendelde plek.'));
});
