import { describe, expect, it } from 'vitest';
import { experienceLevel } from '../../engine/adventurer';
import { experienceProgress, levelWord, progressWords } from './views';

describe('progress toward the next level', () => {
  it('measures the way from level 0 to level 1 (1000 experience)', () => {
    expect(experienceProgress(0)).toEqual({ progress: 0, next: 1 });
    expect(experienceProgress(500).progress).toBeCloseTo(0.5);
  });

  it('agrees with the engine curve at every level boundary it finds', () => {
    for (const experience of [999, 1000, 4_200, 25_000, 1e6, 1.2e7]) {
      const { next } = experienceProgress(experience);
      expect(next).toBe(experienceLevel(experience) + 1);
    }
  });

  it('words a win as a share of the way, not a raw number', () => {
    expect(progressWords(0, 120)).toBe('+12 % toward level 1');
    expect(progressWords(400, 600)).toBe('Halfway to level 1');
    expect(progressWords(900, 1100)).toBeNull();
    expect(levelWord(0)).toBe('Novice');
    expect(levelWord(3)).toBe('Level 3');
  });
});
