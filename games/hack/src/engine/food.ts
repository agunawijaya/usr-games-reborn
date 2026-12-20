import type { Ctx } from './context';
import { currentFloor, emit, freezeHero } from './context';
import { extrasOf } from './extras';
import { grantIntrinsic, hasProperty } from './properties';
import { addScoreExperience } from './score';
import { damageHero, gainLevel, killHero, loseStrength } from './hero';
import { feed, starve } from './hunger';
import { useUp } from './identify';
import { isRemains, objectData, remainsLetter } from './tables';
import type { FloorItem, Item } from './types';

const POISONOUS_LETTERS = 'ADKSVabhks';
const SICKENING_LETTERS = 'ELNOPQRUuxz';
const CHOKE_LEVEL = 1500;
const STRENGTH_CAP = 118;

/** What a tin turns out to hold (hack.eat.c:118): nutrition values from the original's list. */
const TIN_CONTENTS: readonly number[] = [40, 60, 20, 500, -50, 0];

/** Rolls the hero has to open a tin without a proper tool: the original's `10 + rn2(1 + 500 / (ulevel + ustr))`. */
function tinOpeningTime(ctx: Ctx): number {
  const { hero } = ctx.state;
  const wielded =
    hero.wielded === null ? undefined : hero.inventory.find((i) => i.id === hero.wielded);
  switch (wielded?.type) {
    case 'tool:can opener':
      return 1;
    case 'weapon:dagger':
    case 'weapon:crysknife':
      return 3;
    case 'tool:pick-axe':
    case 'weapon:axe':
      return 6;
    default:
      return 10 + ctx.dice.rn2(1 + Math.trunc(500 / (hero.level + hero.strength)));
  }
}

/**
 * `doeat` (hack.eat.c:162). `from` is the floor pile when the food was lying under the hero.
 * Eating takes the food's delay in turns, played out after the action.
 */
export function eatFood(ctx: Ctx, item: Item, from: FloorItem | null): void {
  const { hero } = ctx.state;
  const data = objectData(item.type);
  const before = hero.nutrition;
  const consume = () => {
    if (from) {
      const floor = currentFloor(ctx);
      if (from.item.quantity > 1) from.item.quantity -= 1;
      else floor.items = floor.items.filter((e) => e !== from);
    } else {
      useUp(ctx, item);
    }
  };
  const done = (taken: Item) =>
    emit(ctx, { type: 'ate', item: { ...taken, quantity: 1 }, nutrition: hero.nutrition - before });

  if (item.type === 'food:tin') {
    consume();
    freezeHero(ctx, tinOpeningTime(ctx));
    eatTinContents(ctx);
    done(item);
    return;
  }

  freezeHero(ctx, data?.delay ?? 0);
  if (isRemains(item.type) && eatRemains(ctx, item)) {
    consume();
    done(item);
    return;
  }

  const { dice } = ctx;
  if (dice.rn2(7) === 0 && item.type !== 'food:fortune cookie') {
    rottenFood(ctx);
    feed(ctx, Math.trunc((data?.nutrition ?? 0) / 4));
  } else {
    if (hero.nutrition >= CHOKE_LEVEL) {
      consume();
      killHero(ctx, 'other');
      done(item);
      return;
    }
    nourish(ctx, item, data?.nutrition ?? 0);
  }
  consume();
  done(item);
}

function nourish(ctx: Ctx, item: Item, nutrition: number): void {
  const { hero } = ctx.state;
  const { dice } = ctx;
  switch (item.type) {
    case 'food:food ration':
      if (hero.nutrition > 700) freezeHero(ctx, 2);
      feed(ctx, nutrition);
      return;
    case 'food:tripe ration':
      hero.experience += 1;
      addScoreExperience(ctx, 1);
      if (dice.rn2(2) === 0) {
        starve(ctx, 20);
        extrasOf(ctx.state).sick = 0;
      } else {
        feed(ctx, nutrition);
      }
      return;
    default:
      feed(ctx, nutrition);
  }
  if (item.type === 'food:fortune cookie') readFortune(ctx);
  if (item.type === 'food:dead lizard' && hero.confused > 2) hero.confused = 2;
  if (item.type === 'food:lump of royal jelly') {
    hero.strengthMax = Math.min(STRENGTH_CAP, hero.strengthMax + 1);
    if (hero.strength < hero.strengthMax) hero.strength += 1;
    hero.hp += dice.rnd(20);
    if (hero.hp > hero.hpMax) {
      if (dice.rn2(17) === 0) hero.hpMax += 1;
      hero.hp = hero.hpMax;
    }
  }
}

/** `outrumor` (hack.eat.c:307): the slip in the cookie, as an index into the interface's 150 lines. */
export const FORTUNE_COUNT = 150;

function readFortune(ctx: Ctx): void {
  if (ctx.state.hero.blinded > 0) {
    emit(ctx, { type: 'nothingHappens', why: 'fortuneUnread' });
    return;
  }
  emit(ctx, { type: 'fortune', index: ctx.dice.rn2(FORTUNE_COUNT) });
}

/** Food that has gone off: light-headed, blind or dizzy and out cold, and a quarter of the nourishment. */
function rottenFood(ctx: Ctx): void {
  const { hero } = ctx.state;
  const { dice } = ctx;
  if (dice.rn2(4) === 0) {
    hero.confused += dice.d(2, 4);
    return;
  }
  if (dice.rn2(4) === 0 && hero.blinded === 0) {
    hero.blinded = dice.d(2, 10);
    return;
  }
  if (dice.rn2(3) === 0) freezeHero(ctx, dice.rnd(10));
}

/** `opentin` (hack.eat.c:118): half the tins hold something to eat, half hold spinach. */
function eatTinContents(ctx: Ctx): void {
  const { hero } = ctx.state;
  const roll = ctx.dice.rn2(2 * TIN_CONTENTS.length);
  if (roll < TIN_CONTENTS.length) {
    feed(ctx, TIN_CONTENTS[roll]!);
    return;
  }
  feed(ctx, 600);
  if (hero.strength < STRENGTH_CAP) {
    hero.strength += ctx.dice.rnd((hero.strength < 17 ? 19 : STRENGTH_CAP) - hero.strength);
  }
  hero.strengthMax = Math.max(hero.strengthMax, hero.strength);
}

/**
 * `eatcorpse` (hack.eat.c:460). Returns true when the remains did something nasty instead of
 * feeding the hero (the original's `tp`), in which case there is no nourishment.
 */
function eatRemains(ctx: Ctx, remains: Item): boolean {
  const { hero, turn } = ctx.state;
  const { dice } = ctx;
  const extras = extrasOf(ctx.state);
  const letter = remainsLetter(remains.type);
  let nasty = false;

  if (letter !== 'a' && turn > remains.enchantment + 50 + dice.rn2(100)) {
    nasty = true;
    extras.sick = 10 + dice.rn2(10);
  } else if (POISONOUS_LETTERS.includes(letter) && dice.rn2(5) !== 0) {
    nasty = true;
    if (!hasProperty(ctx.state, 'poisonResistance')) {
      loseStrength(ctx, dice.rnd(4), 'poison');
      damageHero(ctx, dice.rnd(15), 'poison');
    }
  } else if (SICKENING_LETTERS.includes(letter) && dice.rn2(5) !== 0) {
    nasty = true;
    damageHero(ctx, dice.rnd(8), 'other');
  }

  switch (letter) {
    case 'L':
    case 'N':
    case 't':
      grantIntrinsic(ctx.state, 'teleportation');
      break;
    case 'W':
      gainLevel(ctx);
      break;
    case 'n':
      hero.hp = hero.hpMax;
      grantIntrinsic(ctx.state, 'aggravate');
      break;
    case '@':
    case 'd':
      grantIntrinsic(ctx.state, 'aggravate');
      break;
    case 'D':
      grantIntrinsic(ctx.state, 'fireResistance');
      break;
    case 'E':
      grantIntrinsic(ctx.state, 'telepathy');
      break;
    case 'F':
    case 'Y':
      grantIntrinsic(ctx.state, 'coldResistance');
      break;
    case 'k':
    case 's':
      grantIntrinsic(ctx.state, 'poisonResistance');
      break;
    case 'I':
      if (extras.invisible === 0) {
        extras.invisible = 50 + dice.rn2(100);
      } else {
        grantIntrinsic(ctx.state, 'seeInvisible');
      }
      hero.confused = Math.max(hero.confused, 50);
      break;
    case 'y':
    case 'B':
      hero.confused = Math.max(hero.confused, 50);
      break;
    case 'c':
      killHero(ctx, 'cockatrice');
      break;
    case 'a':
      if (extras.stoned > 0) {
        extras.stoned = 0;
        nasty = true;
      }
      break;
    case 'M':
      freezeHero(ctx, 30);
      nasty = true;
      break;
    default:
      break;
  }
  return nasty;
}
