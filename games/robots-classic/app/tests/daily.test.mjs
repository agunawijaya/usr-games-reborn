import assert from 'node:assert/strict';
import test from 'node:test';
import {
  dailyNumber, dailySheet, dailyShareLine, kitDailySeed, kitRng, localDateKey, weekdayIndex,
} from '../src/desk/daily.mjs';
import { TASKS } from '../src/desk/quests.mjs';

// Produced once from the real kit: `node_modules/.bin/tsx` from the repo root running a throwaway
// script that imports packages/kit/src/rng/rng.ts `createRng` and daily.ts `dailySeed`, printing
// the first five `nextUint32()` draws of createRng(dailySeed('robots-classic', key)).
const KIT = [
  { key: '2026-09-01', number: 1, draws: [3917947754, 294200868, 2915854831, 2678661843, 3960567482] },
  { key: '2026-10-02', number: 32, draws: [3736616066, 2483820882, 3531868169, 3325127192, 974820107] },
  { key: '2026-12-19', number: 110, draws: [3338409713, 203512184, 2247627167, 2607227944, 2220217770] },
];

test('the numbering matches the Hall’s: #1 on 2026-09-01, never below 1', () => {
  for (const { key, number } of KIT) assert.equal(dailyNumber(key), number);
  assert.equal(dailyNumber('2026-01-01'), 1);
});

test('the date key is the player’s local calendar date', () => {
  assert.equal(localDateKey(new Date(2026, 11, 9, 23, 59)), '2026-12-09');
});

test('the seed string is the kit’s', () => {
  assert.equal(kitDailySeed('2026-12-19'), 'robots-classic:daily:2026-12-19');
});

test('kitRng reproduces the kit’s own stream draw for draw', () => {
  for (const { key, draws } of KIT) {
    const rng = kitRng(kitDailySeed(key));
    assert.deepEqual(draws.map(() => rng.nextUint32()), draws, key);
  }
});

test('the engine seed is the first kit draw as a positive 31-bit number', () => {
  for (const { key, draws } of KIT) {
    assert.equal(dailySheet(key).options.seed, draws[0] >>> 1, key);
    assert.ok(dailySheet(key).options.seed > 0);
  }
});

test('weekdays start on Monday and set the day’s rules', () => {
  assert.equal(weekdayIndex('2026-09-28'), 0);
  assert.equal(weekdayIndex('2026-10-04'), 6);
  const expected = [
    ['classic', 1, false], ['coordinated', 1, false], ['classic', 4, false], ['hunter', 1, false],
    ['classic', 1, true], ['coordinated', 4, false], ['hunter', 4, false],
  ];
  const week = ['2026-09-28', '2026-09-29', '2026-09-30', '2026-10-01', '2026-10-02', '2026-10-03', '2026-10-04'];
  expected.forEach(([ai, startLevel, autoTeleport], i) => {
    const sheet = dailySheet(week[i]);
    assert.deepEqual(
      { ai: sheet.options.ai, startLevel: sheet.options.startLevel, autoTeleport: sheet.options.autoTeleport },
      { ai, startLevel, autoTeleport },
      sheet.name,
    );
  });
  assert.equal(dailySheet('2026-09-28').name, 'Monday Handbill');
});

test('the same date always gives the same sheet; another date another seed', () => {
  assert.deepEqual(dailySheet('2026-10-02'), dailySheet('2026-10-02'));
  assert.notEqual(dailySheet('2026-10-02').options.seed, dailySheet('2026-10-03').options.seed);
});

test('every day has three different, known marks, and no silly no-teleport on an auto-teleport day', () => {
  for (let day = 1; day <= 56; day++) {
    const key = new Date(Date.UTC(2026, 8, day)).toISOString().slice(0, 10);
    const sheet = dailySheet(key);
    const kinds = sheet.tasks.map(([kind]) => kind);
    assert.equal(new Set(kinds).size, 3, key);
    for (const kind of kinds) assert.ok(TASKS[kind], `${key}: ${kind}`);
    if (sheet.options.autoTeleport) assert.ok(!kinds.includes('no-teleport'), key);
  }
});

test('the share line is one line with no link', () => {
  const line = dailyShareLine({ number: 110, name: 'Monday Handbill', level: 3, score: 420, marks: [true, true, false] });
  assert.equal(line, 'Pied Type #110 · Monday Handbill · forme 3 · 420 pts · ✓✓✗');
  assert.ok(!/https?:|www\./.test(line));
});
