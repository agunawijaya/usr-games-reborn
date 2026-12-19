import type { XpEvent } from '@usr-games/kit';
import { classMessages, objects } from '../data/index.ts';
import type { Adventure } from '../engine/index.ts';
import { TREASURE_OBJECTS, glanceAt } from './milestones.ts';

export type PlayMode = 'storybook' | 'classic';

export interface HomeTreasure {
  readonly id: number;
  readonly name: string;
}

export interface Rank {
  /** One-based class number, as done.c counts them; one past the last means "off the scale". */
  readonly number: number;
  /** The line the original prints for the class, without its trailing newline. */
  readonly title: string;
  /** Points still needed for the next class, or null at the top. */
  readonly pointsToNext: number | null;
}

export interface ResultsSummary {
  readonly mode: PlayMode;
  readonly score: number;
  readonly maxScore: number;
  readonly rank: Rank;
  readonly treasuresHome: readonly HomeTreasure[];
  readonly treasureTotal: number;
  readonly deaths: number;
  readonly hintsUsed: number;
  readonly turns: number;
  readonly lampTurnsLeft: number;
  readonly packages: readonly string[];
  readonly xpEvents: readonly XpEvent[];
  /** What the Hall will credit for the events, after its own clamps (see xpEventsFor). */
  readonly xp: number;
}

/** done.c: the first class whose limit is not below the score; none left means off the scale. */
export function rankFor(score: number): Rank {
  const found = classMessages.find((entry) => entry.scoreLimit >= score);
  if (found === undefined) {
    return { number: classMessages.length + 1, title: 'Off the scale', pointsToNext: null };
  }
  const isLast = found.rank === classMessages.length;
  return {
    number: found.rank,
    title: found.text.trim(),
    pointsToNext: isLast ? null : found.scoreLimit + 1 - score,
  };
}

/** The treasure's inventory name from the data, without the "*" the file puts on fixtures. */
export function treasureName(object: number): string {
  return (objects[object]?.inventoryName ?? `Treasure ${object}`).replace(/^\*/, '');
}

/*
 * XP formula. The kit clamps each event to 25 and a session's events to 30, so the two events
 * share that 30:
 *   score events:    floor(score / 18), at most 20 (a perfect 350 earns 19; 18 points per XP)
 *   treasure events: one per treasure home, at most 10
 * A short, careful run is worth a handful of XP, a full hoard the whole 30.
 */
const SCORE_PER_XP = 18;
const SCORE_XP_CAP = 20;
const TREASURE_XP_CAP = 10;
const SESSION_EVENT_CAP = 30;

/** The small event for treasures brought home; the Hall adds it up with the rest at the end. */
export function treasureHomeXpEvent(treasuresHome: number): XpEvent {
  return { id: 'treasures-home', xp: Math.min(TREASURE_XP_CAP, Math.max(0, treasuresHome)) };
}

export function scoreXpEvent(score: number): XpEvent {
  return { id: 'score', xp: Math.min(SCORE_XP_CAP, Math.max(0, Math.floor(score / SCORE_PER_XP))) };
}

export function xpEventsFor(score: number, treasuresHome: number): XpEvent[] {
  return [scoreXpEvent(score), treasureHomeXpEvent(treasuresHome)].filter((event) => event.xp > 0);
}

export function buildResults(
  game: Adventure,
  mode: PlayMode,
  packagesEarned: readonly string[],
): ResultsSummary {
  const view = game.view();
  const home = glanceAt(game).treasuresHome.map((id) => ({ id, name: treasureName(id) }));
  const xpEvents = xpEventsFor(view.score, home.length);
  return {
    mode,
    score: view.score,
    maxScore: view.maxScore,
    rank: rankFor(view.score),
    treasuresHome: home,
    treasureTotal: TREASURE_OBJECTS.length,
    deaths: view.deaths,
    hintsUsed: game.hintsTaken,
    turns: game.turnCount,
    lampTurnsLeft: view.lampTurnsLeft,
    packages: [...packagesEarned],
    xpEvents,
    xp: Math.min(
      SESSION_EVENT_CAP,
      xpEvents.reduce((sum, event) => sum + event.xp, 0),
    ),
  };
}
