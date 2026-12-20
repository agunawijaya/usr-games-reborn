import assert from 'node:assert/strict';
import test from 'node:test';
import { addToLedger, CHEATED_LINE, chronicleLines, emptyLedger, EPITAPH } from '../src/desk/chronicle.mjs';
import { advance, arrange, newGame } from '../src/engine/game.js';
import { noteCheat, noteTurn, startRun, summarize } from '../src/desk/run.mjs';

const feed = (keys) => {
  const chars = Array.from(keys, (c) => c.charCodeAt(0));
  return () => chars.shift() ?? null;
};

function finishedRun({ die = false } = {}) {
  const game = newGame({ seed: 1, startLevel: 4, safeWait: !die });
  const run = startRun({ kind: 'free', name: 'x' }, game);
  const step = (keys) => noteTurn(run, advance(game, feed(keys)).events, game);
  arrange(game, { my: [10, 10], robots: [[8, 9], [8, 10], [8, 11]] });
  step('.');
  if (die) {
    arrange(game, { my: [10, 10], robots: [[9, 9], [20, 40]] });
    step('w');
  }
  return { run, game };
}

test('a survived run is told in order, without the epitaph', () => {
  const { run, game } = finishedRun();
  const lines = chronicleLines(run, summarize(run, game));
  assert.match(lines[0], /^Forme 4 went on the stone with 40 sorts/);
  assert.ok(lines.some((l) => /3 sorts piled into pie/.test(l)));
  assert.ok(lines.some((l) => /advance bonus \+600/.test(l)));
  assert.ok(lines.some((l) => /Forme 4 was pulled in 1 turn, 40 sorts wrecked/.test(l)));
  assert.ok(!lines.includes(EPITAPH));
});

test('a death ends on the original’s epitaph', () => {
  const { run, game } = finishedRun({ die: true });
  const lines = chronicleLines(run, summarize(run, game));
  assert.equal(lines.at(-1), 'AARRrrgghhhh....');
  assert.ok(lines.some((l) => /row 10, column 10/.test(l)));
});

test('a cheated run is stamped last and kept out of the records', () => {
  const { run, game } = finishedRun({ die: true });
  noteCheat(run);
  const lines = chronicleLines(run, summarize(run, game));
  assert.equal(lines.at(-1), CHEATED_LINE);
  assert.equal(CHEATED_LINE, 'Stamped CHEATED: kept out of the records.');
  assert.equal(lines.at(-2), EPITAPH);
});

test('a long run of jumps is told three times and then summed up', () => {
  const run = { events: Array.from({ length: 5 }, () => ({ type: 'teleport', cornered: true, survived: true })) };
  const lines = chronicleLines(run, { quit: false, delivered: false, died: false, cheated: false });
  assert.equal(lines.length, 4);
  assert.match(lines[3], /2 more jumps/);
});

test('the ledger keeps the newest thirty, newest first', () => {
  let ledger = emptyLedger();
  for (let i = 0; i < 35; i++) ledger = addToLedger(ledger, { n: i });
  assert.equal(ledger.length, 30);
  assert.equal(ledger[0].n, 34);
  assert.equal(ledger.at(-1).n, 5);
});
