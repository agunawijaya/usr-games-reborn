import { definePackages } from '@usr-games/kit';
import type { DailyHistory, Records } from '../app/saves';
import { directionsFor, type Direction } from '../engine/directions';
import { mastery, type LearnStore } from '../engine/learn';
import type { Subject } from '../engine/bank';

/**
 * Either Way's twelve packages. The judges below return the ids a finished round, a Learn session
 * or the saved records have earned; the app dedupes them and installs the new ones. Descriptions
 * invite, never demand.
 */

export const PACKAGES = definePackages('quiz', [
  {
    id: 'first-right',
    title: 'Right first time',
    description: 'Answer your first question right.',
    tier: 'core',
  },
  {
    id: 'no-reveal',
    title: 'No peeking',
    description: 'Finish a Classic round without asking for a single answer.',
    tier: 'core',
  },
  {
    id: 'typo-forgiven',
    title: 'Close enough',
    description: 'Some slips of the keys are forgiven. Find out which.',
    tier: 'core',
  },
  {
    id: 'cynic',
    title: 'Heard it all',
    description: "Collect twenty of Ray's remarks.",
    tier: 'core',
  },
  {
    id: 'party-host',
    title: 'Full house',
    description: 'Host a Party with four players at the podiums.',
    tier: 'core',
  },
  {
    id: 'daily-regular',
    title: 'Regular contestant',
    description: 'Play the Daily Ten on seven different days.',
    tier: 'core',
  },
  {
    id: 'both-ways',
    title: 'Either way',
    description: 'Master one pair of columns in Learn, forwards and backwards.',
    tier: 'extra',
  },
  {
    id: 'bard',
    title: 'Next line, please',
    description: 'Give the next line of Shakespeare ten times.',
    tier: 'extra',
  },
  {
    id: 'blitz-20',
    title: 'Twenty in a minute',
    description: 'Get twenty right in a single Blitz.',
    tier: 'extra',
  },
  {
    id: 'daily-perfect',
    title: 'Ten out of ten',
    description: 'Answer all ten questions of a Daily Ten right.',
    tier: 'extra',
  },
  {
    id: 'capital-tourist',
    title: 'Capital tourist',
    description: 'Reach 80 % mastery in all five capitals subjects.',
    tier: 'rare',
  },
  {
    id: 'periodic',
    title: 'Periodic',
    description: 'Master every element in Learn, from name to symbol.',
    tier: 'rare',
  },
]);

/** A direction counts as mastered at 80 % of the way to the top Leitner box. */
export const MASTERED = 0.8;

const FIRST_RIGHT_AT = 1;
const CYNIC_QUIPS = 20;
const BARD_LINES = 10;
const REGULAR_DAYS = 7;
const BLITZ_RIGHTS = 20;
const PARTY_HOST_PLAYERS = 4;
const DAILY_QUESTIONS = 10;

export function packagesForRecords(records: Records, daily: DailyHistory): string[] {
  const earned: string[] = [];
  if (records.rights >= FIRST_RIGHT_AT) earned.push('first-right');
  if (records.forgiven >= 1) earned.push('typo-forgiven');
  if (records.quipsHeard.length >= CYNIC_QUIPS) earned.push('cynic');
  if (records.bardLines >= BARD_LINES) earned.push('bard');
  if (Object.keys(daily).length >= REGULAR_DAYS) earned.push('daily-regular');
  return earned;
}

export function packagesForClassic(round: {
  reveals: number;
  finished: number;
  length: number;
}): string[] {
  return round.finished === round.length && round.reveals === 0 ? ['no-reveal'] : [];
}

export function packagesForBlitz(rights: number): string[] {
  return rights >= BLITZ_RIGHTS ? ['blitz-20'] : [];
}

export function packagesForParty(players: number): string[] {
  return players >= PARTY_HOST_PLAYERS ? ['party-host'] : [];
}

export function packagesForDaily(rights: number): string[] {
  return rights >= DAILY_QUESTIONS ? ['daily-perfect'] : [];
}

function isMastered(store: LearnStore, direction: Direction | undefined): boolean {
  return direction !== undefined && mastery(store, direction) >= MASTERED;
}

/** Some pair of columns is mastered forwards and backwards. */
function masteredBothWays(store: LearnStore, subject: Subject): boolean {
  const directions = directionsFor(subject);
  return directions.some((forward) => {
    const backward = directions.find(
      (other) =>
        other.ask.index === forward.answer.index && other.answer.index === forward.ask.index,
    );
    return isMastered(store, forward) && isMastered(store, backward);
  });
}

/** Every capitals subject (there are five) has its headline direction mastered. */
function masteredAllCapitals(store: LearnStore, subjects: readonly Subject[]): boolean {
  const capitals = subjects.filter((subject) => subject.id.startsWith('capitals-'));
  return (
    capitals.length > 0 &&
    capitals.every((subject) =>
      isMastered(
        store,
        directionsFor(subject).find((direction) => direction.headline),
      ),
    )
  );
}

/** Element to symbol is mastered and no element has gone unanswered right. */
function masteredPeriodicTable(store: LearnStore, subjects: readonly Subject[]): boolean {
  const elements = subjects.find((subject) => subject.id === 'elements');
  if (!elements) return false;
  const direction = directionsFor(elements).find(
    (candidate) => candidate.ask.label === 'Element' && candidate.answer.label === 'Symbol',
  );
  if (!direction || !isMastered(store, direction)) return false;
  const cards = store[`${elements.id}:${direction.ask.index}>${direction.answer.index}`] ?? {};
  return direction.items.every((item) => (cards[item.key]?.right ?? 0) >= 1);
}

export function packagesForLearn(store: LearnStore, subjects: readonly Subject[]): string[] {
  const earned: string[] = [];
  if (subjects.some((subject) => masteredBothWays(store, subject))) earned.push('both-ways');
  if (masteredAllCapitals(store, subjects)) earned.push('capital-tourist');
  if (masteredPeriodicTable(store, subjects)) earned.push('periodic');
  return earned;
}

/**
 * Small milestone XP for a finished round; the Hall adds session XP itself, so these only mark
 * moments worth a nod. Every event is 3 to 15 XP and a round never earns more than 25.
 *   classic  sharp-round  10 at 90 % or better
 *   learn    learned      min(10, rights) from 5 rights
 *   blitz    blitz-run    min(15, rights) from 5 rights
 *   party    party        5
 *   daily    daily-ten    6, and daily-perfect 10 on a perfect ten
 */
export function xpEventsForRound(
  kind: 'classic' | 'learn' | 'blitz' | 'party' | 'daily',
  numbers: { rights: number; percent?: number; perfect?: boolean },
): { id: string; xp: number }[] {
  const { rights, percent = 0, perfect = false } = numbers;
  switch (kind) {
    case 'classic':
      return percent >= 90 ? [{ id: 'sharp-round', xp: 10 }] : [];
    case 'learn':
      return rights >= 5 ? [{ id: 'learned', xp: Math.min(10, rights) }] : [];
    case 'blitz':
      return rights >= 5 ? [{ id: 'blitz-run', xp: Math.min(15, rights) }] : [];
    case 'party':
      return [{ id: 'party', xp: 5 }];
    case 'daily':
      return perfect
        ? [
            { id: 'daily-ten', xp: 6 },
            { id: 'daily-perfect', xp: 10 },
          ]
        : [{ id: 'daily-ten', xp: 6 }];
  }
}
