import { newSaga, perform, rollHero, heroCircle } from '../engine/saga';
import type { HeroSeed } from '../engine/adventurer';
import { HERO } from '../engine/rivals/types';
import type { ClassId, Happening, SagaState } from '../engine/types';
import { createSteady } from './steady';
import { EXPERIENCED_SHARE, SECONDS, secondsFor } from './time-model';

const LOOK: HeroSeed['look'] = {
  classId: 'fighter',
  cloak: 0,
  lining: 0,
  trim: 0,
  skin: 0,
  hair: 0,
  hairStyle: 'short',
  face: 'plain',
  garment: 0,
  leather: 0,
  metal: 0,
  mark: 'none',
  seed: 'sim',
};

const CLASSES: ClassId[] = ['fighter', 'mage', 'elf', 'dwarf', 'halfling'];
const STEP_LIMIT = 400_000;
/** The first in-game days, over which the throne's changes are counted. */
export const THRONE_WINDOW_DAYS = 28;

export type Milestone = 'ruler' | 'sage' | 'lightbearer';


export interface LongSaga {
  hours: number;
  ended: boolean;
  /** Hours of play at which each title was first held. */
  reached: Partial<Record<Milestone, number>>;
  /** Hours of play at which the Farglass was bought, if it was. */
  farglassAt: number | null;
  /** Gold in the purse the moment each title came. */
  goldAt: Partial<Record<Milestone, number>>;
  /** Level at each title. */
  levelAt: Partial<Record<Milestone, number>>;
  /** Changes of hands (someone new on the throne) within the first 28 in-game days. */
  throneChanges: number;
  /** In-game days actually lived inside that window (less than 28 if the saga ended or was cut short). */
  windowDays: number;
  /** Where and when the hero fell, if it did. */
  fell: { circle: number; level: number; hours: number; title: string } | null;
  level: number;
  /** The longest stretch of play, in minutes, in which the hero bought nothing. */
  longestNoPurchaseMinutes: number;
  purchases: number;
  goldSpent: number;
  /** Gold in the purse at each full hour of play, to see hoarding. */
  purseByHour: number[];
}

/** Which titles the hero holds right now; a Lightbearer is also a Sage, a Sage may never have ruled. */
function titlesHeld(state: SagaState): Milestone[] {
  const { title } = state.hero;
  const held: Milestone[] = [];
  if (state.realm.throne.ruler === HERO) held.push('ruler');
  if (title === 'sage' || title === 'lightbearer') held.push('sage');
  if (title === 'lightbearer') held.push('lightbearer');
  return held;
}

function throneChangesWithin(state: SagaState, days: number): number {
  return state.realm.throneHistory.filter((change) => change.day <= days && change.to !== null)
    .length;
}

/** Plays one steady player's saga for up to `capHours` of estimated play. */
export function playLongSaga(index: number, capHours: number): LongSaga {
  const seed = `long-saga-${index}`;
  const classId = CLASSES[index % CLASSES.length]!;
  const hero = rollHero(
    seed,
    { id: 'hero', name: 'Steady', classId, look: { ...LOOK, classId } },
    0,
  );
  const player = createSteady(seed);
  let state = newSaga(seed, hero);
  let seconds: number = SECONDS.begin;
  const result: LongSaga = {
    hours: 0,
    ended: false,
    reached: {},
    farglassAt: null,
    goldAt: {},
    levelAt: {},
    throneChanges: 0,
    windowDays: 0,
    fell: null,
    level: 0,
    longestNoPurchaseMinutes: 0,
    purchases: 0,
    goldSpent: 0,
    purseByHour: [],
  };
  let lastPurchaseAt = seconds;
  let nextHour = 3600;

  for (let step = 0; step < STEP_LIMIT && !state.ended && seconds < capHours * 3600; step++) {
    const action = player.next(state);
    const before = state;
    const outcome = perform(state, action);
    seconds += secondsFor(action, before, outcome) * EXPERIENCED_SHARE;
    state = outcome.state;

    if (bought(outcome.happenings)) {
      result.purchases++;
      result.goldSpent += Math.max(0, before.hero.gold - state.hero.gold);
      result.longestNoPurchaseMinutes = Math.max(
        result.longestNoPurchaseMinutes,
        (seconds - lastPurchaseAt) / 60,
      );
      lastPurchaseAt = seconds;
    }
    for (const milestone of titlesHeld(state)) {
      if (result.reached[milestone] !== undefined) continue;
      result.reached[milestone] = seconds / 3600;
      result.goldAt[milestone] = Math.floor(state.hero.gold);
      result.levelAt[milestone] = state.hero.level;
    }
    if (state.hero.farglass && result.farglassAt === null) result.farglassAt = seconds / 3600;
    while (seconds >= nextHour) {
      result.purseByHour.push(Math.floor(state.hero.gold));
      nextHour += 3600;
    }
    if (result.windowDays === 0 && state.clock.day > THRONE_WINDOW_DAYS) {
      result.throneChanges = throneChangesWithin(state, THRONE_WINDOW_DAYS);
      result.windowDays = THRONE_WINDOW_DAYS;
    }
    if (result.reached.lightbearer !== undefined) break;
  }

  if (result.windowDays === 0) {
    result.windowDays = Math.min(THRONE_WINDOW_DAYS, state.clock.day);
    result.throneChanges = throneChangesWithin(state, THRONE_WINDOW_DAYS);
  }
  result.longestNoPurchaseMinutes = Math.max(
    result.longestNoPurchaseMinutes,
    (seconds - lastPurchaseAt) / 60,
  );
  result.hours = seconds / 3600;
  result.ended = state.ended !== null;
  result.level = state.hero.level;
  if (state.ended) {
    result.fell = {
      circle: heroCircle(state),
      level: state.hero.level,
      hours: result.hours,
      title: state.hero.title,
    };
  }
  return result;
}

function bought(happenings: readonly Happening[]): boolean {
  return happenings.some(
    (happening) => happening.kind === 'traded' && !happening.text.includes('gems sold'),
  );
}

function quantile(sorted: readonly number[], p: number): number {
  return sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))]!;
}

export function median(values: readonly number[]): number {
  return values.length === 0
    ? NaN
    : quantile(
        [...values].sort((a, b) => a - b),
        0.5,
      );
}

/** Hours at which a title was first held, for the sagas that held it. */
export function hoursTo(sagas: readonly LongSaga[], title: Milestone): number[] {
  return sagas.flatMap((saga) => (saga.reached[title] === undefined ? [] : [saga.reached[title]!]));
}

/** Throne changes per in-game week, one figure per saga that lived the whole 28 days. */
export function changesPerWeek(sagas: readonly LongSaga[]): number[] {
  return sagas
    .filter((saga) => saga.windowDays >= THRONE_WINDOW_DAYS)
    .map((saga) => (saga.throneChanges * 7) / saga.windowDays);
}

export function summariseLong(sagas: readonly LongSaga[], capHours: number): string {
  const f = (n: number) => (Number.isNaN(n) ? '-' : n.toFixed(1));
  const lines = [
    `steady sagas ${sagas.length}, capped at ${capHours} h; alive at the cap ${sagas.filter((s) => !s.ended).length}`,
  ];
  for (const title of ['ruler', 'sage', 'lightbearer'] as const) {
    const hours = hoursTo(sagas, title).sort((a, b) => a - b);
    const golds = sagas.flatMap((s) => (s.goldAt[title] === undefined ? [] : [s.goldAt[title]!]));
    const levels = sagas.flatMap((s) =>
      s.levelAt[title] === undefined ? [] : [s.levelAt[title]!],
    );
    lines.push(
      `${title}: ${hours.length}/${sagas.length} reached; hours p25 ${f(hours.length ? quantile(hours, 0.25) : NaN)} median ${f(median(hours))} p75 ${f(hours.length ? quantile(hours, 0.75) : NaN)}; level at it ${f(median(levels))}; gold in purse ${f(median(golds))}`,
    );
  }
  const weekly = changesPerWeek(sagas);
  const farglassHours = sagas.flatMap((s) => (s.farglassAt === null ? [] : [s.farglassAt]));
  lines.push(
    `farglass bought: ${farglassHours.length}/${sagas.length}; hours median ${f(median(farglassHours))}`,
  );
  lines.push(
    `throne changes per in-game week (first 28 days, ${weekly.length} sagas): median ${f(median(weekly))}`,
  );
  const falls = new Map<string, number>();
  for (const { fell } of sagas) {
    if (fell)
      falls.set(
        `${fell.title} c${fell.circle >= 100 ? '100+' : fell.circle}`,
        (falls.get(`${fell.title} c${fell.circle >= 100 ? '100+' : fell.circle}`) ?? 0) + 1,
      );
  }
  lines.push(
    `deaths ${sagas.filter((s) => s.fell).length}: ${[...falls].map(([k, n]) => `${k} x${n}`).join('; ')}`,
  );
  lines.push(
    `longest stretch without buying (min), median ${f(median(sagas.map((s) => s.longestNoPurchaseMinutes)))}; purchases median ${f(median(sagas.map((s) => s.purchases)))}; gold spent median ${f(median(sagas.map((s) => s.goldSpent)))}`,
  );
  return lines.join('\n');
}
