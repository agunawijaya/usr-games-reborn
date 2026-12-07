import { describe, expect, it } from 'vitest';
import type { Subject } from './bank.ts';
import { blitzProgress, blitzScore, blitzStream, comboFor, type BlitzEvent } from './blitz.ts';
import { dailyTen } from './daily.ts';
import { partyPoints, partyQuestions, partyStandings, type PartyAnswer } from './party.ts';
import { TINY_BANK, tinySubject } from './testing/fixtures.ts';

function shelf(count: number): Subject[] {
  return Array.from({ length: count }, (_, n) =>
    tinySubject(TINY_BANK.replace('@id tiny', `@id s${n}`)),
  );
}

describe('dailyTen', () => {
  it('asks ten questions from ten different subjects', () => {
    const questions = dailyTen(shelf(12), '2026-12-05');
    expect(questions).toHaveLength(10);
    expect(new Set(questions.map((question) => question.direction.subject.id)).size).toBe(10);
  });

  it('is the same for the same seed and different for another', () => {
    const keys = (seed: string): string[] =>
      dailyTen(shelf(12), seed).map((q) => `${q.direction.subject.id}:${q.item.key}:${q.reversed}`);
    expect(keys('a')).toEqual(keys('a'));
    expect(keys('a')).not.toEqual(keys('b'));
  });

  it('repeats subjects only when there are fewer than ten', () => {
    const questions = dailyTen(shelf(3), 'few');
    expect(questions).toHaveLength(10);
    expect(new Set(questions.map((q) => q.direction.subject.id)).size).toBe(3);
  });

  it('always carries options that contain the answer', () => {
    for (const question of dailyTen(shelf(10), 'opts')) {
      expect(question.options).toHaveLength(4);
      expect(question.options).toContain(question.item.answer.shown);
    }
  });

  it('uses the headline direction or its reverse, about 40 % reversed', () => {
    let reversed = 0;
    let total = 0;
    for (let day = 0; day < 60; day++) {
      for (const question of dailyTen(shelf(10), `day${day}`)) {
        expect(question.direction.headline || question.direction.reversed).toBe(true);
        expect(question.reversed).toBe(question.direction.reversed);
        total++;
        if (question.reversed) reversed++;
      }
    }
    expect(reversed / total).toBeGreaterThan(0.33);
    expect(reversed / total).toBeLessThan(0.47);
  });

  it('returns nothing for an empty shelf', () => {
    expect(dailyTen([], 'x')).toEqual([]);
  });
});

describe('blitzStream', () => {
  it('never repeats a row within fifty questions', () => {
    const stream = blitzStream(shelf(12), 'blitz');
    const rows: string[] = [];
    for (let n = 0; n < 400; n++) {
      const question = stream.next().value;
      rows.push(`${question.direction.subject.id}#${question.item.row.index}`);
    }
    for (let at = 0; at < rows.length; at++) {
      expect(rows.slice(Math.max(0, at - 49), at)).not.toContain(rows[at]);
    }
  });

  it('is deterministic and mixes subjects', () => {
    const take = (seed: string): string[] => {
      const stream = blitzStream(shelf(5), seed);
      return Array.from({ length: 30 }, () => stream.next().value.direction.subject.id);
    };
    expect(take('s')).toEqual(take('s'));
    expect(new Set(take('s')).size).toBeGreaterThan(1);
  });

  it('refuses an empty shelf', () => {
    expect(() => blitzStream([], 'x').next()).toThrow(RangeError);
  });
});

describe('blitzScore', () => {
  const right = (how: 'typed' | 'choice'): BlitzEvent => ({ correct: true, how });
  const wrong: BlitzEvent = { correct: false, how: 'typed' };

  it('scores 100 for a typed right and 60 for a choice right', () => {
    expect(blitzScore([right('typed')])).toBe(100);
    expect(blitzScore([right('choice')])).toBe(60);
    expect(blitzScore([wrong])).toBe(0);
  });

  it('raises the combo every five rights and caps it at times three', () => {
    expect([0, 4, 5, 9, 10, 20, 99].map(comboFor)).toEqual([1, 1, 1.5, 1.5, 2, 3, 3]);
  });

  it('applies the combo from the sixth right in a row', () => {
    const run = Array.from({ length: 6 }, () => right('typed'));
    expect(blitzScore(run)).toBe(500 + 150);
  });

  it('resets the streak on a wrong answer', () => {
    const events = [...Array.from({ length: 5 }, () => right('typed')), wrong, right('typed')];
    expect(blitzScore(events)).toBe(600);
    expect(blitzProgress(events)).toMatchObject({ streak: 1, bestStreak: 5, combo: 1 });
  });
});

describe('party', () => {
  const players = ['Ann', 'Bo', 'Cy'];

  it('deals each player the same number of questions, taking turns', () => {
    const questions = partyQuestions({ players, rounds: 4, subjects: shelf(6), seed: 'p' });
    expect(questions).toHaveLength(12);
    expect(questions.map((q) => q.player)).toEqual([0, 1, 2, 0, 1, 2, 0, 1, 2, 0, 1, 2]);
  });

  it('needs two to four players', () => {
    expect(() =>
      partyQuestions({ players: ['solo'], rounds: 1, subjects: shelf(2), seed: 'x' }),
    ).toThrow(RangeError);
    expect(() =>
      partyQuestions({
        players: ['a', 'b', 'c', 'd', 'e'],
        rounds: 1,
        subjects: shelf(2),
        seed: 'x',
      }),
    ).toThrow(RangeError);
  });

  it('scores 100 typed, 60 choice and 20 extra for a reversed question', () => {
    const answer = (how: 'typed' | 'choice', reversed: boolean, correct = true): PartyAnswer => ({
      player: 0,
      correct,
      how,
      reversed,
    });
    expect(partyPoints(answer('typed', false))).toBe(100);
    expect(partyPoints(answer('choice', false))).toBe(60);
    expect(partyPoints(answer('typed', true))).toBe(120);
    expect(partyPoints(answer('choice', true))).toBe(80);
    expect(partyPoints(answer('typed', true, false))).toBe(0);
  });

  it('ranks players, sharing a rank on equal scores', () => {
    const answers: PartyAnswer[] = [
      { player: 0, correct: true, how: 'typed', reversed: false },
      { player: 1, correct: true, how: 'typed', reversed: true },
      { player: 2, correct: true, how: 'typed', reversed: false },
    ];
    const standings = partyStandings(players, answers);
    expect(standings.map((s) => [s.name, s.score, s.rank])).toEqual([
      ['Bo', 120, 1],
      ['Ann', 100, 2],
      ['Cy', 100, 2],
    ]);
  });
});
