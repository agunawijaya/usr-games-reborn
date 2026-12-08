import { describe, expect, it } from 'vitest';
import { Duel, PREVIEW_SEED, type MoveId, type TurnReport } from './duel';

function cardChance(duel: Duel, move: MoveId): number {
  const card = duel.cards().find((candidate) => candidate.id === move);
  if (!card) throw new Error(`No card for ${move}`);
  return card.chance;
}

function strikeUntilOver(seed: string): { turns: number; outcome: string; reports: TurnReport[] } {
  const duel = new Duel(seed);
  const reports: TurnReport[] = [];
  while (duel.snapshot().outcome === 'ongoing') reports.push(duel.play('strike'));
  return { turns: duel.snapshot().turn, outcome: duel.snapshot().outcome, reports };
}

const seeds = (count: number): string[] => Array.from({ length: count }, (_, i) => `seed-${i}`);

describe('Duel', () => {
  it('lets a hero who only strikes win the preview seed in 3 to 5 turns', () => {
    const { turns, outcome } = strikeUntilOver(PREVIEW_SEED);
    expect(outcome).toBe('victory');
    expect(turns).toBeGreaterThanOrEqual(3);
    expect(turns).toBeLessThanOrEqual(5);
  });

  it('replays identically for the same seed and moves', () => {
    const moves = ['feint', 'ward', 'strike', 'strike', 'strike', 'strike'] as const;
    const run = () => {
      const duel = new Duel('replay');
      const reports: TurnReport[] = [];
      for (const move of moves) {
        if (duel.snapshot().outcome !== 'ongoing') break;
        reports.push(duel.play(move));
      }
      return reports;
    };
    expect(run()).toEqual(run());
  });

  it('shows honest odds for Strike and Slip away across 2000 seeds', () => {
    const trials = 2000;
    let hits = 0;
    let escapes = 0;
    let strikeOdds = 0;
    let slipOdds = 0;
    for (const seed of seeds(trials)) {
      const strikeDuel = new Duel(seed);
      strikeOdds = cardChance(strikeDuel, 'strike');
      if (strikeDuel.play('strike').succeeded) hits += 1;

      const slipDuel = new Duel(seed);
      slipOdds = cardChance(slipDuel, 'slip');
      if (slipDuel.play('slip').succeeded) escapes += 1;
    }
    expect(Math.abs(hits / trials - strikeOdds)).toBeLessThan(0.03);
    expect(Math.abs(escapes / trials - slipOdds)).toBeLessThan(0.03);
  });

  it('never defeats an always-striking hero and wins in a median of 3 to 5 turns over 500 seeds', () => {
    const turnsToVictory: number[] = [];
    for (const seed of seeds(500)) {
      const { turns, outcome } = strikeUntilOver(seed);
      expect(outcome).toBe('victory');
      turnsToVictory.push(turns);
    }
    turnsToVictory.sort((a, b) => a - b);
    const median = turnsToVictory[Math.floor(turnsToVictory.length / 2)];
    expect(median).toBeGreaterThanOrEqual(3);
    expect(median).toBeLessThanOrEqual(5);
  });

  it('offers four cards in fixed order and raises odds after a landed feint', () => {
    const duel = new Duel('cards');
    expect(duel.cards().map((card) => card.id)).toEqual(['strike', 'feint', 'ward', 'slip']);
    let seed = 0;
    let slowed = new Duel('feint-0');
    while (!slowed.play('feint').succeeded) slowed = new Duel(`feint-${(seed += 1)}`);
    expect(slowed.snapshot().foeSlowed).toBe(true);
    expect(cardChance(slowed, 'strike')).toBe(0.85);
    expect(cardChance(slowed, 'slip')).toBe(0.65);
  });

  it('throws when played after the duel is over', () => {
    const duel = new Duel(PREVIEW_SEED);
    while (duel.snapshot().outcome === 'ongoing') duel.play('strike');
    expect(() => duel.play('strike')).toThrow();
  });
});
