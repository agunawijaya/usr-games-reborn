import type { Rng } from '@usr-games/kit';

/**
 * Pig, the folk dice game of pushing your luck. Three variants share one loop: roll as often as
 * you like, adding to the turn total, and hold to bank it; the variants differ only in how a
 * single roll is scored. Points are scores, nothing more.
 */
export type Variant = 'standard' | 'two-dice' | 'big-pig';

export type Target = 50 | 100;

export const VARIANTS: readonly Variant[] = ['standard', 'two-dice', 'big-pig'];

export const TARGETS: readonly Target[] = [50, 100];

/** The folk rule: in Big Pig a pair of ones is a 25-point treat rather than a disaster. */
export const BIG_PIG_DOUBLE_ONES_POINTS = 25;

export type RollOutcome =
  { kind: 'gain'; points: number } | { kind: 'bust' } | { kind: 'lostEverything' };

export function diceCount(variant: Variant): 1 | 2 {
  return variant === 'standard' ? 1 : 2;
}

export function rollFor(variant: Variant, rng: Rng): number[] {
  return Array.from({ length: diceCount(variant) }, () => rng.int(1, 6));
}

export function scoreRoll(variant: Variant, dice: readonly number[]): RollOutcome {
  if (dice.length !== diceCount(variant) || dice.some((die) => !isDieFace(die))) {
    throw new RangeError(`${variant} needs ${diceCount(variant)} dice showing 1 to 6`);
  }
  if (variant === 'standard') return scoreStandard(dice[0]!);
  return scoreTwoDice(variant, dice[0]!, dice[1]!);
}

function isDieFace(value: number): boolean {
  return Number.isInteger(value) && value >= 1 && value <= 6;
}

function scoreStandard(die: number): RollOutcome {
  return die === 1 ? { kind: 'bust' } : { kind: 'gain', points: die };
}

function scoreTwoDice(variant: Variant, first: number, second: number): RollOutcome {
  const isDouble = first === second;
  if (first === 1 && second === 1) {
    return variant === 'big-pig'
      ? { kind: 'gain', points: BIG_PIG_DOUBLE_ONES_POINTS }
      : { kind: 'lostEverything' };
  }
  if (first === 1 || second === 1) return { kind: 'bust' };
  const sum = first + second;
  const doubledInBigPig = variant === 'big-pig' && isDouble;
  return { kind: 'gain', points: doubledInBigPig ? sum * 2 : sum };
}

/** Every roll of the variant with its probability, used by the Coach and the value iteration. */
export interface OutcomeDistribution {
  bust: number;
  lostEverything: number;
  /** Points gained by each non-losing roll, merged by value and sorted ascending. */
  gains: readonly { points: number; probability: number }[];
}

export function outcomeDistribution(variant: Variant): OutcomeDistribution {
  const faces = [1, 2, 3, 4, 5, 6];
  const combos =
    diceCount(variant) === 1
      ? faces.map((a) => [a])
      : faces.flatMap((a) => faces.map((b) => [a, b]));
  const share = 1 / combos.length;
  let bust = 0;
  let lostEverything = 0;
  const gainByPoints = new Map<number, number>();
  for (const dice of combos) {
    const outcome = scoreRoll(variant, dice);
    if (outcome.kind === 'bust') bust += share;
    else if (outcome.kind === 'lostEverything') lostEverything += share;
    else gainByPoints.set(outcome.points, (gainByPoints.get(outcome.points) ?? 0) + share);
  }
  const gains = [...gainByPoints]
    .map(([points, probability]) => ({ points, probability }))
    .sort((a, b) => a.points - b.points);
  return { bust, lostEverything, gains };
}

/**
 * The Coach's "chance the next roll ends your turn". `loseTurn` counts every roll that wipes the
 * turn total (a double one in Two-dice Pig included); `loseEverything` is the part of it that also
 * wipes the banked score. Exact fractions, so the UI can show 1 in 6 or 11 in 36.
 */
export interface BustOdds {
  loseTurn: { numerator: number; denominator: number };
  loseEverything: { numerator: number; denominator: number };
}

export function bustOdds(variant: Variant): BustOdds {
  switch (variant) {
    case 'standard':
      return {
        loseTurn: { numerator: 1, denominator: 6 },
        loseEverything: { numerator: 0, denominator: 6 },
      };
    case 'two-dice':
      return {
        loseTurn: { numerator: 11, denominator: 36 },
        loseEverything: { numerator: 1, denominator: 36 },
      };
    case 'big-pig':
      return {
        loseTurn: { numerator: 10, denominator: 36 },
        loseEverything: { numerator: 0, denominator: 36 },
      };
  }
}
