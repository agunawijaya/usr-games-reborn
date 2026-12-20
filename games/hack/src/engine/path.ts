import type { GameState, Point } from './types';
import { WIDTH } from './types';
import { DIRECTIONS, diagonalDoorBlocked, indexOf, inBounds, passable } from './world';

/**
 * Shortest route for auto-walk over squares the hero has already seen (8 directions, no diagonal
 * through doors). Excludes the start; empty when the target is unknown, unreachable or the start.
 * Traps the hero has found are walked round unless the target is the trap itself or `avoidTraps`
 * is false.
 */
export function findPath(
  state: GameState,
  to: Point,
  options: { avoidTraps?: boolean } = {},
): Point[] {
  const floor = state.floors[state.depth]!;
  const start = state.hero;
  if (!inBounds(to.x, to.y)) return [];
  const known = new Set(floor.remembered);
  const goal = indexOf(to.x, to.y);
  const trapSquares = new Set(
    options.avoidTraps === false
      ? []
      : floor.traps.filter((t) => t.seen).map((t) => indexOf(t.x, t.y)),
  );
  if (!known.has(goal) || !passable(floor, to.x, to.y)) return [];
  const origin = indexOf(start.x, start.y);
  if (goal === origin) return [];

  const cameFrom = new Map<number, number>([[origin, -1]]);
  let frontier = [origin];
  while (frontier.length > 0 && !cameFrom.has(goal)) {
    const next: number[] = [];
    for (const here of frontier) {
      const hx = here % WIDTH;
      const hy = Math.floor(here / WIDTH);
      for (const [dx, dy] of DIRECTIONS) {
        const nx = hx + dx;
        const ny = hy + dy;
        if (!inBounds(nx, ny)) continue;
        const cell = indexOf(nx, ny);
        if (cameFrom.has(cell) || !known.has(cell) || !passable(floor, nx, ny)) continue;
        if (cell !== goal && trapSquares.has(cell)) continue;
        if (diagonalDoorBlocked(floor, hx, hy, nx, ny)) continue;
        cameFrom.set(cell, here);
        next.push(cell);
      }
    }
    frontier = next;
  }
  if (!cameFrom.has(goal)) return [];

  const route: Point[] = [];
  for (let cell = goal; cell !== origin; cell = cameFrom.get(cell)!) {
    route.push({ x: cell % WIDTH, y: Math.floor(cell / WIDTH) });
  }
  return route.reverse();
}

/**
 * The first step of a shortest walk over real ground, for monsters that know where they are
 * going. Bounded so a cut-off goal costs little. Null when there is no way.
 */
export function stepToward(
  floor: GameState['floors'][number],
  from: Point,
  to: Point,
  blocked: (x: number, y: number) => boolean,
): Point | null {
  const origin = indexOf(from.x, from.y);
  const goal = indexOf(to.x, to.y);
  if (origin === goal) return null;
  const cameFrom = new Map<number, number>([[origin, -1]]);
  let frontier = [origin];
  for (let ring = 0; ring < 60 && frontier.length > 0 && !cameFrom.has(goal); ring += 1) {
    const next: number[] = [];
    for (const here of frontier) {
      const hx = here % WIDTH;
      const hy = Math.floor(here / WIDTH);
      for (const [dx, dy] of DIRECTIONS) {
        const nx = hx + dx;
        const ny = hy + dy;
        const cell = indexOf(nx, ny);
        if (!inBounds(nx, ny) || cameFrom.has(cell) || !passable(floor, nx, ny)) continue;
        if (diagonalDoorBlocked(floor, hx, hy, nx, ny)) continue;
        if (cell !== goal && blocked(nx, ny)) continue;
        cameFrom.set(cell, here);
        next.push(cell);
      }
    }
    frontier = next;
  }
  if (!cameFrom.has(goal)) return null;
  let cell = goal;
  while (cameFrom.get(cell) !== origin) cell = cameFrom.get(cell)!;
  return { x: cell % WIDTH, y: Math.floor(cell / WIDTH) };
}
