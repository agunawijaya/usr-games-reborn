import { START_HOUR } from '../clock';
import { createRng } from '@usr-games/kit';
import type { HallRecord } from '../hall';
import { roll } from '../roll';
import { createRealmRivals } from './roster';
import type { RealmState } from './types';

/**
 * How far from the centre the Grail may lie on each axis. The original's ROLL(-1e6, 2e6) is
 * 1e6; this is the lever the long simulation may lower if the Lightbearer stays out of reach.
 */
export const GRAIL_REACH = 1e6;

/** Where the Grail lies after `touches` touches: ROLL(-reach, 2 × reach) on each axis. */
export function grailPlace(seed: string, touches: number): { x: number; y: number } {
  const rng = createRng(`${seed}:grail:${touches}`);
  return { x: roll(rng, -GRAIL_REACH, 2 * GRAIL_REACH), y: roll(rng, -GRAIL_REACH, 2 * GRAIL_REACH) };
}

/** The title and power fields of a realm with an empty throne, no pot, no traps and the first Grail. */
export function untitledRealmFields(
  seed: string,
): Pick<
  RealmState,
  | 'throne'
  | 'throneHistory'
  | 'taxPot'
  | 'taxLedger'
  | 'voids'
  | 'decrees'
  | 'grail'
  | 'grailTouches'
  | 'lastReading'
  | 'lastCrown'
  | 'lightbearer'
  | 'banished'
> {
  return {
    throne: { ruler: null, since: 1, word: 'King' },
    throneHistory: [],
    taxPot: 0,
    taxLedger: {},
    voids: [],
    decrees: [],
    grail: grailPlace(seed, 0),
    grailTouches: 0,
    lastReading: null,
    lastCrown: null,
    lightbearer: null,
    banished: [],
  };
}

/** A new realm at the dawn of day 1: its rivals made from the seed, nothing yet in the log. */
export function createRealm(
  seed: string,
  rivalCount?: number,
  past: readonly HallRecord[] = [],
): RealmState {
  return {
    seed,
    day: 1,
    hour: START_HOUR,
    rivals: createRealmRivals(seed, rivalCount, past),
    log: [],
    known: {},
    ...untitledRealmFields(seed),
  };
}
