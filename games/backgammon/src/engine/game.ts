import { BAR, mirror, OFF, other, type Position, type Side, startingPosition } from './board';
import { type Dice, legalPlays, type Play } from './moves';

/**
 * One game, turn by turn, as a pure state machine. The cube here is a score multiplier inside a
 * match and nothing else: it doubles how many match points this game is worth.
 *
 * Turn order: a side on roll may offer the cube (`double`), else it rolls; the other side takes
 * or passes an offer; after a roll the side moves (a roll that cannot be used still ends with
 * an empty move). The game ends when a side has borne off all fifteen or an offer is passed.
 */

export type Phase = 'opening' | 'roll' | 'offered' | 'move' | 'over';
export type WinKind = 'single' | 'gammon' | 'backgammon' | 'passed';

/** The original capped the cube at 64, six doublings; we keep its ceiling. */
export const CUBE_CEILING = 64;

export interface Cube {
  readonly value: number;
  /** Who may turn it next: null while it sits in the middle. */
  readonly owner: Side | null;
}

export interface GameResult {
  readonly winner: Side;
  readonly kind: WinKind;
  /** Match points: the cube's value times 1, 2 or 3. */
  readonly points: number;
}

export interface TurnRecord {
  readonly side: Side;
  readonly dice: Dice;
  readonly play: Play;
}

export interface GameState {
  readonly position: Position;
  readonly turn: Side;
  readonly phase: Phase;
  readonly dice: Dice | null;
  readonly cube: Cube;
  /** False when the cube is switched off, and in a match's Crawford game. */
  readonly cubeInPlay: boolean;
  readonly result: GameResult | null;
  readonly turns: readonly TurnRecord[];
}

export interface GameOptions {
  readonly cubeInPlay?: boolean;
  /** A lesson or puzzle may start from its own position, with a given side on roll. */
  readonly position?: Position;
  readonly turn?: Side;
}

export function newGame(options: GameOptions = {}): GameState {
  return {
    position: options.position ?? startingPosition(),
    turn: options.turn ?? 0,
    phase: options.position ? 'roll' : 'opening',
    dice: null,
    cube: { value: 1, owner: null },
    cubeInPlay: options.cubeInPlay ?? true,
    result: null,
    turns: [],
  };
}

/** The opening throw decided who starts; that side moves with both dice at once. */
export function beginWithOpening(state: GameState, starter: Side, dice: Dice): GameState {
  if (state.phase !== 'opening') throw new Error('The opening throw is already done');
  return { ...state, turn: starter, phase: 'move', dice };
}

export function canDouble(state: GameState): boolean {
  if (state.phase !== 'roll' || !state.cubeInPlay) return false;
  if (state.cube.value >= CUBE_CEILING) return false;
  return state.cube.owner === null || state.cube.owner === state.turn;
}

export function offerDouble(state: GameState): GameState {
  if (!canDouble(state)) throw new Error('The cube cannot be offered now');
  return { ...state, phase: 'offered' };
}

/** The side that must answer an offer: the one not on roll. */
export function responder(state: GameState): Side {
  return other(state.turn);
}

export function takeDouble(state: GameState): GameState {
  if (state.phase !== 'offered') throw new Error('There is no offer to take');
  return {
    ...state,
    phase: 'roll',
    cube: { value: state.cube.value * 2, owner: responder(state) },
  };
}

export function passDouble(state: GameState): GameState {
  if (state.phase !== 'offered') throw new Error('There is no offer to pass');
  return {
    ...state,
    phase: 'over',
    result: { winner: state.turn, kind: 'passed', points: state.cube.value },
  };
}

export function applyRoll(state: GameState, dice: Dice): GameState {
  if (state.phase !== 'roll') throw new Error('It is not time to roll');
  return { ...state, phase: 'move', dice };
}

export function playsFor(state: GameState): Play[] {
  if (state.phase !== 'move' || !state.dice) return [];
  return legalPlays(state.position, state.turn, state.dice);
}

/** Ends the turn with a play the caller took from `playsFor` (or built and checked). */
export function applyPlay(state: GameState, play: Play): GameState {
  if (state.phase !== 'move' || !state.dice) throw new Error('It is not time to move');
  const record: TurnRecord = { side: state.turn, dice: state.dice, play };
  const position = play.result;
  const turns = [...state.turns, record];
  if (position.sides[state.turn][OFF] === 15) {
    const kind = winKind(position, state.turn);
    const multiplier = kind === 'backgammon' ? 3 : kind === 'gammon' ? 2 : 1;
    return {
      ...state,
      position,
      phase: 'over',
      dice: null,
      turns,
      result: { winner: state.turn, kind, points: state.cube.value * multiplier },
    };
  }
  return { ...state, position, turn: other(state.turn), phase: 'roll', dice: null, turns };
}

/**
 * A gammon when the loser has borne nothing off; a backgammon when, on top of that, a loser's
 * checker is still on the bar or in the winner's home board.
 */
export function winKind(position: Position, winner: Side): Exclude<WinKind, 'passed'> {
  const loser = position.sides[other(winner)];
  if (loser[OFF]! > 0) return 'single';
  if (loser[BAR]! > 0) return 'backgammon';
  for (let point = 1; point <= 6; point++) {
    if (loser[mirror(point)]! > 0) return 'backgammon';
  }
  return 'gammon';
}

/** Resigning gives the opponent the game at the cube's value, as a single game. */
export function resign(state: GameState, side: Side): GameState {
  return {
    ...state,
    phase: 'over',
    dice: null,
    result: { winner: other(side), kind: 'single', points: state.cube.value },
  };
}
