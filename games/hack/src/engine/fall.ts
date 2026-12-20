import type { Ctx } from './context';
import { goToFloor } from './stairs';

/**
 * Falling through a hole (`goto_level` with `at_stairs` false, hack.do.c:194): the hero lands on
 * a random square of the next floor and pets beside them come along.
 */
export function fallToNextFloor(ctx: Ctx): void {
  goToFloor(ctx, ctx.state.depth + 1, 'scatter');
}
