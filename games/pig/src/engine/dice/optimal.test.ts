import { describe, expect, it } from 'vitest';
import { HOLD_TABLES } from '../../data/hold-tables.data';
import { leadingOpponentScore, shouldHold, winChance } from './optimal';
import { solveGame } from './valueIteration';

describe('Standard 100 landmarks (Neller and Presser)', () => {
  it('gives the first player 53.06 percent', () => {
    expect(winChance('standard', 100, 0, 0)).toBeCloseTo(0.5306, 2);
  });

  it('holds from 21 at 0-0', () => {
    expect(shouldHold('standard', 100, 0, 0, 20)).toBe(false);
    expect(shouldHold('standard', 100, 0, 0, 21)).toBe(true);
  });

  it('plays on to the win when the rival is one roll from victory', () => {
    expect(shouldHold('standard', 100, 0, 99, 40)).toBe(false);
    expect(shouldHold('standard', 100, 0, 99, 100)).toBe(true);
  });

  it('holds whatever the table says once the hold wins', () => {
    expect(shouldHold('standard', 100, 90, 10, 10)).toBe(true);
  });

  it('is a good place to be when far ahead and a poor one when far behind', () => {
    expect(winChance('standard', 100, 90, 10)).toBeGreaterThan(0.95);
    expect(winChance('standard', 100, 10, 90)).toBeLessThan(0.05);
  });
});

describe('shipped tables', () => {
  it('cover every variant at both targets', () => {
    for (const variant of ['standard', 'two-dice', 'big-pig']) {
      for (const target of [50, 100]) expect(HOLD_TABLES[`${variant}:${target}`]).toBeDefined();
    }
  });

  it('match a fresh solve of Standard 50', () => {
    const solved = solveGame('standard', 50);
    expect(solved.startWinChance[0]).toBeCloseTo(0.5462, 3);
    for (const [i, j] of [
      [0, 0],
      [10, 40],
      [30, 30],
      [45, 5],
    ] as const) {
      expect(winChance('standard', 50, i, j)).toBeCloseTo(solved.startWinChance[i * 50 + j]!, 2);
    }
    expect(shouldHold('standard', 50, 0, 0, solved.holdFrom[0]! - 1)).toBe(false);
    expect(shouldHold('standard', 50, 0, 0, solved.holdFrom[0]!)).toBe(true);
  });

  it('give the first player a small edge in every variant', () => {
    for (const variant of ['standard', 'two-dice', 'big-pig'] as const) {
      for (const target of [50, 100] as const) {
        const edge = winChance(variant, target, 0, 0);
        expect(edge).toBeGreaterThan(0.5);
        expect(edge).toBeLessThan(0.56);
      }
    }
  });
});

describe('leadingOpponentScore', () => {
  it('ignores the player themselves', () => {
    expect(leadingOpponentScore([70, 20, 45], 0)).toBe(45);
    expect(leadingOpponentScore([70, 20, 45], 2)).toBe(70);
  });
});
