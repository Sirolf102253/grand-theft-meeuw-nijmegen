import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { POOP_COOLDOWN, POOP_GRAVITY, POOP_TTL, createPoop, poopPosition, validPoop, validPoopImpact, validatePoopHit } from '../js/meeuwpoepData.js';

const player = () => ({ pos: { x: 1000, y: 80, z: 1000 }, heading: 0, pitch: 0, speed: 13 });
const shot = () => createPoop(player(), 'speler1', 'poep1', 1700000000000);

test('meeuwpoep starts in the flight direction and follows a gravity arc', () => {
  const poop = shot();
  assert.equal(poop.x, 1000);
  assert.equal(poop.y, 79.8);
  assert.equal(poop.z, 1001.1);
  assert.ok(poop.vz > 16);
  assert.equal(poop.vy, -2.2);
  assert.deepEqual(validPoop(poop), poop);
  const position = poopPosition(poop, 1);
  assert.ok(Math.abs(position.y - (poop.y + poop.vy - POOP_GRAVITY / 2)) < 1e-9);
  assert.ok(position.z > poop.z);
  const aimed = createPoop({ ...player(), pitch: -0.5 }, 'speler1', 'poep2', 1700000000000);
  assert.ok(aimed.vy < poop.vy);
  assert.ok(POOP_COOLDOWN > 0 && POOP_TTL > 0);
});

test('meeuwpoep rejects malformed data and impossible velocities', () => {
  assert.equal(validPoop(null), null);
  assert.equal(validPoop({ ...shot(), vx: 100 }), null);
  assert.equal(validPoop({ ...shot(), owner: '' }), null);
  assert.equal(validPoop({ ...shot(), x: '1000' }), null);
  assert.equal(validPoopImpact({ poop: shot(), t: POOP_TTL + 2, hit: poopPosition(shot(), 1) }), null);
});

test('a receiver accepts a plausible hit from a bird', () => {
  const poop = shot();
  const t = 0.5;
  const hit = poopPosition(poop, t);
  const attacker = { ...player().pos, m: 'bird', dead: false };
  const target = { x: hit.x, y: hit.y - 1, z: hit.z };
  const impact = validatePoopHit({ poop, t, hit }, attacker, target);
  assert.ok(impact);
  assert.equal(impact.poop.poopId, 'poep1');
  assert.deepEqual(impact.hit, hit);
});

test('a receiver rejects tampered trajectories, targets and attacker modes', () => {
  const poop = shot();
  const t = 0.5;
  const hit = poopPosition(poop, t);
  const attacker = { ...player().pos, m: 'bird', dead: false };
  const target = { x: hit.x, y: hit.y - 1, z: hit.z };
  assert.equal(validatePoopHit({ poop, t, hit: { ...hit, x: hit.x + 20 } }, attacker, target), null);
  assert.equal(validatePoopHit({ poop, t, hit }, attacker, { ...target, x: target.x + 10 }), null);
  assert.equal(validatePoopHit({ poop, t, hit }, { ...attacker, m: 'foot' }, target), null);
  assert.equal(validatePoopHit({ poop, t, hit }, { ...attacker, dead: true }, target), null);
});

test('meeuwpoep controls, feedback and network validation are wired into the game', () => {
  const main = fs.readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');
  const multiplayer = fs.readFileSync(new URL('../js/multiplayer.js', import.meta.url), 'utf8');
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(main.includes("mode === 'bird' ? '💩 Poep'"));
  assert.ok(main.includes('mp?.firePoop(veh)'));
  assert.ok(main.includes("$('poopSplat').classList.add('show')"));
  assert.ok(multiplayer.includes("type: 'poopHit'"));
  assert.ok(multiplayer.includes('validatePoopHit(d, attacker?.st, this.player()?.pos)'));
  assert.ok(multiplayer.includes("type: 'poopAck'"));
  assert.ok(html.includes('id="poopSplat"'));
});
