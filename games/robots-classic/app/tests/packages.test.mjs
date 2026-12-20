import assert from 'node:assert/strict';
import test from 'node:test';
import manifest from '../../manifest.json' with { type: 'json' };
import { cronStats, earnedPackages, xpEvents } from '../src/desk/packages.mjs';

const summary = (overrides = {}) => ({
  kind: 'free', quit: false, cheated: false, delivered: false, ai: 'classic',
  formesCleared: 0, maxChain: 0, safeCorneredTeleports: 0, advanceBonus: false, waitBonuses: 0,
  largestFormeCleared: 0, bestNoTeleportStreak: 0,
  ...overrides,
});

test('every package this module can award is in the manifest', () => {
  const everything = summary({
    kind: 'daily', formesCleared: 6, maxChain: 8, safeCorneredTeleports: 1, advanceBonus: true, waitBonuses: 1,
    ai: 'hunter', largestFormeCleared: 40, bestNoTeleportStreak: 6,
  });
  const earned = earnedPackages(everything);
  const known = new Set(manifest.packages.map((p) => p.id));
  for (const id of earned) assert.ok(known.has(id), id);
  assert.deepEqual(earned.sort(), [...known].filter((id) => id !== 'coordinated-clear').sort());
  assert.ok(earnedPackages({ ...everything, ai: 'coordinated' }).includes('coordinated-clear'));
});

test('each package has its own threshold', () => {
  assert.deepEqual(earnedPackages(summary()), []);
  assert.deepEqual(earnedPackages(summary({ formesCleared: 1 })), ['first-forme']);
  assert.ok(earnedPackages(summary({ maxChain: 3 })).includes('first-chain'));
  assert.ok(!earnedPackages(summary({ maxChain: 7 })).includes('big-chain'));
  assert.ok(earnedPackages(summary({ maxChain: 8 })).includes('big-chain'));
  assert.ok(earnedPackages(summary({ largestFormeCleared: 40 })).includes('deep-forme'));
  assert.ok(!earnedPackages(summary({ largestFormeCleared: 30 })).includes('deep-forme'));
  assert.ok(!earnedPackages(summary({ bestNoTeleportStreak: 5 })).includes('clean-run'));
  assert.ok(earnedPackages(summary({ bestNoTeleportStreak: 6 })).includes('clean-run'));
  assert.ok(earnedPackages(summary({ safeCorneredTeleports: 1 })).includes('safe-teleport'));
  assert.ok(earnedPackages(summary({ advanceBonus: true })).includes('advance-bonus'));
  assert.ok(earnedPackages(summary({ waitBonuses: 1 })).includes('wait-bonus'));
});

test('the Daily package needs a Daily that was played out, not a quit one', () => {
  assert.ok(earnedPackages(summary({ kind: 'daily' })).includes('daily-pull'));
  assert.ok(!earnedPackages(summary({ kind: 'daily', quit: true })).includes('daily-pull'));
  assert.ok(!earnedPackages(summary({ kind: 'career' })).includes('daily-pull'));
});

test('hunter and coordinated clears need a cleared forme under that mind', () => {
  assert.ok(!earnedPackages(summary({ ai: 'hunter' })).includes('hunter-killer-clear'));
  assert.ok(earnedPackages(summary({ ai: 'hunter', formesCleared: 1 })).includes('hunter-killer-clear'));
  assert.ok(earnedPackages(summary({ ai: 'coordinated', formesCleared: 1 })).includes('coordinated-clear'));
});

test('a cheated run earns nothing', () => {
  const cheated = summary({ cheated: true, formesCleared: 9, maxChain: 9, kind: 'daily', delivered: true });
  assert.deepEqual(earnedPackages(cheated), []);
  assert.deepEqual(cronStats(cheated), { levelsCleared: 0, chainKills: 0 });
  assert.deepEqual(xpEvents(cheated, { marks: 3, promoted: true }), []);
});

test('cron stats are the formes cleared and the best chain', () => {
  assert.deepEqual(cronStats(summary({ formesCleared: 4, maxChain: 6 })), { levelsCleared: 4, chainKills: 6 });
});

test('xp: a delivered job, a played-out Daily or a free run’s formes, plus marks and promotion', () => {
  assert.deepEqual(xpEvents(summary({ kind: 'career' }), { marks: 2 }), []);
  assert.deepEqual(
    xpEvents(summary({ kind: 'career', delivered: true }), { marks: 2, promoted: true }),
    [{ id: 'delivered', xp: 10 }, { id: 'marks', xp: 6 }, { id: 'promotion', xp: 6 }],
  );
  assert.deepEqual(xpEvents(summary({ kind: 'daily' }), { marks: 1 }), [{ id: 'daily', xp: 8 }, { id: 'marks', xp: 3 }]);
  assert.deepEqual(xpEvents(summary({ kind: 'daily', quit: true })), []);
  assert.deepEqual(xpEvents(summary({ formesCleared: 9 })), [{ id: 'formes', xp: 10 }]);
  assert.deepEqual(xpEvents(summary()), []);
});
