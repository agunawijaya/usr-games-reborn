// Command-level rules of Pied Type: field bounds, every key, crashes, waits,
// counts, runs, quit, and the optional modes. Each test arranges a tiny scene
// and checks the outcome the BSD original produces for it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, advance, arrange, tick, screenRows, liveRobots, heaps, eaten } from '../src/engine/game.js';

// Feed a key string; returns all events and the last status.
function keys(s, str) {
  let i = 0;
  const next = () => (i < str.length ? str.charCodeAt(i++) : null);
  const all = [];
  let status;
  for (let n = 0; n < 5000; n++) {
    const r = advance(s, next);
    all.push(...r.events);
    status = r.status;
    if (r.status !== 'turn') break;
  }
  return { events: all, status, consumed: i };
}
const game = (o = {}) => newGame({ seed: 7, ...o });
const at = (s) => [s.my.y, s.my.x];
const cell = (s, y, x) => screenRows(s)[y][x];

test('the walkable field is rows 1-22 by columns 1-59; the frame is solid', () => {
  const s = arrange(game(), { my: [1, 1], robots: [[20, 50]] });
  for (const k of 'hkyub') {
    const { events, status } = keys(s, k);
    assert.equal(status, 'blocked');
    assert.ok(events.some((e) => e.t === 'beep'), `${k} beeps`);
    assert.deepEqual(at(s), [1, 1]);
  }
  arrange(s, { my: [22, 59], robots: [[2, 2]] });
  for (const k of 'jlnbu') {
    keys(s, k);
    assert.deepEqual(at(s), [22, 59], `${k} refused at the far corner`);
  }
  assert.equal(cell(s, 0, 0), '+');
  assert.equal(cell(s, 23, 60), '+');
  assert.equal(cell(s, 5, 60), '|');
});

test('each vi key steps once and every robot replies with one step toward you', () => {
  const dirs = { h: [0, -1], j: [1, 0], k: [-1, 0], l: [0, 1], y: [-1, -1], u: [-1, 1], b: [1, -1], n: [1, 1] };
  for (const [k, [dy, dx]] of Object.entries(dirs)) {
    const s = arrange(game(), { my: [11, 30], robots: [[3, 5]] });
    const r = keys(s, k);
    assert.equal(r.events.filter((e) => e.t === 'robots').length, 1);
    assert.deepEqual(at(s), [11 + dy, 30 + dx], k);
    const rob = liveRobots(s)[0];
    assert.deepEqual([rob.y, rob.x], [4, 6], `${k}: robot steps toward the player`);
  }
  const s = arrange(game(), { my: [11, 30], robots: [[11, 10], [2, 30], [20, 45]] });
  keys(s, '.');
  assert.deepEqual(liveRobots(s).map((r) => [r.y, r.x]), [[11, 11], [3, 30], [19, 44]]);
});

test('dot and space pass a turn, but both are refused beside a robot', () => {
  const s = arrange(game(), { my: [11, 30], robots: [[3, 3]] });
  keys(s, '.');
  keys(s, ' ');
  assert.deepEqual(at(s), [11, 30]);
  assert.equal(s.turn, 2);
  arrange(s, { my: [11, 30], robots: [[10, 29]] });
  const r = keys(s, '.');
  assert.equal(r.status, 'blocked');
  assert.ok(r.events.some((e) => e.t === 'beep'));
  assert.equal(s.dead, false);
});

test('a step is refused if it ends beside a robot, on one, or on scrap', () => {
  const s = arrange(game(), { my: [11, 30], robots: [[11, 32]], heaps: [[10, 30, 2]] });
  keys(s, 'l'); // (11,31) is next to the robot: it would step onto you
  assert.deepEqual(at(s), [11, 30]);
  keys(s, 'k'); // scrap
  assert.deepEqual(at(s), [11, 30]);
  assert.equal(s.dead, false);
  assert.equal(eaten(s, 11, 31), true);
});

test('two robots arriving on one square make a heap worth 20', () => {
  const s = arrange(game(), { my: [10, 30], robots: [[9, 20], [11, 20], [2, 2]] });
  const r = keys(s, '.');
  const ev = r.events.find((e) => e.t === 'robots');
  assert.equal(ev.killed, 2);
  assert.equal(ev.crashes.length, 1);
  assert.deepEqual([ev.crashes[0].y, ev.crashes[0].x, ev.crashes[0].onHeap], [10, 21, false]);
  assert.equal(s.score, 20);
  assert.equal(s.numRobots, 1);
  assert.equal(s.numScrap, 2);
  assert.deepEqual(heaps(s), [{ y: 10, x: 21, n: 2 }]);
  assert.equal(cell(s, 10, 21), '*');
  assert.equal(screenRows(s)[21].slice(62, 78), 'Score: 20       ');
});

test('a robot that walks into scrap dies there for 10 points', () => {
  const s = arrange(game(), { my: [10, 30], robots: [[10, 20], [2, 2]], heaps: [[10, 21, 2]] });
  const r = keys(s, '.');
  const ev = r.events.find((e) => e.t === 'robots');
  assert.deepEqual(ev.crashes.map((c) => [c.y, c.x, c.onHeap, c.members.length]), [[10, 21, true, 1]]);
  assert.equal(s.score, 10);
  assert.deepEqual(heaps(s), [{ y: 10, x: 21, n: 3 }]);
  assert.equal(s.field[10 * 60 + 21], 3);
});

test('robots passing through each other do not crash, only final squares count', () => {
  const s = arrange(game(), { my: [10, 30], robots: [[10, 28], [10, 29]] });
  // the rear robot steps into the square the front one leaves
  const r = keys(s, 'l');
  assert.equal(r.status, 'blocked'); // (10,31) is next to the robot at (10,29)? yes -> refused
  arrange(s, { my: [10, 40], robots: [[10, 28], [10, 29]] });
  keys(s, '.');
  assert.equal(s.numRobots, 2);
  assert.deepEqual(liveRobots(s).map((r) => [r.y, r.x]), [[10, 29], [10, 30]]);
});

test('w: robots keep coming, and a death ends the game with the epitaph', () => {
  const s = arrange(game(), { my: [10, 30], robots: [[10, 28], [3, 3]] });
  const r = keys(s, 'w');
  assert.equal(r.status, 'over');
  assert.equal(s.dead, true);
  const over = r.events.find((e) => e.t === 'gameOver');
  assert.equal(over.level, 1);
  assert.equal(s.level, 2, 'the original leaves Level one ahead after a death (main.c:171)');
  assert.equal(screenRows(s)[10].slice(30, 46), 'AARRrrgghhhh....');
});

test('w: clearing the level while waiting pays one point per robot that crashed meanwhile', () => {
  const s = arrange(game(), { my: [10, 30], robots: [[9, 20], [11, 20], [5, 25], [15, 25]] });
  // pairs meet at (10,21) on turn 1 and at (10,29)? no: (5,25)->..., (15,25)->... meet at (10,30)=you
  arrange(s, { my: [10, 30], robots: [[9, 20], [11, 20], [6, 24], [14, 24]] });
  const r = keys(s, 'w');
  const clear = r.events.find((e) => e.t === 'levelClear');
  assert.ok(clear, 'level cleared');
  const bonus = r.events.find((e) => e.t === 'bonus');
  assert.deepEqual([bonus.kind, bonus.amount], ['wait', 4]);
  assert.equal(s.score, 40 + 4);
  assert.equal(s.level, 2);
  assert.equal(s.numRobots, 20);
  assert.equal(screenRows(s)[22].slice(62, 75), 'Wait bonus: 4');
  keys(s, '.'); // the bonus line is wiped after the next turn (play_level.c:83-88)
  assert.equal(screenRows(s)[22].slice(62, 75), '             ');
});

test('robots already crashed when w is pressed add nothing to the bonus', () => {
  const s = arrange(game(), { my: [10, 30], robots: [[9, 20], [11, 20], [8, 10], [12, 10]] });
  keys(s, '.'); // first pair crashes now: +20, no bonus; the second pair meets next turn
  const r = keys(s, 'w');
  assert.equal(r.events.find((e) => e.t === 'bonus').amount, 2);
  assert.equal(s.score, 40 + 2);
});

test('advance mode starts on level 4 with 40 robots and pays 600 for clearing it', () => {
  const s = newGame({ seed: 3, startLevel: 4 });
  assert.equal(s.level, 4);
  assert.equal(s.numRobots, 40);
  arrange(s, { my: [10, 30], robots: [[9, 20], [11, 20]] });
  const r = keys(s, 'w');
  assert.deepEqual(r.events.filter((e) => e.t === 'bonus').map((e) => [e.kind, e.amount]), [['advance', 600], ['wait', 2]]);
  assert.equal(s.score, 20 + 600 + 2);
  const rows = screenRows(s);
  assert.equal(rows[22].slice(62, 80).trimEnd(), 'Advance bonus: 600');
  assert.equal(rows[23].slice(62, 80).trimEnd(), 'Wait bonus: 2');
  // dying on level 4 pays nothing
  const d = newGame({ seed: 3, startLevel: 4 });
  arrange(d, { my: [10, 30], robots: [[10, 29]] });
  keys(d, 'w');
  assert.equal(d.score, 0);
});

test('robots per level: ten a level, capped at forty', () => {
  for (const [lv, n] of [[1, 10], [2, 20], [3, 30], [4, 40], [5, 40], [9, 40]]) {
    assert.equal(newGame({ seed: lv, startLevel: lv }).numRobots, n);
  }
});

test('t jumps to a seeded random empty square, then the robots move', () => {
  const s = game();
  const before = at(s);
  const r = keys(s, 't');
  const tp = r.events.find((e) => e.t === 'teleport');
  assert.deepEqual([tp.from.y, tp.from.x], before);
  assert.deepEqual([tp.to.y, tp.to.x], at(s));
  assert.equal(r.events.filter((e) => e.t === 'robots').length, 1);
  const s2 = game();
  keys(s2, 'T');
  assert.deepEqual(at(s2), at(s), 'T is t, and the landing is seeded');
});

test('a digit prefix repeats a command, so 3t teleports three times', () => {
  const s = arrange(game(), { my: [11, 10], robots: [[2, 58]] });
  keys(s, '5l');
  assert.deepEqual(at(s), [11, 15]);
  assert.equal(s.turn, 5);
  const t = game();
  const r = keys(t, '3t');
  assert.equal(r.events.filter((e) => e.t === 'teleport').length, 3);
  const z = arrange(game(), { my: [11, 10], robots: [[2, 58]] });
  keys(z, '0l');
  assert.deepEqual(at(z), [11, 11], '0 as a count means once');
});

test('a refused step inside a count beeps and drops the remaining count', () => {
  const s = arrange(game(), { my: [11, 56], robots: [[2, 2]] });
  const r = keys(s, '9l');
  assert.deepEqual(at(s), [11, 59]);
  assert.ok(r.events.some((e) => e.t === 'beep'));
  assert.equal(s.count, 0);
});

test('ESC mid-count keeps the count and replays the previous counted key (a quirk of the original)', () => {
  const s = arrange(game(), { my: [11, 10], robots: [[2, 58]] });
  keys(s, '2j'); // Cnt_move = 'j'
  assert.deepEqual(at(s), [13, 10]);
  keys(s, '3\x1bl'); // Count = 3, ESC, then 'l' once, then the stale 'j' twice
  assert.deepEqual(at(s), [15, 11]);
});

test('runs halt before danger, never kill you, and end silently when blocked', () => {
  const s = arrange(game(), { my: [11, 10], robots: [[11, 40]] });
  const r = keys(s, 'L');
  assert.equal(s.dead, false);
  const rob = liveRobots(s)[0];
  assert.ok(Math.max(Math.abs(rob.y - s.my.y), Math.abs(rob.x - s.my.x)) >= 2, 'stopped before a robot could reach');
  assert.ok(r.events.some((e) => e.t === 'runStop'));
  assert.ok(!r.events.some((e) => e.t === 'beep'));
  const w = arrange(game(), { my: [11, 50], robots: [[2, 2]] });
  keys(w, 'L');
  assert.deepEqual(at(w), [11, 59], 'runs to the edge');
});

test('> idles until a robot is adjacent, and never gets you killed', () => {
  const s = arrange(game(), { my: [11, 30], robots: [[11, 20]] });
  keys(s, '>');
  assert.equal(s.dead, false);
  assert.deepEqual(at(s), [11, 30]);
  assert.deepEqual([liveRobots(s)[0].y, liveRobots(s)[0].x], [11, 29]);
  assert.equal(s.turn, 9);
});

test('a count in front of a run: the C loops forever, this engine just finishes the run', () => {
  // The original never leaves the loop once a counted run is blocked; here the
  // run ends like an uncounted one, with the same stop square and turn count.
  const counted = game();
  keys(counted, '99L');
  const plain = game();
  keys(plain, 'L');
  assert.deepEqual(at(counted), at(plain), 'same stop as a plain run');
  assert.equal(counted.turn, plain.turn);
  assert.equal(counted.count, 0);
  assert.equal(counted.running, false);
});

test('q asks Really quit?; any key but y carries on and y leaves without an epitaph', () => {
  const s = game();
  let r = keys(s, 'q');
  assert.equal(r.status, 'blocked');
  assert.equal(screenRows(s)[22].slice(62, 74), 'Really quit?');
  r = keys(s, 'n');
  assert.equal(r.status, 'blocked');
  assert.equal(screenRows(s)[22].slice(62, 74).trim(), '');
  assert.equal(s.phase, 'play');
  r = keys(s, 'Qy');
  assert.equal(r.status, 'quit');
  assert.equal(s.phase, 'quit');
  assert.ok(!screenRows(s).join('').includes('AARR'));
});

test('an unknown key beeps and clears the count; ^L changes nothing', () => {
  const s = game();
  let r = keys(s, 'x');
  assert.ok(r.events.some((e) => e.t === 'beep'));
  assert.equal(s.turn, 0);
  r = keys(s, '\x0c');
  assert.equal(r.events.length, 0);
  assert.equal(s.turn, 0);
});

test('auto-teleport: with every neighbour covered you jump without a key press', () => {
  const s = arrange(newGame({ seed: 5, autoTeleport: true }), { my: [11, 30], robots: [[10, 30], [12, 30]] });
  const r = advance(s, () => null);
  assert.equal(r.status, 'turn');
  assert.ok(r.events.some((e) => e.t === 'teleport' && e.auto));
});

test('auto-bot: plays on its own, never waiting for input, until it dies', () => {
  const s = newGame({ seed: 4, autoBot: true });
  let n = 0;
  while (s.phase === 'play' && n++ < 10000) assert.notEqual(advance(s, () => null).status, 'blocked');
  assert.equal(s.phase, 'over');
});

test('real-time: a tick moves the robots while you stand still', () => {
  const s = arrange(newGame({ seed: 5, realTime: true }), { my: [11, 30], robots: [[11, 20]] });
  assert.equal(tick(s).ignored, true, 'no tick unless the game is waiting for a key');
  assert.equal(advance(s, () => null).status, 'blocked');
  tick(s);
  assert.deepEqual([liveRobots(s)[0].y, liveRobots(s)[0].x], [11, 21]);
  assert.deepEqual(at(s), [11, 30]);
  const off = arrange(newGame({ seed: 5 }), { my: [11, 30], robots: [[11, 20]] });
  advance(off, () => null);
  tick(off);
  assert.deepEqual([liveRobots(off)[0].y, liveRobots(off)[0].x], [11, 20], 'ignored without -r');
});

test('board invariants survive every turn of many random games', () => {
  for (let seed = 1; seed <= 60; seed++) {
    let r = seed * 2654435761 >>> 0;
    const rand = () => ((r = (Math.imul(r, 1103515245) + 12345) >>> 0) >>> 16) / 65536;
    const cmds = 'hjklyubn..>HJKLt';
    let str = '';
    for (let i = 0; i < 300; i++) str += rand() < 0.01 ? 'w' : cmds[Math.floor(rand() * cmds.length)];
    const s = newGame({ seed });
    let i = 0;
    const next = () => (i < str.length ? str.charCodeAt(i++) : null);
    for (let t = 0; t < 2000 && s.phase === 'play'; t++) {
      if (advance(s, next).status === 'blocked') break;
      if (s.phase !== 'play') break;
      const f = new Int8Array(23 * 60);
      const seen = new Set();
      let live = 0;
      for (const rb of s.robots) {
        if (rb.y < 0) continue;
        live++;
        assert.ok(rb.y >= 1 && rb.y <= 22 && rb.x >= 1 && rb.x <= 59, 'robot inside the field');
        assert.ok(!seen.has(rb.y * 60 + rb.x), 'no two live robots share a square');
        seen.add(rb.y * 60 + rb.x);
        f[rb.y * 60 + rb.x]++;
      }
      for (let k = 0; k < s.numScrap; k++) f[s.scrap[k].y * 60 + s.scrap[k].x]++;
      assert.deepEqual(Array.from(f), Array.from(s.field), 'Field is the occupancy count');
      assert.equal(live, s.numRobots);
      for (const h of heaps(s)) assert.ok(h.n >= 2 && s.field[h.y * 60 + h.x] >= 2);
      assert.equal(s.field[s.my.y * 60 + s.my.x], 0, 'you never share a square');
      assert.ok(s.my.y >= 1 && s.my.y <= 22 && s.my.x >= 1 && s.my.x <= 59);
    }
  }
});

test('safe wait (opt-in extension): w stops before a robot can reach you', () => {
  const risky = arrange(game(), { my: [10, 30], robots: [[10, 27]] });
  keys(risky, 'w');
  assert.equal(risky.dead, true, 'default: the original risky wait');
  const s = arrange(newGame({ seed: 7, safeWait: true }), { my: [10, 30], robots: [[10, 27], [9, 20], [11, 20]] });
  const r = keys(s, 'w');
  assert.equal(s.dead, false);
  assert.ok(r.events.some((e) => e.t === 'waitStop'));
  assert.equal(s.waiting, false);
  assert.equal(s.waitBonus, 2, 'the bonus earned before the stop is kept');
  assert.equal(r.status, 'blocked', 'the turn comes back to you');
});

test('safe wait: refused without spending a turn when a robot is already adjacent', () => {
  const s = arrange(newGame({ seed: 7, safeWait: true }), { my: [10, 30], robots: [[10, 29], [2, 2]] });
  const r = keys(s, 'w');
  assert.equal(r.status, 'blocked');
  assert.ok(r.events.some((e) => e.t === 'beep' && e.why === 'unsafeWait'));
  assert.equal(s.waiting, false);
  assert.equal(s.turn, 0);
  assert.equal(s.dead, false);
});

test('safe wait never gets you killed, in any AI mode', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const ai = ['classic', 'coordinated', 'hunter'][seed % 3];
    const s = newGame({ seed, safeWait: true, ai, startLevel: 1 + (seed % 4) });
    for (let k = 0; k < 6 && s.phase === 'play'; k++) keys(s, k % 2 ? 'w' : 'hjkl'[seed % 4]);
    assert.equal(s.dead, false, `seed ${seed} ${ai}`);
  }
});
