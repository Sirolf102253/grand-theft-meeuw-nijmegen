import test from 'node:test';
import assert from 'node:assert/strict';
import { packSave, unpackSave, applySave, readPlace, readSave, describeSave, newCode, cleanCode, isSave, SAVE_KEYS, PLACE_KEY } from '../js/transfer.js';
import { ONLINE_KEY } from '../js/online.js';

const store = (o = {}) => { const m = new Map(Object.entries(o)); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), keys: () => [...m.keys()].sort() }; };
const phone = () => store({ nijmegen3d: '{"clock":21.5,"quality":0.6,"sound":false,"skin":"nec"}', 'nijmegen3d.intro': 'seen', 'nijmegen3d.money': '1234', 'nijmegen3d.wapens': '["gladius","discodel"]', 'nijmegen3d.quests': '["huulbessem"]', 'nijmegen3d.safehouse': 'jelmer', 'nijmegen3d.reizen': '["safe-house-jelmers-huis","valkhof"]', 'nijmegen3d.mp': '{"name":"Zoë ✚"}', ander: 'blijft hier' });

test('a game moves whole from phone to pc', async () => {
  const text = await packSave(phone(), { x: 12080, z: 10180, h: 1 }), pc = store({ nijmegen3d: '{"quality":1}', 'nijmegen3d.money': '5', 'nijmegen3d.loot': '{"oud":1}', los: 'x' });
  const save = await unpackSave('https://voorbeeld.nl/spel/#spel=' + text);
  applySave(pc, save);
  assert.equal(pc.getItem('nijmegen3d.money'), '1234'); assert.equal(pc.getItem('nijmegen3d.wapens'), '["gladius","discodel"]'); assert.equal(pc.getItem('nijmegen3d.safehouse'), 'jelmer');
  assert.deepEqual(JSON.parse(pc.getItem('nijmegen3d.reizen')), ['safe-house-jelmers-huis', 'valkhof']);
  assert.equal(JSON.parse(pc.getItem('nijmegen3d.mp')).name, 'Zoë ✚');
  assert.equal(pc.getItem('nijmegen3d.loot'), null, 'nothing of the old game stays behind'); assert.equal(pc.getItem('los'), 'x'); assert.equal(pc.getItem('ander'), null);
  assert.deepEqual(JSON.parse(pc.getItem('nijmegen3d')), { clock: 21.5, skin: 'nec', quality: 1 }, 'picture and sound belong to the device');
  assert.deepEqual(readPlace(pc), { x: 12080, z: 10180, h: 1 });
  assert.equal(describeSave(readSave(pc)), '€ 1.234 · 2 wapens · 1 klussen gedaan · 0 kruisjes');
});

test('broken or foreign text is refused', async () => {
  const bad = async (d) => { const z = new Uint8Array(await new Response(new Blob([JSON.stringify(d)]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()); return 'GTM1.' + Buffer.from(z).toString('base64url'); };
  for (const t of ['', 'hallo', 'GTM1.', 'GTM1.zzzz', (await packSave(phone())).slice(0, -20), await bad(null), await bad({ k: {} }), await bad({ k: { vreemd: 'x' } }), await bad({ k: { 'nijmegen3d.money': 'NaN' } }), await bad({ k: { 'nijmegen3d.loot': 'x'.repeat(2e6) } })]) await assert.rejects(unpackSave(t), undefined, t.slice(0, 20));
  const s = await unpackSave(await bad({ k: { 'nijmegen3d.money': '9', 'nijmegen3d.loot': '{stuk', vreemd: '1' }, p: { x: 1e9, z: 3 } }));
  assert.deepEqual(s, { k: { 'nijmegen3d.money': '9' }, p: null });
});

test('codes are easy to type over', () => {
  for (let i = 0; i < 200; i++) assert.match(newCode(), /^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
  assert.equal(cleanCode(' abcd efgh '), 'ABCDEFGH'); assert.equal(cleanCode('ABC'), ''); assert.equal(cleanCode('ABCD-EFG0'), ''); assert.equal(isSave('ABCD-EFGH'), false);
});

test('every key the game writes is taken along', async () => {
  const { readdirSync, readFileSync } = await import('node:fs'), dir = new URL('../js/', import.meta.url), used = new Set();
  for (const f of readdirSync(dir)) for (const m of readFileSync(new URL(f, dir), 'utf8').matchAll(/'(nijmegen3d(?:\.[a-z]+)?)'/g)) used.add(m[1]);
  used.delete(PLACE_KEY);
  used.delete('nijmegen3d.voice');      // the microphone belongs to the device as well
  used.delete(ONLINE_KEY);      // the recovery code belongs to the device: a copied game must not write over the online one
  assert.deepEqual([...used].sort(), [...SAVE_KEYS].sort());
});
