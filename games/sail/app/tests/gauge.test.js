// The hit-chance gauge against the engine. The gauge (broadsideOdds in src/engine/combat.js) must
// be the battle's own arithmetic, not an estimate of it, so three things are checked for every
// combination of sea, load, aim, careful first load, side and range where a broadside bears:
//   1. its to-hit number and the factors behind it are exactly the ones the fired broadside uses;
//   2. for the roll the dice actually throw, it says correctly whether anything lands;
//   3. over many seeded shots, the share that land is within tolerance of its chance.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveTurn, broadsideOdds, fireOptions } from '../src/engine/index.js';
import { L_GRAPE, L_CHAIN, L_ROUND, L_DOUBLE, R_LOADED, R_INITIAL } from '../src/engine/constants.js';
import { duel } from './helpers.js';

const LOADS = [L_GRAPE, L_CHAIN, L_ROUND, L_DOUBLE];
const SEAS = [3, 5, 6];
// Shannon placed round a Chesapeake at (10, 10) heading north (dir 1): beam targets at every
// range from 1 to 10 on both sides, a few quarters, and bow and stern crossings for rakes.
const TARGETS = [];
for (let d = 1; d <= 10; d++) {
  TARGETS.push([10, 10 + d, 1], [10, 10 - d, 1], [10 + (d >> 1), 10 + d, 3], [10 - (d >> 1), 10 - d, 5]);
}
TARGETS.push([8, 10, 3], [7, 10, 7], [12, 10, 3], [13, 10, 7]);

/** A duel with the Chesapeake's `side` loaded with `load` and the Shannon placed at `them`. */
function arrange(seed, { sea, load, side, initial, them }) {
  const st = duel({ seed, wind: [3, sea], me: [10, 10, 1], them });
  const me = st.ships[0];
  const ready = R_LOADED | (initial ? R_INITIAL : 0);
  if (side) { me.loadR = load; me.readyR = ready; } else { me.loadL = load; me.readyL = ready; }
  // the other side empty, so only one broadside fires
  if (side) { me.loadL = 0; me.readyL = 0; } else { me.loadR = 0; me.readyR = 0; }
  return st;
}

function cases() {
  const out = [];
  for (const sea of SEAS) for (const load of LOADS) for (const side of [0, 1]) for (const initial of [false, true]) {
    for (const them of TARGETS) {
      const st = arrange(1, { sea, load, side, initial, them });
      if (!fireOptions(st, st.ships[0], side).ok) continue;
      for (const aim of ['hull', 'rigging']) out.push({ sea, load, side, initial, them, aim });
    }
  }
  return out;
}

/** Fires the arranged broadside in a real turn and returns the Chesapeake's fire event. */
function fire(seed, c) {
  const st = arrange(seed, c);
  const odds = broadsideOdds(st, st.ships[0], c.side, c.aim);
  const r = resolveTurn(st, { 0: { fire: { [c.side ? 'R' : 'L']: c.aim } } });
  const ev = r.events.find((e) => e.t === 'fire' && e.from === 0);
  return { odds, ev };
}

const landed = (ev) => !ev.miss && !!ev.damage && Object.values(ev.damage.table).some((n) => n > 0);

const ALL = cases();

test('the gauge covers every kind of broadside', () => {
  assert.ok(ALL.length > 300, `${ALL.length} bearing combinations`);
  for (const load of LOADS) assert.ok(ALL.some((c) => c.load === load), `load ${load}`);
  for (const sea of SEAS) assert.ok(ALL.some((c) => c.sea === sea), `sea ${sea}`);
  assert.ok(ALL.some((c) => fire(1, c).odds.rake), 'some combinations rake');
});

test('the gauge reads the same to-hit number and factors the broadside fires with', () => {
  for (const c of ALL) {
    for (const seed of [2, 9]) {
      const { odds, ev } = fire(seed, c);
      const what = JSON.stringify(c);
      assert.ok(odds.ok && ev, `${what}: fires`);
      assert.equal(ev.hit, odds.hit, `${what}: to-hit number`);
      assert.deepEqual(ev.parts, odds.parts, `${what}: factors`);
      assert.equal(ev.range, odds.range, `${what}: range`);
      assert.equal(ev.aim, odds.aim, `${what}: aim`);
    }
  }
});

test('for the roll the dice throw, the gauge says rightly whether anything lands', () => {
  for (const c of ALL) {
    for (const seed of [3, 4, 5, 6, 7, 8]) {
      const { odds, ev } = fire(seed, c);
      const what = `${JSON.stringify(c)} seed ${seed}`;
      if (odds.hit < 0) {
        assert.equal(ev.miss, true, `${what}: falls short`);
        assert.equal(odds.chance, 0, `${what}: no chance`);
        continue;
      }
      assert.equal(landed(ev), !!odds.rolls[ev.roll - 1], `${what}: roll ${ev.roll}`);
    }
  }
});

test('over many shots the share that lands matches the gauge’s chance', () => {
  // A spread of chances: the first case found for each distinct predicted chance.
  const byChance = new Map();
  for (const c of ALL) {
    const { odds } = fire(1, c);
    const key = odds.chance.toFixed(3);
    if (!byChance.has(key)) byChance.set(key, c);
  }
  assert.ok(byChance.size >= 4, `${byChance.size} distinct chances`);
  const SHOTS = 600;
  for (const [key, c] of byChance) {
    let hits = 0;
    for (let seed = 100; seed < 100 + SHOTS; seed++) if (landed(fire(seed, c).ev)) hits++;
    const observed = hits / SHOTS;
    assert.ok(Math.abs(observed - Number(key)) < 0.065, `predicted ${key}, observed ${observed.toFixed(3)} for ${JSON.stringify(c)}`);
  }
});

