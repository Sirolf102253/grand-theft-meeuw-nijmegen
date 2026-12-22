import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { roomAtShop, PER_SHOP, PER_SPOT } from '../js/pedsData.js';

// scatter.js needs three; only its two pure functions are tested here
const src = (await readFile(new URL('../js/scatter.js', import.meta.url), 'utf8')).replace(/^import .*$/m, 'const THREE = {};');
const { levelFor, handOut, speckFactor, SPECK } = await import('data:text/javascript,' + encodeURIComponent(src));

test('every copy goes to the level of its distance, and out of sight it is not drawn', () => {
  assert.equal(levelFor(10 ** 2, [130, 380]), 0); assert.equal(levelFor(200 ** 2, [130, 380]), 1); assert.equal(levelFor(400 ** 2, [130, 380]), -1);
  const at = [0, 100, 200, 500], m = new Float32Array(at.length * 16); at.forEach((x, i) => { m[i * 16 + 12] = x; });
  assert.deepEqual(handOut(m, 4, 0, 0, 0, [130, 380], [[], []]), [[0, 1], [2]]);
  assert.deepEqual(handOut(m, 4, 500, 0, 0, [130, 380], [[9], [9]]), [[3], [2]], 'the lists start empty again');
  assert.deepEqual(handOut(m, 4, 0, 300, 0, [130, 380], [[], []]), [[], [0, 1, 2]], 'height counts');
});
test('parts are hidden once they are smaller than a few pixels', () => {
  const f = speckFactor(1000, 60), px = (r, d) => 2 * r / (2 * d * Math.tan(Math.PI / 6)) * 1000;
  assert.ok(Math.abs(px(1, f) - SPECK) < 1e-9);
  assert.ok(speckFactor(400, 60) < f, 'sooner on a small screen');
});
test('no crowds in front of shops', () => {
  const row = Array.from({ length: 6 }, (_, i) => [i * 6, 0, 0, 1]), standing = [];
  for (let k = 0; k < 200; k++) for (const s of row) if (roomAtShop(s, standing)) standing.push({ pos: { x: s[0], z: 2.7 } });
  for (const s of row) {
    assert.ok(standing.filter(p => Math.abs(p.pos.x - s[0]) < 4).length <= PER_SHOP);
    assert.ok(standing.filter(p => Math.abs(p.pos.x - s[0]) < 15).length <= PER_SPOT + 2);
  }
  assert.ok(roomAtShop([1000, 0, 0, 1], standing), 'a shop further on still gets people');
});
