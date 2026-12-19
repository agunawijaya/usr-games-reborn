import { HOURS_PER_CELL } from './pace';
import type { Clock } from './types';

/** Day 1 begins at dawn. */
export const START_HOUR = 6;

const HOURS_PER_DAY = 24;

export type PartOfDay = 'dawn' | 'morning' | 'afternoon' | 'evening' | 'night';

export function advanceClock(clock: Clock, hours: number): Clock {
  const total = clock.hour + hours;
  const wholeDays = Math.floor(total / HOURS_PER_DAY);
  return { day: clock.day + wholeDays, hour: total - wholeDays * HOURS_PER_DAY };
}

/** Higher levels cover ground faster, as the original's move distance grows with level. */
export function hoursPerCell(level: number): number {
  return HOURS_PER_CELL / (1 + level / 8);
}

export function partOfDay(hour: number): PartOfDay {
  if (hour >= 5 && hour < 8) return 'dawn';
  if (hour >= 8 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 18) return 'afternoon';
  if (hour >= 18 && hour < 21) return 'evening';
  return 'night';
}
