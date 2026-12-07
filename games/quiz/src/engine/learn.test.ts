import { createRng } from '@usr-games/kit';
import { describe, expect, it } from 'vitest';
import { learnPick, learnRecord, mastery, type LearnStore } from './learn.ts';
import { findDirection, tinySubject } from './testing/fixtures.ts';

const direction = findDirection(tinySubject(), 'Country', 'Capital');
const item = direction.items[0]!;
const TODAY = '2026-12-05';

describe('learnRecord', () => {
  it('moves up a box on each right answer with growing gaps', () => {
    let store: LearnStore = {};
    const dues: string[] = [];
    const boxes: number[] = [];
    for (let step = 0; step < 7; step++) {
      store = learnRecord(store, direction, item, true, TODAY);
      const card = store['tiny:0>1']![item.key]!;
      dues.push(card.due);
      boxes.push(card.box);
    }
    expect(boxes).toEqual([1, 2, 3, 4, 5, 5, 5]);
    expect(dues).toEqual([
      '2026-12-06',
      '2026-12-07',
      '2026-12-09',
      '2026-12-13',
      '2026-12-21',
      '2026-12-21',
      '2026-12-21',
    ]);
  });

  it('drops to box 0, due today, on a wrong answer', () => {
    let store = learnRecord({}, direction, item, true, TODAY);
    store = learnRecord(store, direction, item, true, TODAY);
    store = learnRecord(store, direction, item, false, TODAY);
    expect(store['tiny:0>1']![item.key]).toEqual({ box: 0, due: TODAY, seen: 3, right: 2 });
  });

  it('leaves the old store untouched', () => {
    const before: LearnStore = {};
    learnRecord(before, direction, item, true, TODAY);
    expect(before).toEqual({});
  });
});

describe('mastery', () => {
  it('averages the box over every item, unseen ones counting as 0', () => {
    expect(mastery({}, direction)).toBe(0);
    let store: LearnStore = {};
    for (let step = 0; step < 5; step++) store = learnRecord(store, direction, item, true, TODAY);
    expect(mastery(store, direction)).toBeCloseTo(1 / direction.items.length);
  });
});

describe('learnPick', () => {
  const other = direction.items.slice(1);
  let notDue: LearnStore = {};
  for (const known of other) notDue = learnRecord(notDue, direction, known, true, TODAY);

  it('revisits missed or due items on about four draws in five', () => {
    const rng = createRng('learn');
    let revisits = 0;
    const draws = 2000;
    for (let n = 0; n < draws; n++) {
      if (learnPick(notDue, direction, TODAY, new Set([item.key]), rng).key === item.key)
        revisits++;
    }
    expect(revisits / draws).toBeGreaterThan(0.74);
    expect(revisits / draws).toBeLessThan(0.84);
  });

  it('picks due cards as the ones to revisit', () => {
    let store = learnRecord({}, direction, item, false, TODAY);
    for (const known of other) store = learnRecord(store, direction, known, true, TODAY);
    const rng = createRng('due');
    let due = 0;
    for (let n = 0; n < 500; n++)
      if (learnPick(store, direction, TODAY, new Set(), rng).key === item.key) due++;
    expect(due / 500).toBeGreaterThan(0.7);
  });

  it('falls back to the other pool when one is empty', () => {
    const rng = createRng('empty');
    for (let n = 0; n < 50; n++) {
      expect(direction.items).toContain(learnPick({}, direction, TODAY, new Set(), rng));
    }
  });
});
