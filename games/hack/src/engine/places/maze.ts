/**
 * Maze floors and the Wizard's sanctum, ported from `makemaz` and its helpers in hack.mkmaze.c
 * (CWI Amsterdam, BSD-licensed, see LICENSES/). The maze is carved by a random depth-first walk
 * over the odd squares of a grid of walls; objects, monsters, gold and traps are scattered at
 * random cell centres (`mazexy`).
 */
import type { Dice } from '../dice';
import { cellAt, COLNO, ROWNO, setCell, type Generation } from '../generate/grid';
import { addRandomGold } from '../generate/gold';
import { makeRandomTrap, type MimicFactory } from './mktrap';
import type { Item, Monster, ObjectClass, Point } from '../types';

export interface MazeFactories extends MimicFactory {
  placeMonster?: (dice: Dice, depth: number, at: Point) => Monster | null;
  placeItem?: (dice: Dice, depth: number, at: Point) => Item | null;
  makeItemOfClass?: (dice: Dice, objectClass: ObjectClass) => Item | null;
  makeItemOfType?: (dice: Dice, type: string) => Item | null;
}

/** The amulet's chamber: centre of the floor, 2 × 1 squares inside a wall ring and a moat. */
export const SANCTUM_CENTRE: Point = {
  x: 2 * Math.floor(COLNO / 4) - 1,
  y: 2 * Math.floor(ROWNO / 4) - 1,
};

/** `mazexy` (hack.mkmaze.c:211): the centre of a random maze cell. */
export function mazeCell(dice: Dice): Point {
  return { x: 3 + 2 * dice.rn2(COLNO / 2 - 2), y: 3 + 2 * dice.rn2(ROWNO / 2 - 2) };
}

const STEPS: ReadonlyArray<readonly [number, number]> = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];

/** `okay` (hack.mkmaze.c:198): two squares on lies a cell nobody has carved yet. */
function canCarve(g: Generation, x: number, y: number, direction: number): boolean {
  const [dx, dy] = STEPS[direction]!;
  const nx = x + 2 * dx;
  const ny = y + 2 * dy;
  if (nx < 3 || ny < 3 || nx > COLNO - 3 || ny > ROWNO - 3) return false;
  return cellAt(g, nx, ny) === 'rock';
}

/** `walkfrom` (hack.mkmaze.c:155): the random depth-first carve. */
function carveFrom(g: Generation, startX: number, startY: number): void {
  const stack: Point[] = [{ x: startX, y: startY }];
  setCell(g, startX, startY, 'room');
  // The original recurses and, after each branch returns, tries the same cell's other
  // directions; an explicit stack that re-rolls at the top cell does exactly that.
  while (stack.length > 0) {
    const { x, y } = stack[stack.length - 1]!;
    const open = [0, 1, 2, 3].filter((d) => canCarve(g, x, y, d));
    if (open.length === 0) {
      stack.pop();
      continue;
    }
    const [dx, dy] = STEPS[open[g.dice.rn2(open.length)]!]!;
    setCell(g, x + dx, y + dy, 'room');
    setCell(g, x + 2 * dx, y + 2 * dy, 'room');
    stack.push({ x: x + 2 * dx, y: y + 2 * dy });
  }
}

export interface MazeOptions {
  /** Make the sanctum with the Amulet (the original's `al`). */
  sanctum: boolean;
  /** Leave a gap in the sanctum's moat and wall (our addition for modes that must be winnable). */
  causeway: boolean;
}

/** The wall-and-rock lattice the carve starts from (hack.mkmaze.c:83). */
function layLattice(g: Generation): void {
  for (let x = 2; x < COLNO - 1; x += 1) {
    for (let y = 2; y < ROWNO - 1; y += 1) {
      setCell(g, x, y, x % 2 === 1 && y % 2 === 1 ? 'rock' : 'wall');
    }
  }
}

/** The moat, wall ring and chamber of the amulet's room (hack.mkmaze.c:89). */
function buildSanctum(g: Generation, causeway: boolean): void {
  const { x: zx, y: zy } = SANCTUM_CENTRE;
  for (let x = zx - 2; x < zx + 4; x += 1) {
    for (let y = zy - 2; y <= zy + 2; y += 1) {
      const moat = y === zy - 2 || y === zy + 2 || x === zx - 2 || x === zx + 3;
      const wall = y === zy - 1 || y === zy + 1 || x === zx - 1 || x === zx + 2;
      setCell(g, x, y, moat ? 'pool' : wall ? 'wall' : 'room');
    }
  }
  if (causeway) {
    setCell(g, zx + 3, zy, 'room');
    setCell(g, zx + 2, zy, 'door');
  }
}

/**
 * `makemaz`: fills the generation with a maze floor. Everything is placed through `g`, so the
 * caller turns it into a floor the same way as a room floor.
 */
export function makeMaze(g: Generation, factories: MazeFactories, options: MazeOptions): void {
  const { dice } = g;
  layLattice(g);
  if (options.sanctum) {
    buildSanctum(g, options.causeway);
    const { x: zx, y: zy } = SANCTUM_CENTRE;
    placeItemOfType(g, factories, 'amulet:amulet of Yendor', { x: zx, y: zy });
    carveFrom(g, zx + 4, zy);
    placeSleeper(g, factories, 'hell hound', { x: zx, y: zy });
    placeSleeper(g, factories, 'wizard of Yendor', { x: zx + 1, y: zy });
  } else {
    const centre = mazeCell(dice);
    carveFrom(g, centre.x, centre.y);
    placeItemOfType(g, factories, 'wand:wishing', centre);
    placeBoulder(g, centre);
  }

  for (let count = dice.rn1(8, 11); count > 0; count -= 1) {
    const at = mazeCell(dice);
    const item =
      dice.rn2(2) !== 0
        ? factories.makeItemOfClass?.(dice, 'gem')
        : factories.placeItem?.(dice, g.depth, at);
    if (item) g.items.push({ item: { ...item, id: g.newId() }, x: at.x, y: at.y });
  }
  for (let count = dice.rn1(10, 2); count > 0; count -= 1) placeBoulder(g, mazeCell(dice));

  const minotaur = mazeCell(dice);
  placeSleeper(g, factories, 'minotaur', minotaur);
  for (let count = dice.rn1(5, 7); count > 0; count -= 1) {
    const at = mazeCell(dice);
    const monster = factories.placeMonster?.(dice, g.depth, at);
    if (monster && !g.monsters.some((m) => m.x === at.x && m.y === at.y)) {
      g.monsters.push({ ...monster, id: g.newId(), x: at.x, y: at.y });
    }
  }
  for (let count = dice.rn1(6, 7); count > 0; count -= 1) addRandomGold(g, mazeCell(dice));
  for (let count = dice.rn1(6, 7); count > 0; count -= 1) {
    makeRandomTrap(g, factories, { maze: () => mazeCell(dice) });
  }

  const up = mazeCell(dice);
  let down = mazeCell(dice);
  while (down.x === up.x && down.y === up.y) down = mazeCell(dice);
  g.stairs = { up, down };
}

function placeItemOfType(g: Generation, factories: MazeFactories, type: string, at: Point): void {
  const item = factories.makeItemOfType?.(g.dice, type);
  if (item) g.items.push({ item: { ...item, id: g.newId() }, x: at.x, y: at.y });
}

function placeBoulder(g: Generation, at: Point): void {
  g.items.push({
    item: {
      id: g.newId(),
      type: 'boulder',
      quantity: 1,
      enchantment: 0,
      cursed: false,
      known: false,
    },
    x: at.x,
    y: at.y,
  });
}

function placeSleeper(g: Generation, factories: MazeFactories, kind: string, at: Point): void {
  if (g.monsters.some((m) => m.x === at.x && m.y === at.y)) return;
  const monster = factories.makeMonsterOfKind?.(g.dice, kind, true);
  if (monster) g.monsters.push({ ...monster, id: g.newId(), x: at.x, y: at.y });
}
