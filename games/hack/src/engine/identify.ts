import type { Ctx } from './context';
import { removeFromHero } from './inventory';
import { objectData } from './tables';
import type { GameState, Item } from './types';

const SHUFFLED = new Set(['potion', 'scroll', 'wand', 'ring']);

/** Whether the hero knows what an item type truly is. Everything without a shuffled look is known. */
export function isTypeKnown(state: GameState, type: string): boolean {
  if (state.discoveries[type]?.known) return true;
  const data = objectData(type);
  if (!data) return true;
  if (data.knownAtStart) return true;
  return !SHUFFLED.has(data.objectClass);
}

/** `makeknown`: returns true when this is news to the hero. */
export function learnType(ctx: Ctx, type: string): boolean {
  if (isTypeKnown(ctx.state, type)) return false;
  const existing = ctx.state.discoveries[type];
  ctx.state.discoveries[type] = { ...existing, known: true };
  return true;
}

/** `useup`: one piece of a stack is spent. */
export function useUp(ctx: Ctx, item: Item): void {
  if (item.quantity > 1) item.quantity -= 1;
  else removeFromHero(ctx, item.id);
}
