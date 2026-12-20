import type { MonsterData } from '../data/types';
import { monsterStrikesMonster } from './combat';
import type { Ctx } from './context';
import { currentFloor, emit } from './context';
import { stepToward } from './path';
import { itemWeight } from './abilities';
import { knowsTrapAt, trapAt } from './places/traps';
import { dropOnFloor } from './inventory';
import { isRemains, monsterData, objectData, remainsLetter } from './tables';
import type { FloorItem, Item, Monster, Point } from './types';
import {
  DIRECTIONS,
  boulderAt,
  diagonalDoorBlocked,
  dist2,
  monsterAt,
  passable,
  roomIndexAt,
  tileAt,
} from './world';

/**
 * The starting pet's stats. The original makes a "little dog" (hack.dog.c:75) that grows into a
 * "dog" and then a "large dog" as its hit points pass eight times its level (hack.fight.c:127).
 * A cat has the same numbers (our addition). The monster's `kind` stays "large dog" so names
 * resolve; its stage is read from its maximum hit points instead.
 */
const LITTLE_DOG = { level: 2, speed: 18, armourClass: 6, damageDice: 1, damageSides: 6 } as const;
const DOG = { level: 4, speed: 16, armourClass: 5, damageDice: 1, damageSides: 6 } as const;
const LARGE_DOG = { level: 6, speed: 15, armourClass: 4, damageDice: 2, damageSides: 4 } as const;

export const STARTING_TAMENESS = 10;
export const MAX_TAMENESS = 20;
/** A pet is fed for a thousand turns at the start (`initedog`: hungrytime = 1000 + moves). */
export const STARTING_HUNGER_TURNS = 1000;
/** Past this many turns without food a pet turns confused (`dog_move`: hungrytime + 500). */
const CONFUSED_AFTER = 500;
/** From then on it loses a point of tameness this often; at zero it goes wild. */
const TAMENESS_LOSS_EVERY = 30;

/** The numbers a monster fights with: the table entry, or the pet's own growing stats. */
export function statsOf(monster: Monster): MonsterData {
  const base = monsterData(monster.kind);
  if (!monster.pet || monster.kind !== 'large dog') return base;
  const stage =
    monster.hpMax > 8 * DOG.level
      ? LARGE_DOG
      : monster.hpMax > 8 * LITTLE_DOG.level
        ? DOG
        : LITTLE_DOG;
  return { ...base, ...stage };
}

/** `dogfood` ranks: lower is better (hack.dog.c:165). */
const DOGFOOD = 0;
const CADAVER = 1;
const ACCFOOD = 2;
const MANFOOD = 3;
const POISON = 5;
const APPORT = 4;
const UNDEF = 6;
/** `initedog`: a new pet carries things about this eagerly (hack.dog.c:101). */
const STARTING_APPORT = 10;

const BETWEEN_FOOD_AND_REMAINS = new Set([
  'food:food ration',
  'food:tripe ration',
  'food:pancake',
  'food:dead lizard',
  'food:fortune cookie',
]);

const POISONOUS_LETTERS = 'ADKSVabhks';

function dogFoodRank(ctx: Ctx, item: Item): number {
  const data = objectData(item.type);
  if (data?.objectClass !== 'food') return item.cursed ? UNDEF : APPORT;
  if (item.type === 'food:tripe ration') return DOGFOOD;
  if (BETWEEN_FOOD_AND_REMAINS.has(item.type)) return ACCFOOD;
  if (!isRemains(item.type)) return MANFOOD;
  const letter = remainsLetter(item.type);
  const stale = item.enchantment + 50 <= ctx.state.turn;
  return POISONOUS_LETTERS.includes(letter) || stale || letter === 'c' ? POISON : CADAVER;
}

/** `dog_move` (hack.dog.c:191). Returns 0 if it stayed, 1 if it moved, 2 if it died. */
export function petMove(ctx: Ctx, monster: Monster, after: boolean): 0 | 1 | 2 {
  const pet = monster.pet;
  if (!pet) return 0;
  const { dice } = ctx;
  const { hero, turn } = ctx.state;
  const floor = currentFloor(ctx);

  if (monster.movement > 0) {
    monster.movement -= 1;
    return 0;
  }
  const here = { x: monster.x, y: monster.y };
  const roomHere = roomIndexAt(floor, here.x, here.y);
  const roomHero = roomIndexAt(floor, hero.x, hero.y);
  const heroDistance = dist2(here.x, here.y, hero.x, hero.y);
  if (heroDistance === 0) return 0;

  if (monster.inventory.length > 0) {
    putDownCargo(ctx, monster, heroDistance);
  } else {
    const eatingHere = floor.items.find(
      (e) => e.x === here.x && e.y === here.y && dogFoodRank(ctx, e.item) <= CADAVER,
    );
    if (eatingHere) {
      eat(ctx, monster, eatingHere);
      return 0;
    }
    pickUpCargo(ctx, monster, heroDistance);
  }

  let goal: Point | null = null;
  let goalRank = UNDEF;
  for (const entry of floor.items) {
    const rank = dogFoodRank(ctx, entry.item);
    if (rank > goalRank || rank === UNDEF) continue;
    if (roomIndexAt(floor, entry.x, entry.y) !== roomHere) continue;
    const nearEnough = roomHere >= 0 || dist2(entry.x, entry.y, here.x, here.y) < 10;
    if (rank < MANFOOD && nearEnough) {
      if (
        !goal ||
        rank < goalRank ||
        dist2(entry.x, entry.y, here.x, here.y) < dist2(goal.x, goal.y, here.x, here.y)
      ) {
        goal = { x: entry.x, y: entry.y };
        goalRank = rank;
      }
    } else if (
      goalRank === UNDEF &&
      roomHere >= 0 &&
      roomHero === roomHere &&
      monster.inventory.length === 0 &&
      (pet.apport ?? STARTING_APPORT) > dice.rn2(8)
    ) {
      // Something to fetch: a pet in the hero's room eyes loose objects, the shop's too.
      goal = { x: entry.x, y: entry.y };
      goalRank = APPORT;
    }
  }

  let approach: number;
  if (!goal || (goalRank !== DOGFOOD && goalRank !== APPORT && turn < pet.hungryAt)) {
    goal = { x: hero.x, y: hero.y };
    approach = heroDistance >= 9 ? 1 : monster.fleeing > 0 ? -1 : 0;
    if (after && heroDistance <= 4) return 0;
    if (heroDistance > 1) {
      const heroInCorridor = tileAt(floor, hero.x, hero.y) !== 'floor';
      const whistled = pet.whistledAt !== undefined && turn - pet.whistledAt < 5;
      if (heroInCorridor || dice.rn2(4) === 0 || whistled) approach = 1;
    }
    if (approach === 0 && hero.inventory.some((i) => i.type === 'food:tripe ration')) approach = 1;
    if (approach === 1 && (roomHere !== roomHero || roomHere < 0) && heroDistance > 2) {
      const route = stepToward(floor, here, goal, (x, y) => boulderAt(floor, x, y) !== undefined);
      if (route) goal = route;
    }
  } else {
    approach = 1;
  }
  if (monster.confused > 0) approach = 0;

  return chooseStep(ctx, monster, goal, approach, after);
}

function chooseStep(
  ctx: Ctx,
  monster: Monster,
  goal: Point,
  approach: number,
  after: boolean,
): 0 | 1 | 2 {
  const { dice } = ctx;
  const { hero, turn } = ctx.state;
  const floor = currentFloor(ctx);
  const pet = monster.pet!;
  const stats = statsOf(monster);
  const gdist = (x: number, y: number) => dist2(x, y, goal.x, goal.y);

  let best = { x: monster.x, y: monster.y };
  let chosen = false;
  let ties = 0;
  for (const [dx, dy] of DIRECTIONS) {
    const x = monster.x + dx;
    const y = monster.y + dy;
    if (!passable(floor, x, y) || (hero.x === x && hero.y === y)) continue;
    if (diagonalDoorBlocked(floor, monster.x, monster.y, x, y) || boulderAt(floor, x, y)) continue;
    const other = monsterAt(floor, x, y);
    if (other) {
      if (other.tame) continue;
      const otherStats = statsOf(other);
      if (otherStats.level >= stats.level + 2 || otherStats.symbol === 'c') continue;
      if (after) return 0;
      const outcome = monsterStrikesMonster(ctx, monster, stats, other);
      if (outcome === 1 && dice.rn2(4) !== 0 && !ctx.actedThisRound.has(other.id)) {
        if (monsterStrikesMonster(ctx, other, otherStats, monster) === 2) return 2;
      }
      return 0;
    }
    if (knowsTrapAt(floor, monster, x, y)) {
      // Caught by this kind before, a pet usually steers round it (hack.dog.c:383).
      const trap = trapAt(floor, x, y)!;
      if (!trap.seen && dice.rn2(40) !== 0) continue;
      if (dice.rn2(10) !== 0) continue;
    }
    const lying = floor.items.filter((e) => e.x === x && e.y === y);
    if (lying.some((e) => e.item.cursed)) continue;
    const food = lying.find((e) => {
      const rank = dogFoodRank(ctx, e.item);
      return rank < MANFOOD && (rank < ACCFOOD || pet.hungryAt <= turn);
    });
    if (food) {
      monster.x = x;
      monster.y = y;
      eat(ctx, monster, food);
      emit(ctx, {
        type: 'monsterMoved',
        monster: monster.id,
        from: { x: x - dx, y: y - dy },
        to: { x, y },
      });
      return 1;
    }
    const nearer = (gdist(x, y) - gdist(best.x, best.y)) * approach;
    const atStart = best.x === monster.x && best.y === monster.y;
    const take =
      (nearer === 0 && dice.rn2(++ties) === 0) ||
      nearer < 0 ||
      (nearer > 0 && ((atStart && dice.rn2(3) === 0) || dice.rn2(12) === 0));
    if (take) {
      best = { x, y };
      chosen = true;
      if (nearer < 0) ties = 0;
    }
  }
  if (!chosen) return 0;
  const from = { x: monster.x, y: monster.y };
  monster.x = best.x;
  monster.y = best.y;
  emit(ctx, { type: 'monsterMoved', monster: monster.id, from, to: best });
  return 1;
}

/**
 * Once a turn, for every tame pet on the floor: a pet unfed for 500 turns past its hunger clock
 * turns confused (`dog_move`, hack.dog.c:213), and from then on loses a point of tameness every
 * thirty turns. The original lets it starve to death 250 turns after the confusion; Deepwick lets
 * it go wild instead (our rule, kinder and just as final).
 */
export function starvePets(ctx: Ctx): void {
  const { turn } = ctx.state;
  for (const monster of currentFloor(ctx).monsters) {
    const pet = monster.pet;
    if (!pet || !monster.tame || turn <= pet.hungryAt + CONFUSED_AFTER) continue;
    monster.confused = Math.max(monster.confused, 1);
    if ((turn - pet.hungryAt - CONFUSED_AFTER) % TAMENESS_LOSS_EVERY !== 0) continue;
    pet.tameness -= 1;
    if (pet.tameness <= 0) goWild(ctx, monster);
  }
}

/**
 * A pet that carries something puts it down, usually near the hero (hack.dog.c:239). Whatever it
 * lifted from a shop's floor was never billed, so what it brings out is free.
 */
function putDownCargo(ctx: Ctx, monster: Monster, heroDistance: number): void {
  const pet = monster.pet!;
  const apport = pet.apport ?? STARTING_APPORT;
  const { dice } = ctx;
  if (!(dice.rn2(heroDistance) === 0 || dice.rn2(apport) === 0)) return;
  if (dice.rn2(10) >= apport) return;
  for (const item of monster.inventory) {
    dropOnFloor(ctx, item, { x: monster.x, y: monster.y });
  }
  monster.inventory = [];
  if (apport > 1) pet.apport = apport - 1;
  pet.dropDistance = heroDistance;
  pet.dropTurn = ctx.state.turn;
}

/** An empty-mouthed pet may lift the object it stands on, if it is light enough (hack.dog.c:253). */
function pickUpCargo(ctx: Ctx, monster: Monster, heroDistance: number): void {
  const pet = monster.pet!;
  const apport = pet.apport ?? STARTING_APPORT;
  const { dice } = ctx;
  const floor = currentFloor(ctx);
  const entry = floor.items.find(
    (e) => e.x === monster.x && e.y === monster.y && e.item.type !== 'boulder',
  );
  if (!entry || entry.item.type === 'gold piece') return;
  if (itemWeight(entry.item) >= 10 * statsOf(monster).level) return;
  if (dice.rn2(20) >= apport + 3) return;
  if (!(dice.rn2(heroDistance) !== 0 || dice.rn2(apport) === 0)) return;
  floor.items = floor.items.filter((e) => e !== entry);
  delete entry.item.unpaid;
  monster.inventory.push(entry.item);
}

/** `eatobj` in dog_move: the pet eats the whole pile and is busy for as long as it takes. */
function eat(ctx: Ctx, monster: Monster, entry: FloorItem): void {
  const pet = monster.pet!;
  const data = objectData(entry.item.type);
  const { turn } = ctx.state;
  monster.movement = entry.item.quantity * (data?.delay ?? 0);
  if (pet.hungryAt < turn) pet.hungryAt = turn;
  pet.hungryAt += 5 * entry.item.quantity * (data?.nutrition ?? 0);
  monster.confused = 0;
  pet.tameness = Math.min(MAX_TAMENESS, pet.tameness + 1);
  // A treat it was given for bringing something back makes it fonder of fetching (hack.dog.c:385).
  if (dogFoodRank(ctx, entry.item) !== CADAVER && pet.dropTurn !== undefined) {
    const since = (pet.dropDistance ?? 10_000) + turn - pet.dropTurn;
    pet.apport = (pet.apport ?? STARTING_APPORT) + Math.floor(200 / Math.max(1, since));
  }
  const floor = currentFloor(ctx);
  floor.items = floor.items.filter((e) => e !== entry);
  emit(ctx, { type: 'petAte', pet: monster.id, item: entry.item });
}

function goWild(ctx: Ctx, monster: Monster): void {
  monster.tame = false;
  monster.peaceful = false;
  monster.confused = 0;
  emit(ctx, { type: 'petWild', pet: monster.id });
}

/** `tamedog` (hack.dog.c:490): a monster becomes the hero's friend, with its own fresh hunger clock. */
export function tameMonster(ctx: Ctx, monster: Monster): boolean {
  const data = monsterData(monster.kind);
  monster.fleeing = 0;
  if (monster.tame || ' &@12'.includes(data.symbol)) return false;
  monster.tame = true;
  monster.peaceful = true;
  monster.asleep = false;
  monster.pet = {
    name: monster.kind,
    species: 'dog',
    tameness: STARTING_TAMENESS,
    hungryAt: ctx.state.turn + STARTING_HUNGER_TURNS,
    leftBehind: false,
  };
  return true;
}
