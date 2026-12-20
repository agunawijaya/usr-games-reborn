/**
 * Floor generator, ported from makelevel() and its helpers in hack.mklev.c (Copyright (c) 1982
 * Jay Fenlason; (c) 1985 Stichting Centrum voor Wiskunde en Informatica, Amsterdam; BSD-licensed,
 * see LICENSES/). Room floors, the sealed vault and its teleporter niche, traps and mimics,
 * shops, zoos, beehives, morgues and swamps are all here, called at the points the original calls
 * them; mazes and the sanctum live in `places/maze.ts`.
 */
import { diceFromState, type Dice } from '../dice';
import { makeShop, makeSwamps, makeZoo, type RoomFactories } from '../places/mkroom';
import { makeMaze } from '../places/maze';
import { makeRandomTrap } from '../places/mktrap';
import { floorVariant } from '../places/style';
import type {
  Biome,
  Floor,
  FloorLayout,
  Item,
  LevelFeeling,
  Monster,
  ObjectClass,
  Point,
  Room,
  Tile,
} from '../types';
import { HEIGHT, WIDTH } from '../types';
import { makeCorridors, makeNiches, makeVaultTeleporterNiche } from './corridors';
import { addGold, addRandomGold } from './gold';
import {
  cellAt,
  COLNO,
  MAX_ROOMS,
  ROWNO,
  setCell,
  somex,
  somey,
  type Cell,
  type Generation,
  type WorkingRoom,
} from './grid';
import { makeRooms } from './rooms';

export interface LevelOptions {
  depth: number;
  biome: Biome;
  /** Called for each monster the original would place; returns a Monster or null. */
  placeMonster?: (dice: Dice, depth: number, at: Point) => Monster | null;
  /** Called for each object the original would place; returns an Item or null. */
  placeItem?: (dice: Dice, depth: number, at: Point) => Item | null;
  hasUpStairs: boolean;
  hasDownStairs: boolean;
  /** Shared id counter: every monster and item placed here takes the next value. */
  nextId: { value: number };
  /** A monster of one named kind (shopkeepers, mimics, bees, the minotaur). */
  makeMonsterOfKind?: (dice: Dice, kind: string, asleep: boolean) => Monster;
  /** A random object of a class (stock for shops, gems in mazes). */
  makeItemOfClass?: (dice: Dice, objectClass: ObjectClass) => Item | null;
  /** One named object type (the Amulet, the wand of wishing). */
  makeItemOfType?: (dice: Dice, type: string) => Item | null;
  /** Floors in the run; sets the variant ramp (default 40). */
  floorCount?: number;
  /** A maze starts at depth `rn1(3, mazeBase)`; the original's base is 26. */
  mazeBase?: number;
  /** Make the sanctum with the Amulet if the floor is a maze (`al` in makemaz). */
  sanctum?: boolean;
  /** Leave a causeway across the sanctum's moat, for modes that must be winnable. */
  causeway?: boolean;
  /** The turn the floor is made on (remains rot from it). */
  turn?: number;
  /** Optional bonus items placed in random ordinary rooms (Expedition/Daily tuning; omitted in Classic). */
  bonusFloorItems?: (dice: Dice, depth: number) => Item[];
}

/** Generation can in theory end with no room at all; the original would crash, so we start over. */
const MAX_ATTEMPTS = 20;
const ORIGINAL_MAZE_BASE = 26;

const TILE_OF_CELL: Record<Cell, Tile> = {
  rock: 'rock',
  wall: 'wall',
  room: 'floor',
  corridor: 'corridor',
  hiddenCorridor: 'hiddenCorridor',
  door: 'door',
  hiddenDoor: 'hiddenDoor',
  stairs: 'floor',
  pool: 'pool',
};

/** Mirrors makelevel(): the one entry point for a floor's terrain, things and special rooms. */
export function makeFloor(dice: Dice, options: LevelOptions): Floor {
  const g = startGeneration(dice, options);
  // hack.mklev.c:116: whether this floor is a maze is rolled on every floor.
  const mazeFrom = dice.rn1(3, options.mazeBase ?? ORIGINAL_MAZE_BASE);
  if (options.sanctum || options.depth >= mazeFrom) {
    const sanctum = options.sanctum === true;
    makeMaze(g, factoriesOf(options), { sanctum, causeway: options.causeway === true });
    if (options.bonusFloorItems) {
      const subDice = diceFromState(g.dice.state());
      for (const item of options.bonusFloorItems(subDice, g.depth)) {
        const at = {
          x: 3 + 2 * subDice.rn2(COLNO / 2 - 2),
          y: 3 + 2 * subDice.rn2(ROWNO / 2 - 2),
        };
        if (cellAt(g, at.x, at.y) === 'room') {
          g.items.push({ item: { ...item, id: g.newId() }, x: at.x, y: at.y });
        }
      }
    }
    return finishFloor(g, options, sanctum ? 'sanctum' : 'maze');
  }

  for (let attempt = 0; attempt < MAX_ATTEMPTS && g.rooms.length === 0; attempt += 1) {
    resetGeneration(g);
    makeRooms(g);
  }
  if (g.rooms.length === 0) throw new Error('floor generation produced no rooms');

  placeStairs(g, options);
  fillRooms(g, options);
  g.rooms.sort((a, b) => a.lx - b.lx);
  makeCorridors(g);
  makeNiches(g);
  for (const spot of g.nicheObjectSpots) {
    const item = placeObject(g, options, spot);
    if (item) g.items.push(item);
  }
  g.items.push(...g.strayItems);

  makeVault(g);
  makeSpecialRoom(g, options);
  if (options.bonusFloorItems) {
    // Use a deterministic fork so Expedition bonus supplies never disturb vault/shop/door RNG.
    const subDice = diceFromState(g.dice.state());
    const ordinaryRooms = g.rooms.filter((r) => r.kind !== 'shop' && r.kind !== 'vault');
    if (ordinaryRooms.length > 0) {
      for (const item of options.bonusFloorItems(subDice, g.depth)) {
        const room = ordinaryRooms[subDice.rn2(ordinaryRooms.length)]!;
        const x = room.lx + subDice.rn2(room.hx - room.lx + 1);
        const y = room.ly + subDice.rn2(room.hy - room.ly + 1);
        g.items.push({ item: { ...item, id: g.newId() }, x, y });
      }
    }
  }
  return finishFloor(g, options, 'rooms');
}

/**
 * Whether a room is lit, by the original's rule in maker(): shallow floors are almost always lit.
 * Kept for tests of the rule; generation itself rolls it in `makeRoom`.
 */
export function roomIsLit(dice: Dice, depth: number): boolean {
  return dice.rnd(depth) < 10 && dice.rn2(77) !== 0;
}

function factoriesOf(options: LevelOptions): RoomFactories & {
  makeItemOfType?: LevelOptions['makeItemOfType'];
} {
  return {
    makeMonsterOfKind: options.makeMonsterOfKind,
    placeMonster: options.placeMonster,
    placeItem: options.placeItem,
    makeItemOfClass: options.makeItemOfClass,
    makeItemOfType: options.makeItemOfType,
    turn: options.turn ?? 0,
  };
}

function startGeneration(dice: Dice, options: LevelOptions): Generation {
  return {
    dice,
    depth: options.depth,
    cells: new Array<Cell>(COLNO * ROWNO).fill('rock'),
    rooms: [],
    doors: [],
    extraCorridors: 0,
    connection: [],
    strayItems: [],
    nicheObjectSpots: [],
    newId: () => options.nextId.value++,
    rectangles: null,
    secret: false,
    monsters: [],
    items: [],
    traps: [],
    goldSeen: false,
    stairs: null,
  };
}

function resetGeneration(g: Generation): void {
  g.cells.fill('rock');
  g.rooms.length = 0;
  g.connection.length = 0;
  g.rectangles = null;
}

/**
 * Mirrors the stairs block of makelevel(): the down stairs go in a random room, the up stairs in
 * a different one when there is more than one. The dice are rolled even when a staircase is not
 * wanted, so a floor's shape does not depend on which stairs it has.
 */
function placeStairs(g: Generation, options: LevelOptions): void {
  const { dice } = g;
  const downIndex = dice.rn2(g.rooms.length);
  const downRoom = g.rooms[downIndex]!;
  const down = { x: somex(g, downRoom), y: somey(g, downRoom) };

  let upRoom = downRoom;
  if (g.rooms.length > 1) {
    let upIndex = dice.rn2(g.rooms.length - 1);
    if (upIndex >= downIndex) upIndex += 1;
    upRoom = g.rooms[upIndex]!;
  }
  let up = { x: somex(g, upRoom), y: somey(g, upRoom) };
  while (up.x === down.x && up.y === down.y) up = { x: somex(g, upRoom), y: somey(g, upRoom) };

  if (options.hasDownStairs) setCell(g, down.x, down.y, 'stairs');
  if (options.hasUpStairs) setCell(g, up.x, up.y, 'stairs');
  g.stairs = { down, up };
}

/**
 * Mirrors the "put things inside" loop of makelevel(). Per room: a sleeping monster one time in
 * three, traps and mimics (one more with each one-in-(8 - depth/6) roll), gold one time in three
 * unless a mimic already poses as gold, and an object one time in three followed by more at one
 * in five each.
 */
function fillRooms(g: Generation, options: LevelOptions): void {
  const { dice } = g;
  const factories = factoriesOf(options);
  for (const room of g.rooms) {
    if (dice.rn2(3) === 0) {
      const at = { x: somex(g, room), y: somey(g, room) };
      const monster = options.placeMonster?.(dice, g.depth, at) ?? null;
      if (monster) g.monsters.push({ ...monster, id: g.newId(), x: at.x, y: at.y });
    }
    g.goldSeen = false;
    while (dice.rn2(8 - Math.floor(g.depth / 6)) === 0) {
      makeRandomTrap(g, factories, { room });
    }
    if (!g.goldSeen && dice.rn2(3) === 0) {
      addRandomGold(g, { x: somex(g, room), y: somey(g, room) });
    }
    if (dice.rn2(3) === 0) {
      pushObject(g, options, room);
      let extras = 0;
      while (dice.rn2(5) === 0) {
        extras += 1;
        if (extras > 100) break;
        pushObject(g, options, room);
      }
    }
  }
}

function pushObject(g: Generation, options: LevelOptions, room: WorkingRoom): void {
  const item = placeObject(g, options, { x: somex(g, room), y: somey(g, room) });
  if (item) g.items.push(item);
}

function placeObject(g: Generation, options: LevelOptions, at: Point) {
  const item = options.placeItem?.(g.dice, g.depth, at) ?? null;
  return item ? { item: { ...item, id: g.newId() }, x: at.x, y: at.y } : null;
}

/**
 * The secret treasure vault (hack.mklev.c:180): a 2 × 2 closet nobody digs a corridor to, full of
 * gold, and one time in three a hidden niche elsewhere holds a teleporter that leads in.
 */
function makeVault(g: Generation): void {
  const { dice } = g;
  if (g.rooms.length > (2 * MAX_ROOMS) / 3 || dice.rn2(3) === 0) return;
  g.secret = true;
  const made = makeRooms(g);
  g.secret = false;
  if (!made) return;
  const vault = g.rooms[g.rooms.length - 1]!;
  vault.kind = 'vault';
  for (let x = vault.lx; x <= vault.hx; x += 1) {
    for (let y = vault.ly; y <= vault.hy; y += 1) {
      addGold(g, dice.rnd(g.depth * 100) + 50, { x, y });
    }
  }
  if (dice.rn2(3) === 0) makeVaultTeleporterNiche(g);
}

/** hack.mklev.c:199: one special room per floor, chosen by depth. */
function makeSpecialRoom(g: Generation, options: LevelOptions): void {
  const { dice, depth } = g;
  const factories = factoriesOf(options);
  if (depth > 1 && depth < 20 && dice.rn2(depth) < 3) makeShop(g, factories);
  else if (depth > 6 && dice.rn2(7) === 0) makeZoo(g, 'zoo', factories);
  else if (depth > 9 && dice.rn2(5) === 0) makeZoo(g, 'beehive', factories);
  else if (depth > 11 && dice.rn2(6) === 0) makeZoo(g, 'morgue', factories);
  else if (depth > 18 && dice.rn2(6) === 0) makeSwamps(g, factories);
}

function finishRoom(room: WorkingRoom): Room {
  const { lx, ly, hx, hy, kind, shopKind, lit, doorList } = room;
  return {
    lx,
    ly,
    hx,
    hy,
    lit,
    doors: doorList.map((door) => ({ ...door })),
    ...(kind ? { kind } : {}),
    ...(shopKind ? { shopKind } : {}),
  };
}

/** Rooms that greet the hero when entered, in the order the original's messages exist (`inshop`). */
function feelingOf(rooms: Room[]): LevelFeeling | undefined {
  for (const feeling of ['zoo', 'morgue', 'swamp'] as const) {
    if (rooms.some((room) => room.kind === feeling)) return feeling;
  }
  return undefined;
}

/**
 * Turns the working grid into the public floor. About half the plain doors are closed: this is
 * our addition (the original's doors have no state), rolled after generation in tile order so
 * it cannot disturb the original's dice sequence.
 */
function finishFloor(g: Generation, options: LevelOptions, layout: FloorLayout): Floor {
  const tiles: Tile[] = [];
  const closedDoors: number[] = [];
  for (let y = 0; y < HEIGHT; y += 1) {
    for (let x = 0; x < WIDTH; x += 1) {
      const cell = cellAt(g, x, y);
      tiles.push(TILE_OF_CELL[cell]);
      if (cell === 'door' && g.dice.rn2(2) === 0) closedDoors.push(y * WIDTH + x);
    }
  }
  const stairs = g.stairs!;
  if (options.hasDownStairs) tiles[stairs.down.y * WIDTH + stairs.down.x] = 'stairsDown';
  if (options.hasUpStairs) tiles[stairs.up.y * WIDTH + stairs.up.x] = 'stairsUp';

  const rooms = g.rooms.map(finishRoom);
  const feeling = feelingOf(rooms);
  return {
    depth: options.depth,
    biome: options.biome,
    tiles,
    closedDoors,
    rooms,
    remembered: [],
    monsters: g.monsters,
    items: g.items,
    up: options.hasUpStairs ? stairs.up : null,
    down: options.hasDownStairs ? stairs.down : null,
    traps: g.traps,
    variant: floorVariant(options.depth, options.floorCount ?? 40),
    layout,
    ...(feeling ? { feeling } : {}),
  };
}
