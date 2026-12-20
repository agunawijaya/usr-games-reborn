import { createRng, restoreRng, type Rng } from '@usr-games/kit';

/**
 * The original's dice (`rnd.c`), on the kit's seeded generator, so ported formulas read the same
 * as the C they came from and a seed replays exactly.
 */
export interface Dice {
  /** 0 to n − 1 (the original's `rn2`). */
  rn2(n: number): number;
  /** 1 to n (`rnd`). */
  rnd(n: number): number;
  /** x to x + y − 1 (`rn1(x, y)` is `rn2(x) + y`). */
  rn1(x: number, y: number): number;
  /** The sum of n rolls of a d-sided die (`d(n, x)`). */
  d(n: number, sides: number): number;
  /** A fair pick from a list. */
  pick<T>(list: readonly T[]): T;
  /** The raw stream, for saving. */
  state(): [number, number, number, number];
  rng: Rng;
}

export function dice(rng: Rng): Dice {
  const rn2 = (n: number) => (n <= 0 ? 0 : Math.floor(rng.next() * n));
  return {
    rn2,
    rnd: (n) => (n <= 0 ? 1 : rn2(n) + 1),
    rn1: (x, y) => rn2(x) + y,
    d: (n, sides) => {
      let total = 0;
      for (let i = 0; i < n; i += 1) total += rn2(sides) + 1;
      return total;
    },
    pick: (list) => list[rn2(list.length)]!,
    state: () => rng.state() as [number, number, number, number],
    rng,
  };
}

export function diceFromSeed(seed: string): Dice {
  return dice(createRng(seed));
}

export function diceFromState(state: [number, number, number, number]): Dice {
  return dice(restoreRng(state));
}
