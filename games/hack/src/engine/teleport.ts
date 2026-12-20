import type { Ctx } from './context';
import { currentFloor, emit } from './context';
import { extrasOf } from './extras';
import { autoCollectGold, reportItemsHere } from './items';
import { hasProperty, isLevitating } from './properties';
import { HEIGHT, WIDTH } from './types';
import type { Point } from './types';
import { inBounds, isFreeSquare, passable } from './world';

/** `teleok` (hack.trap.c:405): any walkable square with nobody and no boulder on it. */
function canLandAt(ctx: Ctx, at: Point): boolean {
  return (
    inBounds(at.x, at.y) && passable(currentFloor(ctx), at.x, at.y) && isFreeSquare(ctx, at.x, at.y)
  );
}

/** `unstuck` for the hero: being moved by magic frees the hero from whatever held or ate it. */
export function freeHeroFromHolders(ctx: Ctx): void {
  const extras = extrasOf(ctx.state);
  extras.swallowedBy = null;
  extras.swallowedTurns = 0;
  extras.heldBy = null;
  extras.places.trapped = null;
}

/** `teleds` (hack.trap.c:393): the hero arrives, free of whatever held them. */
export function placeHero(ctx: Ctx, to: Point): void {
  const { hero } = ctx.state;
  const from = { x: hero.x, y: hero.y };
  freeHeroFromHolders(ctx);
  hero.x = to.x;
  hero.y = to.y;
  emit(ctx, { type: 'heroTeleported', from, to: { x: to.x, y: to.y } });
  if (!isLevitating(ctx.state)) autoCollectGold(ctx);
  reportItemsHere(ctx);
}

/**
 * `tele` (hack.trap.c:365). With teleport control the hero lands on the chosen square when it is
 * a legal one (the choice comes in as a free action); otherwise on a random legal square.
 */
export function teleportHero(ctx: Ctx): void {
  const extras = extrasOf(ctx.state);
  if (hasProperty(ctx.state, 'teleportControl') && extras.teleportChoice) {
    const choice = extras.teleportChoice;
    extras.teleportChoice = null;
    if (canLandAt(ctx, choice)) {
      placeHero(ctx, choice);
      return;
    }
  }
  for (let attempt = 0; attempt < 400; attempt += 1) {
    const spot = { x: ctx.dice.rnd(WIDTH - 1), y: ctx.dice.rn2(HEIGHT) };
    if (!canLandAt(ctx, spot)) continue;
    placeHero(ctx, spot);
    return;
  }
}
