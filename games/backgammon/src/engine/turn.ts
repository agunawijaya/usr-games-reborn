import { BAR, OFF, type Position, positionKey, type Side } from './board';
import {
  applyStep,
  diceToPlay,
  type Dice,
  diceUsable,
  legalPlays,
  type Play,
  type Step,
  stepFor,
} from './moves';

/**
 * A turn being played by hand, one checker at a time. The player may move in any order, but
 * every step must still lead to one of the turn's legal plays: a step that would strand a die
 * the rules insist on is never offered. Moves are kept in the groups the player made them in
 * (a combined hop is one group of two or more steps), so Undo takes back what was done last.
 */

/** Where a picked-up checker may go, and the steps (one die, or a hop over several) to get there. */
export interface Destination {
  /** The mover's own point, or 0 to bear off. */
  readonly to: number;
  readonly steps: readonly Step[];
  readonly hits: boolean;
  /** The die or dice that take it there: `5`, or `3+5` for a hop. */
  readonly label: string;
}

export class TurnPlan {
  readonly plays: readonly Play[];
  /** How many steps a finished turn takes: the dice the rules make you use. */
  readonly stepsNeeded: number;
  private readonly legalResults: Set<string>;
  private readonly reachable = new Map<string, boolean>();
  private readonly groups: Step[][] = [];

  constructor(
    readonly start: Position,
    readonly side: Side,
    readonly dice: Dice,
  ) {
    this.plays = legalPlays(start, side, dice);
    this.stepsNeeded = diceUsable(this.plays);
    this.legalResults = new Set(this.plays.map((play) => positionKey(play.result)));
  }

  get steps(): Step[] {
    return this.groups.flat();
  }

  get moves(): readonly (readonly Step[])[] {
    return this.groups;
  }

  get position(): Position {
    let position = this.start;
    for (const step of this.steps) position = applyStep(position, this.side, step);
    return position;
  }

  /** The dice not yet used, largest first (four of a double). */
  get diceLeft(): number[] {
    const left = diceToPlay(this.dice);
    for (const step of this.steps) left.splice(left.indexOf(step.die), 1);
    return left;
  }

  /** True when the steps so far make a whole legal play: the turn may be confirmed. */
  get complete(): boolean {
    return (
      this.steps.length === this.stepsNeeded && this.legalResults.has(positionKey(this.position))
    );
  }

  /** True when the roll cannot be used at all. */
  get noMove(): boolean {
    return this.stepsNeeded === 0;
  }

  /** The finished play, once `complete`. */
  play(): Play | null {
    if (!this.complete) return null;
    const key = positionKey(this.position);
    const play = this.plays.find((candidate) => positionKey(candidate.result) === key)!;
    // Keep the player's own order of steps, for the record and the replay.
    return { steps: this.steps, result: play.result };
  }

  /** Every single step that keeps a legal play within reach. */
  nextSteps(): Step[] {
    if (this.steps.length >= this.stepsNeeded) return [];
    const position = this.position;
    const left = this.diceLeft;
    const found: Step[] = [];
    for (const die of new Set(left)) {
      for (let from = BAR; from >= 1; from--) {
        const step = stepFor(position, this.side, from, die);
        if (step && this.canFinish(applyStep(position, this.side, step), without(left, die))) {
          found.push(step);
        }
      }
    }
    return found;
  }

  /** The points with a checker that may move now. */
  movableFrom(): number[] {
    return [...new Set(this.nextSteps().map((step) => step.from))];
  }

  /**
   * Where the checker on `from` may go: with one die, or hopping on with several when every
   * route there ends in the same position (an unambiguous hop). One die is preferred whenever
   * it reaches the same point.
   */
  destinations(from: number): Destination[] {
    const single = this.nextSteps().filter((step) => step.from === from);
    const result: Destination[] = [];
    const byTarget = new Map<number, Step[]>();
    for (const step of single) {
      const known = byTarget.get(step.to);
      // Bearing off with two different dice: use the exact one, else the smaller.
      if (!known || step.die < known[0]!.die) byTarget.set(step.to, [step]);
    }
    for (const [to, steps] of byTarget) result.push(destination(to, steps));
    for (const hop of this.hops(from)) {
      if (!byTarget.has(hop.to)) result.push(hop);
    }
    return result.sort((a, b) => b.to - a.to);
  }

  /** Plays the steps of a destination (or a single step) as one move. */
  move(steps: readonly Step[]): void {
    this.groups.push([...steps]);
  }

  /** Takes back the last move; false when there was nothing to take back. */
  undo(): boolean {
    return this.groups.pop() !== undefined;
  }

  reset(): void {
    this.groups.length = 0;
  }

  private hops(from: number): Destination[] {
    const routes = new Map<number, Map<string, Step[]>>();
    const walk = (
      position: Position,
      point: number,
      left: number[],
      path: Step[],
      depth: number,
    ) => {
      if (path.length >= 2) {
        const sameTarget = routes.get(point) ?? new Map<string, Step[]>();
        sameTarget.set(positionKey(position), path.slice());
        routes.set(point, sameTarget);
      }
      if (point === OFF || depth >= 4) return;
      for (const die of new Set(left)) {
        const step = stepFor(position, this.side, point, die);
        if (!step) continue;
        const next = applyStep(position, this.side, step);
        const rest = without(left, die);
        if (!this.canFinish(next, rest)) continue;
        path.push(step);
        walk(next, step.to, rest, path, depth + 1);
        path.pop();
      }
    };
    if (this.steps.length < this.stepsNeeded) walk(this.position, from, this.diceLeft, [], 0);
    const hops: Destination[] = [];
    for (const [to, endings] of routes) {
      if (endings.size !== 1) continue;
      hops.push(destination(to, [...endings.values()][0]!));
    }
    return hops;
  }

  /** Whether some way of playing the dice left ends in a legal play. */
  private canFinish(position: Position, left: readonly number[]): boolean {
    const taken = diceToPlay(this.dice).length - left.length;
    if (taken >= this.stepsNeeded) return this.legalResults.has(positionKey(position));
    const memo = `${positionKey(position)}|${left.join('')}`;
    const known = this.reachable.get(memo);
    if (known !== undefined) return known;
    let found = false;
    for (const die of new Set(left)) {
      for (let from = BAR; from >= 1 && !found; from--) {
        const step = stepFor(position, this.side, from, die);
        if (step) found = this.canFinish(applyStep(position, this.side, step), without(left, die));
      }
      if (found) break;
    }
    this.reachable.set(memo, found);
    return found;
  }
}

function without(dice: readonly number[], die: number): number[] {
  const rest = dice.slice();
  rest.splice(rest.indexOf(die), 1);
  return rest;
}

function destination(to: number, steps: readonly Step[]): Destination {
  return {
    to,
    steps,
    hits: steps.some((step) => step.hit),
    label: steps.map((step) => step.die).join('+'),
  };
}
