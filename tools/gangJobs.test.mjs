import test from 'node:test';
import assert from 'node:assert/strict';
import { GANGS } from '../js/gangData.js';
import { GANG_WORK, HELD_FOR, STEP, jobFor, payFor, planInvasion, settleUnseen, applyResult, ageHeld, readWork, along, trackLength } from '../js/gangJobs.js';

const ids = GANGS.map(g => g.id);

test('every gang has work for every role, and rivals that exist', () => {
  assert.deepEqual(Object.keys(GANG_WORK).sort(), [...ids].sort());
  for (const id of ids) {
    const w = GANG_WORK[id];
    assert.ok(w.rivals.length >= 2);
    for (const r of w.rivals) assert.ok(ids.includes(r) && r !== id, `${id} tegen ${r}`);
    const kinds = new Set();
    for (const role of ['baas', 'uitkijk', 'fixer']) for (let n = 0; n < 4; n++) {
      const job = jobFor(id, role, n, 0);
      kinds.add(job.kind);
      assert.ok(job.ask.length > 15 && job.thanks.length > 10);
      assert.ok(job.reward > 0 && job.rep > 0);
      if (job.kind === 'haal') assert.ok(job.cats.length && job.item);
      if (job.kind === 'pak' || job.kind === 'verjaag') assert.ok(w.rivals.includes(job.rival));
    }
    assert.deepEqual([...kinds].sort(), ['haal', 'pak', 'patrouille', 'plak', 'verjaag']);
  }
});

test('nobody in Nijmegen says patat', () => assert.ok(!/patat/i.test(JSON.stringify(GANG_WORK))));

test('enemies get no work, friends get paid more', () => {
  assert.equal(jobFor('goffert', 'baas', 0, -25), null);
  assert.ok(jobFor('goffert', 'baas', 0, -24));
  assert.ok(payFor('pak', 25) > payFor('pak', 24));
  assert.equal(jobFor('goffert', 'onbekend', 0, 0), null);
});

test('a captured territory comes before all other work', () => {
  for (const role of ['baas', 'uitkijk', 'fixer']) {
    const job = jobFor('lindenberg', role, 1, 0, 'kakkers');
    assert.equal(job.kind, 'herover');
    assert.equal(job.rival, 'kakkers');
  }
});

test('an invasion is always between two different gangs', () => {
  for (const near of [null, ...ids]) for (let k = 0; k < 50; k++) {
    const held = k % 2 ? { goffert: { by: 'dukenburg', left: 60 } } : {};
    const plan = planInvasion(held, near);
    assert.notEqual(plan.attacker, plan.defender);
    assert.ok([plan.attacker, plan.defender, plan.turf].every(id => ids.includes(id)));
    if (near) assert.equal(plan.turf, near);
  }
  assert.deepEqual(planInvasion({ goffert: { by: 'dukenburg', left: 60 } }, 'goffert'), { attacker: 'goffert', defender: 'dukenburg', turf: 'goffert' });
});

test('territory changes hands, and comes back by battle or in time', () => {
  const plan = { attacker: 'kakkers', defender: 'lindenberg', turf: 'lindenberg' };
  assert.deepEqual(applyResult({}, plan, 'defender'), {});
  const held = applyResult({}, plan, 'attacker');
  assert.deepEqual(held, { lindenberg: { by: 'kakkers', left: HELD_FOR } });
  assert.deepEqual(applyResult(held, { attacker: 'lindenberg', defender: 'kakkers', turf: 'lindenberg' }, 'attacker'), {});
  assert.equal(ageHeld(held, 10).held.lindenberg.left, HELD_FOR - 10);
  assert.deepEqual(ageHeld(held, HELD_FOR), { held: {}, freed: ['lindenberg'] });
  assert.equal(settleUnseen(() => 0), 'attacker');
  assert.equal(settleUnseen(() => 0.99), 'defender');
});

test('damaged storage does no harm', () => {
  for (const text of [null, '', '{', '[]', '7', '{"done":{"goffert":"x"},"held":{"goffert":{"by":"goffert","left":9},"kakkers":{"by":"__proto__","left":9},"wolfskuil":5}}']) {
    const w = readWork(text);
    assert.deepEqual(w.held, {});
    for (const id of ids) assert.equal(w.done[id], 0);
  }
  const w = readWork('{"done":{"goffert":3},"held":{"goffert":{"by":"dukenburg","left":1e9}}}');
  assert.equal(w.done.goffert, 3);
  assert.equal(w.held.goffert.left, HELD_FOR);
});

test('walking along a track', () => {
  const track = [{ x: 0, z: 0 }, { x: STEP, z: 0 }, { x: STEP, z: STEP }];
  assert.equal(trackLength(track), 2 * STEP);
  assert.deepEqual(along(track, STEP / 2), { x: STEP / 2, z: 0, dx: 1, dz: 0 });
  const end = along(track, 99);
  assert.ok(Math.abs(end.x - STEP) < 1e-9 && Math.abs(end.z - STEP) < 1e-9 && end.dz === 1);
});
