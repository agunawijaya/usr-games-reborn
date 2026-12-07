import { ALL_ROLLS } from '../dice';
import {
  BAR,
  isRace,
  mirror,
  OFF,
  other,
  pipCount,
  type Points,
  type Position,
  type Side,
} from '../board';

/**
 * The ideas a player reads off a position, measured properly. They start from the five the
 * 1980 program weighed (the chance of being hit, open men, protected points, the farthest man
 * back, the chance to free men) and count each one over the 36 rolls the way players do. The
 * Strategist plays on them and the Coach explains with them.
 */

/** Whether the opponent may land on our point `point` (they cannot on two or more of ours). */
function openTo(mine: Points, point: number): boolean {
  return point < 1 || point > 24 || mine[point]! < 2;
}

/**
 * How many of the 36 rolls let the opponent hit our checker on `target` (our numbering). The
 * opponent's checkers sit on our points below the target and move up towards it; their bar is
 * our point 0. Entering from the bar comes first, as the rules demand, and doubles may walk up
 * to four steps through open points.
 */
export function shotsOn(position: Position, side: Side, target: number): number {
  let ways = 0;
  for (const roll of ALL_ROLLS) {
    if (rollHits(position, side, target, roll.dice[0], roll.dice[1])) ways += roll.ways;
  }
  return ways;
}

function rollHits(position: Position, side: Side, target: number, a: number, b: number): boolean {
  const mine = position.sides[side];
  const theirs = position.sides[other(side)];
  const onBar = theirs[BAR]!;
  // Their checkers, by our point number: their point q is our 25 − q.
  const at = (point: number) => (point === 0 ? onBar : theirs[mirror(point)]!);

  if (a === b) {
    let steps = 4;
    if (onBar > 0) {
      if (!openTo(mine, a)) return false;
      steps -= Math.min(onBar, 4);
      // Entering checkers land on our point a; the steps left move any checker, them included.
      if (target === a) return true;
      if (steps === 0) return false;
      if (walks(mine, a, target, a, steps)) return true;
      for (let from = 1; from < target; from++) {
        if (at(from) > 0 && walks(mine, from, target, a, steps)) return true;
      }
      return false;
    }
    for (let from = 1; from < target; from++) {
      if (at(from) > 0 && walks(mine, from, target, a, steps)) return true;
    }
    return false;
  }

  if (onBar >= 2) return (target === a && openTo(mine, a)) || (target === b && openTo(mine, b));
  if (onBar === 1) {
    for (const [enter, rest] of [
      [a, b],
      [b, a],
    ] as const) {
      if (!openTo(mine, enter)) continue;
      if (target === enter) return true;
      if (enter + rest === target) return true;
      for (let from = 1; from < target; from++) {
        if (at(from) > 0 && from + rest === target) return true;
      }
    }
    return false;
  }
  for (let from = 1; from < target; from++) {
    if (at(from) === 0) continue;
    const distance = target - from;
    if (distance === a || distance === b) return true;
    if (distance === a + b && (openTo(mine, from + a) || openTo(mine, from + b))) return true;
  }
  return false;
}

/** A doubles walk of up to `steps` hops of `die` from `from` to `target` through open points. */
function walks(mine: Points, from: number, target: number, die: number, steps: number): boolean {
  const distance = target - from;
  if (distance % die !== 0) return false;
  const hops = distance / die;
  if (hops < 1 || hops > steps) return false;
  for (let hop = 1; hop < hops; hop++) if (!openTo(mine, from + hop * die)) return false;
  return true;
}

/** Our blots: points with exactly one checker, not counting the bar. */
export function blots(points: Points): number[] {
  const found: number[] = [];
  for (let point = 1; point <= 24; point++) if (points[point] === 1) found.push(point);
  return found;
}

/** How many of the 36 rolls hit at least one of our blots. */
export function rollsThatHit(position: Position, side: Side): number {
  const exposed = blots(position.sides[side]);
  if (exposed.length === 0) return 0;
  let ways = 0;
  for (const roll of ALL_ROLLS) {
    const [a, b] = roll.dice;
    if (exposed.some((point) => rollHits(position, side, point, a, b))) ways += roll.ways;
  }
  return ways;
}

export function madePoints(points: Points): number[] {
  const made: number[] = [];
  for (let point = 1; point <= 24; point++) if (points[point]! >= 2) made.push(point);
  return made;
}

/** The longest run of made points in a row, and where it ends nearest home. */
export function longestPrime(points: Points): { length: number; low: number } {
  let best = { length: 0, low: 0 };
  let run = 0;
  for (let point = 1; point <= 24; point++) {
    run = points[point]! >= 2 ? run + 1 : 0;
    if (run > best.length) best = { length: run, low: point - run + 1 };
  }
  return best;
}

export function homePointsMade(points: Points): number {
  let made = 0;
  for (let point = 1; point <= 6; point++) if (points[point]! >= 2) made++;
  return made;
}

/** Our checkers still in the opponent's home board (our points 19–24) or on the bar. */
export function backCheckers(points: Points): number {
  let count = points[BAR]!;
  for (let point = 19; point <= 24; point++) count += points[point]!;
  return count;
}

/**
 * How many of the 36 rolls let our farthest-back checker jump past the opponent's blockade:
 * past the last of their made points in the twelve in front of it. A measure of the 1980
 * program's "chance to free men", counted properly.
 */
export function escapeRolls(position: Position, side: Side): number {
  const mine = position.sides[side];
  const theirs = position.sides[other(side)];
  let back = 0;
  for (let point = BAR; point >= 13; point--) {
    if (mine[point]! > 0) {
      back = point;
      break;
    }
  }
  if (back === 0) return 36;
  // The far edge of their blockade in front of our checker, in our numbering.
  let wall = 0;
  for (let point = back - 1; point >= Math.max(1, back - 12); point--) {
    if (theirs[mirror(point)]! >= 2) wall = point;
  }
  if (wall === 0) return 36;
  const blocked = (point: number) => point >= 1 && theirs[mirror(point)]! >= 2;
  let ways = 0;
  for (const roll of ALL_ROLLS) {
    const [a, b] = roll.dice;
    const hops = a === b ? [a, a, a, a] : [a, b];
    const reach = (order: number[]) => {
      let at = back;
      for (const die of order) {
        if (blocked(at - die)) return false;
        at -= die;
        if (at < wall) return true;
      }
      return false;
    };
    if (reach(hops) || (a !== b && reach([b, a]))) ways += roll.ways;
  }
  return ways;
}

export interface Snapshot {
  readonly pips: readonly [number, number];
  readonly race: boolean;
  readonly blots: readonly number[];
  readonly shots: number;
  readonly made: readonly number[];
  readonly prime: { length: number; low: number };
  readonly homeMade: number;
  readonly back: number;
  readonly escape: number;
  readonly onBar: readonly [number, number];
  readonly off: readonly [number, number];
}

/** Everything the Coach talks about, for one side, with the other side to roll next. */
export function snapshot(position: Position, side: Side): Snapshot {
  const mine = position.sides[side];
  const theirs = position.sides[other(side)];
  return {
    pips: [pipCount(mine), pipCount(theirs)],
    race: isRace(position),
    blots: blots(mine),
    shots: rollsThatHit(position, side),
    made: madePoints(mine),
    prime: longestPrime(mine),
    homeMade: homePointsMade(mine),
    back: backCheckers(mine),
    escape: escapeRolls(position, side),
    onBar: [mine[BAR]!, theirs[BAR]!],
    off: [mine[OFF]!, theirs[OFF]!],
  };
}
