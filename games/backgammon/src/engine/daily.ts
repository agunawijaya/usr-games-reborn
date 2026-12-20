import { createRng, type Rng } from '@usr-games/kit';
import {
  OFF,
  other,
  type Position,
  positionKey,
  type Side,
  startingPosition,
  swapSides,
} from './board';
import { rollDice } from './dice';
import { type Dice, legalPlays, type Play } from './moves';
import { type RankedPlay, rankPlays } from './ai/analysis';
import { plainEquity } from './ai/minds';
import type { Evaluator } from './ai/net';

/**
 * The Daily Position: one best-move problem a day, the same for everyone. A seeded game between
 * two careful players runs to a middle-game moment, the dice are thrown, and the problem is
 * kept only if the rollouts put one play clearly ahead of the rest: a puzzle with a real
 * answer, not a coin toss. The player always sits at the bottom (side 0) to move.
 */

export interface DailyPuzzle {
  readonly position: Position;
  readonly dice: Dice;
  /** The rollouts' order, best first; the first is the answer. */
  readonly ranked: readonly RankedPlay[];
  /** The answer's lead over the second-best play, in equity. */
  readonly margin: number;
}

/** How clearly the best play must lead, so the puzzle has one answer. */
export const DAILY_MARGIN = 0.05;
/** Too few choices is no puzzle; this many distinct plays at least. */
const MIN_CHOICES = 5;
const DAILY_ANALYSIS = { shortlist: 6, rolledOut: 4, trials: 216, horizon: 7 } as const;

export function dailyPuzzle(seed: string, evaluator: Evaluator): DailyPuzzle {
  const rng = createRng(`${seed}:position`);
  for (let attempt = 0; attempt < 40; attempt++) {
    const found = tryOnce(rng, evaluator, `${seed}:${attempt}`);
    if (found) return found;
  }
  throw new Error(`No clear daily position from ${seed}`);
}

function tryOnce(rng: Rng, evaluator: Evaluator, seed: string): DailyPuzzle | null {
  const moment = middleGame(rng, evaluator);
  if (!moment) return null;
  const dice = rollDice(rng);
  const plays = legalPlays(moment, 0, dice);
  if (plays.length < MIN_CHOICES) return null;
  const ranked = rankPlays(evaluator, moment, 0, dice, { ...DAILY_ANALYSIS, seed });
  const margin = ranked[0]!.equity - ranked[1]!.equity;
  if (margin < DAILY_MARGIN) return null;
  return { position: moment, dice, ranked, margin };
}

/**
 * A position some 8 to 22 turns in, with side 0 to move: both sides play the network's choice
 * among its top three, so every day's game takes its own road.
 */
function middleGame(rng: Rng, evaluator: Evaluator): Position | null {
  let position = startingPosition();
  let side: Side = rng.int(0, 1) as Side;
  const turns = rng.int(8, 22);
  for (let turn = 0; turn < turns; turn++) {
    const plays = legalPlays(position, side, rollDice(rng));
    position = varied(plays, side, evaluator, rng).result;
    if (position.sides[side][OFF]! > 0) return null;
    side = other(side);
  }
  // Contact keeps it interesting: a pure race has little to puzzle over.
  if (position.sides[0][OFF]! > 0 || position.sides[1][OFF]! > 0) return null;
  return side === 0 ? position : swapSides(position);
}

function varied(plays: readonly Play[], side: Side, evaluator: Evaluator, rng: Rng): Play {
  if (plays.length === 1) return plays[0]!;
  const ranked = plays
    .map((play) => ({ play, value: plainEquity(evaluator, play, side) }))
    .sort((a, b) => b.value - a.value);
  return ranked[rng.int(0, Math.min(2, ranked.length - 1))]!.play;
}

/** How the player's pick compares with the answer. */
export type DailyVerdict = 'best' | 'close' | 'miss';

export function judgeDaily(puzzle: DailyPuzzle, chosen: Position): DailyVerdict {
  const key = positionKey(chosen);
  const index = puzzle.ranked.findIndex((entry) => positionKey(entry.play.result) === key);
  if (index === 0) return 'best';
  const entry = puzzle.ranked[index];
  if (entry && puzzle.ranked[0]!.equity - entry.equity <= 0.04) return 'close';
  return 'miss';
}

/** The share line: no links, the kit's daily number. */
export function dailyShareText(number: number, verdict: DailyVerdict): string {
  const words = {
    best: 'found the best move · 🎲🎲',
    close: 'a close second · 🎲',
    miss: 'learned a new move · 📖',
  } as const;
  return `Homeward #${number} · ${words[verdict]}`;
}
