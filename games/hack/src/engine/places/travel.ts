import type { Ctx } from '../context';
import { currentFloor } from '../context';
import { extrasOf } from '../extras';
import { randomFreeSquare } from '../world';
import { settleShopOnFloorChange } from './shops';

/** `inshop` as `goto_level` calls it (hack.do.c:232): leaving the floor counts as leaving the shop. */
export function leaveShopByFloorChange(ctx: Ctx): void {
  extrasOf(ctx.state).places.trapped = null;
  settleShopOnFloorChange(ctx);
}

/** `losedogs` (hack.dog.c:111): monsters that fell down a trap door turn up at random squares. */
export function restoreFallenMonsters(ctx: Ctx): void {
  const places = extrasOf(ctx.state).places;
  const floor = currentFloor(ctx);
  while (places.fallen.length > 0) {
    const monster = places.fallen.shift()!;
    const spot = randomFreeSquare(ctx);
    if (!spot) continue;
    monster.x = spot.x;
    monster.y = spot.y;
    monster.trapped = false;
    floor.monsters.push(monster);
  }
}
