import { act } from '../act';
import type { Ctx } from '../context';
import { diceFromSeed } from '../dice';
import { extrasOf } from '../extras';
import { newGame } from '../game';
import { generateFloor } from '../stairs';
import { options } from '../test-helpers';
import type { Floor, GameState, Mode } from '../types';

/** A fresh game and a context to generate floors with, as `act` would build one. */
export function contextFor(seed: string, mode: Mode = 'expedition', amuletMade = false): Ctx {
  const state = newGame(options(seed, { mode }));
  extrasOf(state).places.amuletMade = amuletMade;
  return {
    state,
    dice: diceFromSeed(`${seed}-floors`),
    events: [],
    ownedDepths: new Set([1]),
    helpless: false,
    fainted: false,
    pendingFreeze: 0,
    actedThisRound: new Set(),
  };
}

/** The floor the game would make at this depth for this seed and mode. */
export function floorAt(
  seed: string,
  depth: number,
  mode: Mode = 'expedition',
  amuletMade = false,
): Floor {
  return generateFloor(contextFor(seed, mode, amuletMade), depth);
}

/** A game standing on a generated floor, the hero on its up stairs, for tests that need to play. */
export function gameOnFloor(seed: string, depth: number, mode: Mode = 'expedition'): GameState {
  const ctx = contextFor(seed, mode);
  const floor = generateFloor(ctx, depth);
  const state = ctx.state;
  state.floors[depth] = floor;
  state.depth = depth;
  state.hero.x = floor.up!.x;
  state.hero.y = floor.up!.y;
  return state;
}

import type { Dice } from '../dice';
import { COLNO, ROWNO, type Cell, type Generation } from '../generate/grid';

export function startGenerationForTest(dice: Dice): Generation {
  return {
    dice,
    depth: 5,
    cells: new Array<Cell>(COLNO * ROWNO).fill('rock'),
    rooms: [],
    doors: [],
    extraCorridors: 0,
    connection: [],
    strayItems: [],
    nicheObjectSpots: [],
    newId: () => 1,
    rectangles: null,
    secret: false,
    monsters: [],
    items: [],
    traps: [],
    goldSeen: false,
    stairs: null,
  };
}

import { diceFromState } from '../dice';
import { arena, item, monster } from '../test-helpers';
import { WIDTH, type Item, type ShopKind, type Tile, type Trap } from '../types';

/** A working context over a state, so a test can call engine internals the way `act` does. */
export function contextOver(state: GameState): Ctx {
  return {
    state,
    dice: diceFromState(state.rng),
    events: [],
    ownedDepths: new Set([state.depth]),
    helpless: false,
    fainted: false,
    pendingFreeze: 0,
    actedThisRound: new Set(),
  };
}

export function addTrap(
  state: GameState,
  trap: Pick<Trap, 'kind' | 'x' | 'y'> & Partial<Trap>,
): Trap {
  const made: Trap = { seen: false, ...trap };
  state.floors[state.depth]!.traps.push(made);
  return made;
}

function setTiles(state: GameState, tiles: Array<[number, number, Tile]>): void {
  const floor = state.floors[state.depth]!;
  for (const [x, y, tile] of tiles) floor.tiles[y * WIDTH + x] = tile;
}

/** Where the shop of `shopArena` sits: floor x 45 to 49, y 8 to 10; door (44,9); post (45,9). */
export const SHOP = { lx: 45, ly: 8, hx: 49, hy: 10, door: { x: 44, y: 9 }, post: { x: 45, y: 9 } };

/**
 * The arena with a shop to its east, joined by a short corridor. The keeper stands at his post
 * and every square outside the aisle by the door holds one item of the shop's kind. The hero
 * starts in the big room at (40, 9).
 */
export function shopArena(
  kind: ShopKind = 'general',
  goods: string = 'potion:healing',
  seed = 'shop',
): GameState {
  const state = arena(seed);
  const floor = state.floors[1]!;
  const tiles: Array<[number, number, Tile]> = [];
  for (let y = SHOP.ly - 1; y <= SHOP.hy + 1; y += 1) {
    for (let x = SHOP.lx - 1; x <= SHOP.hx + 1; x += 1) {
      const edge = x === SHOP.lx - 1 || x === SHOP.hx + 1 || y === SHOP.ly - 1 || y === SHOP.hy + 1;
      tiles.push([x, y, edge ? 'wall' : 'floor']);
    }
  }
  tiles.push([41, 9, 'doorway'], [42, 9, 'corridor'], [43, 9, 'corridor'], [44, 9, 'doorway']);
  setTiles(state, tiles);
  floor.rooms.push({
    lx: SHOP.lx,
    ly: SHOP.ly,
    hx: SHOP.hx,
    hy: SHOP.hy,
    kind: 'shop',
    shopKind: kind,
    lit: true,
    doors: [SHOP.door],
  });
  floor.monsters.push(
    monster({
      id: 800,
      kind: 'shopkeeper',
      x: SHOP.post.x,
      y: SHOP.post.y,
      hp: 60,
      hpMax: 60,
      peaceful: true,
      trapsSeen: 0xff,
      shop: {
        depth: 1,
        roomIndex: 1,
        kind,
        nameIndex: 1,
        post: { ...SHOP.post },
        door: { ...SHOP.door },
        bill: [],
        cash: 2000,
        robbed: 0,
        following: false,
        visits: 0,
      },
    }),
  );
  let id = 700;
  for (let y = SHOP.ly; y <= SHOP.hy; y += 1) {
    for (let x = SHOP.lx + 1; x <= SHOP.hx; x += 1) {
      floor.items.push({ item: item(goods, { id: (id += 1) }), x, y });
    }
  }
  state.nextId = 1000;
  state.hero.x = 40;
  state.hero.y = 9;
  state.hero.gold = 5000;
  return state;
}

/**
 * The hero stands inside the shop, one step in from the aisle. The keeper greets him on the
 * next action, as when walking in; `enterShop` takes that action.
 */
export function heroInShop(state: GameState, at = { x: 47, y: 9 }): void {
  state.hero.x = at.x;
  state.hero.y = at.y;
}

/** Puts the hero in the shop and waits a turn, so the shop knows he is there. */
export function enterShop(state: GameState, at = { x: 47, y: 9 }): GameState {
  heroInShop(state, at);
  return act(state, { type: 'wait' }).state;
}

export function itemAtSquare(state: GameState, x: number, y: number): Item {
  return state.floors[state.depth]!.items.find((e) => e.x === x && e.y === y)!.item;
}
