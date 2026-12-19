// The Midshipman's School — the lesson harness. Pure: no DOM, no clock.
//
// A lesson is a small scripted sea fought with the real engine. The harness may only:
//   * choose the scenario, the seed and where the ships start;
//   * set the wind and hold it steady (windchange is pushed out of reach);
//   * make the other ship a second captain (the engine's own two-captain game) whose orders the
//     lesson writes: a target hulk simply gives none, so she never fires and never steers.
// Any ship that is neither the player's nor a hulk is a sparring ship: the engine's own computer
// captain sails and fights her exactly as in any battle.
// Everything else — moving, drifting, loading, gunnery, damage — is the engine's own turn.
//
// After every turn the controller hands the harness what happened (the state before and after,
// the orders, the events, and how each order was given: a button or the command line); the
// harness ticks off the lesson's tasks in order and any anchors (stars) the turn earned.

import { createGame, validateMove, broadsideOdds } from '../engine/index.js';

/** The lesson's sea: the real engine's starting state with the lesson's positions and weather. */
export function lessonState(lesson) {
  const s = lesson.setup;
  const st = createGame({
    scenarioId: s.scenarioId,
    playerShip: [0, ...s.hulks],
    seed: s.seed,
    captain: s.captain ?? 'Midshipman',
    initialLoad: s.loads ?? { L: 'round', R: 'round' },
  });
  if (s.wind) [st.winddir, st.windspeed] = s.wind;
  // the wind holds for the whole lesson, unless the lesson is about the weather itself
  if (s.freezeWind !== false) st.windchange = 1e9;
  for (const [index, [row, col, dir]] of Object.entries(s.positions)) Object.assign(st.ships[index], { row, col, dir });
  for (const h of s.hulks) st.ships[h].captain = s.hulkName ?? 'target hulk';
  return st;
}

/** The orders the lesson gives its own ships this turn (a hulk gives none). */
export function schoolOrders(lesson) {
  return Object.fromEntries(lesson.setup.hulks.map((h) => [h, {}]));
}

/** A fresh attempt at a lesson. */
export function startRun(lesson) {
  return {
    lessonId: lesson.id,
    task: 0,
    done: lesson.tasks.map(() => false),
    anchors: lesson.anchors.map(() => false),
    turns: [],
    passed: false,
    tourSkipped: false,
  };
}

/** The task the player is working on, or null once every task is done. */
export const currentTask = (lesson, run) => lesson.tasks[run.task] ?? null;

/**
 * Notes one turn. `turn` = { before, after, orders, events, via, me }, where `via` says how
 * each order was given: { move: 'typed' | 'button', fire: …, load: …, commit: 'enter' | 'button',
 * asked: [...] } (asked = command-line questions such as the lookout's "i").
 * Returns what changed: tasks finished this turn, anchors newly earned, and whether the lesson
 * is now passed.
 */
export function noteTurn(lesson, run, turn) {
  const facts = factsOf(turn);
  run.turns.push(facts);
  const finished = [];
  // tasks are done in order; one turn can finish more than one
  while (run.task < lesson.tasks.length && lesson.tasks[run.task].check(facts, run)) {
    run.done[run.task] = true;
    finished.push(lesson.tasks[run.task].id);
    run.task++;
  }
  const earned = [];
  lesson.anchors.forEach((a, i) => {
    if (!run.anchors[i] && a.check?.(facts, run)) {
      run.anchors[i] = true;
      earned.push(a.id);
    }
  });
  const wasPassed = run.passed;
  run.passed = run.done.every(Boolean);
  // anchors that are judged over the whole lesson (e.g. "no shot fell short") settle at the pass
  if (run.passed && !wasPassed) {
    lesson.anchors.forEach((a, i) => {
      if (!run.anchors[i] && a.atPass && a.atPass(run)) {
        run.anchors[i] = true;
        earned.push(a.id);
      }
    });
  }
  return { finished, earned, passed: run.passed && !wasPassed };
}

/** What a lesson's checks read about one turn: plain facts, computed once. */
export function factsOf({ before, after, orders = {}, events = [], via = {}, me = 0 }) {
  const b = before.ships[me];
  const a = after.ships[me];
  const raw = orders.move ?? '';
  // the order as the helm takes it, with any change of sails ordered this turn already set
  // (sails are changed before the ships move, sail/pl_4.c)
  const sailsNow = orders.sails === 'full' ? 1 : orders.sails === 'battle' ? 0 : b.FS;
  const helm = raw ? validateMove(before, { ...b, FS: sailsNow }, raw) : null;
  const move = events.find((e) => e.t === 'move');
  const squares = helm && !move?.drifted?.includes(me)
    ? [...helm.movebuf].filter((c) => c >= '1' && c <= '7').reduce((n, c) => n + Number(c), 0) : 0;
  // the headings the order asked for, in turn: did any point her into the wind?
  let heading = b.dir;
  let intoWind = false;
  for (const c of raw.replace(/^m\s*/, '')) {
    if (c === 'l') heading = heading === 1 ? 8 : heading - 1;
    else if (c === 'r') heading = heading === 8 ? 1 : heading + 1;
    else continue;
    if (pointOf(before.winddir, heading) === 'in irons') intoWind = true;
  }
  const fired = events.filter((e) => e.t === 'fire' && e.from === me).map((e) => ({
    side: e.side,
    load: e.load,
    range: e.range,
    hit: e.hit,
    rake: e.rake,
    initial: e.initial,
    fellShort: !!e.miss,
    landed: !e.miss && !!e.damage && Object.values(e.damage.table).some((n) => n > 0),
  }));
  return {
    turn: after.turn,
    via,
    raw,
    helm,
    // the helm stopped part of the order (turning into the wind, too fast, too far)
    helmCut: !!helm && helm.movebuf.length < raw.replace(/^m\s*/, '').length && !/^d$/.test(raw),
    intoWind,
    moved: b.row !== a.row || b.col !== a.col,
    squares,
    turned: b.dir !== a.dir,
    dirBefore: b.dir,
    dirAfter: a.dir,
    winddir: after.winddir,
    pointBefore: pointOf(before.winddir, b.dir),
    pointAfter: pointOf(after.winddir, a.dir),
    drifting: a.drift > 1, // the move prompt shows its ' quote
    driftedNow: events.some((e) => e.t === 'move' && e.drifted?.includes(me)),
    fullSails: !!a.FS,
    fired,
    loads: orders.load ?? null,
    orders,
    events,
    // the end of the action, and its result (the engine's checkEnd: win, struck, captured, …)
    over: !!after.over,
    result: after.result ?? null,
    won: !!after.result?.win,
    // the player's ship before and after the turn, and every other ship's
    mine: { before: shipView(b), after: shipView(a) },
    others: after.ships.filter((sp) => sp.index !== me).map((sp) => ({ index: sp.index, before: shipView(before.ships[sp.index]), after: shipView(sp) })),
    count: (t, pred = () => true) => events.filter((e) => e.t === t && pred(e)).length,
    windChanged: events.some((e) => e.t === 'wind'),
    odds: [0, 1].map((r) => broadsideOdds(after, a, r, 'hull')),
  };
}

/** The parts of a ship a lesson's checks read. */
function shipView(sp) {
  const s = sp.specs;
  return {
    dir: sp.dir, row: sp.row, col: sp.col, FS: sp.FS, struck: !!sp.struck, captured: sp.captured,
    hull: s.hull, crew: [s.crew1, s.crew2, s.crew3], guns: [s.gunL, s.gunR], car: [s.carL, s.carR],
    rig: [s.rig1, s.rig2, s.rig3, s.rig4], loadL: sp.loadL, loadR: sp.loadR, readyL: sp.readyL, readyR: sp.readyR,
    grapples: sp.ngrap, fouls: sp.nfoul, points: sp.points,
  };
}

const POINTS = ['running', 'quarter', 'beam', 'close-hauled', 'in irons', 'close-hauled', 'beam', 'quarter'];
export const pointOf = (winddir, dir) => POINTS[(((dir - winddir) % 8) + 8) % 8];

// ---------------------------------------------------------------------------
// The gauge's words: what a broadside's numbers mean, said plainly.
// ---------------------------------------------------------------------------

/** How hard a broadside lands, from its to-hit number (the row of the damage table it reads). */
export function weightWord(hit) {
  if (hit < 0) return 'falls short';
  if (hit <= 1) return 'glancing';
  if (hit <= 3) return 'solid';
  if (hit <= 6) return 'heavy';
  return 'crushing';
}

/** "lands 4 times in 6", "lands every time", "never lands". */
export function landsWord(chance) {
  const n = Math.round(chance * 6);
  if (n === 0) return 'never lands';
  if (n === 6) return 'lands every time';
  return `lands ${n} times in 6`;
}

/** The factor names the engine reports, in the words the School uses. */
export function factorWord(name) {
  if (name === 'range table') return 'range';
  if (name === 'rake table') return 'raking';
  if (name === 'initial broadside') return 'careful first load';
  if (name === 'heavy seas') return 'heavy seas';
  return name;
}
