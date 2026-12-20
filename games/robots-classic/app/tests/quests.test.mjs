import assert from 'node:assert/strict';
import test from 'node:test';
import { taskText, TASKS, tasksMet } from '../src/desk/quests.mjs';

const summary = (overrides) => ({
  kind: 'career', delivered: true, quit: false, cheated: false,
  turns: 30, score: 400, formesCleared: 2, teleports: 0, maxChain: 4,
  waitBonuses: 1, pieWrecks: 3, stays: 0, hinted: false,
  ...overrides,
});

test('every mark reads as a sentence of its own', () => {
  for (const kind of Object.keys(TASKS)) assert.match(taskText([kind, 3]), /^[A-Z].*\.$/, kind);
});

test('each mark is met only by what it asks', () => {
  const cases = [
    [['no-teleport'], {}, true], [['no-teleport'], { teleports: 1 }, false],
    [['chain', 4], {}, true], [['chain', 5], {}, false],
    [['wait-bonus'], {}, true], [['wait-bonus'], { waitBonuses: 0 }, false],
    [['turns', 30], {}, true], [['turns', 29], {}, false],
    [['score', 400], {}, true], [['score', 401], {}, false],
    [['no-hints'], {}, true], [['no-hints'], { hinted: true }, false],
    [['formes', 2], {}, true], [['formes', 3], {}, false],
    [['no-stay'], {}, true], [['no-stay'], { stays: 2 }, false],
    [['pie', 3], {}, true], [['pie', 4], {}, false],
  ];
  for (const [task, overrides, expected] of cases) {
    assert.equal(tasksMet([task], summary(overrides))[0], expected, `${task} ${JSON.stringify(overrides)}`);
  }
});

test('on a career job nothing counts unless the job was delivered', () => {
  assert.deepEqual(tasksMet([['no-teleport'], ['no-hints']], summary({ delivered: false })), [false, false]);
});

test('a Daily counts on any finished run, even a lost one, but not a quit', () => {
  const lost = summary({ kind: 'daily', delivered: false });
  assert.deepEqual(tasksMet([['no-teleport'], ['chain', 9]], lost), [true, false]);
  assert.deepEqual(tasksMet([['no-teleport']], { ...lost, quit: true }), [false]);
});

test('a cheated run meets nothing', () => {
  assert.deepEqual(tasksMet([['no-teleport']], summary({ cheated: true })), [false]);
});

test('"formes 1" reads in the singular', () => {
  assert.equal(taskText(['formes', 1]), 'Clear 1 forme.');
});
