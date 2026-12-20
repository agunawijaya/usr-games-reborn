import type { Ctx } from './context';
import { currentFloor, emit, freezeHero } from './context';
import { extrasOf } from './extras';
import { damageHero, gainLevel, loseStrength } from './hero';
import { feed } from './hunger';
import { learnType, useUp } from './identify';
import { addScoreExperience } from './score';
import { makeGhost } from './specials';
import { indexOf, nearestFreeSquare } from './world';
import type { Item } from './types';

/** How long the potion of far sensing shows every creature on the floor. */
export const SENSING_TURNS = 30;
const STRENGTH_CAP = 118;

interface Outcome {
  effect: string;
  /** The original's `unkn`: the effect could not be told from nothing, so it does not identify. */
  unclear: boolean;
}

/** `dodrink` (hack.potion.c:73): all sixteen potions, identified exactly when the original does. */
export function quaffPotion(ctx: Ctx, potion: Item): void {
  // One bottle look in thirteen hides a ghost (hack.potion.c:83): no potion, a fright instead.
  if (ctx.state.appearances[potion.type] === GHOST_BOTTLE_LOOK && ctx.dice.rn2(13) === 0) {
    ghostFromBottle(ctx);
    useUp(ctx, potion);
    return;
  }
  const outcome = drink(ctx, potion);
  const known = !outcome.unclear && outcome.effect !== 'strangeFeeling';
  const identified = known && learnType(ctx, potion.type);
  if (identified) addScoreExperience(ctx, 0, 10);
  emit(ctx, {
    type: 'quaffed',
    item: { ...potion, quantity: 1 },
    effect: outcome.effect,
    identified,
  });
  useUp(ctx, potion);
}

/** The smoky bottle: our look for the original's smoky potion (data/appearances.ts). */
const GHOST_BOTTLE_LOOK = 'smoky-black';
const GHOST_FRIGHT_TURNS = 3;

/** `ghost_from_bottle` (hack.potion.c:454). */
function ghostFromBottle(ctx: Ctx): void {
  const { hero } = ctx.state;
  const spot = nearestFreeSquare(ctx, hero.x, hero.y);
  if (!spot) {
    emit(ctx, { type: 'nothingHappens', why: 'bottleEmpty' });
    return;
  }
  const ghost = makeGhost(ctx, spot, undefined, false);
  emit(ctx, { type: 'ghostRisen', monster: ghost.id });
  freezeHero(ctx, GHOST_FRIGHT_TURNS);
}

function drink(ctx: Ctx, potion: Item): Outcome {
  const { dice } = ctx;
  const { hero } = ctx.state;
  const extras = extrasOf(ctx.state);
  const clear = (effect: string): Outcome => ({ effect, unclear: false });
  const unclear = (effect: string): Outcome => ({ effect, unclear: true });

  switch (potion.type) {
    case 'potion:restore strength':
      if (hero.strength < hero.strengthMax) hero.strength = hero.strengthMax;
      return unclear('restoreStrength');
    case 'potion:booze':
      hero.confused += dice.d(3, 8);
      if (hero.hp < hero.hpMax) damageHero(ctx, -1, 'other');
      if (dice.rn2(4) === 0) freezeHero(ctx, dice.rnd(15));
      return unclear('booze');
    case 'potion:invisibility': {
      const already = extras.invisible > 0;
      extras.invisible += dice.rn1(15, 31);
      if (already) return unclear('nothing');
      return hero.blinded > 0 ? unclear('invisibility') : clear('invisibility');
    }
    case 'potion:fruit juice':
      feed(ctx, 20);
      return clear('fruitJuice');
    case 'potion:healing':
      hero.hp += dice.rnd(10);
      if (hero.hp > hero.hpMax) hero.hp = ++hero.hpMax;
      cureBlindnessAndSickness(ctx);
      return clear('healing');
    case 'potion:paralysis':
      freezeHero(ctx, dice.rn1(10, 25));
      return clear('paralysis');
    case 'potion:monster detection':
      if (currentFloor(ctx).monsters.length === 0) return clear('strangeFeeling');
      hero.sensing = SENSING_TURNS;
      return clear('monsterDetection');
    case 'potion:object detection':
      return detectObjects(ctx);
    case 'potion:sickness':
      loseStrength(ctx, dice.rn1(4, 3), 'poison');
      damageHero(ctx, dice.rnd(10), 'poison');
      return clear('sickness');
    case 'potion:confusion': {
      const already = hero.confused > 0;
      hero.confused += dice.rn1(7, 16);
      return already ? unclear('nothing') : clear('confusion');
    }
    case 'potion:gain strength':
      if (hero.strength < STRENGTH_CAP) {
        hero.strength += hero.strength > 17 ? dice.rnd(STRENGTH_CAP - hero.strength) : 1;
        hero.strengthMax = Math.max(hero.strengthMax, hero.strength);
      }
      return clear('gainStrength');
    case 'potion:speed': {
      const already = hero.hasted > 0;
      hero.hasted += dice.rn1(10, 100);
      return already ? unclear('speed') : clear('speed');
    }
    case 'potion:blindness': {
      const already = hero.blinded > 0;
      hero.blinded += dice.rn1(100, 250);
      return already ? unclear('nothing') : clear('blindness');
    }
    case 'potion:gain level':
      gainLevel(ctx);
      return clear('gainLevel');
    case 'potion:extra healing':
      hero.hp += dice.d(2, 20) + 1;
      if (hero.hp > hero.hpMax) hero.hp = hero.hpMax += 2;
      cureBlindnessAndSickness(ctx);
      return clear('extraHealing');
    case 'potion:levitation': {
      const already = extras.levitating > 0;
      extras.levitating += dice.rnd(100);
      return already ? unclear('nothing') : clear('levitation');
    }
    default:
      return unclear('nothing');
  }
}

/** Healing ends blindness "on the next move" (`Blind = 1`) and cures food poisoning. */
function cureBlindnessAndSickness(ctx: Ctx): void {
  const { hero } = ctx.state;
  if (hero.blinded > 0) hero.blinded = 1;
  extrasOf(ctx.state).sick = 0;
}

/** Object detection: the floor's objects are marked on the map; with none, only a strange feeling. */
function detectObjects(ctx: Ctx): Outcome {
  const floor = currentFloor(ctx);
  if (floor.items.length === 0) return { effect: 'strangeFeeling', unclear: false };
  const seen = new Set(floor.remembered);
  for (const entry of floor.items) {
    const cell = indexOf(entry.x, entry.y);
    if (!seen.has(cell)) {
      seen.add(cell);
      floor.remembered.push(cell);
    }
  }
  return { effect: 'objectDetection', unclear: false };
}
