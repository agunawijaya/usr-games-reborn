import { definePackages, type XpEvent } from '@usr-games/kit';
import type { Level } from '../engine/ai/minds';
import type { GameSummary, TableMode, TableSummary } from '../play/table-run';

/**
 * Homeward's twelve packages, in the collection's usual mix (six core, four extra, two rare).
 * Descriptions invite, never demand. Each `packagesFor…` reads what just happened and returns
 * the ids earned; installing an id twice is a no-op in the Hall.
 */

export const PACKAGES = definePackages('backgammon', [
  {
    id: 'first-win',
    title: 'Home first',
    description: 'Win a game against any opponent.',
    tier: 'core',
  },
  {
    id: 'gammon',
    title: 'Gammon',
    description: 'Win before your rival bears a single checker off.',
    tier: 'core',
  },
  {
    id: 'backgammon',
    title: 'Backgammon!',
    description: 'Win a gammon with a rival checker still on the bar or in your home board.',
    tier: 'extra',
  },
  {
    id: 'graduate',
    title: 'Graduate',
    description: 'Finish all nine lessons in Learn.',
    tier: 'core',
  },
  {
    id: 'prime-builder',
    title: 'Wall builder',
    description: 'Hold six points in a row: a full prime.',
    tier: 'core',
  },
  {
    id: 'closeout',
    title: 'Closed shop',
    description: 'Make all six points of your home board with a rival checker on the bar.',
    tier: 'extra',
  },
  {
    id: 'bar-escape',
    title: 'Through the gap',
    description: 'Come in from the bar against a home board with five points made.',
    tier: 'core',
  },
  {
    id: 'comeback',
    title: 'Long way home',
    description: 'Win a game after trailing the race by 60 pips or more.',
    tier: 'rare',
  },
  {
    id: 'cube-master',
    title: 'Cube master',
    description: 'Win a doubled game in a match.',
    tier: 'extra',
  },
  {
    id: 'notation-native',
    title: 'Notation native',
    description: 'Win a game moving only by typed 1980 notation.',
    tier: 'extra',
  },
  {
    id: 'beat-champion',
    title: 'Champion’s match',
    description: 'Win a match against the Champion.',
    tier: 'rare',
  },
  {
    id: 'daily-regular',
    title: 'Café regular',
    description: 'Solve the Daily Position on seven different days.',
    tier: 'core',
  },
]);

/** Packages earned by one finished game. `level` is the opponent's, null at a two-player table. */
export function packagesForGame(
  summary: GameSummary,
  level: Level | null,
  inMatch: boolean,
): string[] {
  if (summary.you === null) return [];
  const ids: string[] = [];
  if (summary.primeOfSix) ids.push('prime-builder');
  if (summary.closeout) ids.push('closeout');
  if (summary.barEscape) ids.push('bar-escape');
  const won = summary.result.winner === summary.you;
  if (!won || level === null) return ids;
  ids.push('first-win');
  if (summary.result.kind === 'gammon' || summary.result.kind === 'backgammon') ids.push('gammon');
  if (summary.result.kind === 'backgammon') ids.push('backgammon');
  if (summary.comeback >= 60) ids.push('comeback');
  if (inMatch && summary.cubeValue >= 2) ids.push('cube-master');
  if (summary.typedOnly) ids.push('notation-native');
  return ids;
}

export function packagesForMatch(
  summary: TableSummary,
  level: Level | null,
  you: 0 | 1 | null,
): string[] {
  if (you === null || summary.quit) return [];
  return summary.winner === you && level === 'champion' ? ['beat-champion'] : [];
}

export function packagesForLessons(lessonsDone: number, total: number): string[] {
  return lessonsDone >= total ? ['graduate'] : [];
}

export function packagesForDaily(daysSolved: number): string[] {
  return daysSolved >= 7 ? ['daily-regular'] : [];
}

/** Milestones inside a sitting, for the Hall's XP; it clamps and caps them. */
export function xpEventsForTable(
  summary: TableSummary,
  you: 0 | 1 | null,
  ranked: boolean,
): XpEvent[] {
  if (you === null) return [];
  const events: XpEvent[] = [];
  for (const game of summary.games) {
    if (game.result.winner !== you) continue;
    if (game.result.kind === 'gammon') events.push({ id: 'gammon', xp: 6 });
    if (game.result.kind === 'backgammon') events.push({ id: 'backgammon', xp: 10 });
  }
  if (summary.winner === you && summary.match.length > 1) events.push({ id: 'match-won', xp: 8 });
  if (ranked && summary.winner === you) events.push({ id: 'ranked-win', xp: 5 });
  return events;
}

/** The counters the Hall keeps and the weekly goals count from. */
export function statsForTable(
  summary: TableSummary,
  you: 0 | 1 | null,
  mode: TableMode,
): Record<string, number> {
  const side = you ?? 0;
  let gamesWon = 0;
  let checkersHome = 0;
  for (const game of summary.games) {
    if (game.result.winner === side) gamesWon++;
    checkersHome += game.checkersHome;
  }
  return {
    gamesWon: you === null ? 0 : gamesWon,
    gamesPlayed: summary.games.length,
    checkersHome,
    matchesWon: you !== null && summary.winner === you && mode === 'match' ? 1 : 0,
  };
}
