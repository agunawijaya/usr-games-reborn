import assert from 'node:assert/strict';
import test from 'node:test';
import { advance, arrange, mustTelep, newGame } from '../src/engine/game.js';
import { noteCheat, noteHint, noteTurn, startRun, summarize } from '../src/desk/run.mjs';

const feed = (keys) => {
  const chars = Array.from(keys, (c) => c.charCodeAt(0));
  return () => chars.shift() ?? null;
};

/** One pass of the engine as the page does it: remember `cornered`, advance, hand it all over. */
function play(run, game, keys) {
  const cornered = mustTelep(game);
  const { status, events } = advance(game, feed(keys));
  noteTurn(run, events, game, { cornered });
  return { status, events };
}

const what = { kind: 'free', name: 'test' };

test('three sorts piling into one square on one turn is a chain of three', () => {
  const game = newGame({ seed: 1, safeWait: true });
  const run = startRun(what, game);
  arrange(game, { my: [10, 10], robots: [[8, 9], [8, 10], [8, 11]] });
  play(run, game, '.');
  const summary = summarize(run, game);
  assert.equal(summary.maxChain, 3);
  assert.equal(summary.wrecked, 3);
  assert.equal(summary.formesCleared, 1);
  assert.equal(summary.stays, 1);
  assert.equal(summary.turns, 1);
  assert.ok(run.events.some((e) => e.type === 'chain' && e.sorts === 3));
  assert.ok(run.events.some((e) => e.type === 'forme' && e.turns === 1));
});

test('a sort that walks into an existing heap is counted as pie', () => {
  const game = newGame({ seed: 1, safeWait: true });
  const run = startRun(what, game);
  arrange(game, { my: [10, 10], robots: [[8, 10], [20, 40]], heaps: [[9, 10, 2]] });
  play(run, game, '.');
  const summary = summarize(run, game);
  assert.equal(summary.pieWrecks, 1);
  assert.equal(summary.wrecked, 1);
  assert.equal(summary.maxChain, 1);
});

test('waiting out a forme earns a wait bonus the run remembers', () => {
  const game = newGame({ seed: 1, safeWait: true });
  const run = startRun(what, game);
  arrange(game, { my: [10, 10], robots: [[6, 10], [6, 12]] });
  play(run, game, 'w');
  play(run, game, '');
  const summary = summarize(run, game);
  assert.equal(summary.formesCleared, 1);
  assert.equal(summary.waitBonuses, 1);
  assert.equal(summary.waitBonusTotal, 2);
  assert.equal(summary.turns, 2);
  assert.equal(summary.score, 22);
});

test('the advance bonus and the size of the forme come from a late start', () => {
  const game = newGame({ seed: 1, startLevel: 4, safeWait: true });
  const run = startRun(what, game);
  assert.equal(run.formeSize, 40);
  arrange(game, { my: [10, 10], robots: [[8, 9], [8, 10], [8, 11]] });
  play(run, game, '.');
  const summary = summarize(run, game);
  assert.equal(summary.advanceBonus, true);
  assert.equal(summary.largestFormeCleared, 40);
  assert.equal(summary.maxFormeSize, 40);
  assert.equal(summary.score, 30 + 600);
  assert.equal(summary.startLevel, 4);
});

test('a refused step is counted but is not a turn', () => {
  const game = newGame({ seed: 1, safeWait: true });
  const run = startRun(what, game);
  arrange(game, { my: [10, 10], robots: [[9, 10], [20, 40]] });
  const { status } = play(run, game, 'k');
  assert.equal(status, 'blocked');
  assert.equal(summarize(run, game).refused, 1);
  assert.equal(summarize(run, game).turns, 0);
  play(run, game, 'w');
  assert.equal(summarize(run, game).refusedWaits, 1);
});

test('a cornered teleport is counted, and is "safe" exactly when the sorts' + ' next step did not reach you', () => {
  const game = newGame({ seed: 4, safeWait: true });
  const run = startRun(what, game);
  arrange(game, { my: [1, 1], robots: [[2, 2], [20, 50]] });
  assert.equal(mustTelep(game), true);
  play(run, game, 't');
  const summary = summarize(run, game);
  assert.equal(summary.teleports, 1);
  assert.equal(summary.corneredTeleports, 1);
  assert.equal(summary.safeCorneredTeleports, game.dead ? 0 : 1);
  assert.equal(summary.bestNoTeleportStreak, 0);
});

test('a teleport when not cornered is not counted as cornered', () => {
  const game = newGame({ seed: 4, safeWait: true });
  const run = startRun(what, game);
  arrange(game, { my: [10, 10], robots: [[20, 50]] });
  play(run, game, 't');
  assert.equal(summarize(run, game).teleports, 1);
  assert.equal(summarize(run, game).corneredTeleports, 0);
});

test('a forme with a teleport in it does not count for the no-teleport streak', () => {
  const game = newGame({ seed: 4, safeWait: true });
  const run = startRun(what, game);
  arrange(game, { my: [10, 10], robots: [[8, 9], [8, 10], [8, 11]] });
  play(run, game, '.');
  assert.equal(summarize(run, game).noTeleportStreak, 1);
  arrange(game, { my: [10, 10], robots: [[20, 50]] });
  play(run, game, 't');
  arrange(game, { my: [10, 10], robots: [[8, 9], [8, 10], [8, 11]] });
  play(run, game, '.');
  const summary = summarize(run, game);
  assert.equal(summary.formesCleared, 2);
  assert.equal(summary.noTeleportStreak, 0, 'the jump ended the streak and its own forme does not restart it');
  assert.equal(summary.bestNoTeleportStreak, 1);
});

test('a death keeps where you fell, and one more turn after it changes nothing', () => {
  const game = newGame({ seed: 1, safeWait: false });
  const run = startRun(what, game);
  arrange(game, { my: [10, 10], robots: [[9, 9], [20, 40]] });
  play(run, game, 'w');
  const summary = summarize(run, game);
  assert.equal(summary.died, true);
  assert.deepEqual(summary.deathAt, { y: 10, x: 10 });
  assert.equal(summary.level, 1);
  assert.ok(run.events.some((e) => e.type === 'death'));
  const before = JSON.stringify(summary);
  noteTurn(run, [{ t: 'stay' }], game);
  assert.equal(JSON.stringify(summarize(run, game)), before);
});

test('quitting is told apart from dying', () => {
  const game = newGame({ seed: 1 });
  const run = startRun(what, game);
  play(run, game, 'qy');
  const summary = summarize(run, game);
  assert.equal(summary.quit, true);
  assert.equal(summary.died, false);
});

test('hints and the Override layer mark the run', () => {
  const game = newGame({ seed: 1 });
  const run = startRun(what, game);
  assert.equal(summarize(run, game).hinted, false);
  noteHint(run);
  assert.equal(summarize(run, game).hinted, true);
  noteCheat(run);
  assert.equal(summarize(run, game).cheated, true);
});

test('a long seeded game keeps the counters in step with the engine', () => {
  const game = newGame({ seed: 12, safeWait: true });
  const run = startRun(what, game);
  let state = 12345;
  const alphabet = 'hjklyubn.w';
  for (let i = 0; i < 600 && game.phase === 'play'; i++) {
    state = (Math.imul(state, 1103515245) + 12345) >>> 0;
    const key = alphabet[(state >>> 16) % alphabet.length];
    play(run, game, key);
  }
  const summary = summarize(run, game);
  assert.equal(summary.turns, game.turn);
  assert.equal(summary.score, summary.wrecked * 10 + summary.waitBonusTotal + (summary.advanceBonus ? 600 : 0));
  assert.equal(summary.died, game.phase === 'over');
  assert.ok(summary.maxLevel >= game.level - (summary.died ? 1 : 0));
});
