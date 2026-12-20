import type { Ctx } from './context';
import { currentFloor } from './context';
import type { Floor, FloorItem, Monster, Point, Tile } from './types';
import { HEIGHT, WIDTH } from './types';

export const DIRECTIONS: ReadonlyArray<readonly [number, number]> = [
  [-1, -1],
  [0, -1],
  [1, -1],
  [-1, 0],
  [1, 0],
  [-1, 1],
  [0, 1],
  [1, 1],
];

const WALKABLE: ReadonlySet<Tile> = new Set<Tile>([
  'floor',
  'corridor',
  'door',
  'doorway',
  'stairsDown',
  'stairsUp',
]);

const OPAQUE_TILES: ReadonlySet<Tile> = new Set<Tile>([
  'rock',
  'wall',
  'hiddenDoor',
  'hiddenCorridor',
]);

export function indexOf(x: number, y: number): number {
  return y * WIDTH + x;
}

export function inBounds(x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < WIDTH && y < HEIGHT;
}

export function tileAt(floor: Floor, x: number, y: number): Tile {
  return inBounds(x, y) ? floor.tiles[indexOf(x, y)]! : 'rock';
}

/** Ground a creature can stand on, closed doors included (walking into one opens it). */
export function passable(floor: Floor, x: number, y: number): boolean {
  return inBounds(x, y) && WALKABLE.has(floor.tiles[indexOf(x, y)]!);
}

export function isClosedDoor(floor: Floor, x: number, y: number): boolean {
  return floor.closedDoors.includes(indexOf(x, y));
}

export function blocksSight(floor: Floor, x: number, y: number): boolean {
  if (!inBounds(x, y)) return true;
  return OPAQUE_TILES.has(floor.tiles[indexOf(x, y)]!) || isClosedDoor(floor, x, y);
}

export function isDoorTile(tile: Tile): boolean {
  return tile === 'door' || tile === 'doorway';
}

/** The original's rule (hack.c domove, hack.mfndpos.h): no diagonal step into or out of a door. */
export function diagonalDoorBlocked(
  floor: Floor,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): boolean {
  if (ax === bx || ay === by) return false;
  return isDoorTile(tileAt(floor, ax, ay)) || isDoorTile(tileAt(floor, bx, by));
}

export function boulderAt(floor: Floor, x: number, y: number): FloorItem | undefined {
  return floor.items.find((e) => e.x === x && e.y === y && e.item.type === 'boulder');
}

/** A piercer clinging to the ceiling is not in anyone's way until it drops. */
function isOnCeiling(monster: Monster): boolean {
  return monster.hidden === true && monster.kind === 'piercer';
}

/** The creature on a square: its body, or a long worm's tail segment (`m_at`, hack.invent.c:262). */
export function monsterAt(floor: Floor, x: number, y: number): Monster | undefined {
  return floor.monsters.find(
    (m) =>
      !isOnCeiling(m) &&
      ((m.x === x && m.y === y) || (m.tail?.some((s) => s.x === x && s.y === y) ?? false)),
  );
}

/** The piercer waiting on the ceiling above a square, if any. */
export function ceilingPiercerAt(floor: Floor, x: number, y: number): Monster | undefined {
  return floor.monsters.find((m) => isOnCeiling(m) && m.x === x && m.y === y);
}

export function itemsAt(floor: Floor, at: Point): FloorItem[] {
  return floor.items.filter((e) => e.x === at.x && e.y === at.y);
}

/** Squared distance, the original's `dist`. */
export function dist2(ax: number, ay: number, bx: number, by: number): number {
  return (ax - bx) * (ax - bx) + (ay - by) * (ay - by);
}

export function isAdjacent(ax: number, ay: number, bx: number, by: number): boolean {
  return dist2(ax, ay, bx, by) < 3;
}

/** Where a creature may be put or step: walkable, no boulder, no monster, not the hero. */
export function isFreeSquare(ctx: Ctx, x: number, y: number): boolean {
  const floor = currentFloor(ctx);
  const { hero } = ctx.state;
  return (
    passable(floor, x, y) &&
    !boulderAt(floor, x, y) &&
    !monsterAt(floor, x, y) &&
    !(hero.x === x && hero.y === y)
  );
}

/** Index of the room whose bounds (one square wider each way) hold the point, as `inroom`. */
export function roomIndexAt(floor: Floor, x: number, y: number): number {
  return floor.rooms.findIndex(
    (r) => r.hx >= x - 1 && r.lx <= x + 1 && r.hy >= y - 1 && r.ly <= y + 1,
  );
}

/** A free square as near as possible to a point, found in growing rings (`enexto`). */
export function nearestFreeSquare(ctx: Ctx, x: number, y: number): Point | null {
  for (let range = 1; range < 12; range += 1) {
    const ring: Point[] = [];
    for (let dy = -range; dy <= range; dy += 1) {
      for (let dx = -range; dx <= range; dx += 1) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== range) continue;
        if (isFreeSquare(ctx, x + dx, y + dy)) ring.push({ x: x + dx, y: y + dy });
      }
    }
    if (ring.length > 0) return ring[ctx.dice.rn2(ring.length)]!;
  }
  return null;
}

/** A random free square on the floor (`rloc`'s `goodpos` loop), tried a bounded number of times. */
export function randomFreeSquare(ctx: Ctx, avoid?: ReadonlySet<number>): Point | null {
  for (let attempt = 0; attempt < 400; attempt += 1) {
    const x = ctx.dice.rn1(WIDTH - 3, 2);
    const y = ctx.dice.rn2(HEIGHT);
    if (!isFreeSquare(ctx, x, y)) continue;
    if (avoid && attempt < 300 && avoid.has(indexOf(x, y))) continue;
    return { x, y };
  }
  return null;
}
