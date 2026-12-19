import { createRng, type Rng } from '@usr-games/kit';
import { pickMonster } from './encounters';
import { GENTLE_LAST_CIRCLE, GENTLE_MIN_WIN, GENTLE_REDRAWS, GENTLE_UNTIL } from './mercy';
import { sceneContents, visitKey } from './scenes';
import { threatOf } from './threat';
import type { Adventurer, Cell, SagaState } from './types';
import { isMarsh } from './world';

/**
 * The gentle first day. While the hero is new, a creature that would probably beat them is drawn
 * again, so a first fight is never a coin-toss with the end of the tale. The draws are the
 * original's own `pickmonster`; only the keeping of them is kinder.
 */

export function isGentlePeriod(
  hero: Pick<Adventurer, 'level'>,
  day: number,
  circle: number,
): boolean {
  if (circle > GENTLE_LAST_CIRCLE) return false;
  return day <= GENTLE_UNTIL.lastDay || hero.level < GENTLE_UNTIL.level;
}

/**
 * Keeps `first` unless the hero would win less often than `GENTLE_MIN_WIN` against it, then takes
 * the first of up to `GENTLE_REDRAWS` further draws that clears that line; when none does, the
 * draw with the best chance of a win.
 */
export function gentlePick(
  hero: Adventurer,
  circle: number,
  first: number,
  drawAgain: () => number,
): number {
  let kept = { monster: first, winChance: threatOf(hero, first, circle).winChance };
  for (let draw = 0; draw < GENTLE_REDRAWS && kept.winChance < GENTLE_MIN_WIN; draw++) {
    const monster = drawAgain();
    const { winChance } = threatOf(hero, monster, circle);
    if (winChance > kept.winChance) kept = { monster, winChance };
  }
  return kept.monster;
}

/** A wandering creature for the hero's circle: the original's draw, kindly kept in the gentle period. */
export function pickWanderer(state: SagaState, circle: number, rng: Rng): number {
  const marsh = isMarsh(circle);
  const first = pickMonster(circle, marsh, rng);
  if (state.gentleStart === false || !isGentlePeriod(state.hero, state.clock.day, circle)) return first;
  return gentlePick(state.hero, circle, first, () => pickMonster(circle, marsh, rng));
}

/**
 * The creatures to record for a visit the hero is entering, or nothing when the original's draw
 * stands. Landmarks are never touched: only the creature slots are redrawn.
 */
export function gentleMarker(state: SagaState, cell: Cell, visit: number): number[] | null {
  if (state.gentleStart === false) return null;
  const scene = sceneContents(state.seed, cell, visit);
  if (!isGentlePeriod(state.hero, state.clock.day, scene.circle)) return null;
  const rng = createRng(`${state.seed}:gentle:${visitKey(cell, visit)}`);
  const marsh = isMarsh(scene.circle);
  const picks = scene.creatures.map((creature) =>
    gentlePick(state.hero, scene.circle, creature.monster, () =>
      pickMonster(scene.circle, marsh, rng),
    ),
  );
  const changed = picks.some((monster, slot) => monster !== scene.creatures[slot]!.monster);
  return changed ? picks : null;
}
