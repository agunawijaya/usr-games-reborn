import { type DateKey, daysBetween, isDateKey, type SaveSlot } from '@usr-games/kit';
import type { DiceGameState, TurnRecord, TurnResult } from '../engine/dice/game';
import { CHARACTERS, type Character } from '../engine/dice/players';
import { TARGETS, type Target, VARIANTS, type Variant } from '../engine/dice/rules';
import { DIALECTS, type Dialect } from '../engine/latin/pigout';
import { type Album, albumFrom, emptyAlbum } from '../modes/album';

/**
 * What Oinkway keeps on this device, each in its own versioned slot of the kit's storage:
 * preferences, lifetime records, the album, the Daily Gossip and Daily Dice days, and the dice
 * game in progress. Every reader repairs what it loads, so an old or damaged save never stops
 * the game.
 */

export type GameChoice = 'latin' | 'dice';
export type DrillPaceChoice = 'calm' | 'rush';
export type GossipPace = 'gentle' | 'lively';

export interface Prefs {
  game: GameChoice;
  dialect: Dialect;
  drillPace: DrillPaceChoice;
  gossipPace: GossipPace;
  variant: Variant;
  target: Target;
  /** One to three distinct farm players. */
  opponents: Character[];
  /** One other person at the same keyboard (Truffle's seat); you, them and the animals fill at most four seats. */
  extraHumans: number;
  coach: boolean;
}

export const DEFAULT_PREFS: Prefs = {
  game: 'latin',
  dialect: 'berkeley',
  drillPace: 'calm',
  gossipPace: 'lively',
  variant: 'standard',
  target: 100,
  opponents: ['cow'],
  extraHumans: 0,
  coach: true,
};

const MAX_OPPONENTS = 3;
const MAX_EXTRA_HUMANS = 1;
const MAX_SEATS = 4;

const count = (value: unknown): number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0;

function oneOf<T>(options: readonly T[], value: unknown, fallback: T): T {
  return options.includes(value as T) ? (value as T) : fallback;
}

function isCharacter(value: unknown): value is Character {
  return CHARACTERS.includes(value as Character);
}

function recordOf(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
}

export function prefsFrom(value: unknown): Prefs {
  const raw = recordOf(value);
  const opponents = Array.isArray(raw.opponents)
    ? [...new Set(raw.opponents.filter(isCharacter))].slice(0, MAX_OPPONENTS)
    : [];
  const chosen = opponents.length > 0 ? opponents : [...DEFAULT_PREFS.opponents];
  const humans = Math.min(count(raw.extraHumans), MAX_EXTRA_HUMANS, MAX_SEATS - 1 - chosen.length);
  return {
    game: oneOf<GameChoice>(['latin', 'dice'], raw.game, DEFAULT_PREFS.game),
    dialect: oneOf(DIALECTS, raw.dialect, DEFAULT_PREFS.dialect),
    drillPace: oneOf<DrillPaceChoice>(['calm', 'rush'], raw.drillPace, DEFAULT_PREFS.drillPace),
    gossipPace: oneOf<GossipPace>(['gentle', 'lively'], raw.gossipPace, DEFAULT_PREFS.gossipPace),
    variant: oneOf(VARIANTS, raw.variant, DEFAULT_PREFS.variant),
    target: oneOf(TARGETS, raw.target, DEFAULT_PREFS.target),
    opponents: chosen,
    extraHumans: Math.max(0, humans),
    coach: typeof raw.coach === 'boolean' ? raw.coach : DEFAULT_PREFS.coach,
  };
}

/** Lifetime counters behind the packages and the menu's lines. */
export interface Records {
  decoded: number;
  encoded: number;
  quDecoded: number;
  yDecoded: number;
  /** Rounds finished in each dialect (Decode, Encode and Eavesdrop). */
  dialectsFinished: Record<Dialect, number>;
  /** Most prompts right in one Rush, per drill. */
  bestRush: { decode: number; encode: number };
  eavesdropGames: number;
  perfectEavesdrops: number;
  secretsCaught: number;
  diceGames: number;
  diceWins: number;
  /** The most points banked in one turn. */
  bestTurn: number;
  /** Wins with the fox at the table. */
  foxWins: number;
  notesWritten: number;
  /** Different days the Daily Gossip has been heard and the Daily Dice played. */
  gossipDays: number;
  diceDays: number;
}

export const DEFAULT_RECORDS = (): Records => ({
  decoded: 0,
  encoded: 0,
  quDecoded: 0,
  yDecoded: 0,
  dialectsFinished: { berkeley: 0, yay: 0, hay: 0 },
  bestRush: { decode: 0, encode: 0 },
  eavesdropGames: 0,
  perfectEavesdrops: 0,
  secretsCaught: 0,
  diceGames: 0,
  diceWins: 0,
  bestTurn: 0,
  foxWins: 0,
  notesWritten: 0,
  gossipDays: 0,
  diceDays: 0,
});

export function recordsFrom(value: unknown): Records {
  const raw = recordOf(value);
  const finished = recordOf(raw.dialectsFinished);
  const rush = recordOf(raw.bestRush);
  return {
    decoded: count(raw.decoded),
    encoded: count(raw.encoded),
    quDecoded: count(raw.quDecoded),
    yDecoded: count(raw.yDecoded),
    dialectsFinished: {
      berkeley: count(finished.berkeley),
      yay: count(finished.yay),
      hay: count(finished.hay),
    },
    bestRush: { decode: count(rush.decode), encode: count(rush.encode) },
    eavesdropGames: count(raw.eavesdropGames),
    perfectEavesdrops: count(raw.perfectEavesdrops),
    secretsCaught: count(raw.secretsCaught),
    diceGames: count(raw.diceGames),
    diceWins: count(raw.diceWins),
    bestTurn: count(raw.bestTurn),
    foxWins: count(raw.foxWins),
    notesWritten: count(raw.notesWritten),
    gossipDays: count(raw.gossipDays),
    diceDays: count(raw.diceDays),
  };
}

/** The first Daily Gossip and Daily Dice of each day are the ones that count. */
export interface GossipDay {
  right: number;
  of: number;
  seconds: number;
}

export interface DiceDay {
  won: boolean;
  you: number;
  cow: number;
}

export interface DailyHistory {
  gossip: Record<DateKey, GossipDay>;
  dice: Record<DateKey, DiceDay>;
}

/** Days kept in the daily history, counted back from the newest. */
export const DAILY_DAYS_KEPT = 60;

function pruned<T>(days: Record<DateKey, T>, newest: DateKey | null): Record<DateKey, T> {
  const kept: Record<DateKey, T> = {};
  if (newest === null) return kept;
  for (const [key, day] of Object.entries(days)) {
    if (daysBetween(key, newest) < DAILY_DAYS_KEPT) kept[key] = day;
  }
  return kept;
}

export function dailyFrom(value: unknown): DailyHistory {
  const raw = recordOf(value);
  const gossip: Record<DateKey, GossipDay> = {};
  const dice: Record<DateKey, DiceDay> = {};
  for (const [key, entry] of Object.entries(recordOf(raw.gossip))) {
    const day = recordOf(entry);
    if (isDateKey(key) && typeof day.right === 'number' && typeof day.of === 'number') {
      gossip[key] = {
        right: count(day.right),
        of: Math.max(1, count(day.of)),
        seconds: count(day.seconds),
      };
    }
  }
  for (const [key, entry] of Object.entries(recordOf(raw.dice))) {
    const day = recordOf(entry);
    if (isDateKey(key) && typeof day.won === 'boolean') {
      dice[key] = { won: day.won, you: count(day.you), cow: count(day.cow) };
    }
  }
  const newest = [...Object.keys(gossip), ...Object.keys(dice)].sort().at(-1) ?? null;
  return { gossip: pruned(gossip, newest), dice: pruned(dice, newest) };
}

/** Drops days 60 or more before `today`; the app calls it when it records a day. */
export function pruneDaily(history: DailyHistory, today: DateKey): DailyHistory {
  return { gossip: pruned(history.gossip, today), dice: pruned(history.dice, today) };
}

export type SeatKind = 'you' | 'human' | 'animal';

export interface Seat {
  kind: SeatKind;
  name: string;
  character?: Character;
}

/** A dice game left part-way, to continue from the game menu. Plain JSON all the way down. */
export interface SavedGame {
  state: DiceGameState;
  seats: Seat[];
  seed: string;
  savedAt: string;
}

const MAX_NAME_LETTERS = 24;
const TURN_RESULTS: readonly TurnResult[] = ['held', 'busted', 'lostEverything', 'won'];

function isDie(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 6;
}

function isRoll(value: unknown): value is number[] {
  return Array.isArray(value) && value.length >= 1 && value.length <= 2 && value.every(isDie);
}

function isWholeNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

function turnFrom(value: unknown, players: number): TurnRecord | null {
  const raw = recordOf(value);
  if (
    !isWholeNumber(raw.player) ||
    raw.player >= players ||
    !Array.isArray(raw.rolls) ||
    !raw.rolls.every(isRoll) ||
    !TURN_RESULTS.includes(raw.result as TurnResult) ||
    !isWholeNumber(raw.banked)
  ) {
    return null;
  }
  return {
    player: raw.player,
    rolls: raw.rolls,
    result: raw.result as TurnResult,
    banked: raw.banked,
  };
}

function diceStateFrom(value: unknown): DiceGameState | null {
  const raw = recordOf(value);
  if (
    !VARIANTS.includes(raw.variant as Variant) ||
    !TARGETS.includes(raw.target as Target) ||
    !Array.isArray(raw.scores) ||
    raw.scores.length < 2 ||
    raw.scores.length > MAX_SEATS ||
    !raw.scores.every(isWholeNumber) ||
    !isWholeNumber(raw.currentPlayer) ||
    raw.currentPlayer >= raw.scores.length ||
    !isWholeNumber(raw.turnTotal) ||
    !Array.isArray(raw.turnRolls) ||
    !raw.turnRolls.every(isRoll) ||
    !Array.isArray(raw.turns) ||
    raw.winner !== null
  ) {
    return null;
  }
  const players = raw.scores.length;
  const turns = raw.turns.map((turn) => turnFrom(turn, players));
  if (turns.some((turn) => turn === null)) return null;
  return {
    variant: raw.variant as Variant,
    target: raw.target as Target,
    scores: raw.scores as number[],
    currentPlayer: raw.currentPlayer,
    turnTotal: raw.turnTotal,
    turnRolls: raw.turnRolls,
    turns: turns as TurnRecord[],
    winner: null,
  };
}

function seatFrom(value: unknown): Seat | null {
  const raw = recordOf(value);
  const name = typeof raw.name === 'string' ? raw.name.trim().slice(0, MAX_NAME_LETTERS) : '';
  if (raw.kind === 'animal') {
    return isCharacter(raw.character)
      ? { kind: 'animal', name: name || raw.character, character: raw.character }
      : null;
  }
  if (raw.kind === 'you') return { kind: 'you', name: name || 'You' };
  if (raw.kind === 'human') return { kind: 'human', name: name || 'Friend' };
  return null;
}

/** A game still on (a finished one is not worth resuming), or null for anything else. */
export function savedGameFrom(value: unknown): SavedGame | null {
  const raw = recordOf(value);
  const state = diceStateFrom(raw.state);
  if (!state || !Array.isArray(raw.seats) || typeof raw.seed !== 'string') return null;
  const seats = raw.seats.map(seatFrom);
  if (seats.length !== state.scores.length || seats.some((seat) => seat === null)) return null;
  return {
    state,
    seats: seats as Seat[],
    seed: raw.seed,
    savedAt: typeof raw.savedAt === 'string' ? raw.savedAt : '',
  };
}

export interface Saves {
  prefs: SaveSlot<Prefs>;
  records: SaveSlot<Records>;
  album: SaveSlot<Album>;
  daily: SaveSlot<DailyHistory>;
  game: SaveSlot<SavedGame | null>;
}

/** What `openSaves` needs of the Hall's game context (kit `GameContext.save`). */
export interface SaveOpener {
  save<T>(options: { key: string; version: number; defaults: () => T }): SaveSlot<T>;
}

/** A slot whose every read is repaired, so the rest of the game can trust what it loads. */
function repairing<T>(slot: SaveSlot<T>, repair: (value: unknown) => T): SaveSlot<T> {
  const load = () => repair(slot.load());
  return {
    load,
    save: (value) => slot.save(value),
    update(change) {
      const next = change(load());
      slot.save(next);
      return next;
    },
    clear: () => slot.clear(),
    storageKey: slot.storageKey,
  };
}

export function openSaves(context: SaveOpener): Saves {
  return {
    prefs: repairing(
      context.save({ key: 'prefs', version: 1, defaults: () => ({ ...DEFAULT_PREFS }) }),
      prefsFrom,
    ),
    records: repairing(
      context.save({ key: 'records', version: 1, defaults: DEFAULT_RECORDS }),
      recordsFrom,
    ),
    album: repairing(context.save({ key: 'album', version: 1, defaults: emptyAlbum }), albumFrom),
    daily: repairing(
      context.save<DailyHistory>({
        key: 'daily',
        version: 1,
        defaults: () => ({ gossip: {}, dice: {} }),
      }),
      dailyFrom,
    ),
    game: repairing(
      context.save<SavedGame | null>({ key: 'game', version: 1, defaults: () => null }),
      savedGameFrom,
    ),
  };
}
