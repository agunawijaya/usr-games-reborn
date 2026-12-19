import type { Rng } from '@usr-games/kit';
import { isDropped } from '../data/monster-names';
import { WANDERING_CHANCE } from './pace';
import { roll } from './roll';

/** One draw of the original's `pickmonster`, before dropped entries are filtered out. */
function drawMonster(circle: number, marsh: boolean, rng: Rng): number {
  if (marsh) return roll(rng, 0, 15);
  if (circle > 24) return roll(rng, 14, 86);
  if (circle > 15) return roll(rng, 0, 50) + roll(rng, 14, 37);
  if (circle > 8) return roll(rng, 0, 50) + roll(rng, 14, 26);
  if (circle > 3) return roll(rng, 14, 50);
  return roll(rng, 14, 25);
}

/** Which creature turns up in a circle. The two dropped insults are never returned: we draw again. */
export function pickMonster(circle: number, marsh: boolean, rng: Rng): number {
  let monster = drawMonster(circle, marsh, rng);
  while (isDropped(monster)) monster = drawMonster(circle, marsh, rng);
  return monster;
}

/** The chance something wandering finds you over `cells` cell-widths, each crossing counting once. */
export function wanderingChance(cells: number): number {
  return 1 - Math.pow(1 - WANDERING_CHANCE, cells);
}
