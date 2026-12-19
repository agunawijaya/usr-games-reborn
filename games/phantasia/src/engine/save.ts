import { advanceRealm, createRealm, untitledRealmFields } from './rivals';
import type { SagaState } from './types';

/** The save format the engine writes today. Bump it and add a migration whenever the shape changes. */
export const SAVE_VERSION = 5;

type Json = Record<string, unknown>;

/**
 * Upgrades a save one version at a time: `MIGRATIONS[n]` turns a version-n save into version n + 1.
 * Saves from versions with no entry here cannot be read.
 */
export const MIGRATIONS: Record<number, (old: Json) => Json> = {
  /**
   * Version 0 had no `stats.goldFound`, no `fightCreature`, and called spring water
   * `hero.holyWater`.
   */
  0: (old) => {
    const hero = isRecord(old.hero) ? { ...old.hero } : {};
    if ('holyWater' in hero) {
      hero.springWater = hero.holyWater;
      delete hero.holyWater;
    }
    const stats = isRecord(old.stats) ? { ...old.stats } : {};
    stats.goldFound = 0;
    return { ...old, version: 1, hero, stats, fightCreature: null };
  },
  /** Version 1 had no record of evaded creatures or of the gentle first day's picks. */
  1: (old) => ({ ...old, version: 2, evaded: [], gentle: {} }),
  /**
   * Version 2 had no realm. The rivals are made from the saga's own seed and brought up to the
   * saga's clock, so an older saga meets a realm that has been living alongside it.
   */
  2: (old) => ({ ...old, version: 3, realm: realmForOldSaga(old) }),
  /**
   * Version 3 had a realm with no titles. It gains an empty throne, an empty tax pot, no traps or
   * decrees, and the Grail's first place from the saga seed. A hero who already wore a title in
   * an older build keeps it; nobody holds the throne in the realm until a crown is claimed.
   */
  3: (old) => {
    const realm = isRecord(old.realm) ? old.realm : {};
    const seed = isString(old.seed) ? old.seed : 'saga';
    return { ...old, version: 4, realm: { ...realm, ...untitledRealmFields(seed) } };
  },
  /**
   * Version 4 had no hermit huts and only the slice's four plain moral choices. It gains `hutDays`
   * (empty) and drops a waiting dialog for one of the three choices that were retired, since its
   * words and options no longer exist. The cloak and a held transporter are optional and start off.
   */
  4: (old) => {
    const pending = isRecord(old.pending) ? old.pending : null;
    const retired = pending !== null && RETIRED_CHOICES.includes(pending.id as string);
    return { ...old, version: 5, hutDays: {}, pending: retired ? null : old.pending };
  },
};

/** Moral choices of the slice that the open realm replaced with newer ones. */
const RETIRED_CHOICES = ['lost-traveller', 'stall', 'fallen-rider'];

function realmForOldSaga(old: Json): unknown {
  const seed = isString(old.seed) ? old.seed : 'saga';
  const realm = createRealm(seed);
  const { clock, place, hero } = old;
  if (!isRecord(clock) || !isRecord(place) || !isRecord(hero) || !isCell(place.cell)) return realm;
  if (!isNumber(clock.day) || !isNumber(clock.hour)) return realm;
  const view = {
    cell: place.cell as { cx: number; cy: number },
    level: isNumber(hero.level) ? hero.level : 0,
    title: 'none' as const,
  };
  return advanceRealm(realm, clock.day, clock.hour, view).realm;
}

export function serializeSaga(state: SagaState): string {
  return JSON.stringify({ ...state, version: SAVE_VERSION });
}

/**
 * Reads a save. Returns null for anything that is not a save we understand: unreadable text,
 * a shape that fails the structural check, or a version newer than this build (the caller leaves
 * such a file untouched so a newer game can still open it).
 */
export function parseSaga(text: string): SagaState | null {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isRecord(data) || !Number.isInteger(data.version)) return null;

  let version = data.version as number;
  if (version < 0 || version > SAVE_VERSION) return null;

  let current: Json = data;
  while (version < SAVE_VERSION) {
    const migrate = MIGRATIONS[version];
    if (!migrate) return null;
    current = migrate(current);
    version += 1;
  }
  const settled = current.mode === 'quest' && current.quest === undefined ? { ...current, mode: 'saga' } : current;
  return isSagaState(settled) ? settled : null;
}

function isRecord(value: unknown): value is Json {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const isNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);
const isString = (value: unknown): value is string => typeof value === 'string';
const isBoolean = (value: unknown): value is boolean => typeof value === 'boolean';
const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every(isString);

const HERO_NUMBERS = [
  'experience',
  'level',
  'strength',
  'sword',
  'might',
  'energy',
  'maxEnergy',
  'shield',
  'quickness',
  'quicksilver',
  'speed',
  'magicLevel',
  'mana',
  'brains',
  'venom',
  'gold',
  'gems',
  'shadow',
  'x',
  'y',
  'age',
  'degenerated',
  'lives',
  'crowns',
  'charms',
  'amulets',
  'springWater',
] as const;
const HERO_BOOLEANS = ['farglass', 'blessing', 'wisp', 'blind'] as const;
const STATS_NUMBERS = [
  'fights',
  'won',
  'witsWon',
  'helped',
  'farthestCircle',
  'goldFound',
] as const;
const MODES = ['saga', 'quest'];
const CLASSES = ['mage', 'fighter', 'elf', 'dwarf', 'halfling', 'wildcard'];
const RING_KINDS = ['none', 'fading', 'unfading', 'bad', 'spoiled'];
const TITLES = ['none', 'ruler', 'sage', 'lightbearer', 'former-lightbearer'];
const PENDING_KINDS = ['trading-post', 'event', 'choice'];

function hasNumbers(record: Json, keys: readonly string[]): boolean {
  return keys.every((key) => isNumber(record[key]));
}

function isHero(value: unknown): boolean {
  if (!isRecord(value)) return false;
  const { ring } = value;
  return (
    isString(value.id) &&
    isString(value.name) &&
    CLASSES.includes(value.classId as string) &&
    isRecord(value.look) &&
    hasNumbers(value, HERO_NUMBERS) &&
    HERO_BOOLEANS.every((key) => isBoolean(value[key])) &&
    (value.cloaked === undefined || isBoolean(value.cloaked)) &&
    TITLES.includes(value.title as string) &&
    isRecord(ring) &&
    RING_KINDS.includes(ring.kind as string) &&
    isNumber(ring.duration) &&
    isBoolean(ring.inUse)
  );
}

function isCell(value: unknown): boolean {
  return isRecord(value) && Number.isInteger(value.cx) && Number.isInteger(value.cy);
}

function isPending(value: unknown): boolean {
  if (value === null) return true;
  if (!isRecord(value) || !PENDING_KINDS.includes(value.kind as string) || !isString(value.id))
    return false;
  return (
    Array.isArray(value.options) &&
    value.options.every(
      (option) =>
        isRecord(option) &&
        isString(option.id) &&
        isString(option.label) &&
        isBoolean(option.available),
    )
  );
}

function isRival(value: unknown): boolean {
  if (!isRecord(value) || !isRecord(value.mind) || !isHero(value.adventurer)) return false;
  const { mind } = value;
  return (
    isString(mind.personality) &&
    Array.isArray(mind.memories) &&
    Array.isArray(mind.rng) &&
    mind.rng.length === 4 &&
    isCell(mind.homeCell) &&
    Array.isArray(mind.awayFrom)
  );
}

function isRealm(value: unknown): boolean {
  return (
    isRecord(value) &&
    isString(value.seed) &&
    isNumber(value.day) &&
    isNumber(value.hour) &&
    Array.isArray(value.rivals) &&
    value.rivals.every(isRival) &&
    isLog(value.log) &&
    isRecord(value.known) &&
    isRecord(value.throne) &&
    Array.isArray(value.throneHistory) &&
    isNumber(value.taxPot) &&
    Array.isArray(value.voids) &&
    Array.isArray(value.decrees) &&
    isRecord(value.grail) &&
    isNumber(value.grail.x) &&
    isNumber(value.grail.y) &&
    Array.isArray(value.banished)
  );
}

const QUEST_GOALS = ['throne', 'ring-and-back', 'allies', 'champion', 'lost-crown'];

function isOptionalCell(value: unknown): boolean {
  return value === undefined || value === null || isCell(value);
}

/** A quest's own numbers and progress, checked as far as the engine reads them. */
function isQuest(value: unknown): boolean {
  if (!isRecord(value) || !QUEST_GOALS.includes(value.goal as string)) return false;
  const { params, progress, outcome } = value;
  return (
    isRecord(params) &&
    isCell(params.startCell) &&
    hasNumbers(params, ['startLevel', 'startGold', 'days']) &&
    isOptionalCell(params.crownCell) &&
    isRecord(progress) &&
    isBoolean(progress.reachedRing) &&
    isBoolean(progress.crownFound) &&
    isBoolean(progress.championBeaten) &&
    isNumber(progress.mostAllies) &&
    Array.isArray(progress.friends) &&
    isOptionalCell(progress.hunterCell) &&
    isNumber(value.startedDay) &&
    isNumber(value.deadlineDay) &&
    (outcome === null || outcome === 'won' || outcome === 'lost') &&
    (value.endedDay === null || isNumber(value.endedDay))
  );
}

function isStats(value: unknown): boolean {
  return isRecord(value) && hasNumbers(value, STATS_NUMBERS) && isStringArray(value.ringsVisited);
}

function isGentleRecord(value: unknown): boolean {
  return (
    isRecord(value) &&
    Object.values(value).every((picks) => Array.isArray(picks) && picks.every(isNumber))
  );
}

function isLog(value: unknown): boolean {
  return (
    Array.isArray(value) &&
    value.every((entry) => isRecord(entry) && isNumber(entry.day) && isString(entry.text))
  );
}

/** A careful structural check: every field the engine reads, with the right type, and nothing guessed. */
function isSagaState(value: Json): value is Json & SagaState {
  const { rng, clock, place, visits, ended } = value;
  return (
    value.version === SAVE_VERSION &&
    MODES.includes(value.mode as string) &&
    isString(value.seed) &&
    Array.isArray(rng) &&
    rng.length === 4 &&
    rng.every(isNumber) &&
    isRecord(clock) &&
    isNumber(clock.day) &&
    isNumber(clock.hour) &&
    isHero(value.hero) &&
    isRecord(place) &&
    isCell(place.cell) &&
    isNumber(place.u) &&
    isNumber(place.v) &&
    isStringArray(value.seen) &&
    isRecord(visits) &&
    Object.values(visits).every(isNumber) &&
    isStringArray(value.cleared) &&
    isStringArray(value.evaded) &&
    isGentleRecord(value.gentle) &&
    isRecord(value.hutDays) &&
    Object.values(value.hutDays).every(isNumber) &&
    (value.transporter === undefined || isBoolean(value.transporter)) &&
    (value.fight === null || isRecord(value.fight)) &&
    (value.fightCreature === null || isString(value.fightCreature)) &&
    isPending(value.pending) &&
    isRealm(value.realm) &&
    (value.quest === undefined || isQuest(value.quest)) &&
    isLog(value.log) &&
    isStats(value.stats) &&
    (ended === null || (isRecord(ended) && isString(ended.cause) && isNumber(ended.day)))
  );
}
