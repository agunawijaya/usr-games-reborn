import { readFileSync } from 'node:fs';

import { createRng } from '@usr-games/kit';
import { describe, expect, it, vi } from 'vitest';

import { RIDDLES, createPuzzle, witsDifficulty, type WitsDifficulty } from './wits';

const DIFFICULTIES: WitsDifficulty[] = [0, 1, 2, 3];

function smallestPeriod(row: string[]): number {
  for (let period = 1; period < row.length; period++) {
    if (row.every((item, i) => i < period || item === row[i - period])) return period;
  }
  return row.length;
}

function nextTerm(terms: number[]): number | null {
  const diffs = terms.slice(1).map((value, i) => value - terms[i]!);
  if (diffs.every((d) => d === diffs[0])) return terms.at(-1)! + diffs[0]!;
  const ratios = terms.slice(1).map((value, i) => value / terms[i]!);
  if (ratios.every((q) => q === ratios[0])) return terms.at(-1)! * ratios[0]!;
  if (diffs.every((d, i) => d === diffs[i % 2])) return terms.at(-1)! + diffs[diffs.length % 2]!;
  return null;
}

describe('createPuzzle', () => {
  it('always has four distinct options and one right answer, for every kind', () => {
    const kinds = new Set<string>();
    for (let seed = 0; seed < 200; seed++) {
      const difficulty = DIFFICULTIES[seed % 4]!;
      const puzzle = createPuzzle(createRng(`wits${seed}`), difficulty);
      kinds.add(puzzle.kind);
      expect(puzzle.options).toHaveLength(4);
      expect(new Set(puzzle.options).size).toBe(4);
      expect(puzzle.seconds).toBe([12, 10, 9, 8][difficulty]);
      const right = puzzle.options[puzzle.answer]!;

      if (puzzle.kind === 'pattern') {
        const period = smallestPeriod(puzzle.shown);
        expect(right).toBe(puzzle.shown[puzzle.shown.length - period]);
        expect(puzzle.shown.length).toBeGreaterThanOrEqual(period * 2);
        for (const option of puzzle.options) expect(option).toMatch(/^rune[0-5]$/);
      } else if (puzzle.kind === 'rune') {
        const countOf = (rune: string) => puzzle.shown.filter((shown) => shown === rune).length;
        expect(countOf(right)).toBe(2);
        for (const option of puzzle.options.filter((_, i) => i !== puzzle.answer)) {
          expect(countOf(option)).not.toBe(2);
        }
      } else if (puzzle.kind === 'sequence') {
        const predicted = nextTerm(puzzle.shown.map(Number));
        expect(predicted).not.toBeNull();
        expect(right).toBe(String(predicted));
      } else {
        const riddle = RIDDLES.find((entry) => entry.prompt === puzzle.prompt)!;
        expect(right).toBe(riddle.answers[0]);
      }
    }
    expect([...kinds].sort()).toEqual(['pattern', 'riddle', 'rune', 'sequence']);
  });

  it('grows longer with difficulty', () => {
    const length = (difficulty: WitsDifficulty) => {
      let total = 0;
      for (let seed = 0; seed < 40; seed++) {
        const puzzle = createPuzzle(createRng(`len${seed}`), difficulty);
        if (puzzle.kind === 'pattern') total += puzzle.shown.length;
      }
      return total;
    };
    expect(length(3)).toBeGreaterThan(length(0));
  });

  it('is repeatable from a seed and never reads Math.random', () => {
    const spy = vi.spyOn(Math, 'random').mockImplementation(() => {
      throw new Error('Math.random used');
    });
    const a = createPuzzle(createRng('same'), 2);
    const b = createPuzzle(createRng('same'), 2);
    spy.mockRestore();
    expect(a).toEqual(b);
  });

  it('keeps Math.random out of the fight engine sources', () => {
    const forbidden = new RegExp(['Math', 'random'].join('\\.'));
    for (const file of ['wits.ts', 'combat.ts', 'monsters.ts', 'treasure.ts']) {
      expect(readFileSync(new URL(`./${file}`, import.meta.url), 'utf8')).not.toMatch(forbidden);
    }
  });
});

describe('riddles', () => {
  it('has at least 24 unique riddles, each with four distinct answers', () => {
    expect(RIDDLES.length).toBeGreaterThanOrEqual(24);
    expect(new Set(RIDDLES.map((riddle) => riddle.prompt)).size).toBe(RIDDLES.length);
    for (const riddle of RIDDLES) expect(new Set(riddle.answers).size).toBe(4);
  });
});

describe('witsDifficulty', () => {
  it('rises with the foe-to-hero brains ratio', () => {
    expect(witsDifficulty(100, 20)).toBe(0);
    expect(witsDifficulty(100, 70)).toBe(1);
    expect(witsDifficulty(100, 150)).toBe(2);
    expect(witsDifficulty(100, 400)).toBe(3);
    expect(witsDifficulty(0, 5)).toBe(3);
  });
});
