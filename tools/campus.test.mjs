import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { CAMPUS_STORAGE_KEY, RU_STUDY, STUDY_ITEMS, GYM_LAYOUT, GYM_EGGS } from '../js/campusData.js';
import { itemsForShop, SHOP_GROUPS } from '../js/shops.js';

test('RU study shop exposes three distinct persistent skill upgrades', () => {
  assert.equal(RU_STUDY.shop[7], RU_STUDY.name);
  assert.equal(SHOP_GROUPS.study, 'Studie & skills');
  assert.deepEqual(STUDY_ITEMS.map(item => item.id), ['ru_conditie', 'ru_focus', 'ru_meeuw']);
  assert.equal(new Set(STUDY_ITEMS.map(item => item.id)).size, STUDY_ITEMS.length);
  for (const item of STUDY_ITEMS) {
    assert.equal(item.kind, 'upgrade');
    assert.equal(item.group, 'study');
    assert.ok(Number.isFinite(item.price) && item.price > 0);
    assert.ok(item.description.length > 40);
  }
  assert.deepEqual(itemsForShop(RU_STUDY.shop).map(item => item.id), STUDY_ITEMS.map(item => item.id));
});

test('gym layout and all three easter eggs have finite, distinct positions', () => {
  for (const value of [GYM_LAYOUT.ax, GYM_LAYOUT.az, GYM_LAYOUT.len, GYM_LAYOUT.tx, GYM_LAYOUT.tz, GYM_LAYOUT.nx, GYM_LAYOUT.nz, GYM_LAYOUT.mx, GYM_LAYOUT.mz]) assert.ok(Number.isFinite(value));
  assert.equal(GYM_EGGS.length, 3);
  assert.equal(new Set(GYM_EGGS.map(egg => egg.id)).size, 3);
  assert.equal(new Set(GYM_EGGS.map(egg => `${egg.x.toFixed(2)},${egg.z.toFixed(2)}`)).size, 3);
  for (const egg of GYM_EGGS) {
    assert.ok(Number.isFinite(egg.x) && Number.isFinite(egg.z));
    assert.ok(egg.radius > 0);
    assert.ok(egg.reward > 0);
    assert.ok(egg.collectible.startsWith('gym_'));
    assert.ok(egg.hint.length > 10 && egg.text.length > 40);
  }
  assert.deepEqual(GYM_EGGS.map(egg => [egg.x, egg.z]), [GYM_LAYOUT.entrance, GYM_LAYOUT.bikeStart, GYM_LAYOUT.bikeEnd].map(point => [point.x, point.z]));
});

test('campus storage and landmark layout are wired into the game', () => {
  assert.equal(CAMPUS_STORAGE_KEY, 'nijmegen3d.campus');
  const landmarks = fs.readFileSync(new URL('../js/landmarks.js', import.meta.url), 'utf8');
  const main = fs.readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');
  assert.ok(landmarks.includes("import { GYM_LAYOUT } from './campusData.js'"));
  assert.ok(main.includes('new CampusSystem'));
  assert.ok(main.includes('campus?.resetProgress()'));
  assert.ok(main.includes("ownedUpgrades.has('ru_conditie')"));
  assert.ok(main.includes("ownedUpgrades.has('ru_focus')"));
  assert.ok(main.includes("ownedUpgrades.has('ru_meeuw')"));
});
