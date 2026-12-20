import type { Ctx } from '../context';
import { currentFloor } from '../context';
import { killHero } from '../hero';
import { isLevitating } from '../properties';
import { tileAt } from '../world';
import { vaultTick } from './vault';

/** What a turn does to the hero because of where he is: the vault guard's clock, and water. */
export function placesTick(ctx: Ctx): void {
  const { hero } = ctx.state;
  if (tileAt(currentFloor(ctx), hero.x, hero.y) === 'pool' && !isLevitating(ctx.state)) {
    // `float_down` over a pool ends in `drown` (hack.trap.c:532); without a teleport spell that is the end.
    killHero(ctx, 'trap:water');
    return;
  }
  vaultTick(ctx);
}
