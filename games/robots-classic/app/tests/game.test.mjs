import assert from 'node:assert/strict';
import test from 'node:test';
import {
  advance, arrange, dangerMap, eaten, frameOf, heaps, liveRobots, newGame, predictSteps,
} from '../src/engine/game.js';

const keysOf = (str) => {
  const chars = Array.from(str, (c) => c.charCodeAt(0));
  let i = 0;
  return () => (i < chars.length ? chars[i++] : null);
};

// ---------------------------------------------------------- newGame / makeLevel

test('newGame is deterministic: the same seed lays out the same forme every time', () => {
  const a = newGame({ seed: 5 });
  const b = newGame({ seed: 5 });
  assert.deepEqual(liveRobots(a), liveRobots(b));
  assert.deepEqual(a.my, b.my);
});

test('newGame places exactly min(level * 10, 40) robots, never on top of each other or you', () => {
  for (const level of [1, 2, 3, 4, 7]) {
    const s = newGame({ seed: 3, startLevel: level });
    assert.equal(s.numRobots, Math.min(level * 10, 40));
    const seen = new Set();
    for (const r of liveRobots(s)) {
      const key = `${r.y},${r.x}`;
      assert.equal(seen.has(key), false);
      seen.add(key);
    }
    assert.equal(seen.has(`${s.my.y},${s.my.x}`), false);
  }
});

test('newGame keeps every robot and the player inside the playable field (rows 1-22, cols 1-59)', () => {
  const s = newGame({ seed: 11, startLevel: 4 });
  for (const r of liveRobots(s)) {
    assert.ok(r.y >= 1 && r.y <= 22);
    assert.ok(r.x >= 1 && r.x <= 59);
  }
});

test('newGame picks the hunter-killer elite as the robot farthest from you (Chebyshev distance)', () => {
  const s = newGame({ seed: 6, ai: 'hunter' });
  assert.ok(s.elite >= 0);
  const dist = (r) => Math.max(Math.abs(r.y - s.my.y), Math.abs(r.x - s.my.x));
  const eliteDist = dist(s.robots[s.elite]);
  for (const r of liveRobots(s)) assert.ok(dist(r) <= eliteDist);
});

// ---------------------------------------------------------- doMove / eaten

test('doMove refuses a move onto a robot', () => {
  const s = arrange(newGame({ seed: 1 }), { my: [12, 30], robots: [[12, 31]] });
  const before = { ...s.my };
  advance(s, keysOf('l')); // step right, onto the robot
  assert.deepEqual(s.my, before); // refused: do_move checks field[] first
});

test('doMove refuses a move into a square a robot could reach next turn', () => {
  // A robot at (12, 30) is a neighbour of (12, 31): stepping there from (12, 32)
  // would put you somewhere that robot could step onto, so it is refused too.
  const s = arrange(newGame({ seed: 1 }), { my: [12, 32], robots: [[12, 30]] });
  assert.equal(eaten(s, 12, 31), true);
  const before = { ...s.my };
  advance(s, keysOf('h'));
  assert.deepEqual(s.my, before);
});

test('doMove accepts a move the anti-typo rule allows, and moves robots one step toward you', () => {
  const s = arrange(newGame({ seed: 1 }), { my: [12, 30], robots: [[5, 5]] });
  advance(s, keysOf('l'));
  assert.deepEqual(s.my, { y: 12, x: 31 });
  const r = liveRobots(s)[0];
  assert.deepEqual(r, { i: 0, y: 6, x: 6, elite: false });
});

test('"." and space stay in place and still let robots close in', () => {
  const s = arrange(newGame({ seed: 1 }), { my: [12, 30], robots: [[12, 20]] });
  advance(s, keysOf('.'));
  assert.deepEqual(s.my, { y: 12, x: 30 });
  assert.deepEqual(liveRobots(s)[0], { i: 0, y: 12, x: 21, elite: false });
});

// ---------------------------------------------------------- crashes and scoring

// Both tests below add a distant "bystander" robot that survives the turn,
// purely so numRobots does not hit 0 — clearing every robot ends the level
// immediately (see "clearing every robot" below), which would wipe the very
// heap/score state these tests want to inspect afterward.

test('wrecks two robots that land on the same square into one scrap heap, +10 each', () => {
  // Neither (10, 29) nor (10, 31) starts adjacent to you (so "stay" is not
  // itself refused by the anti-typo rule), but both close by one step
  // toward (12, 30) and meet at (11, 30).
  const s = arrange(newGame({ seed: 1 }), { my: [12, 30], robots: [[10, 29], [10, 31], [1, 1]] });
  const r = advance(s, keysOf('.'));
  const robots = r.events.find((e) => e.t === 'robots');
  assert.equal(robots?.t, 'robots');
  assert.equal(robots.killed, 2);
  assert.equal(robots.crashes.length, 1);
  assert.deepEqual(
    { y: robots.crashes[0].y, x: robots.crashes[0].x, members: robots.crashes[0].members },
    { y: 11, x: 30, members: [0, 1] },
  );
  assert.equal(s.score, 20);
  assert.equal(s.numRobots, 1);
  assert.deepEqual(heaps(s), [{ y: 11, x: 30, n: 2 }]);
  assert.equal(s.dead, false); // the crash was a square away from you
});

test('a robot that walks onto existing scrap is wrecked too (the heap keeps growing)', () => {
  // (11, 32) closes to (12, 31) in one step — exactly the heap's square.
  const s = arrange(newGame({ seed: 1 }), { my: [12, 30], robots: [[11, 32], [1, 1]], heaps: [[12, 31, 2]] });
  advance(s, keysOf('.'));
  assert.equal(s.numRobots, 1);
  assert.deepEqual(heaps(s), [{ y: 12, x: 31, n: 3 }]);
});

test('a robot landing on you kills you (via the risky "w", which skips the per-turn anti-typo check)', () => {
  const s = arrange(newGame({ seed: 1, safeWait: false }), { my: [12, 30], robots: [[12, 28]] });
  advance(s, keysOf('w')); // turn 1: (12,28) -> (12,29); still waiting
  advance(s, keysOf('w')); // turn 2: (12,29) -> (12,30) = you
  assert.equal(s.dead, true);
});

test('clearing every robot ends the level and advances Level', () => {
  const s = arrange(newGame({ seed: 1 }), { my: [12, 30], robots: [[10, 29], [10, 31]] });
  advance(s, keysOf('.'));
  assert.equal(s.level, 2); // finishLevel ran: numRobots hit 0
});

// ---------------------------------------------------------- wait, teleport, safe wait

test('safe wait (default) refuses "w" when a robot already stands next to you', () => {
  const s = arrange(newGame({ seed: 1, safeWait: true }), { my: [12, 30], robots: [[12, 31]] });
  const r = advance(s, keysOf('w'));
  assert.equal(s.waiting, false);
  assert.ok(r.events.some((e) => e.t === 'beep' && e.why === 'unsafeWait'));
});

test("the original's risky w (safeWait: false) lets you wait into a robot that is already adjacent", () => {
  const s = arrange(newGame({ seed: 1, safeWait: false }), { my: [12, 30], robots: [[12, 31]] });
  advance(s, keysOf('w'));
  assert.equal(s.waiting, true);
});

test('teleport moves you to a cell with no robot on it', () => {
  const s = newGame({ seed: 20 });
  const from = { ...s.my };
  advance(s, keysOf('t'));
  assert.notDeepEqual(s.my, from);
  assert.equal(s.field[s.my.y * 60 + s.my.x], 0);
});

// ---------------------------------------------------------- AI variants

test('coordinated robots sidestep a heap only when the detour still gets strictly closer', () => {
  const s = arrange(newGame({ seed: 1, ai: 'coordinated' }), { my: [12, 30], robots: [[12, 29]], heaps: [[12, 30, 2]] });
  advance(s, keysOf('.'));
  const r = liveRobots(s)[0];
  assert.ok(r);
  assert.ok(r.y !== 12 || r.x !== 30); // did not walk onto the heap
});

test("hunter-killer's elite takes two greedy steps a turn", () => {
  const s = arrange(newGame({ seed: 1, ai: 'hunter' }), { my: [12, 30], robots: [[12, 20]], elite: 0 });
  advance(s, keysOf('.'));
  const r = liveRobots(s)[0];
  // one ordinary step is 1 cell; the elite should have closed by 2
  assert.equal(30 - r.x, 8); // started 10 away, two greedy steps -> 8 away
});

// ---------------------------------------------------------- danger map and preview

test('dangerMap flags exactly the eaten() cells, and nothing already occupied', () => {
  const s = arrange(newGame({ seed: 1 }), { my: [12, 30], robots: [[12, 28]] });
  const map = dangerMap(s);
  for (let y = 1; y < 23; y++) {
    for (let x = 1; x < 60; x++) {
      const occupied = s.field[y * 60 + x] > 0;
      assert.equal(map[y * 60 + x], occupied ? 0 : eaten(s, y, x) ? 1 : 0);
    }
  }
});

test('predictSteps reports the same moves/crashes that actually happen next turn', () => {
  const s = arrange(newGame({ seed: 1 }), { my: [12, 30], robots: [[10, 29], [10, 31], [1, 1]] });
  const pred = predictSteps(s, s.my.y, s.my.x);
  assert.equal(pred.crashes.length, 1);
  advance(s, keysOf('.'));
  assert.equal(s.numRobots, 1); // the bystander lives; the predicted pair did not
});

// ---------------------------------------------------------- frameOf

test('frameOf carries the epitaph square only once the game is over', () => {
  const alive = newGame({ seed: 1 });
  assert.equal(frameOf(alive).epitaph, null);
  const s = arrange(newGame({ seed: 1, safeWait: false }), { my: [12, 30], robots: [[12, 28]] });
  advance(s, keysOf('w'));
  advance(s, keysOf('w'));
  assert.equal(s.phase, 'over');
  assert.deepEqual(frameOf(s).epitaph, { y: 12, x: 30 });
});
