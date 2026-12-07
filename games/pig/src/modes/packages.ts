import { definePackages } from '@usr-games/kit';
import type { Records } from '../app/saves';
import type { Character } from '../engine/dice/players';
import type { Target, Variant } from '../engine/dice/rules';
import { CALM_PROMPTS, type DrillKind, type DrillPace } from '../engine/drill/drill';
import type { Dialect } from '../engine/latin/pigout';

/**
 * Oinkway's twelve packages. Descriptions invite, never demand. Each `packagesFor…` takes the
 * round's summary and the records already updated with it (see `records.ts`), and returns the
 * package ids earned; installing an id twice is a no-op in the Hall.
 */

export const PACKAGES = definePackages('pig', [
  {
    id: 'first-oink',
    title: 'First oink',
    description: 'Decode your first word of Pig Latin.',
    tier: 'core',
  },
  {
    id: 'qu-queen',
    title: 'Qu queen',
    description: 'Decode ten words whose qu travels as one.',
    tier: 'extra',
  },
  {
    id: 'y-not',
    title: 'Y not?',
    description: 'Decode ten words that turn on a y.',
    tier: 'extra',
  },
  {
    id: 'all-caps',
    title: 'Loud and clear',
    description: 'Decode a phrase written in capital letters.',
    tier: 'core',
  },
  {
    id: 'dialect-hopper',
    title: 'Dialect hopper',
    description: 'Finish a round in each of the three dialects.',
    tier: 'core',
  },
  {
    id: 'eavesdropper',
    title: 'Eavesdropper',
    description: 'Answer every question in a game of Eavesdrop.',
    tier: 'rare',
  },
  {
    id: 'ate-too-much',
    title: 'Ate too much!',
    description: 'Feed a Secret Note a word too long for the 1993 filter.',
    tier: 'extra',
    hidden: true,
  },
  {
    id: 'pig-out',
    title: 'Pig out',
    description: 'Win a game of Pig.',
    tier: 'core',
  },
  {
    id: 'hundred-in-one',
    title: 'Hundred in one',
    description: 'Bank 100 points in a single turn of Pig.',
    tier: 'rare',
  },
  {
    id: 'beat-the-fox',
    title: 'Outfoxed',
    description: 'Win a game of Pig with the fox at the table.',
    tier: 'extra',
  },
  {
    id: 'daily-gossip-7',
    title: 'Gossip column',
    description: 'Hear the Daily Gossip on seven different days.',
    tier: 'extra',
  },
  {
    id: 'daily-regular',
    title: 'Farmyard regular',
    description: 'Play the Daily Dice on seven different days.',
    tier: 'core',
  },
]);

export const TEN_WORDS = 10;
export const DAILY_DAYS_NEEDED = 7;
export const HUNDRED_IN_ONE = 100;

export interface XpEvent {
  id: string;
  xp: number;
}

/** What a finished Decode or Encode round leaves behind. */
export interface DrillSummary {
  kind: DrillKind;
  dialect: Dialect;
  pace: DrillPace;
  prompts: number;
  right: number;
  /** Prompts right whose word carried the tag (a phrase counts once for each tag in it). */
  rightByTag: { qu: number; y: number };
  /** A phrase in capital letters was decoded right. */
  allCapsPhraseRight: boolean;
  seconds: number;
}

/** What a finished game of Eavesdrop leaves behind. */
export interface EavesdropSummary {
  dialect: Dialect;
  /** This was the Daily Gossip and the first one of its day, so it counts for the day. */
  daily: boolean;
  right: number;
  of: number;
  secretCaught: boolean;
  seconds: number;
}

/** What a finished game of Pig leaves behind. */
export interface DiceSummary {
  variant: Variant;
  target: Target;
  won: boolean;
  /** Your final score. */
  yourScore: number;
  /** Every seat's final score, yours first. */
  scores: readonly number[];
  /** The farm players at the table. */
  opponents: readonly Character[];
  /** The most points you banked in one turn. */
  bestTurn: number;
  /** This was the Daily Dice and the first one of its day, so it counts for the day. */
  daily: boolean;
}

function isPerfectCalm(summary: DrillSummary): boolean {
  return (
    summary.pace === 'calm' && summary.prompts === CALM_PROMPTS && summary.right === summary.prompts
  );
}

function dialectsAllFinished(records: Records): boolean {
  return Object.values(records.dialectsFinished).every((rounds) => rounds > 0);
}

export function packagesForDrill(summary: DrillSummary, records: Records): string[] {
  const earned: string[] = [];
  if (summary.kind === 'decode') {
    if (summary.right > 0) earned.push('first-oink');
    if (summary.allCapsPhraseRight) earned.push('all-caps');
    if (records.quDecoded >= TEN_WORDS) earned.push('qu-queen');
    if (records.yDecoded >= TEN_WORDS) earned.push('y-not');
  }
  if (dialectsAllFinished(records)) earned.push('dialect-hopper');
  return earned;
}

export function xpEventsForDrill(summary: DrillSummary): XpEvent[] {
  const events: XpEvent[] = [];
  if (summary.right > 0) events.push({ id: 'answers', xp: Math.min(12, summary.right) });
  if (isPerfectCalm(summary)) events.push({ id: 'perfect-calm', xp: 6 });
  return events;
}

export function statsForDrill(summary: DrillSummary): Record<string, number> {
  return { decoded: summary.kind === 'decode' ? summary.right : 0 };
}

export function packagesForEavesdrop(summary: EavesdropSummary, records: Records): string[] {
  const earned: string[] = [];
  if (summary.of > 0 && summary.right === summary.of) earned.push('eavesdropper');
  if (dialectsAllFinished(records)) earned.push('dialect-hopper');
  if (records.gossipDays >= DAILY_DAYS_NEEDED) earned.push('daily-gossip-7');
  return earned;
}

export function xpEventsForEavesdrop(summary: EavesdropSummary): XpEvent[] {
  const events: XpEvent[] = [];
  if (summary.right > 0) events.push({ id: 'answers', xp: Math.min(8, summary.right) });
  if (summary.secretCaught) events.push({ id: 'secret', xp: 8 });
  if (summary.of > 0 && summary.right === summary.of) events.push({ id: 'perfect', xp: 10 });
  if (summary.daily) events.push({ id: 'daily', xp: 4 });
  return events;
}

export function statsForEavesdrop(summary: EavesdropSummary): Record<string, number> {
  return { secretsCaught: summary.secretCaught ? 1 : 0 };
}

export function packagesForDice(summary: DiceSummary, records: Records): string[] {
  const earned: string[] = [];
  if (summary.won) {
    earned.push('pig-out');
    if (summary.opponents.includes('fox')) earned.push('beat-the-fox');
  }
  if (summary.bestTurn >= HUNDRED_IN_ONE) earned.push('hundred-in-one');
  if (records.diceDays >= DAILY_DAYS_NEEDED) earned.push('daily-regular');
  return earned;
}

export function xpEventsForDice(summary: DiceSummary): XpEvent[] {
  const events: XpEvent[] = [];
  if (summary.won) {
    events.push({ id: 'win', xp: 8 });
    if (summary.opponents.includes('fox')) events.push({ id: 'fox', xp: 4 });
  }
  if (summary.bestTurn >= HUNDRED_IN_ONE) events.push({ id: 'hundred-in-one', xp: 12 });
  if (summary.daily) events.push({ id: 'daily', xp: 4 });
  return events;
}

export function statsForDice(summary: DiceSummary): Record<string, number> {
  return { diceWins: summary.won ? 1 : 0 };
}

export function packagesForNote(note: { ateTooMuch: boolean }): string[] {
  return note.ateTooMuch ? ['ate-too-much'] : [];
}
