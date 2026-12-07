import type { Side } from './board';
import type { GameResult } from './game';

/**
 * Match scoring. A match is played to a number of points; each game is worth its cube value
 * times 1, 2 or 3. The Crawford rule: the game right after a side first reaches one point short
 * of the target is played without the cube, so the leader cannot be doubled out at once.
 */

export const MATCH_LENGTHS = [1, 3, 5, 7] as const;
export type MatchLength = (typeof MATCH_LENGTHS)[number];

export interface MatchState {
  readonly length: number;
  readonly score: readonly [number, number];
  readonly cubeEnabled: boolean;
  /** True once the Crawford game has been played (or skipped because both reached match point). */
  readonly crawfordPlayed: boolean;
  readonly games: readonly GameResult[];
}

export function newMatch(length: number, cubeEnabled: boolean): MatchState {
  return { length, score: [0, 0], cubeEnabled, crawfordPlayed: false, games: [] };
}

export function isCrawfordGame(match: MatchState): boolean {
  if (match.crawfordPlayed || match.length <= 1) return false;
  return match.score.some((points) => points === match.length - 1);
}

/** Whether the next game is played with the cube: off when switched off, a 1-pointer or Crawford. */
export function cubeInPlayNext(match: MatchState): boolean {
  return match.cubeEnabled && match.length > 1 && !isCrawfordGame(match);
}

export function recordGame(match: MatchState, result: GameResult): MatchState {
  const crawfordNow = isCrawfordGame(match);
  const score: [number, number] = [match.score[0], match.score[1]];
  score[result.winner] += result.points;
  return {
    ...match,
    score,
    crawfordPlayed: match.crawfordPlayed || crawfordNow,
    games: [...match.games, result],
  };
}

export function matchWinner(match: MatchState): Side | null {
  if (match.score[0] >= match.length) return 0;
  if (match.score[1] >= match.length) return 1;
  return null;
}

/** Points each side still needs. */
export function pointsAway(match: MatchState): readonly [number, number] {
  return [Math.max(0, match.length - match.score[0]), Math.max(0, match.length - match.score[1])];
}
