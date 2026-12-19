// The Midshipman's School, lessons 2, 3, 5, 6 and 7: each is passed by its scripted solution, fails on
// a scripted wrong answer, earns every anchor only for what the anchor describes, and warns before
// the mistake it is meant to catch. The lessons run the real engine; these tests drive it exactly as
// the page does (the player's orders plus the School's hulk orders, then the harness reads the turn).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolveTurn, parseCommand, mergeOrders, SCENARIOS } from '../src/engine/index.js';
import { lessonById, SPOT } from '../src/school/lessons.js';
import { lessonState, schoolOrders, startRun, noteTurn } from '../src/school/harness.js';

const IDS = ['making-way', 'helm', 'sails', 'broadsides', 'loading'];
const FACES = ['calm', 'explaining', 'worried', 'proud'];
const src = (rel) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8');

/** Plays a lesson from its start with a script of [orders, via] per turn; returns the run and the sea. */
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
  return { run, st };
}
const typed = (orders) => [orders, Object.fromEntries(Object.keys(orders).map((k) => [k, 'typed']))];
const button = (orders) => [orders, Object.fromEntries(Object.keys(orders).map((k) => [k, 'button']))];
const done = (run) => run.done.map(Number).join('');
const earned = (run) => run.anchors.map(Number).join('');

// ---------------------------------------------------------------------------
// shape: what a lesson must carry, and what its setup may and may not set
// ---------------------------------------------------------------------------

test('the five lessons are written: heading, a short tour, two to four tasks, three anchors', () => {
  for (const id of IDS) {
    const l = lessonById(id);
    assert.ok(!l.draft, `${id} is no longer a draft`);
    assert.ok(l.heading && l.heading.length <= 20, `${id} has a short heading`);
    assert.ok(l.tour.length >= 3 && l.tour.length <= 6, `${id} tour length`);
    assert.ok(l.tasks.length >= 2 && l.tasks.length <= 4, `${id} task count`);
    assert.equal(l.anchors.length, 3, `${id} anchors`);
    for (const s of l.tour) {
      assert.ok(FACES.includes(s.face), `${id} tour face`);
      assert.ok(s.say.length > 40);
      assert.ok(s.spot === null || typeof s.spot === 'string');
    }
    for (const t of l.tasks) {
      assert.ok(FACES.includes(t.face), `${id}/${t.id} face`);
      assert.ok(t.how.button && t.how.typed, `${id}/${t.id} shows the button and the typed way`);
      assert.equal(typeof t.check, 'function');
      assert.ok(t.spot);
    }
    for (const a of l.anchors) assert.ok(a.id && a.text && (a.check || a.atPass), `${id}/${a.id}`);
    assert.equal(new Set(l.anchors.map((a) => a.id)).size, 3, `${id}: anchor ids differ`);
  }
});

test('the setups choose only what the owner allows: scenario, seed, positions, wind, loads and hulks', () => {
  const allowed = new Set(['scenarioId', 'seed', 'positions', 'wind', 'hulks', 'hulkName', 'loads', 'freezeWind', 'captain']);
  for (const id of IDS) {
    const s = lessonById(id).setup;
    for (const k of Object.keys(s)) assert.ok(allowed.has(k), `${id}: setup.${k}`);
    // every ship but the player's is a hulk: no sparring ship fights in these lessons
    const others = SCENARIOS[s.scenarioId].ships.map((_, i) => i).filter((i) => i !== 0);
    assert.deepEqual([...s.hulks].sort(), others, `${id}: the other ships are hulks`);
    for (const [row, col, dir] of Object.values(s.positions)) {
      assert.ok(Number.isInteger(row) && Number.isInteger(col) && dir >= 1 && dir <= 8);
    }
  }
});

test('every typed command a task teaches is one the command line accepts', () => {
  for (const id of IDS) {
    const lesson = lessonById(id);
    const st = lessonState(lesson);
    for (const t of lesson.tasks) {
      const cmds = [...t.how.typed.matchAll(/`([^`]+)`/g)].map((m) => m[1]);
      assert.ok(cmds.length, `${id}/${t.id} marks its typed commands with backticks`);
      for (const c of cmds) {
        const r = parseCommand(st, 0, c);
        assert.ok(r.kind === 'order' || r.kind === 'commit', `${id}/${t.id}: "${c}" gave ${r.kind} ${r.msg ?? ''}`);
      }
    }
  }
});

test('the Lieutenant points at elements that are on the real screen', () => {
  const page = src('../index.html') + src('../src/ui/hud.js');
  const known = new Set(Object.values(SPOT));
  for (const id of IDS) {
    const lesson = lessonById(id);
    const spots = [...lesson.tour.map((s) => s.spot), ...lesson.tasks.map((t) => t.spot)].filter(Boolean);
    for (const spot of spots) {
      for (const part of spot.split(',').map((p) => p.trim())) {
        for (const m of part.matchAll(/#([\w-]+)|\.([\w-]+)|\[(data-[\w-]+)\]/g)) {
          const name = m[1] ?? m[2] ?? m[3];
          assert.ok(page.includes(name), `${id}: "${spot}" names ${name}, which the page does not have`);
        }
      }
      assert.ok(known.has(spot) || /^#(slate|orders)/.test(spot), `${id}: "${spot}" is a shared or slate/orders selector`);
    }
  }
});

test('our words only: no trademark, none of the original’s message strings, in anything a player reads', () => {
  const originals = [/movement error/i, /turn that fast/i, /move that fast/i, /rent to pieces/i, /hold your fire/i, /belay that/i,
    /avast/i, /no hands/i, /damage inflicted/i, /broadside not loaded/i, /out of crew/i, /unable to/i, /sail ho/i,
    /aim for hull or rigging/i, /reload with/i, /increase to full/i, /reduce to battle/i];
  const trademarks = [/hornblower/i, /tetris/i, /monopoly/i, /scrabble/i, /boggle/i, /mille/i, /star trek/i, /wargames/i];
  for (const id of IDS) {
    const lesson = lessonById(id);
    const words = JSON.stringify([lesson.heading, lesson.teaches, lesson.tour, lesson.tasks.map((t) => [t.say, t.how]), lesson.anchors.map((a) => a.text)]);
    for (const re of [...originals, ...trademarks]) assert.ok(!re.test(words), `${id}: ${re}`);
  }
});

// ---------------------------------------------------------------------------
// lesson 2 · making way
// ---------------------------------------------------------------------------

test('lesson 2: she starts with Move (4, 3), and sailing 4 and then a changed order of 3 passes', () => {
  const lesson = lessonById('making-way');
  const st = lessonState(lesson);
  const sp = st.ships[0];
  assert.deepEqual([sp.specs.ta, sp.dir, st.winddir, st.windspeed], [3, 3, 2, 3]);
  const { run } = play('making-way', [button({ move: '4' }), typed({ move: '3' })]);
  assert.equal(run.passed, true);
  assert.equal(done(run), '11');
});

test('lesson 2: a short sail, or the wrong order after it, does not pass', () => {
  assert.equal(play('making-way', [button({ move: '2' }), button({ move: '2' })]).run.task, 0, 'two squares is not her whole allowance');
  const second = play('making-way', [button({ move: '4' }), button({ move: '2' })]);
  assert.equal(second.run.task, 1, 'the second task wants the last order to be 3');
  assert.equal(play('making-way', [button({ move: '4' }), button({})]).run.passed, false, 'no order, no pass');
});

test('lesson 2: on the command line the last typed order replaces the earlier one', () => {
  const st = lessonState(lessonById('making-way'));
  let orders = {};
  for (const text of ['1', '3']) orders = mergeOrders(orders, parseCommand(st, 0, text).patch);
  assert.equal(orders.move, '3');
  assert.equal(play('making-way', [button({ move: '4' }), typed(orders)]).run.passed, true);
});

test('lesson 2’s anchors: the keyboard, the helm’s refusal, and two full reaches', () => {
  // each earned by what it says…
  assert.equal(earned(play('making-way', [typed({ move: '4' })]).run), '100');
  assert.equal(earned(play('making-way', [typed({ move: '5' })]).run), '010');
  assert.equal(earned(play('making-way', [button({ move: '4' }), button({ move: '4' })]).run), '001');
  // …and by nothing else
  assert.equal(earned(play('making-way', [button({ move: '4' }), typed({ move: '3' }), typed({ move: '2' })]).run), '000', 'buttons, short sails and no refusal earn nothing');
  assert.equal(earned(play('making-way', [typed({ move: '4' }), typed({ move: '3' }), typed({ move: '4' })]).run), '100', 'two full sails with a short one between are not two in a row');
  assert.equal(earned(play('making-way', [typed({ move: '22' })]).run), '000', 'two numbers in a row are cut, not refused');
});

test('lesson 2 warns before more than her allowance, or two numbers in a row', () => {
  const lesson = lessonById('making-way');
  const st = lessonState(lesson);
  assert.match(lesson.warn({ st, me: 0, orders: { move: '5' } }), /more than she can sail/);
  assert.match(lesson.warn({ st, me: 0, orders: { move: '22' } }), /two numbers in a row/i);
  assert.equal(lesson.warn({ st, me: 0, orders: { move: '4' } }), null);
  assert.equal(lesson.warn({ st, me: 0, orders: { move: 'd' } }), null);
  assert.equal(lesson.warn({ st, me: 0, orders: {} }), null);
});

// ---------------------------------------------------------------------------
// lesson 3 · the helm
// ---------------------------------------------------------------------------

const HELM_SOLUTION = [typed({ move: 'r' }), typed({ move: 'l2' }), typed({ move: 'r1r' }), typed({ move: 'd' }), typed({ move: 'd' }), typed({ move: 'd' })];

test('lesson 3: a turn, a turn and a sail, a quarter turn and three idle turns pass', () => {
  const { run, st } = play('helm', HELM_SOLUTION);
  assert.equal(run.passed, true);
  assert.equal(done(run), '1111');
  assert.ok(st.ships[0].drift > 2, 'she has begun to drift');
});

test('lesson 3: the same on buttons, turning the other way, passes too', () => {
  const run = play('helm', [button({ move: 'l' }), button({ move: 'r2' }), button({ move: 'l1l' }), button({ move: 'd' }), button({}), button({ move: 'd' })]).run;
  assert.equal(run.passed, true);
});

test('lesson 3 fails on the wrong answers: a sail with the turn, two turns in a row, too few idle turns', () => {
  assert.equal(play('helm', [typed({ move: 'r1' })]).run.task, 0, 'a turn with a sail is not a pivot');
  const rr = play('helm', [typed({ move: 'r' }), typed({ move: 'l2' }), typed({ move: 'rr' })]);
  assert.equal(rr.run.task, 2, 'rr is stopped after one turn: no quarter turn');
  const twoIdle = play('helm', [typed({ move: 'r' }), typed({ move: 'l2' }), typed({ move: 'r1r' }), typed({ move: 'd' }), typed({ move: 'd' })]);
  assert.equal(twoIdle.run.passed, false, 'two idle turns do not start the drift');
  assert.equal(play('helm', [typed({ move: 'r' }), typed({ move: '2l' })]).run.task, 1, 'a sail then a turn is not a turn then a sail');
});

test('lesson 3’s anchors: an S, the turn that is too fast, and the way back after a drift', () => {
  assert.equal(earned(play('helm', [typed({ move: 'l1r' })]).run), '100');
  assert.equal(earned(play('helm', [typed({ move: 'rr' })]).run), '010');
  const drifted = play('helm', [typed({ move: 'd' }), typed({ move: 'd' }), typed({ move: '1r1' })]).run;
  assert.equal(earned(drifted), '001');
  // not by anything else
  assert.equal(earned(play('helm', [typed({ move: 'r1r' })]).run), '000', 'a quarter turn is not an S');
  assert.equal(earned(play('helm', [typed({ move: 'l1l1' })]).run), '000', 'two turns the same way are not an S');
  assert.equal(earned(play('helm', [typed({ move: 'd' }), typed({ move: '1r1' })]).run), '000', 'one idle turn is not yet drifting');
  assert.equal(earned(play('helm', [typed({ move: 'd' }), typed({ move: 'd' }), typed({ move: 'r1r' })]).run), '000', 'turning first while drifting is refused, not rewarded');
});

test('lesson 3 warns before turns in a row, a turn while drifting, and a route too long', () => {
  const lesson = lessonById('helm');
  const st = lessonState(lesson);
  assert.match(lesson.warn({ st, me: 0, orders: { move: 'rr' } }), /twice in a row/);
  assert.equal(lesson.warn({ st, me: 0, orders: { move: 'r1r' } }), null);
  assert.equal(lesson.warn({ st, me: 0, orders: { move: 'd' } }), null);
  assert.match(lesson.warn({ st, me: 0, orders: { move: '7' } }), /more than her allowance/);
  assert.match(lesson.warn({ st, me: 0, orders: { move: 'l3' } }), /will not take all of that/);
  const drifting = lessonState(lesson);
  drifting.ships[0].drift = 3;
  assert.match(lesson.warn({ st: drifting, me: 0, orders: { move: 'r1r' } }), /lost her way/);
  assert.equal(lesson.warn({ st: drifting, me: 0, orders: { move: '1r1' } }), null);
});

// ---------------------------------------------------------------------------
// lesson 5 · sails
// ---------------------------------------------------------------------------

test('lesson 5: full sails, the number in brackets, then battle sails again — passes', () => {
  const { run, st } = play('sails', [button({ sails: 'full' }), button({ move: '6' }), button({ sails: 'battle' })]);
  assert.equal(run.passed, true);
  assert.equal(st.ships[0].FS, 0);
});

test('lesson 5: the typed way passes, and the card really does grow to Move (6, 3)', () => {
  const lesson = lessonById('sails');
  const st0 = lessonState(lesson);
  assert.equal(parseCommand(st0, 0, 'c full').patch.sails, 'full');
  const { run, st } = play('sails', [typed({ sails: 'full' }), typed({ move: '6' }), typed({ sails: 'battle' })]);
  assert.equal(run.passed, true);
  assert.ok(st.ships[0].col > 4 + 5, 'she sailed six squares');
});

test('lesson 5 fails on the wrong answers: battle sails only, a short sail, no change back', () => {
  assert.equal(play('sails', [button({ move: '4' }), button({ move: '4' })]).run.task, 0, 'battle sails never set full ones');
  assert.equal(play('sails', [button({ sails: 'full' }), button({ move: '4' })]).run.task, 1, 'four squares is the battle number');
  const stays = play('sails', [button({ sails: 'full' }), button({ move: '6' }), button({ move: '6' })]);
  assert.equal(stays.run.passed, false, 'she is still under full sails');
  assert.equal(play('sails', [button({ sails: 'battle' })]).run.task, 0, 'ordering battle sails while under battle sails changes nothing');
});

test('lesson 5’s anchors: same turn, a long reach, and full sails close to the wind', () => {
  assert.equal(earned(play('sails', [typed({ sails: 'full', move: '6' })]).run), '100');
  assert.equal(earned(play('sails', [button({ sails: 'full' }), button({ move: '6' }), button({ move: '6' }), button({ move: '6' })]).run), '010');
  const close = play('sails', [button({ sails: 'full' }), button({ move: 'r1r' }), button({ move: '2' })]).run;
  assert.equal(earned(close), '001');
  // not by anything else
  assert.equal(earned(play('sails', [button({ sails: 'full' }), button({ move: '6' })]).run), '000', 'setting sails first and sailing next turn is not the same turn');
  assert.equal(earned(play('sails', [button({ sails: 'full' }), button({ move: '6' }), button({ move: '4' }), button({ move: '6' })]).run), '000', 'a short reach in the middle breaks the run');
  assert.equal(earned(play('sails', [button({ move: 'r1r' }), button({ move: '1' })]).run), '000', 'close to the wind under battle sails is not full sails');
  assert.equal(earned(play('sails', [button({ sails: 'full' }), button({ move: 'r1r' }), button({ move: '1' })]).run), '000', 'one square is not what full sails give close to the wind');
});

test('lesson 5 warns in a blow, and before a sail longer than the canvas allows', () => {
  const lesson = lessonById('sails');
  const st = lessonState(lesson);
  assert.match(lesson.warn({ st, me: 0, orders: { move: '6' } }), /battle sails allow/);
  assert.equal(lesson.warn({ st, me: 0, orders: { sails: 'full', move: '6' } }), null, 'the sails change first, so six is fine');
  assert.equal(lesson.warn({ st, me: 0, orders: { move: '4' } }), null);
  assert.match(lesson.warn({ st, me: 0, orders: { sails: 'full', move: '7' } }), /even under full sails/);
  const gale = lessonState(lesson);
  gale.windspeed = 6;
  assert.match(lesson.warn({ st: gale, me: 0, orders: { sails: 'full' } }), /cannot carry full sails/);
  const blow = lessonState(lesson);
  blow.windspeed = 5;
  assert.equal(lesson.warn({ st: blow, me: 0, orders: { sails: 'full' } }), null, 'a frigate may still crowd on in a plain gale');
  blow.ships[0].specs.class = 5;
  assert.match(lesson.warn({ st: blow, me: 0, orders: { sails: 'full' } }), /cannot carry full sails/, 'a sloop may not');
});

// ---------------------------------------------------------------------------
// lesson 6 · your broadsides
// ---------------------------------------------------------------------------

const BROADSIDES_SOLUTION = [
  typed({ move: 'l' }), typed({ move: '3' }), typed({ move: '2' }),
  typed({ fire: { R: 'hull' }, move: 'r1r' }), typed({ fire: { L: 'rigging' } }),
];

test('lesson 6: bring the starboard side to bear, fire at the hull, then fire the port battery — passes', () => {
  const { run } = play('broadsides', BROADSIDES_SOLUTION);
  assert.equal(run.passed, true);
  assert.equal(done(run), '111');
  assert.equal(run.anchors[2], true, 'and no shot fell short');
});

test('lesson 6: she starts with nothing bearing, and a left turn is what brings the starboard guns on', () => {
  const lesson = lessonById('broadsides');
  const st = lessonState(lesson);
  const run = startRun(lesson);
  assert.equal(play('broadsides', []).run.task, 0);
  const turned = play('broadsides', [typed({ move: 'l' })]);
  assert.equal(turned.run.task, 1);
  const wrong = play('broadsides', [typed({ move: 'r' })]);
  assert.equal(wrong.run.task, 0, 'turning right takes the hulk off both arcs, or onto the port side');
  assert.ok(st && run);
});

test('lesson 6 fails on the wrong answers: a long-range shot, the wrong side, firing when nothing bears', () => {
  // a shot from seven squares goes for the rigging and falls short: not a hull hit
  const far = play('broadsides', [typed({ move: 'l' }), typed({ fire: { R: 'hull' } })]);
  assert.equal(far.run.task, 1);
  assert.equal(far.run.anchors[2], false, 'a shot fell short');
  // an order to fire while nothing bears fires nothing
  const nothing = play('broadsides', [typed({ fire: { R: 'hull', L: 'hull' } })]);
  assert.equal(nothing.run.task, 0);
  // the port battery does not count for the starboard task, nor the starboard for the port task
  const noPort = play('broadsides', [typed({ move: 'l' }), typed({ move: '3' }), typed({ move: '2' }), typed({ fire: { R: 'rigging' } })]);
  assert.equal(noPort.run.task, 1, 'a rigging shot is not the hull shot');
  const sameSide = play('broadsides', [typed({ move: 'l' }), typed({ move: '3' }), typed({ move: '2' }), typed({ fire: { R: 'hull' } }), typed({ load: { R: 'round' } }), typed({ fire: { R: 'rigging' } })]);
  assert.equal(sameSide.run.passed, false, 'firing the starboard battery again is not the port battery');
});

test('lesson 6’s anchors: a refusal when nothing bears, point-blank, and no wasted shot', () => {
  assert.equal(earned(play('broadsides', [typed({ fire: { R: 'hull' } })]).run), '100');
  const close = play('broadsides', [typed({ move: 'l' }), typed({ move: '4' }), typed({ move: '3' }), typed({ move: '2' }), typed({ fire: { R: 'hull' } })]).run;
  assert.equal(earned(close), '010');
  assert.equal(earned(play('broadsides', BROADSIDES_SOLUTION).run), '001', 'the solution fires from three and four squares: no point-blank, no refusal');
  // not by anything else
  assert.equal(earned(play('broadsides', [typed({ move: 'l' }), typed({ fire: { R: 'hull' } })]).run), '000', 'a shot that bears is not a refusal');
  assert.equal(earned(play('broadsides', [typed({ move: 'l' }), typed({ move: '3' }), typed({ move: '2' }), typed({ fire: { R: 'hull' } })]).run), '000', 'a hull shot from three squares is not point-blank');
  // a first shot from seven squares falls short; the drill can still be finished, but without the anchor
  const waste = play('broadsides', [
    typed({ move: 'l' }), typed({ fire: { R: 'hull' } }), typed({ load: { R: 'round' }, move: '3' }), typed({ move: '4' }),
    typed({ fire: { R: 'hull' }, move: 'r1r' }), typed({ fire: { L: 'rigging' } }),
  ]);
  assert.equal(waste.run.passed, true);
  assert.equal(waste.run.anchors[2], false, 'a shot that falls short loses "no waste"');
  assert.equal(waste.run.anchors[1], true, 'and the hull shot from two squares was point-blank');
});

test('lesson 6 warns when nothing bears, at long range, and when a friend is the nearest ship', () => {
  const lesson = lessonById('broadsides');
  const st = lessonState(lesson);
  assert.match(lesson.warn({ st, me: 0, orders: { fire: { R: 'hull' } } }), /Nothing bears on your starboard side/);
  assert.match(lesson.warn({ st, me: 0, orders: { fire: { L: 'hull' } } }), /Nothing bears on your port side/);
  assert.equal(lesson.warn({ st, me: 0, orders: {} }), null);
  // the hulk off her starboard beam, seven squares away: the Hull button is not on offer
  const far = lessonState(lesson);
  Object.assign(far.ships[0], { row: 18, col: 20, dir: 1 });
  Object.assign(far.ships[1], { row: 18, col: 27, dir: 1 });
  assert.match(lesson.warn({ st: far, me: 0, orders: { fire: { R: 'hull' } } }), /beyond five/);
  // five squares off: aimed at the hull but the shot falls short
  Object.assign(far.ships[1], { col: 25 });
  assert.match(lesson.warn({ st: far, me: 0, orders: { fire: { R: 'hull' } } }), /fall short/);
  // at two squares all is well, unless the nearest ship is a friend
  Object.assign(far.ships[1], { col: 22 });
  assert.equal(lesson.warn({ st: far, me: 0, orders: { fire: { R: 'hull' } } }), null);
  far.ships[1].nationality = far.ships[0].nationality;
  assert.match(lesson.warn({ st: far, me: 0, orders: { fire: { R: 'hull' } } }), /friend/);
});

// ---------------------------------------------------------------------------
// lesson 7 · shot and loading
// ---------------------------------------------------------------------------

const LOADING_SOLUTION = [
  typed({ fire: { R: 'hull' } }),
  typed({ load: { R: 'chain' }, move: 'r1l' }),
  typed({ fire: { R: 'rigging' } }),
  typed({ load: { R: 'double' }, move: 'r1l' }),
  typed({ move: 'r1l' }),
  typed({ fire: { R: 'hull' } }),
];

test('lesson 7: a careful first shot, chain, then double after its two turns — passes', () => {
  const { run } = play('loading', LOADING_SOLUTION);
  assert.equal(run.passed, true);
  assert.equal(done(run), '1111');
});

test('lesson 7 fails on the wrong answers: loading a loaded side, double fired too soon, out of reach', () => {
  // a load order on a battery that is still loaded is ignored, so chain never goes in
  const ignored = play('loading', [typed({ fire: { R: 'hull' } }), typed({ fire: { R: 'hull' } }), typed({ load: { L: 'chain' } })]);
  assert.equal(ignored.run.task, 1, 'a load on the port battery, still loaded, is not the starboard chain');
  // double is not ready the turn after it is ordered (it shows D*), nor in reach from four squares
  const tooSoon = play('loading', [
    typed({ fire: { R: 'hull' } }), typed({ load: { R: 'chain' }, move: 'r1l' }), typed({ fire: { R: 'rigging' } }),
    typed({ load: { R: 'double' }, move: 'r1l' }), typed({ fire: { R: 'hull' } }),
  ]);
  assert.equal(tooSoon.run.passed, false);
  const far = play('loading', [typed({ fire: { R: 'hull' } }), typed({ load: { R: 'double' } }), typed({}), typed({ fire: { R: 'hull' } })]);
  assert.equal(far.run.task, 1, 'double was loaded, not chain; at four squares it cannot reach');
  assert.equal(play('loading', [typed({ load: { R: 'chain' } })]).run.task, 0, 'the careful first shot comes first');
});

test('lesson 7: double really takes two turns, and the star shows while she loads', () => {
  const lesson = lessonById('loading');
  let st = lessonState(lesson);
  const step = (orders) => { st = resolveTurn(st, { 0: orders, ...schoolOrders(lesson) }).state; return st.ships[0]; };
  step({ fire: { R: 'hull' } });
  const loading = step({ load: { R: 'double' } });
  assert.ok(loading.readyR & 1, 'D* the turn after the order');
  const ready = step({});
  assert.ok(ready.readyR & 4 && !(ready.readyR & 1), 'D the turn after that');
  assert.equal(ready.loadR, 4, 'and it is double');
});

test('lesson 7’s anchors: grape at one square, fire-and-reload in one order, and the swap with L', () => {
  const run = play('loading', [...LOADING_SOLUTION.slice(0, 5), typed({ fire: { R: 'hull' }, load: { R: 'grape' } }), typed({ fire: { R: 'hull' } })]).run;
  assert.equal(run.anchors[0], true, 'grape fired from one square');
  assert.equal(run.anchors[1], true, 'the double was fired and grape loaded in one order');
  assert.equal(earned(play('loading', [typed({ fire: { R: 'hull' }, load: { R: 'chain' } })]).run), '010');
  assert.equal(earned(play('loading', [typed({ unload: true, load: { L: 'chain', R: 'grape' } })]).run), '001');
  // not by anything else
  assert.equal(earned(play('loading', LOADING_SOLUTION).run), '000', 'the solution fires, loads and fires in separate turns');
  assert.equal(earned(play('loading', [typed({ unload: true, load: { R: 'chain' } })]).run), '000', 'unloading and loading only one side is not a swap');
  assert.equal(earned(play('loading', [typed({ load: { L: 'chain', R: 'grape' } })]).run), '000', 'loaded batteries cannot be loaded over: no swap without L');
  const grapeFar = play('loading', [typed({ fire: { R: 'hull' } }), typed({ load: { R: 'grape' } }), typed({ fire: { R: 'hull' } })]).run;
  assert.equal(grapeFar.anchors[0], false, 'grape cannot even leave the guns from four squares');
});

test('lesson 7 warns about a load on a loaded battery, a battery not ready, and a shot out of reach', () => {
  const lesson = lessonById('loading');
  const st = lessonState(lesson);
  assert.match(lesson.warn({ st, me: 0, orders: { load: { R: 'chain' } } }), /still loaded/);
  assert.equal(lesson.warn({ st, me: 0, orders: { load: { R: 'chain' }, fire: { R: 'hull' } } }), null, 'firing first empties the side');
  assert.equal(lesson.warn({ st, me: 0, orders: { load: { R: 'chain' }, unload: true } }), null, 'so does unloading');
  assert.equal(lesson.warn({ st, me: 0, orders: { fire: { R: 'hull' } } }), null);
  const empty = lessonState(lesson);
  Object.assign(empty.ships[0], { loadR: 0, readyR: 0 });
  assert.match(lesson.warn({ st: empty, me: 0, orders: { fire: { R: 'hull' } } }), /not ready/);
  const grape = lessonState(lesson);
  Object.assign(grape.ships[0], { loadR: 1, readyR: 4 });
  assert.match(lesson.warn({ st: grape, me: 0, orders: { fire: { R: 'hull' } } }), /out of reach/);
  const friend = lessonState(lesson);
  friend.ships[1].nationality = friend.ships[0].nationality;
  assert.match(lesson.warn({ st: friend, me: 0, orders: { fire: { R: 'hull' } } }), /friend/);
});
