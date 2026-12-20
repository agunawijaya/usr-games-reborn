import { findPath } from '../engine/path';
import { hasProperty } from '../engine/properties';
import { visibleTiles } from '../engine/fov';
import type { Floor, GameState, Monster, Point, Tile } from '../engine/types';
import { HEIGHT, WIDTH } from '../engine/types';
import {
  DIRECTIONS,
  boulderAt,
  diagonalDoorBlocked,
  dist2,
  indexOf,
  inBounds,
  monsterAt,
  passable,
  tileAt,
} from '../engine/world';

const OPEN_TILES: ReadonlySet<Tile> = new Set([
  'floor',
  'corridor',
  'door',
  'doorway',
  'stairsDown',
  'stairsUp',
]);

/** Chebyshev distance between two tiles (minimum moves without obstacles). */
export function chebyshev(a: Point, b: Point): number {
  return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
}

/** Whether a monster is visible to the hero and actively hostile (not pet, not peaceful). */
export function visibleHostiles(state: GameState, visible?: ReadonlySet<number>): Monster[] {
  const floor = state.floors[state.depth]!;
  const vis = visible ?? visibleTiles(state);
  const seesInvis = hasProperty(state, 'seeInvisible');
  return floor.monsters.filter((m) => {
    if (m.tame || m.peaceful) return false;
    if (m.hidden || m.disguise) return false;
    if (m.invisible && !seesInvis) return false;
    return vis.has(indexOf(m.x, m.y));
  });
}

/** Shortest path on remembered tiles, optionally treating seen traps, monsters, boulders or blocked cells as impassable. */
export function routeTo(
  state: GameState,
  goal: Point,
  options: {
    avoidTraps?: boolean;
    avoidMonsters?: boolean;
    avoidBoulders?: boolean;
    blocked?: ReadonlySet<number>;
  } = {},
): Point[] {
  const floor = state.floors[state.depth]!;
  const { hero } = state;
  if (!inBounds(goal.x, goal.y)) return [];
  if (hero.x === goal.x && hero.y === goal.y) return [];

  if (
    !options.avoidMonsters &&
    !options.avoidBoulders &&
    (!options.blocked || options.blocked.size === 0)
  ) {
    return findPath(state, goal, { avoidTraps: options.avoidTraps ?? true });
  }

  const known = new Set(floor.remembered);
  const targetCell = indexOf(goal.x, goal.y);
  if (!known.has(targetCell) || !passable(floor, goal.x, goal.y)) return [];

  const avoidTraps = options.avoidTraps ?? true;
  const trapCells = new Set(
    avoidTraps ? floor.traps.filter((t) => t.seen).map((t) => indexOf(t.x, t.y)) : [],
  );
  const vis = options.avoidMonsters ? visibleTiles(state) : null;
  const monsterCells = new Set<number>();
  if (vis) {
    for (const m of floor.monsters) {
      if (m.tame || m.hidden || m.disguise) continue;
      const cell = indexOf(m.x, m.y);
      if (vis.has(cell)) monsterCells.add(cell);
    }
  }
  const boulderCells = new Set<number>();
  if (options.avoidBoulders) {
    for (const e of floor.items) {
      if (e.item.type === 'boulder') boulderCells.add(indexOf(e.x, e.y));
    }
  }

  const origin = indexOf(hero.x, hero.y);
  const cameFrom = new Map<number, number>([[origin, -1]]);
  let frontier = [origin];
  while (frontier.length > 0 && !cameFrom.has(targetCell)) {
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
        if (diagonalDoorBlocked(floor, hx, hy, nx, ny)) continue;
        if (cell !== targetCell) {
          if (trapCells.has(cell)) continue;
          if (monsterCells.has(cell)) continue;
          if (boulderCells.has(cell)) continue;
        }
        if (options.blocked?.has(cell)) continue;
        cameFrom.set(cell, here);
        next.push(cell);
      }
    }
    frontier = next;
  }

  if (!cameFrom.has(targetCell)) return [];
  const route: Point[] = [];
  for (let cell = targetCell; cell !== origin; cell = cameFrom.get(cell)!) {
    route.push({ x: cell % WIDTH, y: Math.floor(cell / WIDTH) });
  }
  return route.reverse();
}

/**
 * Single BFS from the hero over remembered passable tiles to find the nearest exploration step:
 * either a closed door to open, or an unremembered passable tile immediately adjacent to a
 * remembered open tile. Stepping directly into the frontier tile avoids oscillation around corners
 * and still works when lantern oil is low.
 */
export function findNearestFrontier(
  state: GameState,
  blocked: ReadonlySet<number>,
  avoidTraps: boolean,
): Point[] {
  const floor = state.floors[state.depth]!;
  const { hero } = state;
  const known = new Set(floor.remembered);
  const trapCells = new Set(
    avoidTraps ? floor.traps.filter((t) => t.seen).map((t) => indexOf(t.x, t.y)) : [],
  );
  const closedDoors = new Set(floor.closedDoors);

  const origin = indexOf(hero.x, hero.y);
  const cameFrom = new Map<number, number>([[origin, -1]]);
  let ring = [origin];

  while (ring.length > 0) {
    const next: number[] = [];
    for (const here of ring) {
      const hx = here % WIDTH;
      const hy = Math.floor(here / WIDTH);

      if (here !== origin && closedDoors.has(here) && !blocked.has(here)) {
        return reconstruct(cameFrom, origin, here);
      }

      if (OPEN_TILES.has(floor.tiles[here]!)) {
        for (const [dx, dy] of DIRECTIONS) {
          const nx = hx + dx;
          const ny = hy + dy;
          if (!inBounds(nx, ny)) continue;
          const nCell = indexOf(nx, ny);
          if (blocked.has(nCell) || trapCells.has(nCell)) continue;
          if (diagonalDoorBlocked(floor, hx, hy, nx, ny)) continue;
          if (!known.has(nCell) && passable(floor, nx, ny)) {
            cameFrom.set(nCell, here);
            return reconstruct(cameFrom, origin, nCell);
          }
        }
      }

      for (const [dx, dy] of DIRECTIONS) {
        const nx = hx + dx;
        const ny = hy + dy;
        if (!inBounds(nx, ny)) continue;
        const cell = indexOf(nx, ny);
        if (cameFrom.has(cell) || !known.has(cell) || !passable(floor, nx, ny)) continue;
        if (diagonalDoorBlocked(floor, hx, hy, nx, ny)) continue;
        if (trapCells.has(cell) || blocked.has(cell)) continue;
        cameFrom.set(cell, here);
        next.push(cell);
      }
    }
    ring = next;
  }
  return [];
}

/**
 * Best remembered open tile beside rock/wall that has not been searched out yet.
 * If the hero is already standing on a valid spot, stays in place to finish searching it instead
 * of ping-ponging across the map. Prioritises corridor dead ends and walls facing unexplored space.
 */
export function findSearchSpot(
  state: GameState,
  searchCounts: ReadonlyMap<string, number>,
  maxSearches: number,
  blocked: ReadonlySet<number>,
  avoidTraps: boolean,
): { target: Point; path: Point[] } | null {
  const floor = state.floors[state.depth]!;
  const { hero } = state;
  const known = new Set(floor.remembered);
  const trapCells = new Set(
    avoidTraps ? floor.traps.filter((t) => t.seen).map((t) => indexOf(t.x, t.y)) : [],
  );

  // Stay put and finish searching the current spot before walking elsewhere.
  const origin = indexOf(hero.x, hero.y);
  const hereKey = `${state.depth}:${hero.x},${hero.y}`;
  const hereCount = searchCounts.get(hereKey) ?? 0;
  if (
    hereCount > 0 &&
    hereCount < maxSearches &&
    OPEN_TILES.has(floor.tiles[origin]!) &&
    !trapCells.has(origin) &&
    countSolidNeighbours(floor, hero.x, hero.y) >= 3
  ) {
    return { target: { x: hero.x, y: hero.y }, path: [] };
  }

  const cameFrom = new Map<number, number>([[origin, -1]]);
  const distMap = new Map<number, number>([[origin, 0]]);
  let ring = [origin];
  let bestCell = -1;
  let bestScore = Infinity;
  let fallbackCell = -1;
  let fallbackScore = Infinity;

  while (ring.length > 0) {
    const next: number[] = [];
    for (const here of ring) {
      const hx = here % WIDTH;
      const hy = Math.floor(here / WIDTH);
      const d = distMap.get(here)!;
      const key = `${state.depth}:${hx},${hy}`;
      const count = searchCounts.get(key) ?? 0;
      const tile = floor.tiles[here]!;
      if (count < maxSearches && OPEN_TILES.has(tile) && !trapCells.has(here)) {
        const solid = countSolidNeighbours(floor, hx, hy);
        if (solid >= 3) {
          // Corridors are orthogonal in Hack: a corridor with <= 1 orthogonal open neighbour is
          // almost always a hidden passage or hidden door and must be searched before room walls.
          const deadEnd = tile === 'corridor' && countOrthogonalOpen(floor, hx, hy) <= 1;
          const facesUnseen = facesUnexploredSpace(known, hx, hy);
          // Search covers a 3x3 square, so checking every 2nd flat wall tile covers the whole wall
          // without wasting turns, and ranking strictly by distance avoids crossing the map.
          const redundantWall = !deadEnd && solid <= 4 && (hx + hy) % 2 === 1;
          const score = d - (deadEnd ? 200 : 0);
          if (!redundantWall && (deadEnd || facesUnseen)) {
            if (score < bestScore) {
              bestScore = score;
              bestCell = here;
            }
          } else if (score < fallbackScore) {
            fallbackScore = score;
            fallbackCell = here;
          }
        }
      }
      for (const [dx, dy] of DIRECTIONS) {
        const nx = hx + dx;
        const ny = hy + dy;
        if (!inBounds(nx, ny)) continue;
        const cell = indexOf(nx, ny);
        if (cameFrom.has(cell) || !known.has(cell) || !passable(floor, nx, ny)) continue;
        if (diagonalDoorBlocked(floor, hx, hy, nx, ny)) continue;
        if (trapCells.has(cell) || blocked.has(cell)) continue;
        cameFrom.set(cell, here);
        distMap.set(cell, d + 1);
        next.push(cell);
      }
    }
    ring = next;
  }

  const chosen = bestCell >= 0 ? bestCell : fallbackCell;
  if (chosen < 0) return null;
  const target = { x: chosen % WIDTH, y: Math.floor(chosen / WIDTH) };
  if (chosen === origin) return { target, path: [] };
  return { target, path: reconstruct(cameFrom, origin, chosen) };
}

function countOrthogonalOpen(floor: Floor, x: number, y: number): number {
  let open = 0;
  for (const [dx, dy] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ] as const) {
    if (OPEN_TILES.has(tileAt(floor, x + dx, y + dy))) open += 1;
  }
  return open;
}

/** True when a tile sits near unremembered map space (2-4 steps away in some cardinal direction). */
function facesUnexploredSpace(known: ReadonlySet<number>, x: number, y: number): boolean {
  for (const [dx, dy] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ] as const) {
    const nx = x + dx * 2;
    const ny = y + dy * 2;
    if (nx >= 2 && nx < WIDTH - 2 && ny >= 1 && ny < HEIGHT - 1 && !known.has(indexOf(nx, ny))) {
      return true;
    }
  }
  return false;
}

function countSolidNeighbours(floor: Floor, x: number, y: number): number {
  let solid = 0;
  for (const [dx, dy] of DIRECTIONS) {
    const t = tileAt(floor, x + dx, y + dy);
    if (!OPEN_TILES.has(t)) solid += 1;
  }
  return solid;
}

function reconstruct(cameFrom: ReadonlyMap<number, number>, origin: number, goal: number): Point[] {
  const path: Point[] = [];
  for (let cell = goal; cell !== origin; cell = cameFrom.get(cell)!) {
    path.push({ x: cell % WIDTH, y: Math.floor(cell / WIDTH) });
  }
  return path.reverse();
}

/** Pick an adjacent safe tile that moves away from `threat`, avoiding seen traps and monsters. */
export function stepAwayFrom(
  state: GameState,
  threat: Point,
  avoidTraps: boolean,
): [number, number] | null {
  const floor = state.floors[state.depth]!;
  const { hero } = state;
  const trapCells = new Set(
    avoidTraps ? floor.traps.filter((t) => t.seen).map((t) => indexOf(t.x, t.y)) : [],
  );
  let best: [number, number] | null = null;
  let bestDist = dist2(hero.x, hero.y, threat.x, threat.y);

  for (const [dx, dy] of DIRECTIONS) {
    const nx = hero.x + dx;
    const ny = hero.y + dy;
    if (!inBounds(nx, ny) || !passable(floor, nx, ny)) continue;
    if (diagonalDoorBlocked(floor, hero.x, hero.y, nx, ny)) continue;
    if (trapCells.has(indexOf(nx, ny))) continue;
    if (boulderAt(floor, nx, ny)) continue;
    const occ = monsterAt(floor, nx, ny);
    if (occ && !occ.tame) continue;
    const d = dist2(nx, ny, threat.x, threat.y);
    if (d > bestDist) {
      bestDist = d;
      best = [dx, dy];
    }
  }
  return best;
}

/** Clear straight-line direction (8-way) from hero to target within `maxRange`, or null. */
export function straightLineDir(
  floor: Floor,
  from: Point,
  to: Point,
  maxRange: number,
): [number, number] | null {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const steps = Math.max(Math.abs(dx), Math.abs(dy));
  if (steps < 1 || steps > maxRange) return null;
  if (dx !== 0 && dy !== 0 && Math.abs(dx) !== Math.abs(dy)) return null;
  const sx = Math.sign(dx);
  const sy = Math.sign(dy);
  let x = from.x;
  let y = from.y;
  for (let i = 0; i < steps - 1; i += 1) {
    const nx = x + sx;
    const ny = y + sy;
    if (!passable(floor, nx, ny) || diagonalDoorBlocked(floor, x, y, nx, ny)) return null;
    if (floor.closedDoors.includes(indexOf(nx, ny))) return null;
    if (boulderAt(floor, nx, ny)) return null;
    if (monsterAt(floor, nx, ny)) return null;
    x = nx;
    y = ny;
  }
  return [sx, sy];
}
