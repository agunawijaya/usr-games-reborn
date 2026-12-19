// The Midshipman's School: every written lesson can be passed by its scripted solution, fails on a
// scripted wrong answer, and earns its anchors only for what they describe. The lessons run the
// real engine; these tests drive it exactly as the page does (the player's orders plus the
// School's hulk orders, then the harness reads the turn).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveTurn, createGame, SCENARIOS } from '../src/engine/index.js';
import { LESSONS, lessonById } from '../src/school/lessons.js';
import { lessonState, schoolOrders, startRun, noteTurn, weightWord, landsWord } from '../src/school/harness.js';

/** Plays a lesson from its start with a script of [orders, via] per turn; returns the run. */
function play(id, script) {
  const lesson = lessonById(id);
  let st = lessonState(lesson);
  const run = startRun(lesson);
  for (const [orders, via = {}] of script) {
    const before = st;
    const res = resolveTurn(before, { 0: orders, ...schoolOrders(lesson) });
    st = res.state;
    noteTurn(lesson, run, { before, after: st, orders, events: res.events, via: { asked: [], commit: 'button', ...via }, me: 0 });
  }
  return run;
}

const typed = (orders) => [orders, Object.fromEntries(Object.keys(orders).map((k) => [k, 'typed']))];
const button = (orders) => [orders, Object.fromEntries(Object.keys(orders).map((k) => [k, 'button']))];

test('the syllabus: thirteen lessons in order, three anchors each, Graduation last', () => {
  assert.deepEqual(LESSONS.map((l) => l.number), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);
  for (const l of LESSONS) assert.equal(l.anchors.length, 3, l.id);
  assert.equal(LESSONS.at(-1).id, 'graduation');
});

test('a lesson’s sea is the engine’s own start with only positions and wind set', () => {
  for (const lesson of LESSONS.filter((l) => !l.draft)) {
    const st = lessonState(lesson);
    const plain = createGame({ scenarioId: lesson.setup.scenarioId, playerShip: [0, ...lesson.setup.hulks], seed: lesson.setup.seed, captain: st.ships[0].captain });
    for (const sp of st.ships) {
      const base = plain.ships[sp.index];
      assert.deepEqual(sp.specs, base.specs, `${lesson.id}: ${sp.name} keeps her specifications`);
      assert.equal(sp.loadL, base.loadL);
      assert.equal(sp.readyR, base.readyR, `${lesson.id}: ${sp.name} keeps her careful first loads`);
    }
    assert.equal(st.ships.length, SCENARIOS[lesson.setup.scenarioId].ships.length);
    assert.deepEqual([st.winddir, st.windspeed], lesson.setup.wind);
  }
});

test('lesson 1: an order by button then the same by typing passes; two button orders do not', () => {
  const good = play('quarterdeck', [button({ move: '2' }), typed({ move: '2' })]);
  assert.equal(good.passed, true);
  const twice = play('quarterdeck', [button({ move: '2' }), button({ move: '2' })]);
  assert.equal(twice.passed, false, 'the typed way is still to be shown');
  const stood = play('quarterdeck', [button({}), typed({})]);
  assert.equal(stood.passed, false, 'no order, no pass');
});

test('lesson 1’s anchors: the whole tour, the lookout and Enter', () => {
  const run = play('quarterdeck', [
    [{ move: '2' }, { move: 'button', asked: ['identify'] }],
    [{ move: '2' }, { move: 'typed', commit: 'enter' }],
  ]);
  assert.deepEqual(run.anchors, [true, true, true]);
  const skipped = (() => {
    const lesson = lessonById('quarterdeck');
    let st = lessonState(lesson);
    const r = startRun(lesson);
    r.tourSkipped = true;
    for (const [orders, via] of [button({ move: '2' }), typed({ move: '2' })]) {
      const before = st;
      const res = resolveTurn(before, { 0: orders, ...schoolOrders(lesson) });
      st = res.state;
      noteTurn(lesson, r, { before, after: st, orders, events: res.events, via: { asked: [], ...via }, me: 0 });
    }
    return r;
  })();
  assert.equal(skipped.anchors[0], false, 'skipping the tour loses its anchor');
});

test('lesson 4: out of irons, to the beam, a full quarter reach, then drift — passes', () => {
  const run = play('wind', [typed({ move: 'r' }), typed({ move: 'r' }), typed({ move: 'r1' }), typed({ move: '4' }), [{}], [{}]]);
  assert.equal(run.passed, true);
  assert.equal(run.anchors[0], true, 'out of irons to the beam in two turns');
});

test('lesson 4 fails while she stays in irons, and on a short reach', () => {
  const stuck = play('wind', [typed({ move: '1' }), typed({ move: '1' }), typed({ move: '1' })]);
  assert.equal(stuck.task, 0, 'never out of irons');
  const short = play('wind', [typed({ move: 'r' }), typed({ move: 'r' }), typed({ move: 'r1' }), typed({ move: '2' })]);
  assert.equal(short.done[2], false, 'two squares on the quarter is not her full allowance');
});

test('lesson 4’s anchors: the wind stops a typed helm; full sails sail the bracket number', () => {
  const run = play('wind', [
    typed({ move: 'r' }), typed({ move: 'r' }), typed({ move: 'r1' }), typed({ move: '4' }),
    typed({ move: 'l1l1l' }), // back toward the wind: the helm stops it
    typed({ move: 'r1r' }),
    [{ sails: 'full', move: '6' }, { sails: 'typed', move: 'typed' }],
  ]);
  assert.equal(run.anchors[1], true, 'the helm stopped at the wind');
});

test('lesson 8: close in, the careful broadside, reload, a second broadside — passes', () => {
  const run = play('gunnery', [
    button({ move: '3' }), button({ move: '3' }), button({ move: '2' }),
    button({ fire: { R: 'hull' }, move: '1' }),
    button({ load: { R: 'round' }, move: '1' }),
    button({ fire: { R: 'hull' }, move: '1' }),
  ]);
  assert.equal(run.passed, true);
  assert.equal(run.anchors[2], true, 'no shot fell short');
});

test('lesson 8 fails when the broadsides are fired out of reach', () => {
  const run = play('gunnery', [
    button({ move: '3' }),
    button({ fire: { R: 'hull' } }), // at six squares the round shot falls short
    button({ load: { R: 'round' } }),
    button({ fire: { R: 'hull' } }),
  ]);
  assert.equal(run.passed, false);
  assert.equal(run.done[1], false, 'nothing landed');
});

test('lesson 8 warns before a broadside that would fall short', () => {
  const lesson = lessonById('gunnery');
  const st = lessonState(lesson);
  Object.assign(st.ships[0], { row: 12, col: 20 });
  Object.assign(st.ships[1], { row: 12, col: 26 });
  assert.match(lesson.warn({ st, me: 0, orders: { fire: { R: 'hull' } } }), /falls short/);
  Object.assign(st.ships[1], { row: 12, col: 22 });
  assert.equal(lesson.warn({ st, me: 0, orders: { fire: { R: 'hull' } } }), null);
});

test('the gauge’s words', () => {
  assert.equal(weightWord(-1), 'falls short');
  assert.equal(weightWord(0), 'glancing');
  assert.equal(weightWord(3), 'solid');
  assert.equal(weightWord(5), 'heavy');
  assert.equal(weightWord(9), 'crushing');
  assert.equal(landsWord(0), 'never lands');
  assert.equal(landsWord(4 / 6), 'lands 4 times in 6');
  assert.equal(landsWord(1), 'lands every time');
});
