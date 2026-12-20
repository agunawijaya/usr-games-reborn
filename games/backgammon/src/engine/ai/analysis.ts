import { createRng, type Rng } from '@usr-games/kit';
import { OFF, other, type Position, type Side } from '../board';
import { rollDice } from '../dice';
import { type Dice, legalPlays, type Play } from '../moves';
import { lookAhead, plainEquity } from './minds';
import { equityOf, type Evaluator, flip } from './net';

/**
 * The Coach's judgement of a roll: every legal play read by the network, the best few looked
 * at one roll ahead, and the closest of those played out to the end of a short horizon many
 * times over (a rollout). Rollouts use the same dice for every candidate, so the comparison is
 * fair and the noise mostly cancels. Seeded throughout: one position and seed, one answer.
 */

export interface RankedPlay {
  readonly play: Play;
  /** Expected points for the mover, a cubeless game: +1 a win, +2 a gammon. */
  readonly equity: number;
  /** How the equity was found: the network alone, one roll ahead, or rolled out. */
  readonly depth: 'quick' | 'look-ahead' | 'rollout';
}

export interface AnalysisOptions {
  /** How many plays get the one-roll look ahead. */
  readonly shortlist: number;
  /** How many of those are rolled out. */
  readonly rolledOut: number;
  readonly trials: number;
  /** Turns played in each rollout before the network judges the position. */
  readonly horizon: number;
  readonly seed: string;
}

export const COACH_ANALYSIS: AnalysisOptions = {
  shortlist: 6,
  rolledOut: 3,
  trials: 144,
  horizon: 6,
  seed: 'coach',
};

export function rankPlays(
  evaluator: Evaluator,
  position: Position,
  side: Side,
  dice: Dice,
  options: AnalysisOptions = COACH_ANALYSIS,
): RankedPlay[] {
  const plays = legalPlays(position, side, dice);
  const quick = plays
    .map((play) => ({ play, equity: plainEquity(evaluator, play, side), depth: 'quick' as const }))
    .sort((a, b) => b.equity - a.equity);
  if (quick.length === 1) return quick;
  const shortlist = quick.slice(0, options.shortlist);
  const ahead = lookAhead(
    evaluator,
    position,
    side,
    shortlist.map((entry) => entry.play),
  )
    .map((equity, i) => ({ play: shortlist[i]!.play, equity, depth: 'look-ahead' as const }))
    .sort((a, b) => b.equity - a.equity);
  const rolled = ahead
    .slice(0, options.rolledOut)
    .map((entry) => ({
      play: entry.play,
      equity: rollout(evaluator, entry.play.result, side, options),
      depth: 'rollout' as const,
    }))
    .sort((a, b) => b.equity - a.equity);
  return [...rolled, ...ahead.slice(options.rolledOut), ...quick.slice(options.shortlist)];
}

/**
 * The mover's average result after `position`, with the opponent to roll: each trial plays
 * both sides by the network's first choice for `horizon` turns, then reads the position.
 */
export function rollout(
  evaluator: Evaluator,
  position: Position,
  mover: Side,
  options: Pick<AnalysisOptions, 'trials' | 'horizon' | 'seed'>,
): number {
  let total = 0;
  for (let trial = 0; trial < options.trials; trial++) {
    // The same dice for every candidate in trial n: common random numbers.
    const rng = createRng(`${options.seed}:rollout:${trial}`);
    total += playOut(evaluator, position, other(mover), mover, options.horizon, rng);
  }
  return total / options.trials;
}

function playOut(
  evaluator: Evaluator,
  start: Position,
  onRoll: Side,
  mover: Side,
  horizon: number,
  rng: Rng,
): number {
  let position = start;
  let side = onRoll;
  for (let turn = 0; turn < horizon; turn++) {
    const plays = legalPlays(position, side, rollDice(rng));
    position = bestQuick(evaluator, plays, side).result;
    const finished = position.sides[side][OFF] === 15;
    side = other(side);
    if (finished) break;
  }
  // The side to roll next is judged; a finished game is scored exactly.
  const outlook = evaluator.outlook(position, side);
  return equityOf(side === mover ? outlook : flip(outlook));
}

function bestQuick(evaluator: Evaluator, plays: readonly Play[], side: Side): Play {
  let best = plays[0]!;
  if (plays.length === 1) return best;
  let bestValue = -Infinity;
  for (const play of plays) {
    const value = plainEquity(evaluator, play, side);
    if (value > bestValue) {
      best = play;
      bestValue = value;
    }
  }
  return best;
}
