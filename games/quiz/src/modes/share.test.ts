import { describe, expect, it } from 'vitest';
import { composeShare, dailyNumber } from '@usr-games/kit';
import type { DailyDay } from '../app/saves';
import { clock, dailyShare } from './share';

const day: DailyDay = {
  number: 0,
  rights: 8,
  reversedRights: 3,
  seconds: 104,
  cells: [
    'typed',
    'typed',
    'choice',
    'wrong',
    'typed',
    'typed',
    'choice',
    'typed',
    'typed',
    'wrong',
  ],
};

describe('dailyShare', () => {
  it('composes the exact text for a known date', () => {
    const text = composeShare(dailyShare('2026-12-05', day));
    expect(text).toBe(
      `Either Way #${dailyNumber('2026-12-05')} · 8/10 · ↔️ 3 reversed · ⏱ 1:44\n🟩🟩🟨⬛🟩🟩🟨🟩🟩⬛`,
    );
    expect(dailyNumber('2026-12-05')).toBe(96);
  });

  it('maps typed, choice and wrong to hit, near and miss', () => {
    const input = dailyShare('2026-12-05', day);
    expect(input.grid).toEqual([
      ['hit', 'hit', 'near', 'miss', 'hit', 'hit', 'near', 'hit', 'hit', 'miss'],
    ]);
    expect(input).toMatchObject({ title: 'Either Way', daily: '2026-12-05' });
  });
});

describe('clock', () => {
  it('shows minutes unpadded and seconds padded', () => {
    expect(clock(0)).toBe('0:00');
    expect(clock(9)).toBe('0:09');
    expect(clock(104)).toBe('1:44');
    expect(clock(600)).toBe('10:00');
  });

  it('keeps counting minutes past an hour', () => {
    expect(clock(61 * 60 + 5)).toBe('61:05');
  });

  it('never goes negative and drops fractions', () => {
    expect(clock(-3)).toBe('0:00');
    expect(clock(59.9)).toBe('0:59');
  });
});
