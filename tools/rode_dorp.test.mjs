import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { itemsForShop } from '../js/shops.js';

const shops = JSON.parse(fs.readFileSync(new URL('../data/shops.json', import.meta.url), 'utf8'));
const names = ['De Rooie Pannen', 'Bosbrandje & Co', 'Esdoorn & Zo'];
const shopNamed = name => shops.find(shop => shop[7] === name);

test('Rode Dorp shops occur once and have finite facade data', () => {
  for (const name of names) {
    const matches = shops.filter(shop => shop[7] === name);
    assert.equal(matches.length, 1, name);
    const shop = matches[0];
    assert.equal(shop.length, 8);
    assert.ok(shop.slice(0, 6).every(Number.isFinite));
    assert.ok(Math.abs(Math.hypot(shop[2], shop[3]) - 1) < 0.001);
    assert.ok(itemsForShop(shop).length > 0);
  }
});

test('Rode Dorp shops have distinct local inventories', () => {
  const bakery = itemsForShop(shopNamed('De Rooie Pannen')).map(item => item.id);
  const variety = itemsForShop(shopNamed('Esdoorn & Zo')).map(item => item.id);
  assert.deepEqual(bakery, ['rooie_pannenbol', 'esdoorn_appeltaart', 'rode_dakpan']);
  assert.deepEqual(variety, ['buurtlimonade', 'esdoornblaadje', 'rode_dorp_puzzel']);
});

test('Bosbrandje & Co sells the portable campfire weapon', () => {
  const items = itemsForShop(shopNamed('Bosbrandje & Co'));
  const weapon = items.find(item => item.kind === 'weapon' && item.id === 'bosbrandje');
  assert.ok(weapon);
  assert.equal(weapon.name, 'Draagbaar bosbrandje');
  assert.equal(weapon.price, 60);
  assert.ok(items.some(item => item.id === 'backpack'));
  assert.ok(items.some(item => item.id === 'marshmallows'));
});

test('custom shops remain in the data generator', () => {
  const source = fs.readFileSync(new URL('./process.py', import.meta.url), 'utf8');
  for (const name of names) assert.ok(source.includes(`'${name}'`), name);
});
