import { createRng, type Rng } from '@usr-games/kit';
import { diceCount, rollFor, scoreRoll, type Target, type Variant } from './rules';

export interface DiceGameSetup {
  variant: Variant;
  target: Target;
  /** Seats are numbered from 0; seat 0 plays first, the UI decides who sits where. */
  playerCount: 2 | 3 | 4;
}

export type TurnResult = 'held' | 'busted' | 'lostEverything' | 'won';

/** A finished turn with every roll the player made, so the UI can replay or summarise it. */
export interface TurnRecord {
  player: number;
  rolls: readonly (readonly number[])[];
  result: TurnResult;
  /** Points banked by the turn (zero when it ended in a bust). */
  banked: number;
}

export interface DiceGameState {
  readonly variant: Variant;
  readonly target: Target;
  readonly scores: readonly number[];
  readonly currentPlayer: number;
  readonly turnTotal: number;
  /** The dice shown so far in the turn in progress. */
  readonly turnRolls: readonly (readonly number[])[];
  readonly turns: readonly TurnRecord[];
  readonly winner: number | null;
}

export type DiceEvent =
  | { type: 'rolled'; player: number; dice: readonly number[]; points: number; turnTotal: number }
  | {
      type: 'busted';
      player: number;
      dice: readonly number[];
      lostTurnTotal: number;
      nextPlayer: number;
    }
  | {
      type: 'lostEverything';
      player: number;
      dice: readonly number[];
      lostTurnTotal: number;
      lostScore: number;
      nextPlayer: number;
    }
  | { type: 'held'; player: number; banked: number; score: number; nextPlayer: number }
  | { type: 'won'; player: number; score: number };

export interface DiceStep {
  state: DiceGameState;
  events: DiceEvent[];
}

export function startGame(setup: DiceGameSetup): DiceGameState {
  return {
    variant: setup.variant,
    target: setup.target,
    scores: new Array<number>(setup.playerCount).fill(0),
    currentPlayer: 0,
    turnTotal: 0,
    turnRolls: [],
    turns: [],
    winner: null,
  };
}

/** Rolls are allowed whenever the game is on; holding needs at least one roll in the turn. */
export function canHold(state: DiceGameState): boolean {
  return state.winner === null && state.turnRolls.length > 0;
}

/** The dice come from outside so tumbling dice and the Daily's fixed sequence both fit. */
export function roll(state: DiceGameState, dice: readonly number[]): DiceStep {
  assertGameOn(state);
  const outcome = scoreRoll(state.variant, dice);
  const player = state.currentPlayer;
  const turnRolls = [...state.turnRolls, [...dice]];

  if (outcome.kind === 'gain') {
    const turnTotal = state.turnTotal + outcome.points;
    return {
      state: { ...state, turnTotal, turnRolls },
      events: [{ type: 'rolled', player, dice, points: outcome.points, turnTotal }],
    };
  }

  const nextPlayer = (player + 1) % state.scores.length;
  if (outcome.kind === 'bust') {
    return {
      state: endTurn(state, turnRolls, 'busted', 0, state.scores),
      events: [{ type: 'busted', player, dice, lostTurnTotal: state.turnTotal, nextPlayer }],
    };
  }
  const scores = state.scores.map((score, seat) => (seat === player ? 0 : score));
  return {
    state: endTurn(state, turnRolls, 'lostEverything', 0, scores),
    events: [
      {
        type: 'lostEverything',
        player,
        dice,
        lostTurnTotal: state.turnTotal,
        lostScore: state.scores[player]!,
        nextPlayer,
      },
    ],
  };
}

export function hold(state: DiceGameState): DiceStep {
  assertGameOn(state);
  if (!canHold(state)) throw new Error('Roll at least once before holding');
  const player = state.currentPlayer;
  const banked = state.turnTotal;
  const score = state.scores[player]! + banked;
  const scores = state.scores.map((value, seat) => (seat === player ? score : value));
  const nextPlayer = (player + 1) % state.scores.length;

  if (score >= state.target) {
    return {
      state: { ...endTurn(state, state.turnRolls, 'won', banked, scores), winner: player },
      events: [
        { type: 'held', player, banked, score, nextPlayer },
        { type: 'won', player, score },
      ],
    };
  }
  return {
    state: endTurn(state, state.turnRolls, 'held', banked, scores),
    events: [{ type: 'held', player, banked, score, nextPlayer }],
  };
}

function endTurn(
  state: DiceGameState,
  rolls: readonly (readonly number[])[],
  result: TurnResult,
  banked: number,
  scores: readonly number[],
): DiceGameState {
  const record: TurnRecord = { player: state.currentPlayer, rolls, result, banked };
  const currentPlayer =
    result === 'won' ? state.currentPlayer : (state.currentPlayer + 1) % scores.length;
  return {
    ...state,
    scores,
    currentPlayer,
    turnTotal: 0,
    turnRolls: [],
    turns: [...state.turns, record],
  };
}

function assertGameOn(state: DiceGameState): void {
  if (state.winner !== null) throw new Error('The game is over');
}

/** Where a roll's dice come from: a seeded stream in play, a fixed sequence in the Daily. */
export interface DiceSource {
  next(variant: Variant): number[];
}

export function seededDice(rng: Rng): DiceSource {
  return { next: (variant) => rollFor(variant, rng) };
}

/**
 * Faces in a Daily Dice sequence. A game of Pig needs a few hundred dice at most, so this is
 * far more than enough; should a game ever read past the end, the sequence starts over from the
 * first die, which keeps every replay of the day identical and never stops play.
 */
export const DAILY_SEQUENCE_LENGTH = 4096;

export function dailyRolls(seed: string | number): readonly number[] {
  const rng = createRng(`pig-daily:${seed}`);
  return Array.from({ length: DAILY_SEQUENCE_LENGTH }, () => rng.int(1, 6));
}

export function dailyDice(seed: string | number): DiceSource & { position(): number } {
  const faces = dailyRolls(seed);
  let position = 0;
  return {
    next(variant) {
      return Array.from({ length: diceCount(variant) }, () => {
        const face = faces[position % faces.length]!;
        position += 1;
        return face;
      });
    },
    position: () => position,
  };
}
