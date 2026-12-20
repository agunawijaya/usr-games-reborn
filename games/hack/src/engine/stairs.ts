import { isLevitating } from './properties';
import type { Biome, Floor, GameState, Monster, Point } from './types';
import { HEIGHT, WIDTH } from './types';
import type { Ctx } from './context';
import { currentFloor, emit, writableFloor } from './context';
import { makeFloor } from './generate/level';
import { damageHero } from './hero';
import { extrasOf, OIL_FLASK_DATA } from './extras';
import { weightOverCapacity } from './abilities';
import { makeItem, randomItem, randomItemOfClass } from './objects';
import { biomeForFloor } from './places/style';
import { leaveShopByFloorChange, restoreFallenMonsters } from './places/travel';
import { levelMonsterMaker, makeMonster } from './spawn';
import { takeBonesFloor } from './bones';
import { freeHeroFromHolders } from './teleport';
import { monsterData, objectData } from './tables';
import { tuningFor } from './tuning';
import { boulderAt, dist2, monsterAt, nearestFreeSquare } from './world';

/** Depth to biome in the Expedition's twelve floors: three each (`docs`: biome table). */
export function biomeForDepth(depth: number): Biome {
  return biomeForFloor(depth, 12);
}

/** The first depth the original makes mazes at is `rn1(3, 26)`; Expedition scales it to 9 to 11. */
const MAZE_BASE: Readonly<Record<GameState['mode'], number>> = {
  classic: 26,
  expedition: 9,
  daily: 9,
};
/** Classic's Amulet level is the first one made at or below this depth (hack.mkmaze.c:81). */
const CLASSIC_SANCTUM_DEPTH = 30;

/**
 * The deepest floor a trap door may drop the hero to: the original stops at 29 so the Amulet's
 * floor is only ever reached by its own stairs (hack.trap.c:160); smaller runs stop one short of
 * their last floor.
 */
export function trapDoorLimit(state: GameState): number {
  return state.mode === 'classic' ? CLASSIC_SANCTUM_DEPTH - 1 : state.floorCount - 1;
}

function sanctumBelongsOn(state: GameState, depth: number): boolean {
  if (extrasOf(state).places.amuletMade) return false;
  return depth >= (state.mode === 'classic' ? CLASSIC_SANCTUM_DEPTH : state.floorCount);
}

export function canDescend(state: GameState): boolean {
  const floor = state.floors[state.depth]!;
  return floor.tiles[state.hero.y * 80 + state.hero.x] === 'stairsDown';
}

export function canAscend(state: GameState): boolean {
  const floor = state.floors[state.depth]!;
  return floor.tiles[state.hero.y * 80 + state.hero.x] === 'stairsUp';
}

/** The generator names the niche scroll with a type that is not in the object table; fix it up. */
const GENERATED_TYPE_FIXES: Readonly<Record<string, string>> = {
  'scroll of teleportation': 'scroll:teleportation',
};

export function generateFloor(ctx: Ctx, depth: number): Floor {
  const bones = takeBonesFloor(ctx, depth);
  if (bones) {
    if (bones.layout === 'sanctum') extrasOf(ctx.state).places.amuletMade = true;
    return bones;
  }
  const nextId = { value: ctx.state.nextId };
  const { state } = ctx;
  const kinds = extrasOf(state).monsterKinds;
  const tuning = tuningFor(state.mode);
  const bonusFloorItems =
    tuning.bonusOilFlaskPerFloor ||
    tuning.bonusFoodRationPerFloor ||
    tuning.floor1ExtraOilFlasks > 0 ||
    tuning.floor1ExtraFoodRations > 0
      ? (dice: Ctx['dice'], floorDepth: number) => {
          const items = [];
          const makeRation = () => ({
            id: 0,
            type: 'food:food ration',
            quantity: 1,
            enchantment: 0,
            cursed: false,
            known: false,
          });
          if (
            tuning.bonusOilFlaskPerFloor &&
            dice.rn2(tuning.bonusOilFlaskPerFloor.denominator) <
              tuning.bonusOilFlaskPerFloor.numerator
          ) {
            items.push(makeItem(dice, OIL_FLASK_DATA, state.mode));
          }
          if (
            tuning.bonusFoodRationPerFloor &&
            dice.rn2(tuning.bonusFoodRationPerFloor.denominator) <
              tuning.bonusFoodRationPerFloor.numerator
          ) {
            items.push(makeRation());
          }
          if (floorDepth === 1) {
            for (let i = 0; i < tuning.floor1ExtraOilFlasks; i += 1) {
              items.push(makeItem(dice, OIL_FLASK_DATA, state.mode));
            }
            for (let i = 0; i < tuning.floor1ExtraFoodRations; i += 1) {
              items.push(makeRation());
            }
          }
          return items;
        }
      : undefined;
  const floor = makeFloor(ctx.dice, {
    depth,
    biome: biomeForFloor(depth, state.floorCount),
    hasUpStairs: true,
    hasDownStairs: depth < state.floorCount,
    nextId,
    placeMonster: levelMonsterMaker(kinds, state.mode),
    placeItem: (dice) => randomItem(dice, state.mode),
    bonusFloorItems,
    makeMonsterOfKind: (dice, kind, asleep) => makeMonster(dice, monsterData(kind), asleep),
    makeItemOfClass: (dice, objectClass) => randomItemOfClass(dice, objectClass),
    makeItemOfType: (dice, type) => {
      const data = objectData(type);
      return data ? makeItem(dice, data) : null;
    },
    floorCount: state.floorCount,
    mazeBase: MAZE_BASE[state.mode],
    sanctum: sanctumBelongsOn(state, depth),
    causeway: state.mode !== 'classic',
    turn: state.turn,
  });
  if (floor.layout === 'sanctum') extrasOf(state).places.amuletMade = true;
  state.nextId = nextId.value;
  for (const entry of floor.items) {
    const fixed = GENERATED_TYPE_FIXES[entry.item.type];
    if (fixed) entry.item.type = fixed;
  }
  return floor;
}

/** Brings a tame monster that can follow, and notes the ones that cannot. */
function followers(ctx: Ctx, from: Floor): { coming: Monster[]; staying: Monster[] } {
  const { hero } = ctx.state;
  const coming: Monster[] = [];
  const staying: Monster[] = [];
  for (const monster of from.monsters) {
    if (!monster.tame && !monster.shop?.following) continue;
    const adjacent = dist2(monster.x, monster.y, hero.x, hero.y) < 3;
    if (adjacent && !monster.asleep && !monster.frozen) coming.push(monster);
    else if (monster.pet) staying.push(monster);
  }
  return { coming, staying };
}

/** How the hero reaches the new floor: on its stairs, or dropped at a random open square. */
export type Arrival = 'stairs' | 'scatter';

/**
 * `goto_level` with `keepdogs` and `losedogs` (hack.do.c:194, hack.dog.c:111): the hero takes the
 * stairs, tame monsters next to the hero come along and land beside the hero, and a pet left on
 * the old floor waits there.
 */
export function changeFloor(ctx: Ctx, direction: 'down' | 'up'): void {
  const newDepth = direction === 'down' ? ctx.state.depth + 1 : ctx.state.depth - 1;
  goToFloor(ctx, newDepth, 'stairs');
}

/**
 * Takes the hero to any floor. A trap door or level teleport drops the hero on a random floor
 * square (hack.do.c:290) instead of on a staircase.
 */
export function goToFloor(ctx: Ctx, newDepth: number, how: Arrival): void {
  const { state } = ctx;
  const { hero } = state;
  const oldDepth = state.depth;
  const direction = newDepth > oldDepth ? 'down' : 'up';

  leaveShopByFloorChange(ctx);
  const oldFloor = writableFloor(ctx, oldDepth);
  const { coming, staying } = followers(ctx, oldFloor);
  oldFloor.monsters = oldFloor.monsters.filter((m) => !coming.includes(m));
  for (const monster of staying) {
    if (monster.pet) monster.pet.leftBehind = true;
    emit(ctx, { type: 'petLeftBehind', pet: monster.id });
  }

  if (!state.floors[newDepth]) {
    state.floors[newDepth] = generateFloor(ctx, newDepth);
    ctx.ownedDepths.add(newDepth);
  } else {
    writableFloor(ctx, newDepth);
  }
  state.depth = newDepth;
  const floor = currentFloor(ctx);
  const arrival = how === 'stairs' ? stairsArrival(floor, direction) : scatterSquare(ctx, floor);
  hero.x = arrival.x;
  hero.y = arrival.y;

  const squatter = monsterAt(floor, arrival.x, arrival.y);
  if (squatter) {
    const spot = nearestFreeSquare(ctx, arrival.x, arrival.y);
    if (spot) {
      squatter.x = spot.x;
      squatter.y = spot.y;
    }
  }
  for (const pet of floor.monsters) if (pet.pet) pet.pet.leftBehind = false;
  for (const monster of coming) {
    const spot = nearestFreeSquare(ctx, hero.x, hero.y);
    if (spot) {
      monster.x = spot.x;
      monster.y = spot.y;
    }
    floor.monsters.push(monster);
    emit(ctx, { type: 'petFollowed', pet: monster.id });
  }
  restoreFallenMonsters(ctx);
  const extras = extrasOf(state);
  extras.maxDepth = Math.max(extras.maxDepth ?? 1, newDepth);
  freeHeroFromHolders(ctx);
  emit(ctx, { type: 'changedFloor', depth: newDepth, direction });

  if (
    how === 'stairs' &&
    direction === 'down' &&
    weightOverCapacity(hero, isLevitating(state)) + 5 > 0
  ) {
    damageHero(ctx, ctx.dice.rnd(3), 'other');
  }
}

/** The staircase the hero comes out of; a maze entered from below has none going up, so the other. */
function stairsArrival(floor: Floor, direction: 'down' | 'up'): Point {
  const wanted = direction === 'down' ? floor.up : floor.down;
  return wanted ?? floor.up ?? floor.down!;
}

/** `rnd(COLNO - 1), rn2(ROWNO)` until a room square with nobody on it (hack.do.c:290). */
function scatterSquare(ctx: Ctx, floor: Floor): Point {
  const open: Point[] = [];
  for (let y = 0; y < HEIGHT; y += 1) {
    for (let x = 0; x < WIDTH; x += 1) {
      if (floor.tiles[y * WIDTH + x] !== 'floor') continue;
      if (monsterAt(floor, x, y) || boulderAt(floor, x, y)) continue;
      open.push({ x, y });
    }
  }
  return open.length > 0 ? open[ctx.dice.rn2(open.length)]! : (floor.up ?? floor.down!);
}
