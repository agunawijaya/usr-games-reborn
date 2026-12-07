import { isDateKey, type GameContext, type SaveSlot } from '@usr-games/kit';
import type { AnswerMode, SavedClassic } from '../engine/classic';
import type { LearnCard, LearnStore } from '../engine/learn';

/**
 * What Either Way keeps on this device, one versioned slot per concern. Every reader repairs what
 * it loads, so an old or damaged save never stops the game.
 */

export type { AnswerMode };

export interface Prefs {
  answerMode: AnswerMode;
  classicLength: 10 | 20 | 30;
  lastSubject: string | null;
  /** Column indexes; -1 means "use the subject's own pair". */
  lastAsk: number;
  lastAnswer: number;
  partyMode: AnswerMode;
  /** Questions per player. */
  partyRounds: 3 | 5 | 8;
  partyNames: string[];
  partyPlayers: 2 | 3 | 4;
  /** Ray comments after every answer, or only on the big moments. */
  chatter: 'full' | 'quiet';
}

export interface Records {
  rights: number;
  reversedRights: number;
  forgiven: number;
  reveals: number;
  classicRounds: number;
  bestClassicPercent: number;
  learnAnswers: number;
  blitzRounds: number;
  bestBlitzScore: number;
  bestBlitzRights: number;
  parties: number;
  /** Right answers in Shakespeare where the answer column is "Next line". */
  bardLines: number;
  quipsHeard: string[];
}

export interface DailyDay {
  number: number;
  rights: number;
  reversedRights: number;
  seconds: number;
  cells: ('typed' | 'choice' | 'wrong')[];
}

/** Keyed by date key, `YYYY-MM-DD`. */
export type DailyHistory = Record<string, DailyDay>;

/** A Classic round left part-way; subject, ask and answer identify its direction. */
export interface SavedRound {
  subject: string;
  ask: number;
  answer: number;
  state: SavedClassic;
  savedAt: string;
}

const PLAYER_LIMIT = 4;
const NAME_LENGTH_LIMIT = 12;
const QUIPS_HEARD_LIMIT = 500;
const DAILY_QUESTIONS = 10;
const TOP_BOX = 5;

export const DEFAULT_PARTY_NAMES = ['Player 1', 'Player 2', 'Player 3', 'Player 4'];

export const DEFAULT_PREFS = (): Prefs => ({
  answerMode: 'typed',
  classicLength: 20,
  lastSubject: null,
  lastAsk: -1,
  lastAnswer: -1,
  partyMode: 'choice',
  partyRounds: 5,
  partyNames: [...DEFAULT_PARTY_NAMES],
  partyPlayers: 2,
  chatter: 'full',
});

export const DEFAULT_RECORDS = (): Records => ({
  rights: 0,
  reversedRights: 0,
  forgiven: 0,
  reveals: 0,
  classicRounds: 0,
  bestClassicPercent: 0,
  learnAnswers: 0,
  blitzRounds: 0,
  bestBlitzScore: 0,
  bestBlitzRights: 0,
  parties: 0,
  bardLines: 0,
  quipsHeard: [],
});

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const objectOf = (value: unknown): Record<string, unknown> => (isRecord(value) ? value : {});

const count = (value: unknown): number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0;

const oneOf = <T>(value: unknown, allowed: readonly T[], fallback: T): T =>
  allowed.includes(value as T) ? (value as T) : fallback;

/** Names are trimmed and 1 to 12 characters; a name that cannot be repaired takes its default. */
function namesFrom(value: unknown): string[] {
  const given = Array.isArray(value) ? value : [];
  return DEFAULT_PARTY_NAMES.slice(0, PLAYER_LIMIT).map((fallback, at) => {
    const name = typeof given[at] === 'string' ? given[at].trim().slice(0, NAME_LENGTH_LIMIT) : '';
    return name.trim() || fallback;
  });
}

export function prefsFrom(value: unknown): Prefs {
  const raw = objectOf(value);
  const defaults = DEFAULT_PREFS();
  const column = (entry: unknown): number =>
    typeof entry === 'number' && Number.isInteger(entry) && entry >= 0 ? entry : -1;
  return {
    answerMode: oneOf(raw.answerMode, ['typed', 'choice'], defaults.answerMode),
    classicLength: oneOf(raw.classicLength, [10, 20, 30], defaults.classicLength),
    lastSubject:
      typeof raw.lastSubject === 'string' && raw.lastSubject !== '' ? raw.lastSubject : null,
    lastAsk: column(raw.lastAsk),
    lastAnswer: column(raw.lastAnswer),
    partyMode: oneOf(raw.partyMode, ['typed', 'choice'], defaults.partyMode),
    partyRounds: oneOf(raw.partyRounds, [3, 5, 8], defaults.partyRounds),
    partyNames: namesFrom(raw.partyNames),
    partyPlayers: oneOf(raw.partyPlayers, [2, 3, 4], defaults.partyPlayers),
    chatter: oneOf(raw.chatter, ['full', 'quiet'], defaults.chatter),
  };
}

export function recordsFrom(value: unknown): Records {
  const raw = objectOf(value);
  const quips = Array.isArray(raw.quipsHeard)
    ? raw.quipsHeard.filter((id): id is string => typeof id === 'string' && id !== '')
    : [];
  return {
    rights: count(raw.rights),
    reversedRights: count(raw.reversedRights),
    forgiven: count(raw.forgiven),
    reveals: count(raw.reveals),
    classicRounds: count(raw.classicRounds),
    bestClassicPercent: Math.min(100, count(raw.bestClassicPercent)),
    learnAnswers: count(raw.learnAnswers),
    blitzRounds: count(raw.blitzRounds),
    bestBlitzScore: count(raw.bestBlitzScore),
    bestBlitzRights: count(raw.bestBlitzRights),
    parties: count(raw.parties),
    bardLines: count(raw.bardLines),
    quipsHeard: [...new Set(quips)].slice(0, QUIPS_HEARD_LIMIT),
  };
}

function cardFrom(value: unknown): LearnCard | null {
  if (!isRecord(value)) return null;
  const { box, due, seen, right } = value;
  const wholeCount = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0;
  if (!wholeCount(box) || box > TOP_BOX) return null;
  if (!isDateKey(due) || !wholeCount(seen) || !wholeCount(right) || right > seen) return null;
  return { box, due, seen, right };
}

/** Keeps every card that is valid and drops the rest, along with any direction left empty. */
export function learnFrom(value: unknown): LearnStore {
  const store: Record<string, Record<string, LearnCard>> = {};
  for (const [directionKey, cards] of Object.entries(objectOf(value))) {
    const kept: Record<string, LearnCard> = {};
    for (const [itemKey, raw] of Object.entries(objectOf(cards))) {
      const card = cardFrom(raw);
      if (card) kept[itemKey] = card;
    }
    if (Object.keys(kept).length > 0) store[directionKey] = kept;
  }
  return store;
}

const DAILY_CELLS = ['typed', 'choice', 'wrong'] as const;

function dayFrom(value: unknown): DailyDay | null {
  if (!isRecord(value)) return null;
  const cells = value.cells;
  if (!Array.isArray(cells) || cells.length !== DAILY_QUESTIONS) return null;
  if (!cells.every((cell) => DAILY_CELLS.includes(cell))) return null;
  if (typeof value.number !== 'number' || !Number.isInteger(value.number)) return null;
  return {
    number: value.number,
    rights: Math.min(DAILY_QUESTIONS, count(value.rights)),
    reversedRights: Math.min(DAILY_QUESTIONS, count(value.reversedRights)),
    seconds: count(value.seconds),
    cells: [...cells] as DailyDay['cells'],
  };
}

export function dailyFrom(value: unknown): DailyHistory {
  const history: DailyHistory = {};
  for (const [dateKey, raw] of Object.entries(objectOf(value))) {
    const day = dayFrom(raw);
    if (isDateKey(dateKey) && day) history[dateKey] = day;
  }
  return history;
}

/**
 * Shape check only. The app compares the round with the live direction and discards it if the
 * item count differs, because only it knows the bank as it is today.
 */
export function savedRoundFrom(value: unknown): SavedRound | null {
  if (!isRecord(value) || !isRecord(value.state)) return null;
  const { subject, ask, answer, state } = value;
  if (typeof subject !== 'string' || subject === '') return null;
  if (!Number.isInteger(ask) || !Number.isInteger(answer)) return null;
  if (!Array.isArray(state.asked) || !Array.isArray(state.answered)) return null;
  if (state.asked.length !== state.answered.length || state.answered.length === 0) return null;
  if (
    !isRecord(state.options) ||
    !Array.isArray(state.rng) ||
    state.rng.length !== 4 ||
    typeof state.seed !== 'string'
  ) {
    return null;
  }
  return {
    subject,
    ask: ask as number,
    answer: answer as number,
    state: state as unknown as SavedClassic,
    savedAt: typeof value.savedAt === 'string' ? value.savedAt : '',
  };
}

export interface Saves {
  prefs: SaveSlot<Prefs>;
  records: SaveSlot<Records>;
  learn: SaveSlot<LearnStore>;
  daily: SaveSlot<DailyHistory>;
  round: SaveSlot<SavedRound | null>;
}

export function openSaves(context: Pick<GameContext, 'save'>): Saves {
  return {
    prefs: context.save({ key: 'prefs', version: 1, defaults: DEFAULT_PREFS }),
    records: context.save({ key: 'records', version: 1, defaults: DEFAULT_RECORDS }),
    learn: context.save<LearnStore>({ key: 'learn', version: 1, defaults: () => ({}) }),
    daily: context.save<DailyHistory>({ key: 'daily', version: 1, defaults: () => ({}) }),
    round: context.save<SavedRound | null>({ key: 'round', version: 1, defaults: () => null }),
  };
}
