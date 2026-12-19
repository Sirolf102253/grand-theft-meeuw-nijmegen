import test from 'node:test';
import assert from 'node:assert/strict';
import { generateBridgeConnections } from './connect_bridges.mjs';

const terrain = { heightAt: () => 0 };
const road = (id, kind, bridge, pts, tile = [0, 0]) => ({ id, kind, bridge, name: 0, pts, tile, width: 4 });
const generate = roads => generateBridgeConnections(roads, terrain);

test('connects an unnamed bridge to a road across a tile boundary at one shared endpoint', () => {
  const result = generate([
    road(0, 0, true, [[990, 8, 500], [1000, 8, 500]], [0, 0]),
    road(1, 0, false, [[1004, 5, 500], [1020, 5, 500]], [1, 0]),
  ]);
  assert.equal(result.report.direct, 1);
  assert.equal(result.anchors.length, 1);
  assert.deepEqual(result.anchors[0], [1002, 5, 500, 0, 1000, 500, 1004, 500]);
});

test('rejects endpoints that continue in the same direction', () => {
  const result = generate([
    road(0, 0, true, [[0, 8, 0], [10, 8, 0]]),
    road(1, 0, false, [[14, 5, 0], [-100, 5, 0]]),
  ]);
  assert.equal(result.anchors.length, 0);
});

test('does not connect roads from different transport groups', () => {
  const result = generate([
    road(0, 0, true, [[0, 8, 0], [10, 8, 0]]),
    road(1, 4, false, [[14, 5, 0], [30, 5, 0]]),
  ]);
  assert.equal(result.anchors.length, 0);
});

test('does not propagate a connection between the two ends of one bridge', () => {
  const result = generate([road(0, 7, true, [[0, 8, 0], [10, 8, 0]])]);
  assert.equal(result.anchors.length, 0);
});

test('consolidates bridge anchors that share an ordinary road endpoint', () => {
  const result = generate([
    road(0, 0, true, [[-50, 8, 0], [10, 8, 0]]),
    road(1, 0, true, [[-30, 9, 0], [18, 9, 0]]),
    road(2, 0, false, [[14, 5, 0], [60, 5, 0]]),
  ]);
  assert.ok(result.anchors.length >= 2);
  const shared = result.anchors.filter(a => a[6] === 14 && a[7] === 0);
  assert.equal(shared.length, 2);
  assert.deepEqual(shared[0].slice(0, 3), shared[1].slice(0, 3));
});
