// Re-verifies this engine against the owner's reference port
// (E:\Projects\BSDGames\bsdgames\robots\ports\procedural-web), which is
// itself already golden-tested turn for turn against the compiled BSD C
// (its tests/golden.test.js, run through scripts/oracle/ — WSL + gcc, not
// available in this environment). Rather than take that faithfulness on
// faith (prompt 16 §4: "re-run them here, don't take them on faith"), this
// file imports the reference engine directly, read-only, from outside the
// repo, and drives both engines through identical key streams, asserting
// the resulting state matches move by move. See docs/NOTES.md "Faithfulness".
//
// This is read-only use of the reference port as a test oracle, the same
// role the original C plays in the reference port's own oracle — no text
// from it is copied into this repo.
import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_CHEATS, advance, arrange, frameOf, heaps, liveRobots, newGame, screenRows, setCheat, tick } from '../src/engine/game.js';
import { hint } from '../src/engine/hints.js';
import { makeReplay, runReplay, stateHash } from '../src/engine/replay.js';

const REFERENCE = 'file:///E:/Projects/BSDGames/bsdgames/robots/ports/procedural-web/src/engine/game.js';

// The reference port may not be present on every machine that runs the
// suite (it lives outside the repo, read-only, at a path only this prompt
// is allowed to open). Skip gracefully rather than fail CI elsewhere.
let ref = null;
try {
  ref = await import(REFERENCE);
} catch {
  ref = null;
}

/** A fixed, state-blind key stream: every command the original accepts, cycled. */
function keyStream(length) {
  const cycle = Array.from('hjklyubn..wt', (c) => c.charCodeAt(0));
  return Array.from({ length }, (_, i) => cycle[i % cycle.length]);
}

function runBoth(seed, ai, turns) {
  // Two independent cursors over the *same* key values: if the two engines'
  // control flow genuinely matches, each consumes identically many bytes
  // per turn on its own, so the cursors never need to be forced together.
  // If they ever drifted apart, that drift would itself be the bug to find.
  const keys = keyStream(turns * 3); // generous: `w`/`t` can consume extra turns internally
  let mineAt = 0;
  let theirsAt = 0;
  const myNextKey = () => (mineAt < keys.length ? keys[mineAt++] : null);
  const theirNextKey = () => (theirsAt < keys.length ? keys[theirsAt++] : null);

  const mine = newGame({ seed, ai });
  const theirs = ref.newGame({ seed, ai });
  const results = [];
  for (let t = 0; t < turns; t++) {
    const a = advance(mine, myNextKey);
    const b = ref.advance(theirs, theirNextKey);
    results.push({
      myStatus: a.status,
      theirStatus: b.status,
      mine: { my: { ...mine.my }, score: mine.score, numRobots: mine.numRobots, dead: mine.dead, phase: mine.phase, robots: liveRobots(mine), heaps: heaps(mine) },
      theirs: { my: { ...theirs.my }, score: theirs.score, numRobots: theirs.numRobots, dead: theirs.dead, phase: theirs.phase, robots: ref.liveRobots(theirs), heaps: ref.heaps(theirs) },
    });
    if (a.status === 'over' || a.status === 'quit') break;
  }
  return results;
}

for (const seed of [1, 5, 9, 42, 1984]) {
  for (const ai of ['classic', 'coordinated', 'hunter']) {
    test(`seed=${seed} ai=${ai}: identical state turn by turn for 40 turns`, { skip: !ref }, () => {
      const steps = runBoth(seed, ai, 40);
      assert.ok(steps.length > 0);
      for (const step of steps) {
        assert.equal(step.myStatus, step.theirStatus);
        assert.deepEqual(step.mine, step.theirs);
      }
    });
  }
}

test('arrange() stages the same field as the reference for a hand-built scene', { skip: !ref }, () => {
  const spec = { my: [12, 30], robots: [[12, 27], [10, 33], [4, 12]], heaps: [[14, 26, 2]] };
  const mine = arrange(newGame({ seed: 1 }), spec);
  const theirsArranged = ref.arrange(ref.newGame({ seed: 1 }), spec);
  assert.deepEqual(frameOf(mine).robots, liveRobots(theirsArranged));
  assert.deepEqual(frameOf(mine).heaps, heaps(theirsArranged));
});

// ---------------------------------------------------------------------------
// Wider lock-step comparison. Both engines are fed the same bytes through the
// same driver; after every advance (and every tick) every observable field is
// compared, including the 24-row curses screen. Key streams come from a small
// seeded generator of our own, shaped after the scenario families the
// reference port's oracle recorded: plain moves, counts, runs, waits, teleports,
// the quit query, and uppercase commands. A byte of 0x01 stands for a real-time
// tick delivered while the engine is waiting for a key.
// ---------------------------------------------------------------------------

function seededUnit(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x9e3779b9) >>> 0;
    let t = a ^ (a >>> 16);
    t = Math.imul(t, 0x21f0aaad);
    t ^= t >>> 15;
    t = Math.imul(t, 0x735a2d97);
    t ^= t >>> 15;
    return (t >>> 0) / 4294967296;
  };
}

/** Builds a byte string from weighted command families. */
function keyScript(seed, length, weights = {}) {
  const unit = seededUnit(seed);
  const w = {
    step: 10, stay: 2, run: 1, count: 1, teleport: 0.6, junk: 0.4,
    wait: 0, quitNo: 0.1, redraw: 0.1, escape: 0.1, tick: 0, ...weights,
  };
  const families = Object.entries(w);
  const total = families.reduce((sum, [, v]) => sum + v, 0);
  const choose = (alphabet) => alphabet[Math.floor(unit() * alphabet.length)];
  let out = '';
  for (let i = 0; i < length; i++) {
    let roll = unit() * total;
    let family = families[families.length - 1][0];
    for (const [name, v] of families) {
      roll -= v;
      if (roll < 0) { family = name; break; }
    }
    switch (family) {
      case 'step': out += choose('hjklyubn'); break;
      case 'stay': out += choose('. '); break;
      case 'run': out += choose('HJKLYUBN>'); break;
      // counts go on single steps, stays and teleports; a counted run can
      // spin forever in the original once it is blocked
      case 'count': out += String(1 + Math.floor(unit() * 6)) + choose('hjklyubn.t'); break;
      case 'teleport': out += choose('tT'); break;
      case 'junk': out += choose('xz!?cCeg'); break;
      case 'wait': out += choose('wW'); break;
      case 'quitNo': out += choose('qQ') + choose('nN x'); break;
      case 'redraw': out += '\x0c'; break;
      case 'escape': out += String(1 + Math.floor(unit() * 4)) + '\x1b' + choose('hjkl.'); break;
      case 'tick': out += '\x01'; break;
      default: break;
    }
  }
  return out;
}

function observe(lib, s, status) {
  return {
    status,
    level: s.level, score: s.score, numRobots: s.numRobots, numScrap: s.numScrap,
    my: [s.my.y, s.my.x], dead: s.dead, waiting: s.waiting, waitBonus: s.waitBonus,
    count: s.count, running: s.running, turn: s.turn, phase: s.phase,
    robots: lib.liveRobots(s), heaps: lib.heaps(s),
    scrap: s.scrap.slice(0, s.numScrap).map((c) => [c.y, c.x]),
    screen: lib.screenRows(s),
  };
}

const MINE = { liveRobots, heaps, screenRows };
const THEIRS = ref ? { liveRobots: ref.liveRobots, heaps: ref.heaps, screenRows: ref.screenRows } : null;

/**
 * Plays `bytes` through both engines with the same driver and compares every
 * observable after each step. Returns the number of steps compared and the
 * local game so callers can run further checks on it.
 */
function lockstep(label, opts, bytes, { maxSteps = 4000, mutateMine } = {}) {
  const mine = newGame(opts);
  const theirs = ref.newGame(opts);
  if (mutateMine) mutateMine(mine);
  const cursor = { mine: 0, theirs: 0 };
  const feeder = (who) => () => {
    const at = cursor[who];
    if (at < bytes.length && bytes.charCodeAt(at) !== 1) { cursor[who] = at + 1; return bytes.charCodeAt(at); }
    return null;
  };
  const sameSnapshot = (statusA, statusB, step) => {
    const a = observe(MINE, mine, statusA);
    const b = observe(THEIRS, theirs, statusB);
    // cheats toggled on mine only change `cheated`, which observe() leaves out
    assert.deepEqual(a, b, `${label}: step ${step}`);
  };
  let steps = 0;
  for (; steps < maxSteps; steps++) {
    const a = advance(mine, feeder('mine'));
    const b = ref.advance(theirs, feeder('theirs'));
    assert.equal(a.status, b.status, `${label}: status at step ${steps}`);
    assert.deepEqual(a.events.map((e) => e.t), b.events.map((e) => e.t), `${label}: event kinds at step ${steps}`);
    sameSnapshot(a.status, b.status, steps);
    assert.equal(cursor.mine, cursor.theirs, `${label}: consumed bytes at step ${steps}`);
    if (a.status === 'over' || a.status === 'quit') break;
    if (a.status === 'blocked') {
      if (cursor.mine < bytes.length && bytes.charCodeAt(cursor.mine) === 1) {
        cursor.mine++;
        cursor.theirs++;
        const ta = tick(mine);
        const tb = ref.tick(theirs);
        assert.equal(ta.status, tb.status, `${label}: tick status at step ${steps}`);
        sameSnapshot(ta.status, tb.status, `${steps}/tick`);
        if (mine.phase !== 'play') break;
        continue;
      }
      break; // out of input
    }
  }
  assert.ok(steps < maxSteps, `${label}: ran out of steps without finishing`);
  assert.equal(stateHash(mine), stateHash(theirs), `${label}: final fingerprint`);
  assert.deepEqual(frameOf(mine).screen, ref.screenRows(theirs), `${label}: final frame screen`);
  return { mine, theirs, steps };
}

/** The game's own log, replayed from scratch, must land on the same fingerprint. */
function assertReplayRoundTrip(label, s) {
  const replay = makeReplay(s);
  const again = runReplay(replay);
  assert.equal(stateHash(again.state), stateHash(s), `${label}: replay fingerprint`);
  assert.equal(again.complete, true, `${label}: replay consumed the whole log`);
}

function lockstepFamily(name, opts, seeds, build, extra = {}) {
  for (const seed of seeds) {
    test(`lock-step ${name}, seed ${seed}`, { skip: !ref }, () => {
      const label = `${name}/${seed}`;
      const { mine } = lockstep(label, { seed, ...opts }, build(seed), extra);
      assertReplayRoundTrip(label, mine);
    });
  }
}

lockstepFamily('plain moves', {}, [1, 42, 1984, 31337], (s) => keyScript(s + 100, 220, { run: 0, count: 0, teleport: 0.3 }));
lockstepFamily('counts and escapes', {}, [7, 99], (s) => keyScript(s + 1100, 160, { count: 6, escape: 1 }));
lockstepFamily('runs', {}, [5, 2024], (s) => keyScript(s + 2100, 140, { run: 5, step: 4 }));
lockstepFamily('teleports', {}, [11, 12], (s) => keyScript(s + 3100, 120, { teleport: 6 }));
lockstepFamily('waits (safeWait off)', {}, [3, 17, 23, 404, 555], (s) => keyScript(s + 4100, 40) + 'w' + keyScript(s + 4200, 200, { wait: 0.3 }));
lockstepFamily('waits (safeWait on)', { safeWait: true }, [3, 17, 23, 404, 555], (s) => keyScript(s + 4100, 40) + 'w' + keyScript(s + 4200, 200, { wait: 0.3 }));
lockstepFamily('long mixed streams', {}, [8, 64, 128, 256, 1000, 4242], (s) => keyScript(s + 5100, 700, { wait: 0.15 }));
lockstepFamily('advance mode', { startLevel: 4 }, [2, 77], (s) => keyScript(s + 6100, 400, { wait: 0.3 }));
lockstepFamily('auto-teleport', { autoTeleport: true }, [6, 60, 600], (s) => keyScript(s + 7100, 500, { wait: 0.05, teleport: 0.1 }));
lockstepFamily('real-time with ticks', { realTime: true }, [21, 22, 23], (s) => keyScript(s + 8100, 300, { tick: 3, wait: 0.05 }));
lockstepFamily('uppercase commands', {}, [13], (s) => 'hhTllW' + keyScript(s, 60));

for (const ai of ['coordinated', 'hunter']) {
  lockstepFamily(`${ai} AI, mixed`, { ai }, [14, 15], (s) => keyScript(s + 9100, 300, { wait: 0.2 }));
}

for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
  test(`lock-step whole auto-bot game, seed ${seed}`, { skip: !ref }, () => {
    const { mine, steps } = lockstep(`autobot/${seed}`, { seed, autoBot: true, jump: true }, '', { maxSteps: 20000 });
    assert.equal(mine.phase, 'over');
    assert.ok(steps >= 1);
    assertReplayRoundTrip(`autobot/${seed}`, mine);
  });
}

test('lock-step auto-bot game that starts on level 4', { skip: !ref }, () => {
  const { mine } = lockstep('autobot-advance', { seed: 9, autoBot: true, startLevel: 4 }, '', { maxSteps: 20000 });
  assert.equal(mine.phase, 'over');
  assertReplayRoundTrip('autobot-advance', mine);
});

test('lock-step auto-bot game with auto-teleport', { skip: !ref }, () => {
  const { mine } = lockstep('autobot-autotele', { seed: 31, autoBot: true, autoTeleport: true }, '', { maxSteps: 20000 });
  assert.equal(mine.phase, 'over');
  assertReplayRoundTrip('autobot-autotele', mine);
});

test('lock-step quit query: q then n carries on, then q then y quits', { skip: !ref }, () => {
  const { mine } = lockstep('quit', { seed: 9 }, 'hjklqnQxlllqy');
  assert.equal(mine.phase, 'quit');
  assertReplayRoundTrip('quit', mine);
});

test('lock-step games driven by the hint planner reach deep levels identically', { skip: !ref }, () => {
  const plans = [
    [101, {}],
    [202, {}],
    [404, { startLevel: 4 }],
    [606, { autoTeleport: true }],
  ];
  for (const [seed, extra] of plans) {
    // Only the keys come from the planner; both engines then replay them blind.
    const probe = newGame({ seed, ...extra });
    let queued = null;
    const take = () => { const k = queued; queued = null; return k; };
    let bytes = '';
    while (probe.phase === 'play' && bytes.length < 250) {
      if (advance(probe, take).status !== 'blocked') continue;
      const h = hint(probe, { depth: 2 });
      const key = h ? h.advice.key : 't';
      bytes += key;
      queued = key.charCodeAt(0);
    }
    const { mine } = lockstep(`planner/${seed}`, { seed, ...extra }, bytes);
    assertReplayRoundTrip(`planner/${seed}`, mine);
  }
});

test('override flags left at their defaults change nothing against the reference', { skip: !ref }, () => {
  for (const seed of [3, 8, 64]) {
    const bytes = keyScript(seed + 5100, 400, { wait: 0.15 });
    lockstep(`defaults/${seed}`, { seed }, bytes);
  }
});

test('override flags toggled on and straight back off leave play identical to the reference', { skip: !ref }, () => {
  const toggle = (s) => {
    for (const key of Object.keys(DEFAULT_CHEATS)) {
      setCheat(s, key, key === 'revealTurns' ? 5 : true);
      setCheat(s, key, key === 'revealTurns' ? 0 : false);
    }
  };
  for (const seed of [3, 8, 64]) {
    const bytes = keyScript(seed + 5100, 400, { wait: 0.15 });
    const { mine } = lockstep(`toggled/${seed}`, { seed }, bytes, { mutateMine: toggle });
    assert.equal(mine.cheated, true, 'toggling marks the game as cheated');
  }
});

test('the final stateHash survives makeReplay/runReplay for every AI mode and option set', { skip: !ref }, () => {
  const optionSets = [{}, { ai: 'coordinated' }, { ai: 'hunter' }, { startLevel: 4 }, { autoTeleport: true }, { safeWait: true }, { realTime: true }];
  optionSets.forEach((extra, i) => {
    const seed = 500 + i;
    const bytes = keyScript(seed, 300, { wait: 0.15, tick: extra.realTime ? 3 : 0 });
    const { mine } = lockstep(`roundtrip/${i}`, { seed, ...extra }, bytes);
    assertReplayRoundTrip(`roundtrip/${i}`, mine);
  });
});
