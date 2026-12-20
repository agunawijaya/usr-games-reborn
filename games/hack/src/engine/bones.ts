import type { Ctx } from './context';
import { diceFromState, type Dice } from './dice';
import { extrasOf } from './extras';
import { isRealAmulet } from './score';
import { isRemains, monsterData } from './tables';
import type { Floor, FloorItem, GameState, Item, Monster, Role } from './types';

/** The deepest floor a record may come from (`MAXLEVEL`, hack.h:187). */
const MAX_DEPTH = 40;
/** Four of five of the dead hero's belongings are cursed (hack.bones.c:96). */
const CURSED_ONE_IN = 5;
/** A fresh game finds a waiting record only one time in three (hack.bones.c:154). */
const FIND_ONE_IN = 3;

/**
 * What a dead hero leaves behind (`savebones`, hack.bones.c:74): the floor as it was, the hero's
 * belongings and gold at the death spot, and a ghost sleeping there. Plain data, so the app can
 * keep it with the kit's save slots; nothing here is ever sent anywhere.
 */
export interface BonesRecord {
  version: 1;
  /** Names the record so the app can discard it once a game has used it. */
  id: string;
  depth: number;
  mode: GameState['mode'];
  /** The record only fits games with the same number of floors. */
  floorCount: number;
  heroName: string;
  heroRole: Role;
  floor: Floor;
}

/** `somegold` (hack.steal.c:70). */
function somePurseGold(dice: Dice, gold: number): number {
  if (gold < 100) return gold;
  return gold > 10000 ? dice.rnd(10000) : dice.rnd(gold);
}

function hash(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return (h >>> 0).toString(16);
}

/**
 * The record a dead hero leaves, or null when the hero is not dead or the dice say there is none:
 * deeper floors leave a record more often, and the first floor never does.
 */
export function makeBones(state: GameState): BonesRecord | null {
  if (state.status !== 'dead') return null;
  const depth = state.depth;
  if (depth <= 0 || depth > MAX_DEPTH) return null;
  const dice = diceFromState([...state.rng]);
  if (dice.rn2(1 + Math.trunc(depth / 2)) === 0) return null;

  const { hero } = state;
  const floor = structuredClone(state.floors[depth]!);
  const at = { x: hero.x, y: hero.y };
  let nextId = 1;
  const placed: FloorItem[] = hero.inventory.map((item) => ({
    item: dropped(structuredClone(item), dice),
    x: at.x,
    y: at.y,
  }));
  floor.items.push(...placed);
  floor.items.push({
    item: {
      id: 0,
      type: 'gold piece',
      quantity: somePurseGold(dice, hero.gold) + dice.d(depth, 30),
      enchantment: 0,
      cursed: false,
      known: false,
    },
    x: at.x,
    y: at.y,
  });

  const hp = dice.d(monsterData('ghost').level, 8);
  floor.monsters.push(ghostOf(hero.name, at, hp));
  for (const monster of floor.monsters) forgetTies(monster);
  for (const trap of floor.traps ?? []) trap.seen = false;
  for (const entry of floor.items) {
    entry.item.known = false;
    if (isRealAmulet(entry.item)) {
      entry.item.enchantment = -1;
      entry.item.cursed = true;
    }
  }
  floor.remembered = [];
  for (const monster of floor.monsters) monster.id = nextId++;
  for (const entry of floor.items) entry.item.id = nextId++;

  const body = {
    version: 1 as const,
    depth,
    mode: state.mode,
    floorCount: state.floorCount,
    heroName: hero.name,
    heroRole: hero.role,
    floor,
  };
  return { ...body, id: `${depth}-${hash(JSON.stringify(body))}` };
}

/** Everything is cursed four times in five, and its age is "very long ago" (hack.bones.c:96). */
function dropped(item: Item, dice: Dice): Item {
  if (dice.rn2(CURSED_ONE_IN) !== 0) item.cursed = true;
  if (isRemains(item.type)) item.enchantment = 0;
  return item;
}

function ghostOf(name: string, at: { x: number; y: number }, hp: number): Monster {
  return {
    id: 0,
    kind: 'ghost',
    x: at.x,
    y: at.y,
    hp,
    hpMax: hp,
    asleep: true,
    peaceful: false,
    tame: false,
    fleeing: 0,
    confused: 0,
    blinded: 0,
    movement: 0,
    memory: { lastSeen: null, forgetIn: 0 },
    inventory: [],
    ghostOf: name,
  };
}

/** The pet turns hostile and nothing remembers the hero (hack.bones.c:111). */
function forgetTies(monster: Monster): void {
  if (monster.tame) {
    monster.tame = false;
    monster.peaceful = false;
    delete monster.pet;
  }
  monster.memory = { lastSeen: null, forgetIn: 0 };
  monster.movement = 0;
}

/** Whether a record fits a game: the same number of floors, and a floor the game has. */
export function bonesFit(state: GameState, record: BonesRecord): boolean {
  return (
    record.version === 1 &&
    record.floorCount === state.floorCount &&
    record.depth >= 1 &&
    record.depth <= state.floorCount
  );
}

/**
 * Hands a record to a game that has not reached its floor yet. When the hero first comes to that
 * depth the game uses the record one time in three (`getbones`, hack.bones.c:152); otherwise it
 * makes an ordinary floor. Returns a new state; the input is untouched.
 */
export function withBones(state: GameState, record: BonesRecord): GameState {
  if (!bonesFit(state, record) || state.floors[record.depth]) return state;
  const next: GameState = { ...state };
  const extras = structuredClone(extrasOf(state));
  extras.bones = { ...extras.bones, [record.depth]: structuredClone(record) };
  (next as GameState & { extras: typeof extras }).extras = extras;
  return next;
}

/** The ids of the records this game has used up, for the app to delete (`unlink`, hack.bones.c:166). */
export function usedBones(state: GameState): string[] {
  return [...(extrasOf(state).bonesUsed ?? [])];
}

/**
 * Called as a floor is generated: a waiting record for this depth replaces the floor one time in
 * three. Fresh ids come from the running game so nothing clashes.
 */
export function takeBonesFloor(ctx: Ctx, depth: number): Floor | null {
  const extras = extrasOf(ctx.state);
  const record = extras.bones?.[depth];
  if (!record) return null;
  delete extras.bones![depth];
  if (ctx.dice.rn2(FIND_ONE_IN) !== 0) return null;
  const floor = structuredClone(record.floor);
  for (const monster of floor.monsters) monster.id = ctx.state.nextId++;
  for (const entry of floor.items) entry.item.id = ctx.state.nextId++;
  extras.bonesUsed = [...(extras.bonesUsed ?? []), record.id];
  return floor;
}
