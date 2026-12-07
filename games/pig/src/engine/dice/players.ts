import type { Rng } from '@usr-games/kit';
import type { DiceGameState } from './game';
import { leadingOpponentScore, shouldHold } from './optimal';
import type { Target, Variant } from './rules';

/**
 * The four farm characters. Each decides the way a person at the table would: from a rule of
 * thumb that wobbles from turn to turn, never from a table of perfect answers (the fox alone
 * looks at a rough, deliberately blurred estimate of one). None of them plays optimally.
 */
export type Character = 'hen' | 'goat' | 'cow' | 'fox';

export const CHARACTERS: readonly Character[] = ['hen', 'goat', 'cow', 'fox'];

export type Choice = 'roll' | 'hold';

/** What a player at the table can see when it is their turn to choose. */
export interface DecisionView {
  variant: Variant;
  target: Target;
  scores: readonly number[];
  me: number;
  turnTotal: number;
  rollsThisTurn: readonly (readonly number[])[];
  /** Turns played so far; characters use it to keep one mood for the whole of a turn. */
  turnNumber: number;
}

export function viewFor(state: DiceGameState): DecisionView {
  return {
    variant: state.variant,
    target: state.target,
    scores: state.scores,
    me: state.currentPlayer,
    turnTotal: state.turnTotal,
    rollsThisTurn: state.turnRolls,
    turnNumber: state.turns.length,
  };
}

/**
 * The turn total at which one more roll stops paying off on average, which the folk rules of
 * thumb ("hold at 20") are quietly based on. The characters keep the same temperament in every
 * variant by scaling their usual aim to it.
 */
const BREAK_EVEN_TURN_TOTAL: Record<Variant, number> = {
  standard: 20,
  'two-dice': 18,
  'big-pig': 24,
};

function variantScale(variant: Variant): number {
  return BREAK_EVEN_TURN_TOTAL[variant] / BREAK_EVEN_TURN_TOTAL.standard;
}

function holdWinsTheGame(view: DecisionView): boolean {
  return view.scores[view.me]! + view.turnTotal >= view.target;
}

function toChoice(hold: boolean): Choice {
  return hold ? 'hold' : 'roll';
}

/** One mood per turn: a character's wobble must not average out across its decisions. */
function turnMood(rng: Rng, view: DecisionView): Rng {
  return rng.split(`turn-${view.turnNumber}`);
}

/** Cautious: banks early, and the closer she is to the target the earlier she holds. */
function henDecision(view: DecisionView, rng: Rng): Choice {
  if (holdWinsTheGame(view)) return 'hold';
  const progress = view.scores[view.me]! / view.target;
  const nerves = Math.min(Math.max((progress - 0.5) / 0.5, 0), 1);
  const aim = turnMood(rng, view).int(12, 15) * variantScale(view.variant) * (1 - 0.3 * nerves);
  return toChoice(view.turnTotal >= aim);
}

const GOAT_ONE_MORE_ROLL_CHANCE = 0.3;

/** Reckless: aims high, and often throws once more even after reaching his own aim. */
function goatDecision(view: DecisionView, rng: Rng): Choice {
  if (holdWinsTheGame(view)) return 'hold';
  const aim = turnMood(rng, view).int(28, 35) * variantScale(view.variant);
  if (view.turnTotal < aim) return 'roll';
  return toChoice(!rng.chance(GOAT_ONE_MORE_ROLL_CHANCE));
}

/** Steady: the classic "hold at 20", give or take a couple of points of wobble. */
function cowDecision(view: DecisionView, rng: Rng): Choice {
  if (holdWinsTheGame(view)) return 'hold';
  const aim = 20 * variantScale(view.variant) + turnMood(rng, view).int(-2, 2);
  return toChoice(view.turnTotal >= aim);
}

const FOX_SCORE_MISREADING = 6;
const FOX_TURN_TOTAL_SLIP = 2;
const FOX_FORGETS_RIVAL_CHANCE = 0.2;

/**
 * Clever: weighs the score gap, rolling longer when behind and holding sooner when ahead, using
 * the optimal table as his rough estimate. But he misreads the rival's score by a few points,
 * now and then forgets how close the rival is to winning, and misjudges his own turn total a
 * little, so his decisions are good and not perfect.
 */
function foxDecision(view: DecisionView, rng: Rng): Choice {
  if (holdWinsTheGame(view)) return 'hold';
  const mood = turnMood(rng, view);
  const myScore = view.scores[view.me]!;
  let rivalScore = leadingOpponentScore(view.scores, view.me);
  rivalScore += mood.int(-FOX_SCORE_MISREADING, FOX_SCORE_MISREADING);
  if (mood.chance(FOX_FORGETS_RIVAL_CHANCE)) {
    rivalScore = Math.min(rivalScore, Math.max(myScore, Math.round(view.target * 0.55)));
  }
  rivalScore = Math.min(Math.max(rivalScore, 0), view.target - 1);
  const guessedTurnTotal = view.turnTotal + rng.int(-FOX_TURN_TOTAL_SLIP, FOX_TURN_TOTAL_SLIP);
  return toChoice(shouldHold(view.variant, view.target, myScore, rivalScore, guessedTurnTotal));
}

export function decide(character: Character, view: DecisionView, rng: Rng): Choice {
  switch (character) {
    case 'hen':
      return henDecision(view, rng);
    case 'goat':
      return goatDecision(view, rng);
    case 'cow':
      return cowDecision(view, rng);
    case 'fox':
      return foxDecision(view, rng);
  }
}

export interface ComputerPlayer {
  character: Character;
  seat: number;
  decide(view: DecisionView): Choice;
}

/** Each seat draws from its own stream, so who sits where never shifts the dice or another seat. */
export function createComputerPlayer(
  character: Character,
  gameRng: Rng,
  seat: number,
): ComputerPlayer {
  const rng = gameRng.split(`pig-${character}-${seat}`);
  return { character, seat, decide: (view) => decide(character, view, rng) };
}

/** The perfect two-player choice against the leading opponent; the yardstick for mistakes. */
export function optimalChoice(view: DecisionView): Choice {
  const rival = leadingOpponentScore(view.scores, view.me);
  return toChoice(
    shouldHold(view.variant, view.target, view.scores[view.me]!, rival, view.turnTotal),
  );
}
