import type { Ctx } from './context';
import { emit } from './context';
import type { OilState } from './types';

/** Lantern oil is Deepwick's own rule; the original has no light source. */
export const OIL_FULL = 1000;
export const OIL_PER_LIGHT_SCROLL = 200;

/** Tiles the hero sees by the lantern; the squares next to the hero are always seen. */
export function lanternRadius(oil: number): number {
  if (oil > 400) return 5;
  if (oil > 200) return 4;
  if (oil > 80) return 3;
  if (oil > 0) return 2;
  return 1;
}

/** 'low' under 200 turns, 'flickering' under 80, 'out' at nothing. */
export function oilState(oil: number): OilState {
  if (oil > 200) return 'full';
  if (oil > 80) return 'low';
  if (oil > 0) return 'flickering';
  return 'out';
}

/** Changes the oil and tells the interface when the lantern crosses a threshold. */
export function changeOil(ctx: Ctx, delta: number): void {
  const { hero } = ctx.state;
  const before = oilState(hero.oil);
  hero.oil = Math.max(0, Math.min(OIL_FULL, hero.oil + delta));
  const after = oilState(hero.oil);
  if (after !== before) emit(ctx, { type: 'oil', state: after });
}

/** One turn of burning. */
export function burnOil(ctx: Ctx): void {
  if (ctx.state.hero.oil > 0) changeOil(ctx, -1);
}
