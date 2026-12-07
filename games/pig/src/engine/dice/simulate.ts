import { createRng, type Rng } from '@usr-games/kit';
import {
  hold,
  roll,
  seededDice,
  startGame,
  type DiceGameSetup,
  type DiceGameState,
  type DiceSource,
} from './game';
import {
  createComputerPlayer,
  optimalChoice,
  viewFor,
  type Character,
  type Choice,
  type DecisionView,
} from './players';
import type { Target, Variant } from './rules';

/** A way to choose, so computer characters and the perfect player can sit at the same table. */
export type Decider = (view: DecisionView) => Choice;

export type ContenderName = Character | 'optimal';

const MOST_STEPS_IN_A_GAME = 100_000;

export function deciderFor(name: ContenderName, gameRng: Rng, seat: number): Decider {
  if (name === 'optimal') return optimalChoice;
  const player = createComputerPlayer(name, gameRng, seat);
  return (view) => player.decide(view);
}

/** Plays a game to its end. `onDecision` hears every real choice (a turn's first roll is forced). */
export function playGame(
  setup: DiceGameSetup,
  deciders: readonly Decider[],
  dice: DiceSource,
  onDecision?: (seat: number, view: DecisionView, choice: Choice) => void,
): DiceGameState {
  let state = startGame(setup);
  for (let steps = 0; state.winner === null; steps++) {
    if (steps > MOST_STEPS_IN_A_GAME) throw new Error('The game did not finish');
    const seat = state.currentPlayer;
    let choice: Choice = 'roll';
    if (state.turnRolls.length > 0) {
      const view = viewFor(state);
      choice = deciders[seat]!(view);
      onDecision?.(seat, view, choice);
    }
    state = choice === 'hold' ? hold(state).state : roll(state, dice.next(state.variant)).state;
  }
  return state;
}

export interface PairingResult {
  winsFirst: number;
  winsSecond: number;
  /** Real decisions made, and how many differed from the optimal choice, per contender. */
  decisions: [number, number];
  mistakes: [number, number];
}

/**
 * Plays `games` games between two contenders with the seats alternating, so neither enjoys the
 * first-player edge more than the other. Every game is seeded by its label and number.
 */
export function playPairing(
  first: ContenderName,
  second: ContenderName,
  games: number,
  variant: Variant,
  target: Target,
): PairingResult {
  const result: PairingResult = {
    winsFirst: 0,
    winsSecond: 0,
    decisions: [0, 0],
    mistakes: [0, 0],
  };
  for (let game = 0; game < games; game++) {
    const rng = createRng(`dice-sim:${variant}:${target}:${first}-${second}:${game}`);
    const firstSeat = game % 2;
    const names = firstSeat === 0 ? [first, second] : [second, first];
    const deciders = names.map((name, seat) => deciderFor(name, rng, seat));
    const contenderAt = (seat: number): 0 | 1 => (seat === firstSeat ? 0 : 1);
    const finished = playGame(
      { variant, target, playerCount: 2 },
      deciders,
      seededDice(rng.split('dice')),
      (seat, view, choice) => {
        const who = contenderAt(seat);
        result.decisions[who] += 1;
        if (choice !== optimalChoice(view)) result.mistakes[who] += 1;
      },
    );
    if (contenderAt(finished.winner!) === 0) result.winsFirst += 1;
    else result.winsSecond += 1;
  }
  return result;
}
