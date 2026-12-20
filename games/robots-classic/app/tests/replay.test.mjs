// Deterministic replay: a seed plus the bytes the engine consumed rebuild the
// whole game, turn for turn.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, advance, tick } from '../src/engine/game.js';
import { makeReplay, runReplay, stateHash } from '../src/engine/replay.js';

function randomGame(seed, opts = {}) {
  let r = (seed * 747796405 + 2891336453) >>> 0;
  const rand = () => ((r = (Math.imul(r, 1664525) + 1013904223) >>> 0) / 4294967296);
  const cmds = 'hjklyubn.hjklyubn>HJKLtt3l5j2.xqn';
  const s = newGame({ seed, ...opts });
  const hashes = [stateHash(s)];
  // In real-time games the player sometimes sits idle: the engine blocks
  // and a tick fires (the only moment the original's alarm can go off).
  const next = () => {
    if (opts.realTime && rand() < 0.15) return null;
    if (rand() < 0.004) return 119; // w
    return cmds.charCodeAt(Math.floor(rand() * cmds.length));
  };
  for (let t = 0; t < 1500 && s.phase === 'play'; t++) {
    const res = advance(s, next);
    if (res.status === 'blocked') { tick(s); hashes.push(stateHash(s)); continue; }
    if (res.status === 'turn' || res.status === 'over') hashes.push(stateHash(s));
  }
  return { s, hashes };
}

test('one seed always deals the same opening level', () => {
  for (const seed of [1, 42, 99999]) {
    const a = newGame({ seed }), b = newGame({ seed });
    assert.deepEqual(a.robots, b.robots);
    assert.deepEqual(a.my, b.my);
  }
  assert.notDeepEqual(newGame({ seed: 1 }).robots, newGame({ seed: 2 }).robots);
});

test('replaying a log reproduces every turn of the game', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const opts = seed % 5 === 0 ? { ai: 'hunter' } : seed % 7 === 0 ? { ai: 'coordinated', startLevel: 4 } : seed % 3 === 0 ? { realTime: true } : {};
    const { s, hashes } = randomGame(seed, opts);
    const rep = makeReplay(s);
    const again = runReplay(rep);
    assert.equal(stateHash(again.state), stateHash(s), `seed ${seed}`);
    assert.equal(again.complete, true);
    assert.equal(again.state.score, s.score);
    assert.equal(again.state.phase, s.phase);
    // each per-turn fingerprint seen live shows up again in the same order
    const replayed = [];
    const x = newGame(rep.opts);
    let i = 0;
    const log = rep.log;
    replayed.push(stateHash(x));
    const next = () => (i < log.length && log.charCodeAt(i) !== 1 ? log.charCodeAt(i++) : null);
    for (let n = 0; n < 5000 && x.phase === 'play'; n++) {
      const r = advance(x, next);
      if (r.status === 'blocked') {
        if (i < log.length && log.charCodeAt(i) === 1) { i++; tick(x); replayed.push(stateHash(x)); continue; }
        break;
      }
      if (r.status === 'turn' || r.status === 'over') replayed.push(stateHash(x));
    }
    assert.deepEqual(replayed, hashes, `seed ${seed} per-turn hashes`);
  }
});

test('an auto-bot game replays from its seed alone', () => {
  const s = newGame({ seed: 3, autoBot: true });
  while (s.phase === 'play') advance(s, () => null);
  const rep = makeReplay(s);
  assert.equal(rep.log, '');
  const again = runReplay(rep);
  assert.equal(stateHash(again.state), stateHash(s));
  assert.ok(again.frames.length > 10);
});

test('replay frames carry everything a viewer needs to draw', () => {
  const { s } = randomGame(11);
  const { frames } = runReplay(makeReplay(s));
  const f = frames[frames.length - 1];
  for (const k of ['turn', 'level', 'score', 'my', 'robots', 'heaps', 'screen', 'events']) assert.ok(k in f, k);
  assert.equal(f.screen.length, 24);
});
