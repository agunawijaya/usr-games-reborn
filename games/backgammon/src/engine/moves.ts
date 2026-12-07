import {
  allHome,
  BAR,
  clonePosition,
  mirror,
  OFF,
  other,
  positionKey,
  type Points,
  type Position,
  type Side,
} from './board';

/**
 * Legal moves under the standard rules: enter from the bar first; a point held by two or more
 * enemy checkers is closed; landing on a lone enemy checker hits it to the bar; bear off only
 * with every checker home, overshooting only from the farthest point; use both dice when you
 * can, all four of a double when you can, and the larger die when only one of them fits.
 */

/** One checker moved by one die. `to` is 0 when it bears off. */
export interface Step {
  readonly from: number;
  readonly to: number;
  readonly die: number;
  readonly hit: boolean;
}

/** A whole turn: the steps in order and the position they leave. */
export interface Play {
  readonly steps: readonly Step[];
  readonly result: Position;
}

export type Dice = readonly [number, number];

export function isDouble(dice: Dice): boolean {
  return dice[0] === dice[1];
}

/** The dice a roll lets you play, in a fixed order: four of a double, else larger first. */
export function diceToPlay(dice: Dice): number[] {
  if (isDouble(dice)) return [dice[0], dice[0], dice[0], dice[0]];
  return dice[0] > dice[1] ? [dice[0], dice[1]] : [dice[1], dice[0]];
}

/** Where a checker on `from` lands with `die`, or null when that is not allowed. */
export function stepFor(position: Position, side: Side, from: number, die: number): Step | null {
  const mine = position.sides[side];
  const theirs = position.sides[other(side)];
  if (mine[from]! === 0) return null;
  if (mine[BAR]! > 0 && from !== BAR) return null;
  const target = from - die;
  if (target >= 1) {
    const defenders = theirs[mirror(target)]!;
    if (defenders >= 2) return null;
    return { from, to: target, die, hit: defenders === 1 };
  }
  if (!allHome(mine)) return null;
  if (target < 0 && hasCheckerAbove(mine, from)) return null;
  return { from, to: OFF, die, hit: false };
}

function hasCheckerAbove(mine: Points, from: number): boolean {
  for (let point = from + 1; point <= 6; point++) if (mine[point]! > 0) return true;
  return false;
}

/** Moves one checker in place. The caller has checked the step with `stepFor`. */
export function applyStepInPlace(position: Position, side: Side, step: Step): void {
  const mine = position.sides[side];
  mine[step.from]!--;
  mine[step.to]!++;
  if (step.hit) {
    const theirs = position.sides[other(side)];
    theirs[mirror(step.to)]!--;
    theirs[BAR]!++;
  }
}

export function applyStep(position: Position, side: Side, step: Step): Position {
  const next = clonePosition(position);
  applyStepInPlace(next, side, step);
  return next;
}

export function applySteps(position: Position, side: Side, steps: readonly Step[]): Position {
  const next = clonePosition(position);
  for (const step of steps) applyStepInPlace(next, side, step);
  return next;
}

/** Every step one die allows from this position, bar first. */
export function stepsForDie(position: Position, side: Side, die: number): Step[] {
  const steps: Step[] = [];
  const mine = position.sides[side];
  for (let from = BAR; from >= 1; from--) {
    if (mine[from]! === 0) continue;
    const step = stepFor(position, side, from, die);
    if (step) steps.push(step);
    if (from === BAR && mine[BAR]! > 0) break;
  }
  return steps;
}

/**
 * All legal plays for a roll, one per distinct resulting position, each with a step order that
 * reaches it. An empty array never comes back: a roll that cannot be used gives one play with
 * no steps.
 */
export function legalPlays(position: Position, side: Side, dice: Dice): Play[] {
  const found = new Map<string, Play>();
  let mostDice = 0;
  const record = (steps: Step[], result: Position) => {
    if (steps.length < mostDice) return;
    if (steps.length > mostDice) {
      mostDice = steps.length;
      found.clear();
    }
    const key = positionKey(result);
    if (!found.has(key)) found.set(key, { steps: steps.slice(), result: clonePosition(result) });
  };

  if (isDouble(dice)) {
    searchDouble(position, side, dice[0], 4, BAR, [], record);
  } else {
    const [high, low] = diceToPlay(dice) as [number, number];
    searchPair(position, side, high, low, [], record);
    searchPair(position, side, low, high, [], record);
  }

  let plays = [...found.values()];
  if (mostDice === 1 && !isDouble(dice)) {
    // Only one die fits: it must be the larger one whenever the larger one can be played.
    const high = Math.max(dice[0], dice[1]);
    const withHigh = plays.filter((play) => play.steps[0]!.die === high);
    if (withHigh.length > 0) plays = withHigh;
  }
  if (plays.length === 0) plays = [{ steps: [], result: clonePosition(position) }];
  return plays;
}

type Recorder = (steps: Step[], result: Position) => void;

function searchPair(
  position: Position,
  side: Side,
  first: number,
  second: number,
  steps: Step[],
  record: Recorder,
): void {
  const die = steps.length === 0 ? first : second;
  const options = steps.length < 2 ? stepsForDie(position, side, die) : [];
  if (options.length === 0) {
    record(steps, position);
    return;
  }
  for (const step of options) {
    const next = applyStep(position, side, step);
    steps.push(step);
    searchPair(next, side, first, second, steps, record);
    steps.pop();
  }
}

/**
 * Doubles: up to four steps of the same size. Steps are tried from the highest point down
 * (never from above the previous step's point), which reaches every distinct result without
 * walking all the orderings of the same moves: moving the back checkers first never closes a
 * door a front checker needed, and only opens bear-offs.
 */
function searchDouble(
  position: Position,
  side: Side,
  die: number,
  left: number,
  ceiling: number,
  steps: Step[],
  record: Recorder,
): void {
  if (left === 0) {
    record(steps, position);
    return;
  }
  let moved = false;
  const mine = position.sides[side];
  for (let from = ceiling; from >= 1; from--) {
    if (mine[from]! === 0) continue;
    const step = stepFor(position, side, from, die);
    if (!step) continue;
    moved = true;
    const next = applyStep(position, side, step);
    steps.push(step);
    searchDouble(next, side, die, left - 1, from, steps, record);
    steps.pop();
  }
  if (!moved) record(steps, position);
}

/** How many dice the best plays use: what a turn must achieve before it may end. */
export function diceUsable(plays: readonly Play[]): number {
  return plays[0]?.steps.length ?? 0;
}

/** The pips a play moves, counting a bear-off by the distance actually travelled. */
export function playPips(play: Play): number {
  return play.steps.reduce((sum, step) => sum + (step.from - step.to), 0);
}
