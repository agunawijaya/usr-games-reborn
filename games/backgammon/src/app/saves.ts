import type { GameContext, SaveSlot } from '@usr-games/kit';
import { type Level, LEVELS } from '../engine/ai/minds';
import type { DailyVerdict } from '../engine/daily';
import { MATCH_LENGTHS, type MatchLength } from '../engine/match';
import type { SavedTable } from '../play/table-run';

/**
 * What Homeward keeps between visits, in the Hall's versioned save slots: the player's
 * choices, lifetime records, the Daily Position's days, the lessons done, and a match paused
 * between turns. Everything read back is checked, and a bad slot falls back to its defaults.
 */

export interface Prefs {
  readonly opponent: Level;
  readonly length: MatchLength;
  readonly cube: boolean;
  readonly coach: boolean;
  /** Ranked matches keep the coach quiet. */
  readonly ranked: boolean;
}

export interface Records {
  readonly gamesWon: number;
  readonly gamesPlayed: number;
  readonly matchesWon: number;
  readonly gammons: number;
  readonly lessonsDone: readonly string[];
  readonly dailySolved: number;
  readonly bestWinBy: Readonly<Record<Level, number>>;
}

export type DailyHistory = Readonly<Record<string, DailyVerdict>>;

export interface Saves {
  readonly prefs: SaveSlot<Prefs>;
  readonly records: SaveSlot<Records>;
  readonly daily: SaveSlot<DailyHistory>;
  readonly table: SaveSlot<SavedTable | null>;
}

const DEFAULT_PREFS: Prefs = {
  opponent: 'strategist',
  length: 3,
  cube: true,
  coach: true,
  ranked: false,
};

const EMPTY_RECORDS: Records = {
  gamesWon: 0,
  gamesPlayed: 0,
  matchesWon: 0,
  gammons: 0,
  lessonsDone: [],
  dailySolved: 0,
  bestWinBy: { gamekeeper: 0, strategist: 0, champion: 0 },
};

export function openSaves(context: GameContext): Saves {
  return {
    prefs: context.save({ key: 'prefs', version: 1, defaults: () => DEFAULT_PREFS }),
    records: context.save({ key: 'records', version: 1, defaults: () => EMPTY_RECORDS }),
    daily: context.save({ key: 'daily', version: 1, defaults: (): DailyHistory => ({}) }),
    table: context.save<SavedTable | null>({ key: 'table', version: 1, defaults: () => null }),
  };
}

/** Prefs as saved, with anything unknown replaced by the default. */
export function cleanPrefs(value: Partial<Prefs> | null | undefined): Prefs {
  const v = value ?? {};
  return {
    opponent: LEVELS.includes(v.opponent as Level) ? (v.opponent as Level) : DEFAULT_PREFS.opponent,
    length: MATCH_LENGTHS.includes(v.length as MatchLength)
      ? (v.length as MatchLength)
      : DEFAULT_PREFS.length,
    cube: typeof v.cube === 'boolean' ? v.cube : DEFAULT_PREFS.cube,
    coach: typeof v.coach === 'boolean' ? v.coach : DEFAULT_PREFS.coach,
    ranked: typeof v.ranked === 'boolean' ? v.ranked : DEFAULT_PREFS.ranked,
  };
}

export function cleanRecords(value: Partial<Records> | null | undefined): Records {
  const v = value ?? {};
  const count = (n: unknown) =>
    typeof n === 'number' && Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
  const best = (v.bestWinBy ?? {}) as Partial<Record<Level, number>>;
  return {
    gamesWon: count(v.gamesWon),
    gamesPlayed: count(v.gamesPlayed),
    matchesWon: count(v.matchesWon),
    gammons: count(v.gammons),
    lessonsDone: Array.isArray(v.lessonsDone)
      ? v.lessonsDone.filter((id) => typeof id === 'string')
      : [],
    dailySolved: count(v.dailySolved),
    bestWinBy: {
      gamekeeper: count(best.gamekeeper),
      strategist: count(best.strategist),
      champion: count(best.champion),
    },
  };
}

/** A saved match is used only if it still has the shape this version writes. */
export function cleanTable(value: SavedTable | null | undefined): SavedTable | null {
  if (!value || typeof value !== 'object') return null;
  const ok =
    Array.isArray(value.seats) &&
    value.seats.length === 2 &&
    Array.isArray(value.rng) &&
    value.rng.length === 4 &&
    value.match &&
    Array.isArray(value.match.score) &&
    value.game &&
    Array.isArray(value.game.position?.sides);
  return ok ? value : null;
}
