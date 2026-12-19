// The practice range's pure rules: a moored hulk, endless shots, held weather, a fresh hulk when
// one is spent, and a tally that counts what each shot stood on.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveTurn } from '../src/engine/index.js';
import {
  practiceState, afterTurn, setWeather, refill, hulkSpent, freshHulk, newTally, previewShots, noteShots, tallyRows,
  START, HULK, PLAYER,
} from '../src/school/practice.js';

const WEATHER = { toward: 1, strength: 3 };

/** One turn as the page plays it: the player's orders, the hulk's (none), then the range's tidying. */
function turn(st, orders, tally, shot = 'round', weather = WEATHER) {
  const preview = previewShots(st, PLAYER, orders);
  const res = resolveTurn(st, { [PLAYER]: orders, [HULK]: {} });
  noteShots(tally, preview, res.events);
  const out = afterTurn(res.state, { weather, shot });
  return { ...out, events: res.events };
}

test('the hulk stays on her anchor after turns, even in a wind that would drift her', () => {
  let st = practiceState({ toward: 3, strength: 5 });
  const tally = newTally();
  for (let i = 0; i < 6; i++) {
    ({ st } = turn(st, { fire: { R: 'hull' } }, tally));
    const h = st.ships[HULK];
    assert.deepEqual([h.row, h.col, h.dir], START.hulk);
  }
});

test('shots are unlimited: a side that fired is loaded and ready again next turn', () => {
  let st = practiceState();
  const tally = newTally();
  for (let i = 0; i < 4; i++) {
    const res = turn(st, { fire: { L: 'hull', R: 'hull' } }, tally);
    assert.ok(res.events.some((e) => e.t === 'fire' && e.side === 'R'), `turn ${i + 1}: starboard fires`);
    st = res.st;
    assert.ok(st.ships[PLAYER].loadR > 0 && st.ships[PLAYER].readyR & 4);
    assert.ok(st.ships[PLAYER].loadL > 0 && st.ships[PLAYER].readyL & 4);
  }
});

test('refill follows the chosen shot at once', () => {
  const st = practiceState();
  refill(st, PLAYER, 'chain');
  assert.equal(st.ships[PLAYER].loadL, 2);
  assert.equal(st.ships[PLAYER].loadR, 2);
});

test('weather is set, clamped short of a hurricane, and held through a becalmed turn', () => {
  const st = practiceState();
  setWeather(st, 6, 7);
  assert.equal(st.winddir, 6);
  assert.equal(st.windspeed, 6);
  let s = practiceState({ toward: 4, strength: 0 });
  const tally = newTally();
  for (let i = 0; i < 8; i++) ({ st: s } = turn(s, {}, tally, 'round', { toward: 4, strength: 0 }));
  assert.equal(s.windspeed, 0);
  assert.equal(s.winddir, 4);
  assert.equal(s.over, false);
});

test('a struck hulk is replaced by a fresh one; the player ship and the tally stay', () => {
  let st = practiceState();
  const tally = newTally();
  ({ st } = turn(st, { fire: { R: 'hull' } }, tally));
  const shots = tally.shots;
  assert.ok(shots >= 1);
  st.ships[PLAYER].specs.hull = 7; // a mark of the player's ship, to see she is kept
  st.ships[HULK].struck = 1;
  st.over = true;
  assert.ok(hulkSpent(st));
  freshHulk(st);
  assert.equal(st.over, false);
  assert.equal(st.ships[HULK].struck, 0);
  assert.equal(st.ships[HULK].specs.hull, st.ships[HULK].max.hull);
  assert.equal(st.ships[PLAYER].specs.hull, 7);
  assert.equal(tally.shots, shots);
  // and the next turn plays on
  const next = turn(st, { fire: { R: 'hull' } }, tally);
  assert.equal(next.st.over, false);
});

test('the tally files a shot by its distance and counts a hit', () => {
  const st = practiceState();
  st.ships[HULK].col = START.player[1] + 2; // close: every die lands
  const tally = newTally();
  const preview = previewShots(st, PLAYER, { fire: { R: 'hull' } });
  assert.deepEqual(preview.map((p) => p.side), ['R']);
  assert.ok(preview[0].factors.some((f) => f.startsWith('at range ')));
  const res = resolveTurn(st, { [PLAYER]: { fire: { R: 'hull' } }, [HULK]: {} });
  noteShots(tally, preview, res.events);
  const rows = tallyRows(tally);
  assert.equal(rows[0].name, 'All shots');
  assert.equal(rows[0].shots, 1);
  const range = rows.find((r) => r.name.startsWith('at range '));
  assert.equal(range.shots, 1);
  const fired = res.events.find((e) => e.t === 'fire');
  assert.equal(range.hits, fired.damage && Object.values(fired.damage.table).some((n) => n > 0) ? 1 : 0);
  assert.equal(range.damage, rows[0].damage);
});

test('a shot that cannot bear is not counted', () => {
  const st = practiceState();
  const tally = newTally();
  const preview = previewShots(st, PLAYER, { fire: { L: 'hull' } }); // the hulk is to starboard
  assert.deepEqual(preview, []);
  noteShots(tally, preview, []);
  assert.equal(tally.shots, 0);
});

test('over many shots at range 2 the tally records hits and damage', () => {
  let st = practiceState();
  st.ships[HULK].col = START.player[1] + 2;
  const tally = newTally();
  for (let i = 0; i < 12; i++) {
    const preview = previewShots(st, PLAYER, { fire: { R: 'hull' } });
    const res = resolveTurn(st, { [PLAYER]: { fire: { R: 'hull' } }, [HULK]: {} });
    noteShots(tally, preview, res.events);
    st = res.state;
    refill(st, PLAYER, 'round');
    st.ships[HULK].struck = 0; st.over = false; st.result = null; // keep her afloat: only the tally is under test
    st.ships[HULK].specs.hull = st.ships[HULK].max.hull;
    st.ships[HULK].col = START.player[1] + 2;
  }
  assert.equal(tally.shots, 12);
  assert.ok(tally.hits > 0 && tally.hits <= 12);
  assert.ok(tally.damage >= tally.hits);
});
