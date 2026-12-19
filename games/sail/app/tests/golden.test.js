// Golden battles: the proof that the Midshipman's School changed nothing in the battle.
//
// A fixed set of seeded battles is played to the end and each one's full event log (every event,
// every field, in order) is reduced to a SHA-256. The hashes in golden-battles.json were recorded
// from the engine before the gunnery refactor that the School's hit-chance gauge needed (prompt 24,
// BL-001); any change to the rules, the AI or the dice shows up here as a different hash.
//
//   GOLDEN_WRITE=1 node --test tests/golden.test.js   records the hashes (only ever before a change)
//
// Two families: every original scenario played computer against computer, and scripted human
// duels that fire every load at hull and rigging across the range bands, with careful first
// loads, rakes, repairs and full sails, so the human gunnery path is pinned as well.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { SCENARIOS, createGame, resolveTurn, autopilot } from '../src/engine/index.js';
import { duel } from './helpers.js';

const GOLDEN = fileURLToPath(new URL('./golden-battles.json', import.meta.url));
const SEEDS = [1, 2, 3, 4];

const digest = (events) => createHash('sha256').update(JSON.stringify(events)).digest('hex');

function computerBattle(scenarioId, seed) {
  let st = autopilot(createGame({ scenarioId, seed }));
  const all = [];
  while (!st.over) {
    const r = resolveTurn(st, {});
    st = r.state;
    all.push(r.events);
  }
  return digest(all);
}

// A human in the Chesapeake against the Shannon: a script of orders per turn, cycled, with the
// Shannon sailed by the computer. Turns are capped so every duel ends.
const LOADS = ['round', 'double', 'chain', 'grape'];
function humanDuel({ seed, wind, me, them, script, turns = 60 }) {
  let st = duel({ seed, wind, me, them });
  const all = [];
  for (let t = 0; t < turns && !st.over; t++) {
    const orders = script(t, st);
    const r = resolveTurn(st, { 0: orders });
    st = r.state;
    all.push(r.events);
  }
  return digest(all);
}

const DUELS = [];
for (const seed of [3, 11, 29]) {
  for (const [i, load] of LOADS.entries()) {
    for (const aim of ['hull', 'rigging']) {
      DUELS.push({
        name: `seed ${seed} · ${load} at ${aim}`,
        seed,
        wind: [1 + ((seed + i) % 8), 2 + (i % 4)],
        me: [10, 10, 1 + (i % 8)],
        them: [10 + (i % 3), 13 + i, 1 + ((i + 3) % 8)],
        // load both sides with this shot, fire whatever bears, close in, repair now and then
        script: (t) => {
          const o = { load: { L: load, R: load }, fire: { L: aim, R: aim } };
          if (t % 5 === 1) o.move = ['1', 'l1', 'r1', '2', 'd'][Math.floor(t / 5) % 5];
          if (t % 9 === 4) o.sails = t % 18 === 4 ? 'full' : 'battle';
          if (t % 13 === 7) o.repair = ['hull', 'guns', 'rigging'][t % 3];
          return o;
        },
      });
    }
  }
}
// Rakes: the Shannon crossed at the bow and at the stern at close range, round and double.
for (const [name, them] of [['bow rake', [8, 10, 3]], ['stern rake', [12, 10, 7]]]) {
  for (const load of ['round', 'double']) {
    DUELS.push({
      name: `${name} · ${load}`,
      seed: 5,
      wind: [3, 3],
      me: [10, 10, 1],
      them,
      script: () => ({ load: { L: load, R: load }, fire: { L: 'hull', R: 'hull' } }),
      turns: 30,
    });
  }
}

function playAll() {
  const out = {};
  for (const sc of SCENARIOS) for (const seed of SEEDS) out[`scenario ${sc.id} · seed ${seed}`] = computerBattle(sc.id, seed);
  for (const d of DUELS) out[`duel ${d.name}`] = humanDuel(d);
  return out;
}

test('golden battles: every recorded battle replays byte for byte', () => {
  const now = playAll();
  if (process.env.GOLDEN_WRITE || !existsSync(GOLDEN)) {
    writeFileSync(GOLDEN, `${JSON.stringify(now, null, 1)}\n`);
    assert.ok(process.env.GOLDEN_WRITE, 'golden-battles.json was missing and has been recorded; re-run');
    return;
  }
  const want = JSON.parse(readFileSync(GOLDEN, 'utf8'));
  assert.deepEqual(Object.keys(now), Object.keys(want), 'the same battles are played');
  for (const k of Object.keys(want)) assert.equal(now[k], want[k], `${k} changed`);
});
