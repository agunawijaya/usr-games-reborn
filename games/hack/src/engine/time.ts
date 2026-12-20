import type { Ctx } from './context';
import { currentFloor, emit, heroIsAlive } from './context';
import { extrasOf } from './extras';
import { killHero } from './hero';
import { digest } from './hunger';
import { hasProperty } from './properties';
import { searchAround } from './search';
import { teleportHero } from './teleport';
import { wakeWizardForAmulet } from './wizard';
import { moveMonsters } from './monsters';
import { starvePets } from './pet';
import { burnOil } from './oil';
import { placesTick } from './places/tick';
import { spawnRandomMonster } from './spawn';
import { spawnOneInForFloor, tuningFor } from './tuning';
import { isRemains } from './tables';
import { removeFromHero } from './inventory';

/** Remains rot away this many turns after they were made (`seeobjs`, hack.pri.c:634). */
const REMAINS_LIFETIME = 250;

/**
 * One tick of the world after the hero has used time: the main loop of hack.main.c:372. The
 * monsters move (most turns), the clocks run, health regenerates and the hero grows hungrier.
 */
export function endTurn(ctx: Ctx): void {
  const { hero } = ctx.state;
  const { dice } = ctx;

  const hasted = hero.hasted > 0;
  const anyFast = hero.fast || hasted;
  const monstersAct = ctx.state.turn % 2 === 0 || (!hasted && (!anyFast || dice.rn2(3) !== 0));
  starvePets(ctx);
  if (monstersAct) {
    moveMonsters(ctx);
    const spawnOneIn = spawnOneInForFloor(ctx.state.mode, ctx.state.depth);
    if (heroIsAlive(ctx) && dice.rn2(spawnOneIn) === 0) spawnRandomMonster(ctx);
  }
  if (!heroIsAlive(ctx)) return;

  runTimeouts(ctx);
  ctx.state.turn += 1;
  if (!heroIsAlive(ctx)) return;

  regenerate(ctx);
  ringsAndAmulet(ctx);
  digest(ctx);
  burnOil(ctx);
  rotRemains(ctx);
  placesTick(ctx);
}

/**
 * The rest of the main loop (hack.main.c:411): a ring of teleportation throws the hero about
 * one turn in 85, a ring of searching looks around every turn (not while helpless), and a
 * sleeping Wizard of Yendor may stir when the Amulet is carried.
 */
function ringsAndAmulet(ctx: Ctx): void {
  if (hasProperty(ctx.state, 'teleportation') && ctx.dice.rn2(85) === 0) teleportHero(ctx);
  if (hasProperty(ctx.state, 'searching') && !ctx.helpless) searchAround(ctx, false);
  if (heroIsAlive(ctx)) wakeWizardForAmulet(ctx);
}

/** The original's `timeout` (hack.timeout.c): every timed condition counts down by one. */
function runTimeouts(ctx: Ctx): void {
  const { hero } = ctx.state;
  const extras = extrasOf(ctx.state);
  if (extras.stoned > 0) {
    extras.stoned -= 1;
    if (extras.stoned === 0) killHero(ctx, 'cockatrice');
  }
  if (extras.sick > 0) {
    extras.sick -= 1;
    if (extras.sick === 0) killHero(ctx, 'poison');
  }
  if (hero.hasted > 0) hero.hasted -= 1;
  if (hero.confused > 0) hero.confused -= 1;
  if (hero.blinded > 0) hero.blinded -= 1;
  if (hero.sensing > 0) hero.sensing -= 1;
  if (extras.levitating > 0) extras.levitating -= 1;
  if (extras.invisible > 0) extras.invisible -= 1;
}

/**
 * Hit-point regeneration (hack.main.c:395): below level 10 one point every `22 - 2 * level`
 * turns; from level 10 a die's worth every third turn.
 */
function regenerate(ctx: Ctx): void {
  const { hero } = ctx.state;
  const { turn } = ctx.state;
  if (hero.hp >= hero.hpMax) return;
  const before = hero.hp;
  const regenerating = hasProperty(ctx.state, 'regeneration');
  if (hero.level > 9) {
    if (regenerating || turn % 3 === 0) {
      hero.hp = Math.min(hero.hpMax, hero.hp + ctx.dice.rnd(hero.level - 9));
    }
  } else {
    const divisor = tuningFor(ctx.state.mode).regenIntervalDivisor;
    const interval = Math.max(4, Math.floor((22 - hero.level * 2) / divisor));
    if (regenerating || turn % interval === 0) {
      hero.hp += 1;
    }
  }
  if (hero.hp !== before) {
    hero.lastHeal = turn;
    emit(ctx, { type: 'regenerated', hp: hero.hp });
  }
}

function rotRemains(ctx: Ctx): void {
  const { turn } = ctx.state;
  const floor = currentFloor(ctx);
  const rotten = (type: string, made: number) => isRemains(type) && made + REMAINS_LIFETIME < turn;
  if (floor.items.some((e) => rotten(e.item.type, e.item.enchantment))) {
    floor.items = floor.items.filter((e) => !rotten(e.item.type, e.item.enchantment));
  }
  for (const item of ctx.state.hero.inventory.filter((i) => rotten(i.type, i.enchantment))) {
    removeFromHero(ctx, item.id);
  }
}

/** The hero's action took time: the world answers, then any enforced waiting is played out. */
export function finishAction(ctx: Ctx): void {
  endTurn(ctx);
  while (ctx.pendingFreeze > 0 && heroIsAlive(ctx)) {
    ctx.pendingFreeze -= 1;
    ctx.helpless = true;
    endTurn(ctx);
  }
  ctx.helpless = false;
  ctx.fainted = false;
  ctx.pendingFreeze = 0;
}
