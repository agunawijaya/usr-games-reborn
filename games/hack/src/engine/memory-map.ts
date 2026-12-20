import type { Ctx } from './context';
import { currentFloor } from './context';
import { visibleTiles } from './fov';

/** Adds what the hero sees now to the remembered map. */
export function refreshMemory(ctx: Ctx): void {
  const floor = currentFloor(ctx);
  const known = new Set(floor.remembered);
  for (const cell of visibleTiles(ctx.state)) {
    if (!known.has(cell)) floor.remembered.push(cell);
  }
}
