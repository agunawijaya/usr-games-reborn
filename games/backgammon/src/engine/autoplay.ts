import { createRng, type Rng } from '@usr-games/kit';
import { other, pipCount, type Side } from './board';
import { openingRoll, rollDice } from './dice';
import {
  applyPlay,
  applyRoll,
  beginWithOpening,
  canDouble,
  type GameResult,
  type GameState,
  newGame,
  offerDouble,
  passDouble,
  playsFor,
  takeDouble,
} from './game';
import type { CubeView, Mind } from './ai/minds';
import {
  cubeInPlayNext,
  type MatchState,
  matchWinner,
  newMatch,
  pointsAway,
  recordGame,
} from './match';

/**
 * Computer against computer, for the balance simulations, the attract-mode demo and tests:
 * whole games and whole matches, every die drawn from one seeded stream so a seed replays.
 */

export interface AutoplayOptions {
  readonly cube?: boolean;
  /** Points each side still needs, for the cube decisions of a game inside a match. */
  readonly away?: readonly [number, number];
  readonly turnLimit?: number;
}

export interface PlayedGame {
  readonly result: GameResult;
  readonly turns: number;
  readonly final: GameState;
  /** The largest pip deficit the winner came back from. */
  readonly comeback: number;
}

export function playGame(
  minds: readonly [Mind, Mind],
  rng: Rng,
  options: AutoplayOptions = {},
): PlayedGame {
  const opening = openingRoll(rng);
  let state = beginWithOpening(
    newGame({ cubeInPlay: options.cube ?? false }),
    opening.starter,
    opening.dice,
  );
  const away = options.away ?? [Infinity, Infinity];
  const behind: [number, number] = [0, 0];
  let turns = 0;
  const limit = options.turnLimit ?? 1000;
  while (state.phase !== 'over' && turns < limit) {
    if (state.phase === 'roll') {
      if (canDouble(state)) {
        const doubler = state.turn;
        const view: CubeView = {
          position: state.position,
          side: doubler,
          onRoll: doubler,
          cubeValue: state.cube.value,
          away,
        };
        if (minds[doubler].wantsToDouble(view, rng)) {
          state = offerDouble(state);
          const taker = other(doubler);
          state = minds[taker].takes({ ...view, side: taker }, rng)
            ? takeDouble(state)
            : passDouble(state);
          if (state.phase === 'over') break;
        }
      }
      state = applyRoll(state, rollDice(rng));
    }
    const side = state.turn;
    const plays = playsFor(state);
    const play =
      plays.length === 1
        ? plays[0]!
        : minds[side].choosePlay(state.position, side, state.dice!, plays, rng);
    state = applyPlay(state, play);
    turns++;
    for (const s of [0, 1] as const) {
      const deficit = pipCount(state.position.sides[s]) - pipCount(state.position.sides[other(s)]);
      behind[s] = Math.max(behind[s], deficit);
    }
  }
  if (!state.result) throw new Error(`A game ran past ${limit} turns`);
  return { result: state.result, turns, final: state, comeback: behind[state.result.winner] };
}

export function playMatch(
  minds: readonly [Mind, Mind],
  length: number,
  seed: string,
  cube = true,
): MatchState {
  const rng = createRng(seed);
  let match = newMatch(length, cube);
  while (matchWinner(match) === null) {
    const game = playGame(minds, rng, { cube: cubeInPlayNext(match), away: pointsAway(match) });
    match = recordGame(match, game.result);
  }
  return match;
}

/** Wins for each side over `games` single games (no cube), alternating who sits where. */
export function headToHead(
  make: () => readonly [Mind, Mind],
  games: number,
  seed: string,
): { wins: [number, number]; gammons: [number, number] } {
  const wins: [number, number] = [0, 0];
  const gammons: [number, number] = [0, 0];
  for (let game = 0; game < games; game++) {
    const [a, b] = make();
    const swap = game % 2 === 1;
    const seated: readonly [Mind, Mind] = swap ? [b, a] : [a, b];
    const played = playGame(seated, createRng(`${seed}:${game}`));
    const winner: Side = swap ? other(played.result.winner) : played.result.winner;
    wins[winner]++;
    if (played.result.kind !== 'single') gammons[winner]++;
  }
  return { wins, gammons };
}
