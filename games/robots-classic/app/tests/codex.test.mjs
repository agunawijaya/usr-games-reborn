import assert from 'node:assert/strict';
import test from 'node:test';
import { discover, emptyCodex, PAGES } from '../src/desk/codex.mjs';

const ids = PAGES.map((page) => page.id);

const quiet = {
  wrecked: 0, pieWrecks: 0, teleports: 0, waitBonuses: 0, startLevel: 1, refused: 0, maxFormeSize: 10,
  realTime: false, autoBot: false, ai: 'classic', died: false, delivered: false, countDropped: 0,
};
const moment = (summary = {}, extra = {}) => ({ run: {}, summary: { ...quiet, ...summary }, job: null, daily: false, career: {}, ...extra });

test('the book has the eighteen pages, in order, each id once', () => {
  assert.deepEqual(ids, [
    'forme', 'sorts', 'maple', 'stet', 'pied', 'teleport', 'wait', 'advance', 'typo-guard', 'forty',
    'realtime', 'autobot', 'coordinated', 'hunter', 'epitaph', 'arnold', 'hang', 'scores',
  ]);
});

test('three pages are found by any run at all, and nothing else on a quiet one', () => {
  const { fresh } = discover(emptyCodex(), moment());
  assert.deepEqual(fresh, ['forme', 'sorts', 'maple']);
});

test('each page is found by exactly what it names', () => {
  const cases = [
    ['stet', { wrecked: 1 }], ['pied', { pieWrecks: 1 }], ['teleport', { teleports: 2 }], ['wait', { waitBonuses: 1 }],
    ['advance', { startLevel: 4 }], ['typo-guard', { refused: 1 }], ['forty', { maxFormeSize: 40 }],
    ['realtime', { realTime: true }], ['autobot', { autoBot: true }], ['coordinated', { ai: 'coordinated' }],
    ['hunter', { ai: 'hunter' }], ['epitaph', { died: true }], ['hang', { countDropped: 1 }],
  ];
  for (const [id, summary] of cases) {
    assert.ok(discover(emptyCodex(), moment(summary)).fresh.includes(id), id);
  }
});

test('"arnold" needs a delivered career job, "scores" a ranked entry', () => {
  assert.ok(!discover([], moment({ delivered: true })).fresh.includes('arnold'), 'delivered but not a job');
  assert.ok(!discover([], moment({}, { job: { id: 'handbill' } })).fresh.includes('arnold'), 'a job but not delivered');
  assert.ok(discover([], moment({ delivered: true }, { job: { id: 'handbill' } })).fresh.includes('arnold'));
  assert.ok(discover([], moment({}, { ranked: true })).fresh.includes('scores'));
  assert.ok(!discover([], moment()).fresh.includes('scores'));
});

test('a page found before is not fresh again and is kept', () => {
  const first = discover(emptyCodex(), moment({ wrecked: 3 }));
  const second = discover(first.found, moment({ wrecked: 3 }));
  assert.deepEqual(second.fresh, []);
  assert.deepEqual(second.found, first.found);
  const withSet = discover(new Set(['forme']), moment());
  assert.deepEqual(withSet.fresh, ['sorts', 'maple']);
});

test('every page has a title, falling back to its id while the wording is still being written', () => {
  for (const page of PAGES) assert.ok(page.title.length > 0, page.id);
});
