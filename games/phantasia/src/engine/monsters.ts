import type { Rng } from '@usr-games/kit';

import { MONSTER_STATS } from '../data/monster-stats';
import { MONSTER_NAMES, creatureName, isDropped } from '../data/monster-names';
import { drandom, roll } from './roll';
import type { Adventurer, Foe } from './types';

const LAST_MONSTER = MONSTER_NAMES.length - 1;

/**
 * Draws a creature index in [base, base + interval) the way the original's `ROLL` does, and draws
 * again when it lands on one of the entries we dropped from the table.
 */
export function rollCreature(rng: Rng, base: number, interval: number): number {
  for (;;) {
    const index = roll(rng, base, interval);
    if (!isDropped(index)) return index;
  }
}

/**
 * Builds the foe for creature `monster` in `circle`, the original's `callmonster`.
 *
 * The shifting creature gets every stat scaled by a fresh `rng + 0.5` for any hero below the sage
 * title. The sage form of that creature, a foe built from the hero's own numbers, is not built
 * yet, so for now it too returns the randomised form.
 *
 * A hero whose speed has fallen to zero or below is brought back to 1 and the foe is handed the
 * difference, so the arbitration in a fight never divides the odds by nothing (the original does
 * the same).
 */
export function createFoe(monster: number, circle: number, hero: Adventurer, rng: Rng): Foe {
  const index = Math.min(Math.max(Math.trunc(monster), 0), LAST_MONSTER);
  const stats = MONSTER_STATS[index]!;

  let { strength, brains, speed, energy, experience, treasureType } = stats;
  let name = creatureName(index);

  if (stats.special === 'shifting') {
    strength *= drandom(rng) + 0.5;
    brains *= drandom(rng) + 0.5;
    speed *= drandom(rng) + 0.5;
    energy *= drandom(rng) + 0.5;
    experience *= drandom(rng) + 0.5;
    treasureType = roll(rng, 0, treasureType);
  } else if (stats.special === 'mimic') {
    name = creatureName(rollCreature(rng, 0, 100));
  }

  strength *= 1 + circle / 2;
  brains *= circle;
  speed += circle * 1e-9;
  energy *= circle;
  experience *= circle;

  if (hero.speed <= 0) {
    speed += -hero.speed;
    hero.speed = 1;
  }

  return {
    monster: index,
    name,
    special: stats.special,
    strength,
    brains,
    speed,
    maxSpeed: speed,
    energy,
    experience,
    flock: stats.flock,
    treasureType,
    originalStrength: strength,
    originalSpeed: speed,
    originalEnergy: energy,
    melee: 0,
    skirmish: 0,
  };
}
