import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

// people look towards +z with y up, so their right hand is at -x
const nodes = async () => {
  const b = await readFile(new URL('../assets/models/player.glb', import.meta.url));
  assert.equal(b.readUInt32LE(8), b.length);
  const list = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()).nodes;
  return Object.fromEntries(list.map(n => [n.name, n.translation || [0, 0, 0]]));
};
test('the player model has its right arm and leg on its own right side', async () => {
  const n = await nodes();
  assert.ok(n.Nose[2] > 0, 'looks towards +z');
  assert.ok(n.ArmR[0] < 0 && n.ArmL[0] > 0);
  assert.ok(n.LegR[0] < 0 && n.LegL[0] > 0);
});
test('the simple figures are built the same way round', async () => {
  const s = await readFile(new URL('../js/game.js', import.meta.url), 'utf8');
  assert.match(s, /userData\.arms = \[limb\(0\.13, 0\.6, shirt, 0\.31, 1\.46\), limb\(0\.13, 0\.6, shirt, -0\.31, 1\.46, skin\)\]/);
});
