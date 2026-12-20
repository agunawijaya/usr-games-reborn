// Robot AI variants. Classic is the default and mirrors the original (see
// fidelity.test.mjs); Coordinated and Hunter are opt-in modes tested here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, advance, arrange, liveRobots, eaten, canMove } from '../src/engine/game.js';

const keys = (s, str) => {
  let i = 0;
  const next = () => (i < str.length ? str.charCodeAt(i++) : null);
  const ev = [];
  for (let n = 0; n < 3000; n++) { const r = advance(s, next); ev.push(...r.events); if (r.status !== 'turn') break; }
  return ev;
};
const pos = (s) => liveRobots(s).map((r) => [r.y, r.x]);

test('classic is the default and walks straight into scrap', () => {
  const s = newGame({ seed: 1 });
  assert.equal(s.opts.ai, 'classic');
  arrange(s, { my: [10, 30], robots: [[10, 20]], heaps: [[10, 21, 2]] });
  keys(s, '.');
  assert.equal(s.score, 10);
  assert.equal(s.level, 2, 'the last robot died: next level');
});

test('coordinated: sidesteps scrap when a detour still gets strictly closer', () => {
  const s = arrange(newGame({ seed: 1, ai: 'coordinated' }), { my: [10, 30], robots: [[10, 20]], heaps: [[10, 21, 2]] });
  keys(s, '.');
  assert.equal(s.numRobots, 1, 'it did not die');
  const [[y, x]] = pos(s);
  assert.equal(x, 21);
  assert.ok(y === 9 || y === 11, `sidestepped diagonally to (${y},${x})`);
  assert.equal(y, 9, 'ties break in a fixed order (up-left first)');
});

test('coordinated: with no strictly-closer detour it charges into the heap', () => {
  // robot on the edge, heap between it and you on the same row, both diagonals blocked by scrap
  const s = arrange(newGame({ seed: 1, ai: 'coordinated' }), { my: [10, 30], robots: [[10, 20]], heaps: [[10, 21, 2], [9, 21, 2], [11, 21, 2]] });
  keys(s, '.');
  assert.equal(s.score, 10);
});

test('coordinated: robots still crash into each other', () => {
  const s = arrange(newGame({ seed: 1, ai: 'coordinated' }), { my: [10, 30], robots: [[9, 20], [11, 20]] });
  keys(s, '.');
  assert.equal(s.level, 2);
  assert.equal(s.score, 20);
});

test('coordinated: a wait always ends (every robot gets strictly closer each turn)', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const s = newGame({ seed, ai: 'coordinated' });
    const ev = keys(s, 'w');
    assert.ok(ev.some((e) => e.t === 'levelClear' || e.t === 'gameOver'), `seed ${seed}`);
  }
});

test('hunter-killer: the elite is the robot farthest from you and takes two steps', () => {
  const s = newGame({ seed: 12, ai: 'hunter' });
  const far = Math.max(...liveRobots(s).map((r) => Math.max(Math.abs(r.y - s.my.y), Math.abs(r.x - s.my.x))));
  const e = s.robots[s.elite];
  assert.equal(Math.max(Math.abs(e.y - s.my.y), Math.abs(e.x - s.my.x)), far);
  arrange(s, { my: [10, 30], robots: [[10, 20], [2, 2]], elite: 0 });
  const ev = keys(s, '.');
  const mv = ev.find((x) => x.t === 'robots').moves.find((m) => m.i === 0);
  assert.deepEqual([mv.to.y, mv.to.x], [10, 22]);
  assert.deepEqual([mv.via.y, mv.via.x], [10, 21]);
  assert.equal(mv.elite, true);
  assert.deepEqual(pos(s)[1], [3, 3], 'others move one step');
});

test('hunter-killer: the elite stops on scrap (and dies) or on you', () => {
  const s = arrange(newGame({ seed: 1, ai: 'hunter' }), { my: [10, 30], robots: [[10, 20]], heaps: [[10, 21, 2]], elite: 0 });
  keys(s, '.');
  assert.equal(s.score, 10, 'died on the scrap after one step');
  const k = arrange(newGame({ seed: 1, ai: 'hunter' }), { my: [10, 30], robots: [[10, 28]], elite: 0 });
  keys(k, 'w');
  assert.equal(k.dead, true);
});

test('hunter-killer: the safety net knows the elite reaches two squares', () => {
  const s = arrange(newGame({ seed: 1, ai: 'hunter' }), { my: [10, 30], robots: [[10, 27]], elite: 0 });
  assert.equal(eaten(s, 10, 29), true, 'two squares from the elite is covered');
  assert.equal(canMove(s, 0, -1), false);
  assert.equal(canMove(s, 0, 1), true);
  const plain = arrange(newGame({ seed: 1, ai: 'classic' }), { my: [10, 30], robots: [[10, 27]] });
  assert.equal(eaten(plain, 10, 29), false);
});

test('hunter-killer: the elite stays an ordinary +10 robot when it crashes', () => {
  const s = arrange(newGame({ seed: 1, ai: 'hunter' }), { my: [10, 30], robots: [[8, 20], [10, 22]], elite: 0 });
  // elite (8,20) -> (9,21) -> (10,22)?  the other robot leaves (10,22) for (10,23): no crash
  arrange(s, { my: [10, 30], robots: [[8, 20], [10, 21]], elite: 0 });
  keys(s, '.'); // elite -> (10,22); other -> (10,22): crash
  assert.equal(s.level, 2);
  assert.equal(s.score, 20);
});

test('unknown AI modes are rejected', () => {
  assert.throws(() => newGame({ ai: 'smart' }));
});
