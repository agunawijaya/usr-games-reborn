import { HERO, type PersonalityId, type RivalState } from './rivals/types';
import type { Adventurer, AdventurerLookData, ClassId, RingId, SagaState, Title } from './types';
import { circleOf, ringOfCircle } from './world';

/** The most records the Hall of Heroes keeps. */
export const HALL_LIMIT = 50;
export const HALL_VERSION = 1;

/** The words a record carries when the tale ended by choice rather than by a fall. */
export const RETIRED = 'retired';
export const BANISHED_BY_LIGHTBEARER = 'banished by the Lightbearer';

/** The numbers worth keeping of a hero, enough to show the tale and to seed a return. */
export type HeroSnapshot = Pick<
  Adventurer,
  | 'experience'
  | 'level'
  | 'strength'
  | 'sword'
  | 'shield'
  | 'quickness'
  | 'magicLevel'
  | 'brains'
  | 'maxEnergy'
  | 'shadow'
  | 'crowns'
  | 'title'
>;

/** One finished tale, as plain JSON. It gives no power; it only remembers. */
export interface HallRecord {
  id: string;
  name: string;
  classId: ClassId;
  look: AdventurerLookData;
  /** The highest title the hero held, and whether they ever sat on the throne. */
  titles: { highest: Title; ruled: boolean };
  level: number;
  days: number;
  farthestRing: RingId;
  fightsWon: number;
  witsWon: number;
  helped: number;
  shadow: number;
  /** The fall's cause in our words, `retired`, or `banished by the Lightbearer`. */
  ending: string;
  endedDay: number;
  realmSeed: string;
  adventurer: HeroSnapshot;
}

export interface HallOfHeroes {
  version: typeof HALL_VERSION;
  records: HallRecord[];
}

export function emptyHall(): HallOfHeroes {
  return { version: HALL_VERSION, records: [] };
}

/** Lowest to highest, for choosing which title a hero is remembered by. */
const TITLE_ORDER: readonly Title[] = [
  'none',
  'ruler',
  'sage',
  'former-lightbearer',
  'lightbearer',
];

function highestTitle(held: Title[]): Title {
  return held.reduce(
    (best, title) => (TITLE_ORDER.indexOf(title) > TITLE_ORDER.indexOf(best) ? title : best),
    'none',
  );
}

function snapshotOf(adventurer: Adventurer): HeroSnapshot {
  const { experience, level, strength, sword, shield, quickness, magicLevel, brains } = adventurer;
  const { maxEnergy, shadow, crowns, title } = adventurer;
  return {
    experience,
    level,
    strength,
    sword,
    shield,
    quickness,
    magicLevel,
    brains,
    maxEnergy,
    shadow,
    crowns,
    title,
  };
}

function everRuled(state: SagaState, id: string, adventurer: Adventurer): boolean {
  const { throne, throneHistory } = state.realm;
  return (
    adventurer.title === 'ruler' ||
    throne.ruler === id ||
    throneHistory.some((change) => change.to === id)
  );
}

/**
 * The record of the person's hero. A fallen hero's `ended.cause` is the ending; pass `ending`
 * (for example {@link RETIRED}) when the person lays the tale down instead.
 */
export function recordOf(state: SagaState, ending?: string): HallRecord {
  const { hero, stats, clock } = state;
  const endedDay = state.ended?.day ?? clock.day;
  const held: Title[] = [hero.title];
  if (state.realm.lightbearer === HERO) held.push('lightbearer');
  return {
    id: `${state.seed}:${hero.name}:${endedDay}`,
    name: hero.name,
    classId: hero.classId,
    look: structuredClone(hero.look),
    titles: { highest: highestTitle(held), ruled: everRuled(state, HERO, hero) },
    level: hero.level,
    days: clock.day,
    farthestRing: ringOfCircle(stats.farthestCircle),
    fightsWon: stats.won,
    witsWon: stats.witsWon,
    helped: stats.helped,
    shadow: hero.shadow,
    ending: ending ?? state.ended?.cause ?? RETIRED,
    endedDay,
    realmSeed: state.seed,
    adventurer: snapshotOf(hero),
  };
}

function recordOfBanished(state: SagaState, rival: RivalState): HallRecord {
  const { adventurer } = rival;
  const id = adventurer.id;
  const held: Title[] = [adventurer.title];
  if (adventurer.title === 'lightbearer') held.push('lightbearer');
  return {
    id: `${state.seed}:${id}:banished`,
    name: adventurer.name,
    classId: adventurer.classId,
    look: structuredClone(adventurer.look),
    titles: { highest: highestTitle(held), ruled: everRuled(state, id, adventurer) },
    level: adventurer.level,
    days: state.realm.day,
    farthestRing: ringOfCircle(circleOf(adventurer.x, adventurer.y)),
    fightsWon: 0,
    witsWon: 0,
    helped: 0,
    shadow: adventurer.shadow,
    ending: BANISHED_BY_LIGHTBEARER,
    endedDay: state.realm.day,
    realmSeed: state.seed,
    adventurer: snapshotOf(adventurer),
  };
}

/** Records for every rival the Lightbearer banished from this saga's realm. */
export function hallEntriesFromRealm(state: SagaState): HallRecord[] {
  return state.realm.banished.map((rival) => recordOfBanished(state, rival));
}

/** 2 for anyone who bore the light, 1 for anyone who ruled, 0 for the rest. */
function standingOf(record: HallRecord): number {
  const { highest, ruled } = record.titles;
  if (highest === 'lightbearer' || highest === 'former-lightbearer') return 2;
  return ruled || highest === 'ruler' ? 1 : 0;
}

/**
 * Adds a record, unless one with the same id is already there (so a tale is never entered twice).
 * Past the limit, the oldest record of the lowest standing is dropped; the highest-standing record
 * (the newest of them, on a tie) is never the one to go.
 */
export function addToHall(hall: HallOfHeroes, record: HallRecord): HallOfHeroes {
  if (hall.records.some((existing) => existing.id === record.id)) return hall;
  const records = [...hall.records, record];
  while (records.length > HALL_LIMIT) {
    let protectedIndex = 0;
    records.forEach((entry, index) => {
      if (standingOf(entry) >= standingOf(records[protectedIndex]!)) protectedIndex = index;
    });
    let drop = -1;
    records.forEach((entry, index) => {
      if (index === protectedIndex) return;
      if (drop < 0 || standingOf(entry) < standingOf(records[drop]!)) drop = index;
    });
    records.splice(drop, 1);
  }
  return { version: HALL_VERSION, records };
}

/**
 * How a past hero thinks in the new realm, from how they were played. Duels are not counted
 * separately in a saga's stats, so many fights won stands for a proud or reckless fighter.
 */
export function personalityOfRecord(record: HallRecord): PersonalityId {
  const { shadow, helped, fightsWon } = record;
  if (shadow >= 1) return 'scheming';
  if (helped >= 5) return shadow < 0.25 ? 'kindly' : 'honourable';
  if (fightsWon >= 30) return shadow >= 0.25 ? 'reckless' : 'proud';
  return 'wandering';
}

type Json = Record<string, unknown>;
const isRecordLike = (value: unknown): value is Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);
const isString = (value: unknown): value is string => typeof value === 'string';

const CLASSES: readonly string[] = ['mage', 'fighter', 'elf', 'dwarf', 'halfling', 'wildcard'];
const SNAPSHOT_NUMBERS = [
  'experience',
  'level',
  'strength',
  'sword',
  'shield',
  'quickness',
  'magicLevel',
  'brains',
  'maxEnergy',
  'shadow',
  'crowns',
];

export function isHallRecord(value: unknown): value is HallRecord {
  if (!isRecordLike(value)) return false;
  const { titles, adventurer } = value;
  return (
    isString(value.id) &&
    isString(value.name) &&
    CLASSES.includes(value.classId as string) &&
    isRecordLike(value.look) &&
    isRecordLike(titles) &&
    TITLE_ORDER.includes(titles.highest as Title) &&
    typeof titles.ruled === 'boolean' &&
    isNumber(value.level) &&
    isNumber(value.days) &&
    isString(value.farthestRing) &&
    isNumber(value.fightsWon) &&
    isNumber(value.witsWon) &&
    isNumber(value.helped) &&
    isNumber(value.shadow) &&
    isString(value.ending) &&
    isNumber(value.endedDay) &&
    isString(value.realmSeed) &&
    isRecordLike(adventurer) &&
    SNAPSHOT_NUMBERS.every((key) => isNumber(adventurer[key])) &&
    TITLE_ORDER.includes(adventurer.title as Title)
  );
}

/**
 * Reads a saved hall. A version this build does not know, or a shape that is not a hall, gives
 * null; single damaged records are left out rather than losing the rest.
 */
export function parseHall(value: unknown): HallOfHeroes | null {
  if (!isRecordLike(value) || value.version !== HALL_VERSION || !Array.isArray(value.records)) {
    return null;
  }
  return { version: HALL_VERSION, records: value.records.filter(isHallRecord).slice(-HALL_LIMIT) };
}
