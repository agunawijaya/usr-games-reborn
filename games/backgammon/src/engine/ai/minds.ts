import type { Rng } from '@usr-games/kit';
import { other, type Position, positionKey, type Side } from '../board';
import { ALL_ROLLS } from '../dice';
import { applySteps, type Dice, legalPlays, type Play } from '../moves';
import { equityOf, Evaluator, flip, type Net, type Outlook } from './net';
import {
  FRESH_MEMORY,
  gamekeeperDoubles,
  gamekeeperSteps,
  gamekeeperTakes,
  type OriginalMemory,
} from './original';
import { strategistScore } from './strategist';

/**
 * The three opponents, each behind the same small interface so a match can seat any of them.
 *
 * - **Gamekeeper** is the 1980 Berkeley program itself (`original.ts`): its candidate order,
 *   its tests, its random thresholds and its doubling rule.
 * - **Strategist** weighs the same ideas properly (`strategist.ts`) and picks the best-scored
 *   play.
 * - **Champion** reads positions with the self-taught network (`net.ts`) and looks one roll
 *   ahead: each candidate is judged by the opponent's best reply to all 21 rolls.
 */

export type Level = 'gamekeeper' | 'strategist' | 'champion';
export const LEVELS: readonly Level[] = ['gamekeeper', 'strategist', 'champion'];

/** What a player at the table may know when the cube is turned. */
export interface CubeView {
  readonly position: Position;
  /** The side deciding: the doubler when offering, the taker when answering. */
  readonly side: Side;
  /** The side about to roll: always the doubler. */
  readonly onRoll: Side;
  readonly cubeValue: number;
  /** Points each side still needs; Infinity outside a match. */
  readonly away: readonly [number, number];
}

export interface Mind {
  readonly level: Level;
  choosePlay(position: Position, side: Side, dice: Dice, plays: readonly Play[], rng: Rng): Play;
  wantsToDouble(view: CubeView, rng: Rng): boolean;
  takes(view: CubeView, rng: Rng): boolean;
}

/** The original's `rnum` drawn from a seeded stream, so a game replays exactly. */
function rnumFrom(rng: Rng) {
  return (range: number) => rng.int(0, range - 1);
}

export function createGamekeeper(): Mind {
  let memory: OriginalMemory = FRESH_MEMORY;
  return {
    level: 'gamekeeper',
    choosePlay(position, side, dice, plays, rng) {
      const choice = gamekeeperSteps(position, side, dice, rnumFrom(rng), memory);
      memory = choice.memory;
      const key = positionKey(applySteps(position, side, choice.steps));
      // Once in a few thousand moves the 1980 rules allow the smaller die where ours insist
      // on the larger: then the old player takes its favourite among the legal plays.
      return (
        plays.find((play) => positionKey(play.result) === key) ??
        bestBy(plays, (play) => strategistScore(play.result, side))
      );
    },
    wantsToDouble(view, rng) {
      return gamekeeperDoubles(view.position, view.side, rnumFrom(rng));
    },
    takes(view, rng) {
      return gamekeeperTakes(view.position, other(view.side), rnumFrom(rng));
    },
  };
}

function bestBy(plays: readonly Play[], score: (play: Play) => number): Play {
  let best = plays[0]!;
  let bestScore = -Infinity;
  for (const play of plays) {
    const value = score(play);
    if (value > bestScore) {
      best = play;
      bestScore = value;
    }
  }
  return best;
}

/** The Strategist's score turned into a rough chance of winning for the side deciding. */
function strategistChance(view: CubeView): number {
  // Scores belong to the side that has just moved, with the other about to roll.
  const score =
    view.side === view.onRoll
      ? -strategistScore(view.position, other(view.side))
      : strategistScore(view.position, view.side);
  return 1 / (1 + Math.exp(-score * 2.2));
}

export function createStrategist(): Mind {
  return {
    level: 'strategist',
    choosePlay(_position, side, _dice, plays) {
      return bestBy(plays, (play) => strategistScore(play.result, side));
    },
    wantsToDouble(view) {
      const chance = strategistChance(view);
      return chance > 0.7 && chance < 0.88 && !cubeIsDead(view);
    },
    takes(view) {
      return strategistChance(view) > 0.24;
    },
  };
}

/** Doubling is pointless when the opponent wins the match by winning this game anyway. */
function cubeIsDead(view: CubeView): boolean {
  return view.away[other(view.side)] <= view.cubeValue;
}

/** The Champion's look-ahead: our play, then the opponent's best answer to every roll. */
export function lookAhead(
  evaluator: Evaluator,
  position: Position,
  side: Side,
  plays: readonly Play[],
): number[] {
  return plays.map((play) => {
    const theirSide = other(side);
    let total = 0;
    for (const roll of ALL_ROLLS) {
      const replies = legalPlays(play.result, theirSide, roll.dice);
      let best = -Infinity;
      for (const reply of replies) {
        // After their reply we are on roll again: their value is minus ours.
        const value = -equityOf(evaluator.outlook(reply.result, side));
        if (value > best) best = value;
      }
      total -= best * roll.ways;
    }
    return total / 36;
  });
}

/** Our equity after a play, read straight from the network (the opponent to roll next). */
export function plainEquity(evaluator: Evaluator, play: Play, side: Side): number {
  return equityOf(flip(evaluator.outlook(play.result, other(side))));
}

export function createChampion(net: Net, options: { depth: 0 | 1 } = { depth: 1 }): Mind {
  const evaluator = new Evaluator(net);
  const outlookFor = (view: CubeView): Outlook =>
    view.side === view.onRoll
      ? evaluator.outlook(view.position, view.side)
      : flip(evaluator.outlook(view.position, view.onRoll));
  return {
    level: 'champion',
    choosePlay(position, side, _dice, plays) {
      if (plays.length === 1) return plays[0]!;
      const ranked = plays
        .map((play) => ({ play, quick: plainEquity(evaluator, play, side) }))
        .sort((a, b) => b.quick - a.quick);
      if (options.depth === 0) return ranked[0]!.play;
      // Only the plays that already look close to best are worth a full look ahead.
      const shortlist = ranked.filter(
        (entry, index) => index < 6 && entry.quick > ranked[0]!.quick - 0.25,
      );
      const deep = lookAhead(
        evaluator,
        position,
        side,
        shortlist.map((entry) => entry.play),
      );
      let best = 0;
      for (let i = 1; i < deep.length; i++) if (deep[i]! > deep[best]!) best = i;
      return shortlist[best]!.play;
    },
    wantsToDouble(view) {
      if (cubeIsDead(view)) return false;
      const outlook = outlookFor(view);
      const tooGood = outlook.win > 0.85 && outlook.winGammon > 0.35;
      return outlook.win > 0.68 && !tooGood;
    },
    takes(view) {
      const outlook = outlookFor(view);
      // Losing a gammon after taking hurts double: ask for a bit more when gammons are likely.
      return outlook.win > 0.22 + outlook.loseGammon * 0.15;
    },
  };
}
