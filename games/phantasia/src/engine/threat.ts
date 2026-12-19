import { createRng } from '@usr-games/kit';
import { playCard, startFight } from './combat';
import { BAND_THRESHOLDS } from './mercy';
import type { Adventurer, SagaState } from './types';
import { sceneOfState } from './scenes';

export type ThreatBand = 'easy' | 'even' | 'hard' | 'deadly';

export interface Threat {
  band: ThreatBand;
  /** Share of the simulated fights the hero won or walked away from standing, 0 to 1. */
  winChance: number;
}

/** Enough fights for a band to be steady, few enough that an uncached estimate stays near a millisecond. */
const SAMPLE_FIGHTS = 96;
/** A fight that drags past this many cards is counted as not won; real fights end far sooner. */
const MAX_CARDS = 60;
const CACHE_LIMIT = 4096;

const cache = new Map<string, Threat>();

export function bandOf(winChance: number): ThreatBand {
  if (winChance >= BAND_THRESHOLDS.easy) return 'easy';
  if (winChance >= BAND_THRESHOLDS.even) return 'even';
  if (winChance >= BAND_THRESHOLDS.hard) return 'hard';
  return 'deadly';
}

/** Only what a Strike-only fight reads from the hero, rounded so near-equal heroes share an answer. */
function cacheKey(hero: Adventurer, monster: number, circle: number): string {
  const ringBonus = hero.ring.inUse ? 1 : 0;
  return [
    monster,
    circle,
    Math.round(hero.might),
    Math.round(hero.energy),
    Math.round(hero.shield),
    Math.round(hero.speed),
    hero.blessing ? 1 : 0,
    ringBonus,
  ].join(':');
}

/** The hero as the estimate sees them: the rounded numbers of the cache key, so a key has one answer. */
function standIn(hero: Adventurer): Adventurer {
  return {
    ...hero,
    ring: { ...hero.ring },
    might: Math.round(hero.might),
    energy: Math.round(hero.energy),
    shield: Math.round(hero.shield),
    speed: Math.round(hero.speed),
  };
}

function strikeOnlyFight(hero: Adventurer, monster: number, circle: number, seed: string): boolean {
  const stand = standIn(hero);
  const { fight } = startFight(stand, monster, circle, createRng(seed));
  for (let cards = 0; cards < MAX_CARDS && !fight.ended; cards++) {
    playCard(fight, stand, 'strike');
  }
  return fight.ended === 'won' || fight.ended === 'foe-left';
}

/**
 * How dangerous a creature is to this hero right now, found by playing the real rules: a fixed
 * set of fights through `startFight` and `playCard` with only Strike. The seed comes from the
 * creature, the circle and the hero's rounded numbers, so the same question always has the same
 * answer and can be cached. Slip away is left out on purpose: the band says how a straight fight
 * goes, and the escape is a separate choice the player can always weigh.
 */
export function threatOf(hero: Adventurer, monster: number, circle: number): Threat {
  const key = cacheKey(hero, monster, circle);
  const known = cache.get(key);
  if (known) return known;

  let won = 0;
  for (let n = 0; n < SAMPLE_FIGHTS; n++) {
    if (strikeOnlyFight(hero, monster, circle, `threat:${key}:${n}`)) won++;
  }
  const winChance = won / SAMPLE_FIGHTS;
  const threat: Threat = { band: bandOf(winChance), winChance };

  if (cache.size >= CACHE_LIMIT) cache.delete(cache.keys().next().value as string);
  cache.set(key, threat);
  return threat;
}

/** The threat of a creature standing in the scene the hero is in, or null when it is not there. */
export function creatureThreat(state: Readonly<SagaState>, creatureId: string): Threat | null {
  const scene = sceneOfState(state);
  const creature = scene.creatures.find((candidate) => candidate.id === creatureId);
  return creature ? threatOf(state.hero, creature.monster, scene.circle) : null;
}
