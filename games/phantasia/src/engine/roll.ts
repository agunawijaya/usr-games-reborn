import type { Rng } from '@usr-games/kit';

/**
 * The original's two random helpers on the kit's seeded generator, so every port reads like the
 * rule it came from: `drandom()` is a float in [0, 1), and `ROLL(base, interval)` is
 * `floor(base + interval · drandom())` (`macros.h`).
 */
export function drandom(rng: Rng): number {
  return rng.next();
}

export function roll(rng: Rng, base: number, interval: number): number {
  return Math.floor(base + interval * rng.next());
}

/** The chance that `a · U₁ > b · U₂` for two independent uniform draws: the original's contests. */
export function contestChance(a: number, b: number): number {
  if (a <= 0) return 0;
  if (b <= 0) return 1;
  return a >= b ? 1 - b / (2 * a) : a / (2 * b);
}
