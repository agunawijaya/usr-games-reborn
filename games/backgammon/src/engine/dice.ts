import type { Rng } from '@usr-games/kit';
import type { Dice } from './moves';

/** The 21 different rolls, each with how many of the 36 ways to throw two dice give it. */
export interface WeightedRoll {
  readonly dice: Dice;
  readonly ways: 1 | 2;
}

export const ALL_ROLLS: readonly WeightedRoll[] = (() => {
  const rolls: WeightedRoll[] = [];
  for (let a = 1; a <= 6; a++) {
    for (let b = a; b <= 6; b++) rolls.push({ dice: [b, a], ways: a === b ? 1 : 2 });
  }
  return rolls;
})();

export function rollDice(rng: Rng): Dice {
  return [rng.int(1, 6), rng.int(1, 6)];
}

/**
 * The opening roll: each side throws one die and the higher one starts, playing both numbers.
 * Ties are thrown again. Returns the starter and the two dice (starter's die first).
 */
export function openingRoll(rng: Rng): { starter: 0 | 1; dice: Dice; throws: number } {
  let throws = 0;
  for (;;) {
    throws++;
    const mine = rng.int(1, 6);
    const theirs = rng.int(1, 6);
    if (mine === theirs) continue;
    return mine > theirs
      ? { starter: 0, dice: [mine, theirs], throws }
      : { starter: 1, dice: [theirs, mine], throws };
  }
}
