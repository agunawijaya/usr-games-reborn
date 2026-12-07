/**
 * The position: fifteen checkers a side on twenty-four points, the bar and the tray.
 *
 * Each side counts the board from its own seat, the way players read it: point 1 is the last
 * point before home, point 24 the farthest back, 25 is the bar and 0 is borne off. So a
 * checker on point p still has p pips to travel, and the opponent's point p is our 25 − p.
 * Side 0 sits at the bottom of the screen (the player in every one-player mode), side 1 at the
 * top.
 */

export type Side = 0 | 1;

export const OFF = 0;
export const BAR = 25;
export const CHECKERS = 15;

/** Counts per point for one side, indexed 0 (off) to 25 (bar). */
export type Points = Uint8Array;

export interface Position {
  readonly sides: readonly [Points, Points];
}

export function other(side: Side): Side {
  return side === 0 ? 1 : 0;
}

/** The point opposite: our point p seen from the other seat. */
export function mirror(point: number): number {
  return 25 - point;
}

/** The standard opening set-up, identical from either seat. */
export function startingPosition(): Position {
  const layout = (): Points => {
    const points = new Uint8Array(26);
    points[24] = 2;
    points[13] = 5;
    points[8] = 3;
    points[6] = 5;
    return points;
  };
  return { sides: [layout(), layout()] };
}

export function emptyPosition(): Position {
  return { sides: [new Uint8Array(26), new Uint8Array(26)] };
}

export function clonePosition(position: Position): Position {
  return { sides: [position.sides[0].slice(), position.sides[1].slice()] };
}

/**
 * Builds a position from point lists, for tests, lessons and puzzles: `{ 6: 5, 8: 3 }` per side.
 * Whatever is not placed is borne off.
 */
export function positionFrom(
  mine: Readonly<Record<number, number>>,
  theirs: Readonly<Record<number, number>>,
): Position {
  const fill = (spec: Readonly<Record<number, number>>): Points => {
    const points = new Uint8Array(26);
    let placed = 0;
    for (const [key, count] of Object.entries(spec)) {
      const point = Number(key);
      if (point < 1 || point > 25) throw new Error(`No point ${point} on the board`);
      points[point] = count;
      placed += count;
    }
    if (placed > CHECKERS) throw new Error(`${placed} checkers is more than fifteen`);
    points[OFF] = CHECKERS - placed;
    return points;
  };
  return { sides: [fill(mine), fill(theirs)] };
}

/** The same position seen from the other seat: the sides swap places. */
export function swapSides(position: Position): Position {
  return { sides: [position.sides[1].slice(), position.sides[0].slice()] };
}

export function pipCount(points: Points): number {
  let pips = 0;
  for (let point = 1; point <= BAR; point++) pips += point * points[point]!;
  return pips;
}

export function borneOff(points: Points): number {
  return points[OFF]!;
}

export function onBar(points: Points): number {
  return points[BAR]!;
}

/** True when every checker still in play is in the home board (points 1–6). */
export function allHome(points: Points): boolean {
  for (let point = 7; point <= BAR; point++) if (points[point]! > 0) return false;
  return true;
}

/** The farthest-back occupied point, or 0 when everything is off. */
export function farthestBack(points: Points): number {
  for (let point = BAR; point >= 1; point--) if (points[point]! > 0) return point;
  return 0;
}

/**
 * True once the two armies have passed each other: no checker of either side can ever meet an
 * enemy checker again, so the game is a pure race.
 */
export function isRace(position: Position): boolean {
  const mineBack = farthestBack(position.sides[0]);
  const theirsBack = farthestBack(position.sides[1]);
  if (mineBack === 0 || theirsBack === 0) return true;
  // Our farthest checker at p meets their checkers on our points below p, i.e. their 25 − p up.
  return mineBack + theirsBack <= 25;
}

/** A compact identity string, used to merge plays that end in the same position. */
export function positionKey(position: Position): string {
  return String.fromCharCode(...position.sides[0], ...position.sides[1]);
}

export function samePosition(a: Position, b: Position): boolean {
  for (let point = 0; point < 26; point++) {
    if (a.sides[0][point] !== b.sides[0][point]) return false;
    if (a.sides[1][point] !== b.sides[1][point]) return false;
  }
  return true;
}

/** Throws if the position is not fifteen checkers a side with no shared point. */
export function assertValid(position: Position): void {
  for (const side of [0, 1] as const) {
    let total = 0;
    for (const count of position.sides[side]) total += count;
    if (total !== CHECKERS) throw new Error(`Side ${side} has ${total} checkers, not fifteen`);
  }
  for (let point = 1; point <= 24; point++) {
    if (position.sides[0][point]! > 0 && position.sides[1][mirror(point)]! > 0) {
      throw new Error(`Both sides on point ${point}`);
    }
  }
}
