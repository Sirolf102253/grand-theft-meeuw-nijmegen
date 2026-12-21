import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { GAME_VERSION, CHANGELOG } from '../js/release.js';

const source = fs.readFileSync(new URL('../js/weapons.js', import.meta.url), 'utf8');

test('Schaamhaarjoint is a unique melee pickup near the Kruittoren', () => {
  assert.match(source, /schaamhaarjoint: \{ name: 'Schaamhaarjoint', icon: '💨', reach: 2\.15, power: 0\.8, heat: 0\.2, cooldown: 0\.7, from: 'het Kronenburgerpark bij de Kruittoren' \}/);
  const order = source.match(/const ORDER = (\[[^\n]+\]);/)?.[1] || '';
  assert.ok(order.includes("'schaamhaarjoint'"));
  const loot = source.match(/export const LOOT_WEAPONS = (\[[^\n]+\]);/)?.[1] || '';
  assert.ok(!loot.includes("'schaamhaarjoint'"));
  const spot = source.match(/\['schaamhaarjoint', (\d+), (\d+)\]/);
  assert.ok(spot);
  const x = Number(spot[1]), z = Number(spot[2]);
  assert.equal(x, 11380);
  assert.equal(z, 10170);
  assert.ok(Math.hypot(x - 11412.5, z - 10130.3) > 6.3);
  assert.ok(Math.hypot(x - 11432, z - 10152) > 20);
  assert.ok(Math.hypot(x - 11425, z - 10170) > 20);
});

test('Schaamhaarjoint has its own model, grip and slapstick hit text', () => {
  const model = source.split("} else if (id === 'schaamhaarjoint') {")[1]?.split("} else if (id === 'boksbeugel') {")[0];
  assert.ok(model);
  assert.equal((model.match(/CylinderGeometry/g) || []).length, 3);
  assert.match(model, /0xf1e6c8/);
  assert.match(model, /0xc89b5a/);
  assert.match(model, /0x557a46/);
  assert.match(model, /transparent: true/);
  assert.match(model, /g\.userData\.smoke = smoke/);
  assert.match(source, /const FORWARD_GRIP = new Set\(\[[^\]]*'schaamhaarjoint'[^\]]*\]\)/);
  assert.match(source, /wrap\.userData\.smoke = mesh\.userData\.smoke/);
  assert.match(source, /this\.cur === 'schaamhaarjoint' \? pick\(\['Hatsjie!/);
});

test('Schaamhaarjoint turns hit peds green and makes them flee without knocking them down', () => {
  const effect = source.split("if (this.cur === 'schaamhaarjoint' && p.state !== 'down') {")[1]?.split('} else this.knock')[0];
  assert.ok(effect);
  assert.match(effect, /p\.state = 'flee'; p\.t = JOINT_EFFECT_TIME; p\.chase = false/);
  assert.match(effect, /setPersonGreen\(p\.mesh, true\); this\.greened\.set\(p, JOINT_EFFECT_TIME\)/);
  assert.ok(!effect.includes('this.knock('));
  assert.match(source, /clone\.vertexColors = false/);
  assert.match(source, /clone\.color\.set\(JOINT_GREEN\)/);
  assert.match(source, /o\.material = o\.userData\.jointOriginalMaterial/);
  assert.match(source, /for \(const \[p, remaining\] of this\.greened\)/);
});

test('releases 1.4.0 and 1.7.1 are preserved in the changelog', () => {
  assert.equal(CHANGELOG[0].version, GAME_VERSION);
  const green = CHANGELOG.find(entry => entry.version === '1.7.1');
  assert.ok(green?.title.includes('Groene rook'));
  assert.ok(green.changes.some(change => change.includes('felgroen') && change.includes('rent weg')));
  assert.ok(CHANGELOG.some(entry => entry.version === '1.7.0'));
  assert.ok(CHANGELOG.some(entry => entry.version === '1.6.0'));
  const release = CHANGELOG.find(entry => entry.version === '1.4.0');
  assert.ok(release);
  assert.ok(release.title.includes('Schaamhaarjoint'));
  assert.ok(release.changes.some(change => change.includes('Kruittoren')));
  assert.ok(release.changes.some(change => change.includes('niet uit lootkisten')));
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes(`Versie ${GAME_VERSION}`));
  assert.ok(html.includes('zeldzame Schaamhaarjoint in het Kronenburgerpark'));
  const markdown = fs.readFileSync(new URL('../CHANGELOG.md', import.meta.url), 'utf8');
  assert.ok(markdown.includes('## 1.4.0'));
  assert.ok(markdown.includes('Schaamhaarjoint'));
  const worker = fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  assert.match(worker, /const CACHE = 'gtm-shell-v\d+'/);
});
