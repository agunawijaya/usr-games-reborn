import { shuffleAppearances } from '../data/appearances';
import { OBJECTS } from '../data/objects.generated';
import { diceFromSeed } from './dice';
import type { Ctx } from './context';
import { freshExtras, type StateWithExtras } from './extras';
import { blankHero, createHero } from './kit';
import { generateFloor } from './stairs';
import { refreshMemory } from './memory-map';
import { monsterData } from './tables';
import { STARTING_HUNGER_TURNS, STARTING_TAMENESS } from './pet';
import type { GameState, Mode, Monster, MonsterId, Role } from './types';
import { nearestFreeSquare } from './world';

export interface NewGameOptions {
  seed: string;
  mode: Mode;
  relaxed: boolean;
  role: Role;
  heroName: string;
  petName: string;
  petSpecies: 'dog' | 'cat';
  floorCount?: number;
  /** Restrict random monsters to these kinds (the vertical slice only has models for these). */
  monsterKinds?: readonly MonsterId[];
}

const FLOORS_PER_MODE: Readonly<Record<Mode, number>> = { expedition: 12, daily: 12, classic: 40 };

/** `main` and `u_init`: a fresh hero on the first floor's up stairs, the pet beside it. */
export function newGame(options: NewGameOptions): GameState {
  const dice = diceFromSeed(options.seed);
  const appearances = shuffleAppearances((n) => dice.rn2(n));
  const discoveries: GameState['discoveries'] = {};
  for (const object of OBJECTS) {
    if (object.knownAtStart) discoveries[object.key] = { known: true };
  }

  const state: GameState = {
    version: 1,
    seed: options.seed,
    rng: dice.state(),
    mode: options.mode,
    relaxed: options.relaxed,
    floorCount: options.floorCount ?? FLOORS_PER_MODE[options.mode],
    turn: 1,
    depth: 1,
    floors: {},
    hero: blankHero(options.role, options.heroName),
    appearances,
    discoveries,
    status: 'playing',
    death: null,
    carriesAmulet: false,
    nextId: 1,
  };
  (state as StateWithExtras).extras = freshExtras(options.monsterKinds ?? null);

  const ctx: Ctx = {
    state,
    dice,
    events: [],
    ownedDepths: new Set([1]),
    helpless: false,
    fainted: false,
    pendingFreeze: 0,
    actedThisRound: new Set(),
  };
  createHero(ctx);
  const floor = generateFloor(ctx, 1);
  state.floors[1] = floor;
  state.hero.x = floor.up!.x;
  state.hero.y = floor.up!.y;
  placePet(ctx, options);
  refreshMemory(ctx);
  state.rng = dice.state();
  return state;
}

/** `makedog` (hack.dog.c:84): a little dog next to the hero, tame, fed for a thousand turns. */
function placePet(ctx: Ctx, options: NewGameOptions): void {
  const { hero } = ctx.state;
  const spot = nearestFreeSquare(ctx, hero.x, hero.y);
  if (!spot) return;
  const dogData = monsterData('large dog');
  const hp = ctx.dice.d(2, 8);
  const pet: Monster = {
    id: ctx.state.nextId++,
    kind: dogData.key,
    x: spot.x,
    y: spot.y,
    hp,
    hpMax: hp,
    asleep: false,
    peaceful: true,
    tame: true,
    fleeing: 0,
    confused: 0,
    blinded: 0,
    movement: 0,
    memory: { lastSeen: null, forgetIn: 0 },
    pet: {
      name: options.petName,
      species: options.petSpecies,
      tameness: STARTING_TAMENESS,
      hungryAt: ctx.state.turn + STARTING_HUNGER_TURNS,
      leftBehind: false,
    },
    inventory: [],
  };
  ctx.state.floors[1]!.monsters.push(pet);
}
