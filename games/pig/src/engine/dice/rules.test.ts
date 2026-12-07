import { createRng } from '@usr-games/kit';
import { describe, expect, it } from 'vitest';
import { bustOdds, outcomeDistribution, rollFor, scoreRoll } from './rules';

describe('Standard Pig', () => {
  it('adds the die, and a one is a bust', () => {
    expect(scoreRoll('standard', [5])).toEqual({ kind: 'gain', points: 5 });
    expect(scoreRoll('standard', [1])).toEqual({ kind: 'bust' });
  });

  it('refuses dice that do not belong to the variant', () => {
    expect(() => scoreRoll('standard', [3, 4])).toThrow(RangeError);
    expect(() => scoreRoll('two-dice', [7, 2])).toThrow(RangeError);
    expect(() => scoreRoll('standard', [2.5])).toThrow(RangeError);
  });
});

describe('Two-dice Pig', () => {
  it('adds the sum, doubles included', () => {
    expect(scoreRoll('two-dice', [3, 5])).toEqual({ kind: 'gain', points: 8 });
    expect(scoreRoll('two-dice', [6, 6])).toEqual({ kind: 'gain', points: 12 });
  });

  it('busts on a single one and loses everything on double ones', () => {
    expect(scoreRoll('two-dice', [1, 4])).toEqual({ kind: 'bust' });
    expect(scoreRoll('two-dice', [6, 1])).toEqual({ kind: 'bust' });
    expect(scoreRoll('two-dice', [1, 1])).toEqual({ kind: 'lostEverything' });
  });
});

describe('Big Pig', () => {
  it('doubles the sum of other doubles', () => {
    expect(scoreRoll('big-pig', [6, 6])).toEqual({ kind: 'gain', points: 24 });
    expect(scoreRoll('big-pig', [2, 2])).toEqual({ kind: 'gain', points: 8 });
    expect(scoreRoll('big-pig', [2, 3])).toEqual({ kind: 'gain', points: 5 });
  });

  it('pays 25 for double ones and busts on a single one', () => {
    expect(scoreRoll('big-pig', [1, 1])).toEqual({ kind: 'gain', points: 25 });
    expect(scoreRoll('big-pig', [1, 5])).toEqual({ kind: 'bust' });
  });
});

describe('outcome odds', () => {
  it('matches the Coach figures for each variant', () => {
    expect(outcomeDistribution('standard').bust).toBeCloseTo(1 / 6, 12);
    const twoDice = outcomeDistribution('two-dice');
    expect(twoDice.bust).toBeCloseTo(10 / 36, 12);
    expect(twoDice.lostEverything).toBeCloseTo(1 / 36, 12);
    expect(outcomeDistribution('big-pig').bust).toBeCloseTo(10 / 36, 12);
    expect(bustOdds('standard').loseTurn).toEqual({ numerator: 1, denominator: 6 });
    expect(bustOdds('two-dice').loseTurn).toEqual({ numerator: 11, denominator: 36 });
    expect(bustOdds('two-dice').loseEverything).toEqual({ numerator: 1, denominator: 36 });
    expect(bustOdds('big-pig').loseTurn).toEqual({ numerator: 10, denominator: 36 });
  });

  it('adds up to certainty', () => {
    for (const variant of ['standard', 'two-dice', 'big-pig'] as const) {
      const { bust, lostEverything, gains } = outcomeDistribution(variant);
      const total = gains.reduce((sum, gain) => sum + gain.probability, bust + lostEverything);
      expect(total).toBeCloseTo(1, 12);
    }
  });
});

describe('rollFor', () => {
  it('draws one die or two, always from 1 to 6, and replays from a seed', () => {
    const rng = createRng('rollFor');
    for (let i = 0; i < 200; i++) {
      expect(rollFor('standard', rng)).toHaveLength(1);
      const pair = rollFor('big-pig', rng);
      expect(pair).toHaveLength(2);
      expect(pair.every((die) => die >= 1 && die <= 6)).toBe(true);
    }
    expect(rollFor('two-dice', createRng('x'))).toEqual(rollFor('two-dice', createRng('x')));
  });
});
