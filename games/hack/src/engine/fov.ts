import type { Floor, GameState, Point } from './types';
import { blocksSight, indexOf, inBounds } from './world';
import { lanternRadius } from './oil';

/** Octant transforms for recursive shadow casting: [xx, xy, yx, yy]. */
const OCTANTS: ReadonlyArray<readonly [number, number, number, number]> = [
  [1, 0, 0, 1],
  [0, 1, 1, 0],
  [0, -1, 1, 0],
  [-1, 0, 0, 1],
  [-1, 0, 0, -1],
  [0, -1, -1, 0],
  [0, 1, -1, 0],
  [1, 0, 0, -1],
];

/**
 * What the lantern shows: every square within `radius` with a clear line from `from`, plus the
 * walls and rock that bound it. Recursive shadow casting, so corners and doorways cast real
 * shadows. The radius is a rounded circle: (radius, 0) and (1, 1) are in for radius 1.
 */
export function fieldOfView(floor: Floor, from: Point, radius: number): Set<number> {
  const seen = new Set<number>();
  if (inBounds(from.x, from.y)) seen.add(indexOf(from.x, from.y));
  for (const [xx, xy, yx, yy] of OCTANTS) {
    castLight(floor, from, 1, 1, 0, radius, xx, xy, yx, yy, seen);
  }
  return seen;
}

function castLight(
  floor: Floor,
  from: Point,
  row: number,
  startSlope: number,
  endSlope: number,
  radius: number,
  xx: number,
  xy: number,
  yx: number,
  yy: number,
  seen: Set<number>,
): void {
  if (startSlope < endSlope) return;
  const reach = radius * radius + radius;
  let start = startSlope;
  let nextStart = startSlope;
  for (let depth = row; depth <= radius; depth += 1) {
    let blocked = false;
    for (let across = -depth; across <= 0; across += 1) {
      const x = from.x + across * xx + -depth * xy;
      const y = from.y + across * yx + -depth * yy;
      const leftSlope = (across - 0.5) / (-depth + 0.5);
      const rightSlope = (across + 0.5) / (-depth - 0.5);
      if (start < rightSlope) continue;
      if (endSlope > leftSlope) break;
      if (across * across + depth * depth <= reach && inBounds(x, y)) seen.add(indexOf(x, y));
      const opaque = blocksSight(floor, x, y);
      if (blocked) {
        if (opaque) {
          nextStart = rightSlope;
        } else {
          blocked = false;
          start = nextStart;
        }
      } else if (opaque && depth < radius) {
        blocked = true;
        castLight(floor, from, depth + 1, start, leftSlope, radius, xx, xy, yx, yy, seen);
        nextStart = rightSlope;
      }
    }
    if (blocked) break;
  }
}

/** Squares the hero sees now; a blind hero feels only the square underfoot. */
export function visibleTiles(state: GameState): Set<number> {
  const floor = state.floors[state.depth]!;
  const { hero } = state;
  if (hero.blinded > 0) return new Set([indexOf(hero.x, hero.y)]);
  return fieldOfView(floor, hero, lanternRadius(hero.oil));
}

/** Whether a straight line from one square to another passes only through clear squares. */
export function hasLineOfSight(floor: Floor, from: Point, to: Point): boolean {
  let x = from.x;
  let y = from.y;
  const dx = Math.abs(to.x - x);
  const dy = Math.abs(to.y - y);
  const stepX = x < to.x ? 1 : -1;
  const stepY = y < to.y ? 1 : -1;
  let error = dx - dy;
  while (x !== to.x || y !== to.y) {
    const doubled = 2 * error;
    if (doubled > -dy) {
      error -= dy;
      x += stepX;
    }
    if (doubled < dx) {
      error += dx;
      y += stepY;
    }
    if ((x !== to.x || y !== to.y) && blocksSight(floor, x, y)) return false;
  }
  return true;
}
