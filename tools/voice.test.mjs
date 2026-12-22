import test from 'node:test';
import assert from 'node:assert/strict';
import { FULL, SILENT, CONNECT, DISCONNECT, MAX_PEERS, MAX_SDP, voiceVolume, voicePan, wanted, calls, storedMode, cleanMode, validSignal } from '../js/voiceData.js';

test('the closer, the louder', () => {
  assert.equal(voiceVolume(0), 1); assert.equal(voiceVolume(FULL), 1); assert.equal(voiceVolume(SILENT), 0); assert.equal(voiceVolume(500), 0); assert.equal(voiceVolume(NaN), 0);
  for (let d = FULL; d < SILENT; d++) assert.ok(voiceVolume(d + 1) < voiceVolume(d));
  assert.ok(CONNECT > SILENT && DISCONNECT > CONNECT);
});
test('left is left and right is right', () => {
  const me = { x: 0, y: 0, z: 0 };
  assert.ok(voicePan(me, 0, { x: -10, z: 0 }) > 0.6, 'looking towards +z, -x is on the right');
  assert.ok(voicePan(me, 0, { x: 10, z: 0 }) < -0.6);
  assert.ok(Math.abs(voicePan(me, 0, { x: 0, z: 10 })) < 1e-9);
  assert.ok(voicePan(me, Math.PI / 2, { x: 0, z: 10 }) > 0.6, 'looking towards +x, +z is on the right');
});
test('only nearby players with voice chat on, the nearest first', () => {
  const me = { id: 'a', x: 0, y: 0, z: 0 }, at = (id, x, voice = true) => ({ id, x, y: 0, z: 0, voice });
  assert.deepEqual(wanted(me, [at('b', 50), at('c', 10), at('d', 5, false), at('e', 70), at('a', 0)], new Set()), ['c', 'b']);
  assert.deepEqual(wanted(me, [at('e', 70)], new Set(['e'])), ['e'], 'a connection holds a little longer');
  assert.deepEqual(wanted(me, [at('e', 90)], new Set(['e'])), []);
  assert.equal(wanted(me, Array.from({ length: 20 }, (_, i) => at('p' + i, i)), new Set()).length, MAX_PEERS);
});
test('exactly one of two players calls', () => { assert.notEqual(calls('a', 'b'), calls('b', 'a')); });
test('an open microphone does not come back open after a reload', () => {
  assert.equal(storedMode('open'), 'druk'); assert.equal(storedMode('druk'), 'druk'); assert.equal(storedMode(null), 'uit'); assert.equal(cleanMode('x'), 'uit');
});
test('only proper messages meant for you', () => {
  const ok = { type: 'rtc', id: 'b', target: 'a', call: 'x1', kind: 'offer', sdp: 'v=0\r\n' };
  assert.ok(validSignal(ok, 'a')); assert.ok(validSignal({ ...ok, kind: 'end', sdp: undefined }, 'a'));
  for (const bad of [null, { ...ok, target: 'c' }, { ...ok, id: 'a' }, { ...ok, kind: 'x' }, { ...ok, sdp: 'hoi' }, { ...ok, sdp: 'v=0' + 'x'.repeat(MAX_SDP) }, { ...ok, call: '' }]) assert.ok(!validSignal(bad, 'a'));
});
