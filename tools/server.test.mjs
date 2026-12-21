import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanCode, cleanRoom, cleanPlayerId, validDrop, claimAllowed, readPosition, readSave, saveKey, MAX_SAVE } from '../server/logic.js';
import { packSave } from '../js/transfer.js';
import { newRecoveryCode, cleanRecoveryCode, roomUrl } from '../js/online.js';

const store = (o = {}) => { const m = new Map(Object.entries(o)); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };

test('recovery codes are twelve easy letters, the same for game and server', () => {
  for (let i = 0; i < 200; i++) {
    const c = newRecoveryCode();
    assert.match(c, /^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
    assert.equal(cleanCode(c), c.replace(/-/g, '')); assert.equal(cleanRecoveryCode(c), c.replace(/-/g, ''));
  }
  assert.equal(cleanCode(' abcd efgh jkmn '), 'ABCDEFGHJKMN');
  for (const bad of ['', 'ABCD-EFGH', 'ABCD-EFGH-JKL0', 'ABCD-EFGH-JKLMN', null]) { assert.equal(cleanCode(bad), ''); assert.equal(cleanRecoveryCode(bad), ''); }
});

test('only the lobby and rooms with a code exist', () => {
  assert.equal(cleanRoom('lobby'), 'lobby'); assert.equal(cleanRoom('kamer-vrienden_1.a'), 'kamer-vrienden_1.a');
  for (const bad of ['', 'Lobby', 'kamer-', 'kamer-ABC', 'kamer-' + 'a'.repeat(25), '../archief', 'kamer-a/b']) assert.equal(cleanRoom(bad), null, bad);
  assert.equal(cleanPlayerId('ab12cd34'), 'ab12cd34'); assert.equal(cleanPlayerId('srv-1'), null); assert.equal(cleanPlayerId(''), null); assert.equal(cleanPlayerId(5), null);
  assert.equal(roomUrl('https://gtm.example.workers.dev', 'kamer-abc'), 'wss://gtm.example.workers.dev/kamer/kamer-abc');
});

test('a drop belongs to whoever sent it and lies where it fell', () => {
  const drop = { dropId: 'ab12-drop-lx1-1', owner: 'ab12', amount: 250.555, x: 100, y: 10, z: 200, createdAt: 1766300000000 };
  assert.deepEqual(validDrop(drop, 'ab12'), { ...drop, amount: 250.56 });
  assert.equal(validDrop(drop, 'cd34'), null, 'nobody drops money for someone else');
  for (const bad of [{ amount: 0 }, { amount: -5 }, { amount: 2e9 }, { x: 1e6 }, { dropId: 'X Y' }, { dropId: 'a'.repeat(81) }, { createdAt: 'nu' }]) assert.equal(validDrop({ ...drop, ...bad }, 'ab12'), null, JSON.stringify(bad));
  const d = validDrop(drop, 'ab12'), near = { x: 102, y: 10, z: 201, dead: false };
  assert.equal(claimAllowed(d, near, { x: 101, y: 10, z: 200 }), true);
  assert.equal(claimAllowed(d, { ...near, dead: true }, { x: 101, y: 10, z: 200 }), false, 'the dead pick nothing up');
  assert.equal(claimAllowed(d, { x: 160, y: 10, z: 200 }, { x: 101, y: 10, z: 200 }), false, 'the server knows you are far away');
  assert.equal(claimAllowed(d, near, { x: 101, y: 30, z: 200 }), false);
  assert.equal(claimAllowed(d, undefined, { x: 101, y: 10, z: 200 }), false, 'not heard from yet');
  assert.deepEqual(readPosition({ x: 1, y: 2, z: 3, dead: true }), { x: 1, y: 2, z: 3, dead: true });
  assert.equal(readPosition({ x: 1, y: 'hoog', z: 3 }), null);
});

test('the ranking reads money, name and colour from a real save', async () => {
  const save = await packSave(store({ 'nijmegen3d.money': '4321.5', 'nijmegen3d.mp': '{"name":"Zoë\\u202e ✚","color":"#2fb35a"}', 'nijmegen3d.wapens': '["gladius"]' }));
  assert.deepEqual(await readSave(save), { money: 4321.5, name: 'Zoë ✚', color: '#2fb35a' });
  assert.deepEqual(await readSave(await packSave(store({ 'nijmegen3d.money': '-3', 'nijmegen3d.mp': '{"color":"red"}' }))), { money: 0, name: 'Meeuw', color: '#cccccc' });
  for (const bad of ['', 'hallo', 'GTM1.', 'GTM1.zzzz', ' ' + save, save.slice(0, -10), 'GTM1.' + 'A'.repeat(MAX_SAVE)]) assert.equal(await readSave(bad), null, bad.slice(0, 12));
});

test('saves are kept under a hash of the code', async () => {
  const a = await saveKey('ABCDEFGHJKMN');
  assert.match(a, /^[0-9a-f]{64}$/); assert.equal(a, await saveKey('ABCDEFGHJKMN')); assert.notEqual(a, await saveKey('ABCDEFGHJKMP'));
  assert.equal(a.includes('ABCD'), false);
});
