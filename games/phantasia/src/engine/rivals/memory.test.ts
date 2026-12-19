import { createRng } from '@usr-games/kit';
import { describe, expect, it } from 'vitest';
import {
  FORGET_BELOW,
  MAX_MEMORIES,
  MERGE_CAP,
  feelingOf,
  feelingWord,
  forgetFaded,
  memoryWeight,
  recall,
  remember,
  shownFeelingWord,
  strengthOf,
} from './memory';
import { halfLifeDays } from './personality';
import { memoryOf } from './fixtures';
import type { Memory } from './types';

describe('fading', () => {
  it('halves a strength every half-life', () => {
    const memory = memoryOf('taxed', 1, 0.8);
    const halfLife = halfLifeDays('honourable', 'taxed');
    expect(strengthOf(memory, 'honourable', 1)).toBeCloseTo(0.8);
    expect(strengthOf(memory, 'honourable', 1 + halfLife)).toBeCloseTo(0.4);
    expect(strengthOf(memory, 'honourable', 1 + 2 * halfLife)).toBeCloseTo(0.2);
  });

  it('lets a greedy rival forget a hex within days while a tax lasts weeks', () => {
    expect(halfLifeDays('greedy', 'hexed')).toBe(3);
    expect(halfLifeDays('greedy', 'taxed')).toBe(18);
    const hex = memoryOf('hexed', 1, 1.5);
    const tax = memoryOf('taxed', 1, 0.8);
    expect(strengthOf(hex, 'greedy', 4)).toBeCloseTo(0.75);
    expect(forgetFaded([hex], 'greedy', 1 + 14)).toEqual([]);
    expect(forgetFaded([tax], 'greedy', 1 + 28)).toEqual([tax]);
  });

  it('keeps what a personality feels most for three times as long', () => {
    expect(halfLifeDays('honourable', 'spared')).toBe(18);
    expect(halfLifeDays('honourable', 'greeted')).toBe(6);
    expect(halfLifeDays('wandering', 'helped')).toBe(3);
    expect(halfLifeDays('scheming', 'fought')).toBe(18);
  });

  it('forgets memories below the line', () => {
    const faint = memoryOf('greeted', 1, FORGET_BELOW * 0.9);
    const clear = memoryOf('helped', 1, 1);
    expect(forgetFaded([faint, clear], 'kindly', 1)).toEqual([clear]);
  });
});

describe('keeping at most six', () => {
  const kinds = ['helped', 'spared', 'hexed', 'robbed', 'fought', 'sent-away', 'taxed'] as const;

  it('pushes out the weakest when a seventh arrives', () => {
    let memories: Memory[] = [];
    for (const kind of kinds) {
      memories = remember(memories, 'proud', { kind, about: 'hero', day: 1 });
    }
    expect(memories).toHaveLength(MAX_MEMORIES);
    expect(memories.map((memory) => memory.kind)).not.toContain('fought');
    memories = remember(memories, 'proud', { kind: 'greeted', about: 'hero', day: 1 });
    expect(memories).toHaveLength(MAX_MEMORIES);
    expect(memories.map((memory) => memory.kind)).not.toContain('greeted');
  });

  it('merges the same kind about the same person within a day, up to a cap', () => {
    let memories: Memory[] = [];
    memories = remember(memories, 'proud', { kind: 'taxed', about: 'hero', day: 3 });
    memories = remember(memories, 'proud', { kind: 'taxed', about: 'hero', day: 3 });
    expect(memories).toHaveLength(1);
    expect(memories[0]!.weight).toBeCloseTo(1.6);
    for (let hit = 0; hit < 5; hit++) {
      memories = remember(memories, 'proud', { kind: 'hexed', about: 'hero', day: 3 });
    }
    expect(memories.find((memory) => memory.kind === 'hexed')!.weight).toBe(MERGE_CAP);
  });

  it('does not merge across days or across people', () => {
    let memories: Memory[] = [];
    memories = remember(memories, 'proud', { kind: 'taxed', about: 'hero', day: 3 });
    memories = remember(memories, 'proud', { kind: 'taxed', about: 'hero', day: 4 });
    memories = remember(memories, 'proud', { kind: 'taxed', about: 'rival-2', day: 4 });
    expect(memories).toHaveLength(3);
  });

  it('weighs a gift by its value and other rivals more lightly', () => {
    expect(memoryWeight('gifted', 'hero', 0)).toBeCloseTo(0.8);
    expect(memoryWeight('gifted', 'hero', 100)).toBeCloseTo(1);
    expect(memoryWeight('gifted', 'hero', 10000)).toBe(2);
    expect(memoryWeight('hexed', 'rival-3')).toBeCloseTo(0.75);
  });
});

describe('imperfect recall', () => {
  it('always recalls a strong memory and sometimes misses a faint one', () => {
    const strong = memoryOf('hexed', 1, 1.5);
    const faint = memoryOf('greeted', 1, 0.1);
    let strongHits = 0;
    let faintHits = 0;
    const trials = 400;
    for (let trial = 0; trial < trials; trial++) {
      const rng = createRng(`recall-${trial}`);
      const found = recall([strong, faint], 'kindly', 'hero', 1, rng);
      if (found.some((entry) => entry.memory === strong)) strongHits++;
      if (found.some((entry) => entry.memory === faint)) faintHits++;
    }
    expect(strongHits).toBe(trials);
    expect(faintHits).toBeGreaterThan(trials * 0.25);
    expect(faintHits).toBeLessThan(trials * 0.55);
  });

  it('gives the same answer for the same seed', () => {
    const memories = [
      memoryOf('greeted', 1, 0.2),
      memoryOf('traded', 1, 0.3),
      memoryOf('taxed', 1, 0.4),
    ];
    const first = recall(memories, 'proud', 'hero', 1, createRng('same'));
    const second = recall(memories, 'proud', 'hero', 1, createRng('same'));
    expect(second).toEqual(first);
  });

  it('only recalls memories about the person asked', () => {
    const memories = [memoryOf('helped', 1, 1), memoryOf('hexed', 1, 1.5, 'rival-4')];
    const found = recall(memories, 'proud', 'rival-4', 1, createRng('who'));
    expect(found.map((entry) => entry.memory.kind)).toEqual(['hexed']);
  });
});

describe('feelings', () => {
  it('sums signed strengths', () => {
    const recalled = [
      { memory: memoryOf('helped', 1, 1), strength: 1 },
      { memory: memoryOf('hexed', 1, 1.5), strength: 0.5 },
    ];
    expect(feelingOf(recalled)).toBeCloseTo(0.5);
  });

  it('names the bands from the design', () => {
    expect(feelingWord(2.5)).toBe('devoted');
    expect(feelingWord(1.2)).toBe('friendly');
    expect(feelingWord(0.4)).toBe('warm');
    expect(feelingWord(0)).toBe('neutral');
    expect(feelingWord(-0.4)).toBe('wary');
    expect(feelingWord(-1.2)).toBe('resentful');
    expect(feelingWord(-2.5)).toBe('hostile');
  });

  it('hides a scheming rival behind a neutral face', () => {
    expect(shownFeelingWord('scheming', -3)).toBe('neutral');
    expect(shownFeelingWord('proud', -3)).toBe('hostile');
  });
});
