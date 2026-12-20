import type { XpEvent } from '@usr-games/kit';
import { deepestFloor, scoreParts, scoreOf } from '../engine/score';
import type { GameEvent, GameState } from '../engine/types';
import { identifiedThisRun, type Journal } from './journal';

export type BadgeId =
  | 'first-steps'
  | 'deep-5'
  | 'deep-10'
  | 'the-twelfth'
  | 'abyss-40'
  | 'all-sorts'
  | 'best-friend'
  | 'the-amulet'
  | 'out-alive'
  | 'ghost-hunter'
  | 'lights-out'
  | 'daily-regular';

export interface BadgeInfo {
  id: BadgeId;
  name: string;
  description: string;
}

/** Plain, warm wording; nothing here nags and nothing is lost by missing one. */
export const BADGES: readonly BadgeInfo[] = [
  { id: 'first-steps', name: 'First steps', description: 'Walk down to the second floor.' },
  { id: 'deep-5', name: 'Five down', description: 'Reach the fifth floor.' },
  { id: 'deep-10', name: 'Ten down', description: 'Reach the tenth floor.' },
  { id: 'the-twelfth', name: 'The twelfth', description: 'Reach the last floor of an Expedition.' },
  {
    id: 'abyss-40',
    name: 'Bottom of the world',
    description: 'Reach the fortieth floor in Classic.',
  },
  {
    id: 'all-sorts',
    name: 'All sorts',
    description: 'Learn the true name of a potion, a scroll, a wand and a ring.',
  },
  { id: 'best-friend', name: 'Best friend', description: 'Bring your pet home safe.' },
  { id: 'the-amulet', name: 'The Amulet', description: 'Pick up the Amulet of Yendor.' },
  { id: 'out-alive', name: 'Out alive', description: 'Climb out into daylight with the Amulet.' },
  { id: 'ghost-hunter', name: 'Ghost hunter', description: 'Lay your own ghost to rest.' },
  {
    id: 'lights-out',
    name: 'Lights out',
    description: 'Leave a floor with your lantern burnt dry.',
  },
  {
    id: 'daily-regular',
    name: 'Daily regular',
    description: 'Finish three Daily Dungeons, in your own time.',
  },
];

export const DAILY_REGULAR_RUNS = 3;

const SHUFFLED_CLASSES = ['potion', 'scroll', 'wand', 'ring'] as const;

export interface BadgeCheck {
  before: GameState;
  after: GameState;
  /** What this action reported; empty when checking a run's final state alone. */
  events: readonly GameEvent[];
  /** The Journal with this run's discoveries already recorded and badges already held. */
  journal: Journal;
}

function reachedFloor(after: GameState, floor: number): boolean {
  return deepestFloor(after) >= floor;
}

function knowsEveryShuffledClass(journal: Journal): boolean {
  const known = new Set(
    Object.values(journal.discoveries)
      .filter((entry) => entry.identified)
      .map((entry) => entry.objectClass),
  );
  return SHUFFLED_CLASSES.every((objectClass) => known.has(objectClass));
}

function leftFloorWithoutLight({ before, events }: BadgeCheck): boolean {
  return before.hero.oil === 0 && events.some((e) => e.type === 'changedFloor');
}

function finishedDailyCount({ after, journal }: BadgeCheck): number {
  const past = journal.tombstones.filter((card) => card.mode === 'daily' && !card.relaxed).length;
  const thisOneEnded = after.mode === 'daily' && !after.relaxed && after.status !== 'playing';
  return past + (thisOneEnded ? 1 : 0);
}

const TESTS: Record<BadgeId, (check: BadgeCheck) => boolean> = {
  'first-steps': ({ after }) => reachedFloor(after, 2),
  'deep-5': ({ after }) => reachedFloor(after, 5),
  'deep-10': ({ after }) => reachedFloor(after, 10),
  'the-twelfth': ({ after }) => after.floorCount === 12 && reachedFloor(after, 12),
  'abyss-40': ({ after }) => after.floorCount === 40 && reachedFloor(after, 40),
  'all-sorts': ({ journal }) => knowsEveryShuffledClass(journal),
  'best-friend': ({ after }) => after.status === 'escaped' && scoreParts(after).pets > 0,
  'the-amulet': ({ after }) => after.carriesAmulet,
  'out-alive': ({ after }) => after.status === 'escaped' && scoreParts(after).doubled,
  'ghost-hunter': ({ journal }) => journal.ghosts.some((ghost) => ghost.beaten),
  'lights-out': leftFloorWithoutLight,
  'daily-regular': (check) => finishedDailyCount(check) >= DAILY_REGULAR_RUNS,
};

/**
 * Badges the check earns that the Journal does not already hold. Call it after the run's
 * discoveries are recorded and before its Tombstone, so a finished Daily is counted once.
 */
export function badgesEarned(check: BadgeCheck): BadgeId[] {
  return BADGES.filter(({ id }) => !(id in check.journal.badges) && TESTS[id](check)).map(
    ({ id }) => id,
  );
}

export function badgeInfo(id: string): BadgeInfo | undefined {
  return BADGES.find((badge) => badge.id === id);
}

const XP_PER_FLOOR = 4;
const XP_FLOOR_CAP = 48;
const SCORE_PER_XP = 400;
const XP_SCORE_CAP = 20;
const XP_PER_IDENTIFICATION = 2;
const XP_IDENTIFY_CAP = 16;
const XP_ESCAPE = 25;

/** A run's milestones for the Hall, kept modest on purpose; the Hall clamps them again. */
export function xpEvents(finalState: GameState): XpEvent[] {
  const floors = deepestFloor(finalState);
  const events: XpEvent[] = [
    { id: 'depth', xp: Math.min(XP_FLOOR_CAP, Math.max(0, floors - 1) * XP_PER_FLOOR) },
    { id: 'score', xp: Math.min(XP_SCORE_CAP, Math.floor(scoreOf(finalState) / SCORE_PER_XP)) },
    {
      id: 'identify',
      xp: Math.min(XP_IDENTIFY_CAP, identifiedThisRun(finalState) * XP_PER_IDENTIFICATION),
    },
  ];
  if (finalState.status === 'escaped') events.push({ id: 'escape', xp: XP_ESCAPE });
  return events.filter((event) => event.xp > 0);
}

/** Counters for the Hall's stats and cron jobs, such as "reach floor 8 in a Daily". */
export function runStats(finalState: GameState): Record<string, number> {
  return {
    floorsReached: deepestFloor(finalState),
    score: scoreOf(finalState),
    identified: identifiedThisRun(finalState),
    turns: finalState.turn,
    escaped: finalState.status === 'escaped' ? 1 : 0,
  };
}
