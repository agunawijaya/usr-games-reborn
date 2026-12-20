import type { Ctx } from './context';
import { emit, freezeHero, heroIsAlive } from './context';
import { killHero, loseStrength } from './hero';
import { hasProperty, wornRings } from './properties';
import type { HungerState } from './types';

/** The original's thresholds (`newuhs`, hack.eat.c:392): satiated over 1000, hungry under 150. */
export function hungerState(nutrition: number): HungerState {
  if (nutrition > 1000) return 'satiated';
  if (nutrition > 150) return 'fed';
  if (nutrition > 50) return 'hungry';
  if (nutrition > 0) return 'weak';
  return 'fainting';
}

export const STARTING_NUTRITION = 900;

const ORDER: readonly HungerState[] = ['satiated', 'fed', 'hungry', 'weak', 'fainting'];
const rank = (state: HungerState): number => ORDER.indexOf(state);

/**
 * `gethungry` (hack.eat.c:343): one point a turn, one more every other turn for regeneration and
 * again for a ring of hunger, and one every twentieth turn for each ring on a finger.
 */
export function digest(ctx: Ctx): void {
  const { turn } = ctx.state;
  let cost = 1;
  if (turn % 2 === 1) {
    if (hasProperty(ctx.state, 'regeneration')) cost += 1;
    if (hasProperty(ctx.state, 'hunger')) cost += 1;
  }
  if (turn % 20 === 0) cost += wornRings(ctx.state.hero).length;
  changeNutrition(ctx, -cost);
}

/** `lesshungry`: eating or drinking. */
export function feed(ctx: Ctx, amount: number): void {
  changeNutrition(ctx, amount);
}

/** `morehungry`: vomiting and the like. */
export function starve(ctx: Ctx, amount: number): void {
  changeNutrition(ctx, -amount);
}

function changeNutrition(ctx: Ctx, delta: number): void {
  if (!heroIsAlive(ctx)) return;
  const { hero } = ctx.state;
  const before = hungerState(hero.nutrition);
  hero.nutrition += delta;
  settleHunger(ctx, before);
}

/** `newuhs`: fainting, starving, the strength lost while weak, and the event for the interface. */
function settleHunger(ctx: Ctx, before: HungerState): void {
  const { hero } = ctx.state;
  let now = hungerState(hero.nutrition);

  if (now === 'fainting') {
    const alreadyFainting = ctx.fainted || before === 'fainting';
    const faints = !alreadyFainting || ctx.dice.rn2(20 - Math.trunc(hero.nutrition / 10)) >= 19;
    if (faints) {
      if (!ctx.fainted) {
        if (before === 'fainting') emit(ctx, { type: 'hunger', state: 'fainting' });
        ctx.fainted = true;
        freezeHero(ctx, 10 - Math.trunc(hero.nutrition / 10));
      }
    } else if (hero.nutrition < -(200 + 25 * hero.level)) {
      killHero(ctx, 'hunger');
      return;
    }
    now = hungerState(hero.nutrition);
  }

  if (now === before) return;
  if (rank(now) >= rank('weak') && rank(before) < rank('weak')) {
    loseStrength(ctx, 1, 'hunger');
  } else if (
    rank(now) < rank('weak') &&
    rank(before) >= rank('weak') &&
    hero.strength < hero.strengthMax
  ) {
    hero.strength += 1;
  }
  emit(ctx, { type: 'hunger', state: now });
  if (hero.hp < 1) killHero(ctx, 'hunger');
}
