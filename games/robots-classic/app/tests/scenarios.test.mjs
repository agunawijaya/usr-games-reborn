// End-to-end scenarios at the engine level: start and quit, scores, movement,
// crashes, levels, death, teleport, waiting, the optional modes, the score
// screen layout and replay. One short test per scenario.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, advance, arrange, liveRobots, screenRows } from '../src/engine/game.js';
import { makeReplay, runReplay, stateHash } from '../src/engine/replay.js';
import { insertScore, parseTable, classicTableLines } from '../src/engine/scores.js';

const keys = (s, str) => {
  let i = 0;
  const next = () => (i < str.length ? str.charCodeAt(i++) : null);
  const ev = [];
  let st;
  for (let n = 0; n < 3000; n++) { const r = advance(s, next); ev.push(...r.events); st = r.status; if (r.status !== 'turn') break; }
  return { ev, st };
};

test('scenario: a fresh game shows ten robots and quits on q then y', () => {
  const s = newGame({ seed: 1 });
  assert.equal(liveRobots(s).length, 10);
  assert.ok(screenRows(s).join('').includes('@'));
  assert.equal(keys(s, 'qy').st, 'quit');
});

test('scenario: the score table starts empty and records a game', () => {
  assert.deepEqual(parseTable(''), []);
  assert.deepEqual(parseTable('not json'), []);
  const { table, rank } = insertScore(parseTable('[]'), { score: 30, level: 1, name: 'ken' });
  assert.equal(rank, 0);
  assert.equal(JSON.parse(JSON.stringify(table))[0].score, 30);
});

test('scenario: each direction moves you and the robots answer', () => {
  const s = arrange(newGame({ seed: 1 }), { my: [11, 30], robots: [[2, 2]] });
  keys(s, 'l');
  assert.deepEqual([s.my.y, s.my.x], [11, 31]);
  assert.deepEqual([liveRobots(s)[0].y, liveRobots(s)[0].x], [3, 3]);
  for (const k of 'hkjyubn') keys(s, k);
  assert.deepEqual([s.my.y, s.my.x], [11, 30]);
});

test('scenario: moves off the field are refused', () => {
  const s = arrange(newGame({ seed: 1 }), { my: [1, 1], robots: [[20, 50]] });
  keys(s, 'hk');
  assert.deepEqual([s.my.y, s.my.x], [1, 1]);
});

test('scenario: two robots collide into one heap worth 20', () => {
  const s = arrange(newGame({ seed: 1 }), { my: [10, 30], robots: [[9, 20], [11, 20], [3, 3]] });
  keys(s, '.');
  assert.equal(s.score, 20);
  assert.equal(screenRows(s)[10][21], '*');
});

test('scenario: a robot into scrap scores 10', () => {
  const s = arrange(newGame({ seed: 1 }), { my: [10, 30], robots: [[10, 19], [3, 3]], heaps: [[10, 21, 2]] });
  keys(s, '..');
  assert.equal(s.score, 10);
});

test('scenario: clearing a level brings level 2 with 20 robots', () => {
  const s = arrange(newGame({ seed: 1 }), { my: [10, 30], robots: [[9, 20], [11, 20]] });
  keys(s, '.');
  assert.equal(s.level, 2);
  assert.equal(s.numRobots, 20);
});

test('scenario: death writes the epitaph at your square and ends the game', () => {
  const s = arrange(newGame({ seed: 1 }), { my: [10, 30], robots: [[10, 28]] });
  const { ev } = keys(s, 'w');
  assert.ok(ev.some((e) => e.t === 'gameOver'));
  assert.equal(screenRows(s)[10].slice(30, 46), 'AARRrrgghhhh....');
});

test('scenario: teleport leaves the old square and lands on an empty one', () => {
  const s = newGame({ seed: 4 });
  const { ev } = keys(s, 't');
  const tp = ev.find((e) => e.t === 'teleport');
  assert.ok(tp);
  assert.equal(screenRows(s)[tp.from.y][tp.from.x] === '@', tp.from.y === tp.to.y && tp.from.x === tp.to.x);
});

test('scenario: waiting lets robots move alone and pays the wait bonus at the end', () => {
  const s = arrange(newGame({ seed: 1 }), { my: [10, 30], robots: [[9, 18], [11, 18], [3, 26], [3, 34]], heaps: [] });
  const { ev } = keys(s, 'w');
  const b = ev.find((e) => e.t === 'bonus');
  assert.ok(b && b.kind === 'wait' && b.amount === 4, JSON.stringify(ev.filter((e) => e.t !== 'robots')));
});

test('scenario: auto-teleport replaces certain death', () => {
  const s = arrange(newGame({ seed: 5, autoTeleport: true }), { my: [11, 30], robots: [[10, 30], [12, 30]] });
  const r = advance(s, () => null);
  assert.ok(r.events.some((e) => e.t === 'teleport' && e.auto));
});

test('scenario: advance mode starts at level 4 and pays 600 for clearing it', () => {
  const s = newGame({ seed: 2, startLevel: 4 });
  assert.equal(s.level, 4);
  assert.equal(s.score, 0, 'the original pays the bonus on clearing, not at the start');
  arrange(s, { my: [10, 30], robots: [[9, 20], [11, 20]] });
  keys(s, '.');
  assert.equal(s.score, 620);
});

test('scenario: the auto-bot plays by itself', () => {
  const s = newGame({ seed: 8, autoBot: true });
  let turns = 0;
  while (s.phase === 'play' && turns < 20000) { assert.notEqual(advance(s, () => null).status, 'blocked'); turns++; }
  assert.equal(s.phase, 'over');
  assert.ok(turns > 5);
});

test('scenario: the classic score screen layout', () => {
  const lines = classicTableLines([{ score: 250, name: 'ken', level: 3 }, { score: 120, name: 'zoulas', level: 2, autoBot: true }]);
  // score.c:165  "%5.5s %5.5s %-9.9s %-8.8s %5.5s"
  assert.equal(lines[0], [' Rank', 'Score', 'User'.padEnd(9), ' '.padEnd(8), 'Level'].join(' '));
  // score.c:174  "%5ld %5d %-8.8s %-9.9s %5d"
  assert.equal(lines[1], ['    1', '  250', 'ken'.padEnd(8), ''.padEnd(9), '    3'].join(' '));
  assert.equal(lines[2], ['    2', '  120', 'zoulas'.padEnd(8), '(autobot)', '    2'].join(' '));
});

test('scenario: same seed, same layout', () => {
  assert.equal(stateHash(newGame({ seed: 42 })), stateHash(newGame({ seed: 42 })));
});

test('scenario: replaying the log ends in the same state', () => {
  const s = newGame({ seed: 77 });
  keys(s, 'lllkkkyyytllll.....jjjj');
  const again = runReplay(makeReplay(s));
  assert.equal(stateHash(again.state), stateHash(s));
});
