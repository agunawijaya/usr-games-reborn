import { newGame, type NewGameOptions } from './game';
import type { Floor, GameState, Item, Monster, Tile } from './types';
import { HEIGHT, WIDTH } from './types';

export function options(seed: string, overrides: Partial<NewGameOptions> = {}): NewGameOptions {
  return {
    seed,
    mode: 'expedition',
    relaxed: false,
    role: 'knight',
    heroName: 'Tester',
    petName: 'Rex',
    petSpecies: 'dog',
    ...overrides,
  };
}

export function monster(overrides: Partial<Monster> & { id: number; kind: string }): Monster {
  return {
    x: 0,
    y: 0,
    hp: 5,
    hpMax: 5,
    asleep: false,
    peaceful: false,
    tame: false,
    fleeing: 0,
    confused: 0,
    blinded: 0,
    movement: 0,
    memory: { lastSeen: null, forgetIn: 0 },
    inventory: [],
    ...overrides,
  };
}

export function item(type: string, overrides: Partial<Item> = {}): Item {
  return { id: 0, type, quantity: 1, enchantment: 0, cursed: false, known: false, ...overrides };
}

/**
 * An open room on a blank floor: floor squares from (5,5) to (40,15) inside walls, the hero at
 * (10,10), no other monsters or objects. Everything a rule test needs, with nothing in the way.
 */
export function arena(seed = 'arena', overrides: Partial<NewGameOptions> = {}): GameState {
  const state = newGame(options(seed, overrides));
  const floor = state.floors[1]!;
  const tiles: Tile[] = new Array<Tile>(WIDTH * HEIGHT).fill('rock');
  for (let y = 4; y <= 16; y += 1) {
    for (let x = 4; x <= 41; x += 1) {
      const edge = x === 4 || x === 41 || y === 4 || y === 16;
      tiles[y * WIDTH + x] = edge ? 'wall' : 'floor';
    }
  }
  const emptied: Floor = {
    ...floor,
    tiles,
    closedDoors: [],
    rooms: [{ lx: 5, ly: 5, hx: 40, hy: 15 }],
    remembered: [],
    monsters: [],
    items: [],
    traps: [],
    up: { x: 6, y: 6 },
    down: { x: 38, y: 14 },
  };
  tiles[6 * WIDTH + 6] = 'stairsUp';
  tiles[14 * WIDTH + 38] = 'stairsDown';
  state.floors[1] = emptied;
  state.hero.x = 10;
  state.hero.y = 10;
  return state;
}

export function setTile(state: GameState, x: number, y: number, tile: Tile): void {
  state.floors[state.depth]!.tiles[y * WIDTH + x] = tile;
}

export function addMonster(state: GameState, m: Monster): Monster {
  const floor = state.floors[state.depth]!;
  floor.monsters.push(m);
  state.nextId = Math.max(state.nextId, m.id + 1);
  return m;
}

export function addPet(state: GameState, x: number, y: number): Monster {
  return addMonster(
    state,
    monster({
      id: 900,
      kind: 'large dog',
      x,
      y,
      hp: 12,
      hpMax: 12,
      peaceful: true,
      tame: true,
      pet: {
        name: 'Rex',
        species: 'dog',
        tameness: 10,
        hungryAt: state.turn + 1000,
        leftBehind: false,
      },
    }),
  );
}

export function giveItem(state: GameState, type: string, overrides: Partial<Item> = {}): Item {
  const made = item(type, { id: state.nextId++, ...overrides });
  state.hero.inventory.push(made);
  return made;
}
