// The Midshipman's School, lessons 9 to 13 (the rake, repair, close action, weather, graduation):
// each can be passed by a scripted solution, fails on a scripted wrong answer, and earns its anchors
// only for what they describe. The lessons run the real engine, driven exactly as the page drives it
// (the player's orders plus the School's hulk orders, then the harness reads the turn).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveTurn, fireOptions, range, SCENARIOS } from '../src/engine/index.js';
import { counsel } from '../src/career/counsel.js';
import { lessonById } from '../src/school/lessons.js';
import { lessonState, schoolOrders, startRun, noteTurn } from '../src/school/harness.js';

/**
 * Plays a lesson from its start. `choose(st, run, i)` gives the player's orders for this turn;
 * the loop ends when the lesson is passed, the action is over, or `max` turns have been played.
 */
function drive(id, choose, { max = 40 } = {}) {
  const lesson = lessonById(id);
  let st = lessonState(lesson);
  const run = startRun(lesson);
  const played = [];
  for (let i = 0; i < max && !st.over && !run.passed; i++) {
    const orders = choose(st, run, i) ?? {};
    const before = st;
    const res = resolveTurn(before, { 0: orders, ...schoolOrders(lesson) });
    st = res.state;
    noteTurn(lesson, run, { before, after: st, orders, events: res.events, via: { asked: [], commit: 'button' }, me: 0 });
    played.push({ orders, events: res.events });
  }
  return { lesson, run, st, played };
}

/** A fixed list of orders, one per turn. */
const script = (...orders) => (st, run, i) => orders[i];

/** Fires every side whose broadside would rake, and loads every empty side. */
function rakeWhenReady(st, helm) {
  const ms = st.ships[0];
  const o = { move: helm };
  for (const [side, r] of [['L', 0], ['R', 1]]) {
    const opt = fireOptions(st, ms, r);
    if (opt.ok && opt.rake && !opt.friendly) o.fire = { ...(o.fire ?? {}), [side]: opt.canAim ? 'hull' : 'rigging' };
    if ((r ? ms.loadR : ms.loadL) === 0 || o.fire?.[side]) o.load = { ...(o.load ?? {}), [side]: 'round' };
  }
  return o;
}

const MINE = ['rake', 'repair', 'close-action', 'weather', 'graduation'];
const FACES = ['calm', 'explaining', 'worried', 'proud'];
const SETUP_KEYS = ['scenarioId', 'seed', 'positions', 'wind', 'hulks', 'hulkName', 'freezeWind', 'loads', 'captain'];
const FORBIDDEN = /hornblower|tetris|monopoly|boggle|mille born|scrabble|star trek|wargames/i;

/** Every string in a lesson, for the wording checks. */
function wordsOf(lesson) {
  return [
    lesson.heading, lesson.title, lesson.teaches,
    ...lesson.tour.map((s) => s.say),
    ...lesson.tasks.flatMap((t) => [t.say, t.how?.button, t.how?.typed]),
    ...lesson.anchors.map((a) => a.text),
  ].filter(Boolean);
}

// ---------------------------------------------------------------------------------------------
// The shape of the five lessons
// ---------------------------------------------------------------------------------------------

test('lessons 9 to 13 are written, in the School’s shape, with only the permitted setup', () => {
  for (const id of MINE) {
    const lesson = lessonById(id);
    assert.ok(lesson, id);
    assert.ok(!lesson.draft, `${id} is no longer a draft`);
    assert.ok(lesson.heading, `${id} has a heading line`);
    assert.equal(lesson.anchors.length, 3, id);
    for (const a of lesson.anchors) {
      assert.ok(a.id && a.text, `${id}: an anchor says what it is`);
      assert.equal(typeof (a.check ?? a.atPass), 'function', `${id}/${a.id} can be judged`);
    }
    // the harness may set only the scenario, seed, positions, wind, loads and hulks
    assert.deepEqual(Object.keys(lesson.setup).filter((k) => !SETUP_KEYS.includes(k)), [], `${id}: nothing else is set`);
    const ships = SCENARIOS[lesson.setup.scenarioId].ships.length;
    assert.deepEqual(Object.keys(lesson.setup.positions).map(Number), [...Array(ships).keys()], `${id}: every ship is placed`);
    for (const h of lesson.setup.hulks) assert.ok(h > 0 && h < ships, `${id}: hulk ${h} is a second captain`);
    // the tour points at real elements and the Lieutenant’s faces are the four he has
    for (const step of lesson.tour) {
      assert.ok(step.spot === null || typeof step.spot === 'string', id);
      assert.ok(FACES.includes(step.face), `${id}: face ${step.face}`);
      assert.ok(step.say.length > 20, id);
    }
    for (const t of lesson.tasks) {
      assert.ok(FACES.includes(t.face), `${id}/${t.id}`);
      assert.equal(typeof t.check, 'function', `${id}/${t.id}`);
    }
    // our own words: no trademarks anywhere
    for (const w of wordsOf(lesson)) assert.doesNotMatch(w, FORBIDDEN, id);
  }
  // tour length and task count (Graduation is only a send-off and one task, by design)
  for (const id of ['rake', 'repair', 'close-action', 'weather']) {
    const lesson = lessonById(id);
    assert.ok(lesson.tour.length >= 3 && lesson.tour.length <= 6, `${id}: a short tour`);
    assert.ok(lesson.tasks.length >= 2 && lesson.tasks.length <= 4, `${id}: two to four tasks`);
  }
  assert.ok(lessonById('graduation').tour.length <= 3);
});

test('hulks, where there are any, are the only ships the School steers; the rest fight for themselves', () => {
  assert.deepEqual(lessonById('rake').setup.hulks, []);
  assert.deepEqual(lessonById('repair').setup.hulks, []);
  assert.deepEqual(lessonById('graduation').setup.hulks, []);
  assert.deepEqual(lessonById('close-action').setup.hulks, [1, 2, 3]);
  assert.deepEqual(lessonById('weather').setup.hulks, [1]);
  assert.equal(lessonById('weather').setup.freezeWind, false, 'the real weather runs');
});

// ---------------------------------------------------------------------------------------------
// Lesson 9 · The rake
// ---------------------------------------------------------------------------------------------

test('lesson 9: turn across her bow, rake with the first broadside and again with the next — passes', () => {
  const r = drive('rake', script(
    { move: 'l1' },
    { move: 'd', fire: { R: 'rigging' }, load: { R: 'round' } },
    { move: 'd', fire: { R: 'hull' }, load: { R: 'round' } },
  ));
  assert.equal(r.run.passed, true);
  assert.equal(r.played.length, 3, 'three turns');
  // the gauge’s words really are about a rake: the engine called both broadsides one
  const rakes = r.played.flatMap((p) => p.events.filter((e) => e.t === 'fire' && e.from === 0 && e.rake));
  assert.equal(rakes.length, 2);
  assert.deepEqual(rakes.map((e) => e.range), [6, 3]);
  assert.ok(rakes.every((e) => !e.damage || e.parts.some(([name]) => name === 'rake table')), 'read from the rake table');
  // turning to starboard instead works the same way round
  const mirror = drive('rake', script(
    { move: 'r1' },
    { move: 'd', fire: { L: 'rigging' }, load: { L: 'round' } },
    { move: 'd', fire: { L: 'hull' }, load: { L: 'round' } },
  ));
  assert.equal(mirror.run.passed, true);
});

test('lesson 9 fails when she is met bow-on, or not met at all', () => {
  const straightIn = drive('rake', script({ move: '3' }, { move: '3' }, { move: 'd', fire: { L: 'hull', R: 'hull' } }, { move: 'd' }));
  assert.equal(straightIn.run.passed, false);
  assert.equal(straightIn.run.done[0], false, 'her bow never met a broadside that raked');
  const idle = drive('rake', script({}, {}, {}, {}));
  assert.equal(idle.run.done.some(Boolean), false, 'standing still earns nothing');
});

test('lesson 9’s anchors: a rake from afar, a heavy rake, and not being raked yourself', () => {
  const recipe = drive('rake', script(
    { move: 'l1' },
    { move: 'd', fire: { R: 'rigging' }, load: { R: 'round' } },
    { move: 'd', fire: { R: 'hull' }, load: { R: 'round' } },
  ));
  assert.deepEqual(recipe.run.anchors, [true, false, true], 'a rake from six squares, no heavy one, never raked');

  // wait a turn, then cross her bow: the careful first broadside and the nearer range make a heavy rake,
  // but no rake lands from four squares or more
  const waited = drive('rake', script(
    { move: 'd' }, { move: 'l1' },
    { move: 'd', fire: { R: 'hull' }, load: { R: 'round' } },
  ));
  assert.equal(waited.run.anchors[1], true, 'heavy');
  assert.equal(waited.run.anchors[0], false, 'not from afar');

  // a captain who lets her rake him first passes the drill, but does not keep the third anchor
  const raked = drive('rake', (st, run, i) => rakeWhenReady(st, ['d', 'r1', 'r2', '1'][i] ?? 'd'));
  assert.equal(raked.run.passed, true);
  assert.ok(raked.played.some((p) => p.events.some((e) => e.t === 'fire' && e.from === 1 && e.rake)), 'she raked the player');
  assert.equal(raked.run.anchors[2], false, '"without being raked yourself" is lost');
});

test('lesson 9 warns of a bow-on order, and of nothing else', () => {
  const lesson = lessonById('rake');
  const st = lessonState(lesson);
  Object.assign(st.ships[0], { row: 12, col: 30, dir: 1 });
  Object.assign(st.ships[1], { row: 8, col: 30, dir: 3 });
  assert.match(lesson.warn({ st, me: 0, orders: { move: '1' } }), /rake you/);
  assert.match(lesson.warn({ st, me: 0, orders: {} }), /rake you/, 'doing nothing is no better');
  assert.equal(lesson.warn({ st, me: 0, orders: { move: 'r1' } }), null, 'turning a side to her is fine');
  const far = lessonState(lesson);
  assert.equal(lesson.warn({ st: far, me: 0, orders: { move: '1' } }), null, 'she is ten squares off');
});

// ---------------------------------------------------------------------------------------------
// Lesson 10 · Damage and repair
// ---------------------------------------------------------------------------------------------

/** Fight until hurt, break off on full sails, then repair; `mend` is the order for each repair turn. */
const damageControl = ({ fire = true, mend = { repair: 'hull', move: '5' } } = {}) => (st, run) => {
  if (run.task === 0) return fire ? { fire: { L: 'hull' }, load: { L: 'round' }, move: 'd' } : { move: 'd' };
  if (run.task === 1) return { sails: 'full', move: '5' };
  return mend;
};

test('lesson 10: take some damage, break off out of range, then mend the hull — passes', () => {
  const r = drive('repair', damageControl());
  assert.equal(r.run.passed, true);
  // the damage came from the Natividad’s own broadsides
  const hulls = r.played.map((p) => p.events.filter((e) => e.t === 'fire' && e.to === 0 && e.damage && e.damage.table.H > 0).length);
  assert.ok(hulls.some((n) => n > 0), 'hurt by the sparring ship, not by the setup');
  // three repair orders, and the third one mends two points
  const repairs = r.played.flatMap((p) => p.events.filter((e) => e.t === 'repair' && e.ship === 0));
  assert.deepEqual(repairs.map((e) => e.progress), [1, 2, 0]);
  const last = repairs.at(-1);
  assert.equal(last.after.hull - last.before.hull, 2, 'three turns bring back two points');
  assert.equal(r.st.ships[0].specs.hull, r.st.ships[0].max.hull, 'her hull is whole again');
  assert.ok(range(r.st.ships[0], r.st.ships[1]) >= 6, 'out of her range while she was mended');
});

test('lesson 10 fails if the captain never breaks off, or repairs with the hands busy', () => {
  const fights = drive('repair', (st) => ({ fire: { L: 'hull' }, load: { L: 'round' }, move: 'd' }), { max: 4 });
  assert.equal(fights.run.passed, false);
  assert.equal(fights.run.done[1], false, 'still within her range');
  // an order to repair that also turns the ship is refused: "No hands free to repair"
  const busy = drive('repair', damageControl({ mend: { repair: 'hull', move: 'l' } }), { max: 12 });
  assert.equal(busy.run.passed, false);
  assert.equal(busy.run.done[2], false);
  const refused = busy.played.flatMap((p) => p.events).filter((e) => e.t === 'msg' && /No hands free/.test(e.text));
  assert.ok(refused.length >= 1, 'the engine says so');
  assert.equal(busy.played.flatMap((p) => p.events).filter((e) => e.t === 'repair').length, 0, 'nothing was mended');
});

test('lesson 10’s anchors: hit back, repair under way, and no shot on you while you work', () => {
  const full = drive('repair', damageControl());
  assert.deepEqual(full.run.anchors, [true, true, true]);
  // never answer her guns: no broadside of ours lands before the break-off
  const meek = drive('repair', damageControl({ fire: false }));
  assert.equal(meek.run.passed, true);
  assert.equal(meek.run.anchors[0], false, 'never hit back');
  assert.equal(meek.run.anchors[1], true);
  // repair standing still: the hull is mended all the same, but not "under way"
  const still = drive('repair', damageControl({ mend: { repair: 'hull', move: 'd' } }));
  assert.equal(still.run.passed, true);
  assert.equal(still.run.anchors[1], false, 'no straight run was ordered with the repair');
  // the third anchor is lost the moment a shot lands on a ship that is repairing
  const lesson = lessonById('repair');
  const hit = { t: 'fire', from: 1, to: 0, damage: { table: { H: 1, G: 0, C: 0, R: 0 } } };
  const miss = { t: 'fire', from: 1, to: 0, miss: true };
  const unhit = lesson.anchors.find((a) => a.id === 'unhit');
  assert.equal(unhit.atPass({ turns: [{ orders: { repair: 'hull' }, events: [miss] }] }), true);
  assert.equal(unhit.atPass({ turns: [{ orders: { repair: 'hull' }, events: [hit] }] }), false);
  assert.equal(unhit.atPass({ turns: [{ orders: { fire: { L: 'hull' } }, events: [hit] }] }), true, 'a hit while fighting does not count');
});

test('lesson 10 warns when the hands are needed elsewhere, or she is still in range', () => {
  const lesson = lessonById('repair');
  const st = lessonState(lesson);
  assert.match(lesson.warn({ st, me: 0, orders: { repair: 'hull', move: 'r' } }), /cannot turn/);
  assert.match(lesson.warn({ st, me: 0, orders: { repair: 'hull', fire: { L: 'hull' } } }), /cannot fire/);
  assert.match(lesson.warn({ st, me: 0, orders: { repair: 'hull', sails: 'full' } }), /cannot change sail/);
  assert.match(lesson.warn({ st, me: 0, orders: { repair: 'hull', move: '3' } }), /within range/);
  assert.equal(lesson.warn({ st, me: 0, orders: { move: '3' } }), null);
  Object.assign(st.ships[1], { row: 40, col: 60 });
  assert.equal(lesson.warn({ st, me: 0, orders: { repair: 'hull', move: '4' } }), null);
});

// ---------------------------------------------------------------------------------------------
// Lesson 11 · Close action
// ---------------------------------------------------------------------------------------------

/**
 * Sail alongside, throw grapnels until one holds, board with `parties` (one entry per assault),
 * then let go. `approach` is the helm for each of the first turns.
 */
function takeThePrize({ approach = ['2', '2', '3'], parties = [3] } = {}) {
  let assaults = 0;
  return (st, run, i) => {
    if (i < approach.length) return { move: approach[i] };
    if (run.task <= 1) return { grapple: [{ target: 1, action: 'g' }], move: '1' };
    if (run.task === 2) return { board: [{ target: 1, sections: parties[Math.min(assaults++, parties.length - 1)] }] };
    return { grapple: [{ target: 1, action: 'u' }], unfoul: [1], move: 'd' };
  };
}

test('lesson 11: alongside, grapple, board with every section, then let go of the prize — passes', () => {
  const r = drive('close-action', takeThePrize());
  assert.equal(r.run.passed, true);
  const events = r.played.flatMap((p) => p.events);
  assert.ok(events.some((e) => e.t === 'grapple' && e.ok), 'a grapnel held');
  assert.equal(events.filter((e) => e.t === 'capture').length, 1);
  assert.equal(r.st.ships[1].captured, 0, 'the Endymion is the President’s prize');
  assert.equal(r.st.over, false, 'two more hulks remain, so taking one does not end the action');
  assert.equal(r.st.ships[0].ngrap, 0, 'and she is let go');
  assert.ok(events.some((e) => e.t === 'ungrapple' && e.a === 0), 'a friend always lets go');
});

test('lesson 11 fails with a party too small to take her, or a grapnel thrown from too far', () => {
  const small = drive('close-action', takeThePrize({ parties: [1] }), { max: 30 });
  assert.equal(small.run.passed, false);
  assert.equal(small.run.done[1], true, 'she was grappled');
  assert.equal(small.run.done[2], false, 'one section was not enough to take her');
  const far = drive('close-action', (st, run, i) => ({ grapple: [{ target: 1, action: 'g' }], move: '1' }), { max: 6 });
  assert.equal(far.run.done[1], false, 'too far to grapple');
  assert.ok(far.played.flatMap((p) => p.events).some((e) => e.t === 'msg' && /too far to grapple/.test(e.text)));
});

test('lesson 11’s anchors: no collision, the first party takes her, and quickly', () => {
  const clean = drive('close-action', takeThePrize());
  assert.deepEqual(clean.run.anchors, [true, true, true]);
  // run into her instead: a collision loses "gentle", but the rest of the drill goes on
  const rammed = drive('close-action', takeThePrize({ approach: ['3', '3', '2l'] }));
  assert.equal(rammed.run.passed, true);
  assert.ok(rammed.played.some((p) => p.events.some((e) => e.t === 'collision')), 'the ships collided');
  assert.equal(rammed.run.anchors[0], false);
  // a first party that is thrown back costs both "first party" and, with it, the pace
  const second = drive('close-action', takeThePrize({ parties: [1, 3] }));
  assert.equal(second.run.passed, true);
  assert.equal(second.run.anchors[1], false, 'it took two boarding parties');
  assert.equal(second.run.anchors[2], false, 'and more than seven turns');
});

test('lesson 11 warns of a small party and of a helm order while tied', () => {
  const lesson = lessonById('close-action');
  const st = lessonState(lesson);
  assert.match(lesson.warn({ st, me: 0, orders: { board: [{ target: 1, sections: 1 }] } }), /small party/);
  assert.equal(lesson.warn({ st, me: 0, orders: { board: [{ target: 1, sections: 3 }] } }), null);
  st.ships[0].ngrap = 1;
  assert.match(lesson.warn({ st, me: 0, orders: { move: '3' } }), /tied to her/);
  assert.equal(lesson.warn({ st, me: 0, orders: { move: 'd' } }), null);
});

// ---------------------------------------------------------------------------------------------
// Lesson 12 · Weather and endings
// ---------------------------------------------------------------------------------------------

/** Quarter reach for seven turns, then one turn to bring her up into the new wind, then `after`. */
const throughTheChange = (...after) => (st, run, i) => (i < 7 ? { move: '4' } : after[i - 7]);

test('lesson 12: sail on, watch the wind change on the seventh turn, and get under way again — passes', () => {
  const r = drive('weather', throughTheChange({ move: 'l' }, { move: '3' }, { move: '3' }));
  assert.equal(r.run.passed, true);
  const changes = r.played.flatMap((p, i) => p.events.filter((e) => e.t === 'wind').map((e) => ({ turn: i + 1, e })));
  assert.equal(changes.length, 1);
  assert.equal(changes[0].turn, 7, 'only on every seventh turn');
  assert.deepEqual([changes[0].e.prevDir, changes[0].e.prevSpeed, changes[0].e.dir, changes[0].e.speed], [1, 3, 7, 3]);
});

test('lesson 12’s weather is the sea’s own, whatever the captain does', () => {
  const a = drive('weather', throughTheChange({ move: 'l' }), { max: 9 });
  const b = drive('weather', () => ({ move: 'd' }), { max: 9 });
  for (const r of [a, b]) {
    assert.deepEqual([r.st.winddir, r.st.windspeed], [7, 3]);
    assert.equal(r.played.flatMap((p) => p.events).filter((e) => e.t === 'wind').length, 1);
  }
});

test('lesson 12 fails for a captain who sails on into the changed wind, or never sails', () => {
  const stuck = drive('weather', throughTheChange({ move: '4' }, { move: '4' }, { move: '4' }, { move: '4' }), { max: 11 });
  assert.equal(stuck.run.done[1], true, 'the wind did change');
  assert.equal(stuck.run.passed, false, 'but she never got under way again on the new wind');
  const idle = drive('weather', () => ({ move: 'd' }), { max: 10 });
  assert.equal(idle.run.done[0], false, 'no way made in the steady wind');
  assert.equal(idle.run.passed, false);
});

test('lesson 12’s anchors: prompt, back on the quarter, and full sail', () => {
  const quick = drive('weather', throughTheChange({ move: 'l' }, { move: '3' }, { move: '3' }));
  assert.deepEqual(quick.run.anchors, [true, false, false]);
  // one turn lost drifting after the change costs the first anchor
  const slow = drive('weather', throughTheChange({ move: 'l' }, { move: 'd' }, { move: '3' }, { move: '3' }));
  assert.equal(slow.run.passed, true);
  assert.equal(slow.run.anchors[0], false);
  // up onto the quarter, then full sails and a long reach
  const crowd = drive('weather', throughTheChange({ move: 'l' }, { move: 'l1' }, { move: '6', sails: 'full' }, { move: '6' }));
  assert.equal(crowd.run.passed, true);
  assert.equal(crowd.run.anchors[1], true, 'on the quarter');
  assert.equal(crowd.run.anchors[2], true, 'six squares under full sail');
  assert.equal(quick.run.anchors[2], false, 'battle sails only');
});

test('lesson 12 warns of a slow heading under the new wind', () => {
  const lesson = lessonById('weather');
  const st = lessonState(lesson);
  assert.equal(lesson.warn({ st, me: 0, orders: { move: '4' } }), null, 'quarter reach is fast');
  st.winddir = 7;
  assert.match(lesson.warn({ st, me: 0, orders: { move: '4' } }), /slow/);
  assert.equal(lesson.warn({ st, me: 0, orders: { move: 'l' } }), null, 'turning away is the cure');
});

// ---------------------------------------------------------------------------------------------
// Lesson 13 · Graduation
// ---------------------------------------------------------------------------------------------

const withCounsel = (st) => counsel(st, 0)?.orders ?? {};

test('lesson 13: the first lieutenant’s counsel wins the duel — the proof that it can be won', () => {
  const r = drive('graduation', withCounsel, { max: 60 });
  assert.equal(r.run.passed, true);
  assert.equal(r.st.result.reason, 'victory');
  assert.equal(r.st.result.win, true);
  assert.equal(r.st.turn, 10, 'the Constitution beats the Java on the tenth turn');
  assert.ok(r.st.ships[0].specs.hull > 0, 'with her colours still flying');
  assert.ok(r.st.ships[0].specs.hull < r.st.ships[0].max.hull, 'but not unscathed: it is a fight');
  assert.deepEqual(r.run.anchors, [true, true, true]);
});

test('lesson 13 is not won by a captain who does nothing, or who only runs', () => {
  const idle = drive('graduation', () => ({}), { max: 80 });
  assert.equal(idle.run.passed, false);
  assert.equal(idle.st.result?.win ?? false, false);
  assert.equal(idle.st.result?.reason, 'struck', 'she was beaten into striking her own colours');
  const away = drive('graduation', (st, run, i) => ({ sails: i === 0 ? 'full' : undefined, move: '4' }), { max: 40 });
  assert.equal(away.run.passed, false);
  assert.equal(away.st.result?.win ?? false, false);
});

test('lesson 13’s anchors are earned by a clean, quick, raking win and by nothing less', () => {
  // two turns lost at the start: she still wins, but late, battered, and without a rake
  const late = drive('graduation', (st, run, i) => (i < 2 ? { move: 'd' } : withCounsel(st)), { max: 60 });
  assert.equal(late.run.passed, true, 'a win is a pass');
  assert.deepEqual(late.run.anchors, [false, false, false]);
  assert.ok(late.st.turn > 12);
  // one turn lost: quick, and a rake, but exactly half of her hull is not "more than half"
  const nearly = drive('graduation', (st, run, i) => (i < 1 ? { move: 'd' } : withCounsel(st)), { max: 60 });
  assert.equal(nearly.run.passed, true);
  assert.deepEqual(nearly.run.anchors, [false, true, true]);
  assert.equal(nearly.st.ships[0].specs.hull * 2, nearly.st.ships[0].max.hull);
  // and a run that does not win earns none of the winning anchors
  const lost = drive('graduation', () => ({}), { max: 80 });
  assert.deepEqual(lost.run.anchors.slice(0, 2), [false, false]);
});
