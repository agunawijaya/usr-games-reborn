import { createRng } from '@usr-games/kit';
import type { HeroSeed } from '../engine/adventurer';
import { QUEST_GOALS, alliesOf, questTarget, startQuest, type QuestGoalId } from '../engine/quest';
import { perform, rollHero } from '../engine/saga';
import { cellsOfRing, rivalsHere, rivalsNear } from '../engine/rivals';
import { startFight, playCard } from '../engine/combat';
import { BAND_THRESHOLDS } from '../engine/mercy';
import { foeFromRival } from '../engine/rivals/duel';
import type { Action, Adventurer, ClassId, RingId, SagaState } from '../engine/types';
import { RINGS, ringOf } from '../engine/world';
import { createSteady } from './steady';
import { EXPERIENCED_SHARE, SECONDS, secondsFor } from './time-model';

/**
 * Careful players of the Daily Quest. Each plays one goal the way a person who has read the
 * screen would: it sees the goal's words, the map reference, how far the rivals are and what they
 * feel, and everything else (fights, shops, rests) is the steady player's own. A run counts as
 * completed when the goal is met within the thirty minutes of estimated play the quest is made for.
 */

export const QUEST_MINUTES = 30;
const STEP_LIMIT = 40_000;
const CLASSES: ClassId[] = ['fighter', 'mage', 'elf', 'dwarf', 'halfling'];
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

/** A traveller rests below this share of energy, most of the time. */
const REST_BELOW = 0.8;
const REST_CHANCE = 0.95;
/** Fights played to size up a duel, and the share a hero must win to call it fair. */
const DUEL_SAMPLE = 48;
const DUEL_FAIR = BAND_THRESHOLDS.hard;
/** How far a person looks for a rival on the map, in cells. */
const LOOK_FOR_RIVALS = 12;
const CIRCLES_PER_LEVEL = 0.13;
/** The level at which a careful hero sets out for a ring. */
export const READY_FOR_RING: Partial<Record<RingId, number>> = {
  stonefold: 13,
  saltreach: 20,
};
/** A person who has bought this many things from a rival and still sees a cold face stops trying. */
const PURCHASES_BEFORE_GIVING_UP = 4;

const duelCache = new Map<string, number>();

/**
 * The danger preview for a duel: the share of straight Strike fights a rested hero wins against the
 * rival as it stands, by the same method as a creature's danger band.
 */
function duelWinShare(hero: Adventurer, rival: SagaState['realm']['rivals'][number]): number {
  const { adventurer, mind } = rival;
  const stand: Adventurer = {
    ...hero,
    ring: { ...hero.ring },
    energy: Math.round(hero.maxEnergy + hero.shield),
    might: Math.round(hero.might),
    shield: Math.round(hero.shield),
    speed: Math.round(hero.speed),
  };
  const key = [adventurer.id, adventurer.level, stand.might, stand.energy, stand.shield, stand.speed].join(':');
  const known = duelCache.get(key);
  if (known !== undefined) return known;
  let won = 0;
  for (let n = 0; n < DUEL_SAMPLE; n++) {
    const hand = { ...stand, ring: { ...stand.ring } };
    const { fight } = startFight(hand, 2, 1, createRng(`duel:${key}:${n}`), 1, {
      foe: foeFromRival(adventurer),
      id: adventurer.id,
      personality: mind.personality,
    });
    for (let cards = 0; cards < 60 && !fight.ended; cards++) playCard(fight, hand, 'strike');
    if (fight.ended === 'won') won++;
  }
  const share = won / DUEL_SAMPLE;
  duelCache.set(key, share);
  return share;
}

export interface QuestPlayer {
  next(state: SagaState): Action;
}

export function createQuestPlayer(seed: string, startLevel: number): QuestPlayer {
  const rng = createRng(`${seed}:quest-player`);
  const steady = createSteady(seed, {
    startTarget: Math.max(1, Math.round(1 + startLevel * CIRCLES_PER_LEVEL)),
  });
  /** Rivals already spoken to today, so the player does not greet the same face twice. */
  const spoken = new Set<string>();
  /** Rivals that had nothing to sell today. */
  const dry = new Set<string>();
  /** Purchases made at each rival's stall today, and the rivals the player has stopped trying. */
  const bought = new Map<string, number>();
  const givenUp = new Set<string>();

  const chance = (p: number): boolean => rng.next() < p;
  const tired = (state: SagaState): boolean => {
    const { hero } = state;
    return hero.energy < REST_BELOW * (hero.maxEnergy + hero.shield) && chance(REST_CHANCE);
  };

  function journeyTo(state: SagaState, to: { cx: number; cy: number }): Action | null {
    if (to.cx === state.place.cell.cx && to.cy === state.place.cell.cy) return null;
    return { kind: 'journey', to };
  }

  // ---- Return from a ring ------------------------------------------------------------------

  function ringAndBack(state: SagaState): Action | null {
    const { quest } = state;
    const { ring } = quest!.params;
    // A careful hero grows into the road first; the hunt is the steady player's own.
    if (!quest!.progress.reachedRing && state.hero.level < READY_FOR_RING[ring!]!) return null;
    if (tired(state)) return { kind: 'rest' };
    return journeyTo(state, questTarget(state)!);
  }

  // ---- The lost crown ----------------------------------------------------------------------

  function lostCrown(state: SagaState): Action | null {
    const ready = READY_FOR_RING[state.quest!.params.ring!];
    // A careful hero grows into the far road before setting out, then races for it.
    if (!state.quest!.progress.crownFound && ready !== undefined && state.hero.level < ready) return null;
    if (tired(state)) return { kind: 'rest' };
    return journeyTo(state, questTarget(state)!);
  }

  // ---- The champion ------------------------------------------------------------------------

  function champion(state: SagaState): Action | null {
    const target = questTarget(state)!;
    const rival = state.realm.rivals.find((r) => r.adventurer.id === state.quest!.params.championId)!;
    // The hero trains (the steady player's hunt) until the preview calls the duel fair.
    if (duelWinShare(state.hero, rival) < DUEL_FAIR) return null;
    if (tired(state)) return { kind: 'rest' };
    const here = state.place.cell;
    if (here.cx === target.cx && here.cy === target.cy) {
      return { kind: 'meet', rival: rival.adventurer.id, choice: 'challenge' };
    }
    return journeyTo(state, target);
  }

  // ---- Allies ------------------------------------------------------------------------------

  function befriend(state: SagaState): Action | null {
    if (tired(state)) return { kind: 'rest' };
    const doorstep = questTarget(state);
    if (doorstep && RINGS.findIndex((r) => r.id === ringOf(state.hero.x, state.hero.y)) < RINGS.findIndex((r) => r.id === state.quest!.params.ring)) {
      return journeyTo(state, doorstep);
    }
    const warm = new Set(alliesOf(state).map((rival) => rival.adventurer.id));
    const day = state.clock.day;
    for (const rival of rivalsHere(state)) {
      if (warm.has(rival.id) || givenUp.has(rival.id)) continue;
      const key = `${rival.id}:${day}`;
      if (!spoken.has(key)) {
        spoken.add(key);
        return { kind: 'meet', rival: rival.id, choice: 'greet' };
      }
      if (!dry.has(key)) {
        dry.add(key);
        return { kind: 'meet', rival: rival.id, choice: 'trade' };
      }
      const full = state.realm.rivals.find((r) => r.adventurer.id === rival.id)!;
      if (!spoken.has(`${key}:duel`) && state.hero.level >= full.adventurer.level) {
        spoken.add(`${key}:duel`);
        return { kind: 'meet', rival: rival.id, choice: 'challenge' };
      }
    }
    const wanted = rivalsNear(state, LOOK_FOR_RIVALS).filter(
      (near) => !warm.has(near.id) && !givenUp.has(near.id),
    );
    if (wanted.length > 0) return journeyTo(state, wanted[0]!.cell);
    return wander(state);
  }

  /** Nobody in sight: walk to a cell near the Throne Hill, where the rivals pass. */
  function wander(state: SagaState): Action | null {
    const cells = cellsOfRing(questTarget(state) ? state.quest!.params.ring! : 'heartland');
    return journeyTo(state, cells[Math.floor(rng.next() * cells.length)]!);
  }

  /** At a rival's stall the player buys the cheapest thing it can afford until the rival warms. */
  function atRivalStall(state: SagaState): Action {
    const pending = state.pending!;
    const rivalId = pending.id.slice('rival-trade:'.length);
    const warm = alliesOf(state).some((rival) => rival.adventurer.id === rivalId);
    const buyable = pending.options.filter((option) => option.id.startsWith('buy:') && option.available);
    const key = `${rivalId}:${state.clock.day}`;
    const bags = bought.get(key) ?? 0;
    if (warm || buyable.length === 0 || bags >= PURCHASES_BEFORE_GIVING_UP) {
      if (!warm) givenUp.add(rivalId);
      return { kind: 'leave' };
    }
    bought.set(key, bags + 1);
    const price = (note: string | undefined): number => Number(note?.split(' ')[0] ?? Infinity);
    const cheapest = buyable.reduce((best, option) =>
      price(option.note) < price(best.note) ? option : best,
    );
    return { kind: 'choose', option: cheapest.id, amount: 1 };
  }

  const byGoal: Record<QuestGoalId, (state: SagaState) => Action | null> = {
    throne: () => null,
    'ring-and-back': ringAndBack,
    allies: befriend,
    champion,
    'lost-crown': lostCrown,
  };

  return {
    next(state) {
      if (state.fight) return steady.next(state);
      if (state.pending) {
        return state.pending.id.startsWith('rival-trade:')
          ? atRivalStall(state)
          : steady.next(state);
      }
      return byGoal[state.quest!.goal](state) ?? steady.next(state);
    },
  };
}

export interface QuestRun {
  goal: QuestGoalId;
  won: boolean;
  /** Won inside the thirty minutes. */
  completed: boolean;
  minutes: number;
  /** In-game days used. */
  days: number;
  /** How a run that did not complete ended: 'time' means thirty minutes passed with the quest open. */
  endedBy: 'won' | 'fell' | 'days' | 'hunter' | 'time';
  level: number;
}

/** Plays one seeded quest of `goal`; `index` varies the seed and the hero's class. */
export function playQuest(goal: QuestGoalId, index: number, capMinutes = QUEST_MINUTES): QuestRun {
  const seed = `quest-sim-${goal}-${index}`;
  const classId = CLASSES[index % CLASSES.length]!;
  const hero = rollHero(seed, { id: 'hero', name: 'Steady', classId, look: { ...LOOK, classId } }, 0);
  let state = startQuest(seed, hero, goal);
  const player = createQuestPlayer(seed, state.quest!.params.startLevel);
  let seconds: number = SECONDS.begin;

  for (let step = 0; step < STEP_LIMIT && !state.ended && seconds < capMinutes * 60; step++) {
    const action = player.next(state);
    const outcome = perform(state, action);
    seconds += secondsFor(action, state, outcome) * EXPERIENCED_SHARE;
    state = outcome.state;
  }
  const quest = state.quest!;
  const won = quest.outcome === 'won';
  return {
    goal,
    won,
    completed: won && seconds <= capMinutes * 60,
    minutes: seconds / 60,
    days: state.clock.day,
    endedBy: endedBy(state),
    level: state.hero.level,
  };
}

function endedBy(state: SagaState): QuestRun['endedBy'] {
  const { quest, ended } = state;
  if (quest?.outcome === 'won') return 'won';
  if (!quest || quest.outcome === null) return 'time';
  if (ended?.cause.startsWith('Fell')) return 'fell';
  return ended?.cause.includes('reached the crown first') ? 'hunter' : 'days';
}

function median(values: readonly number[]): number {
  if (values.length === 0) return NaN;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)]!;
}

export function completionShare(runs: readonly QuestRun[]): number {
  return runs.filter((run) => run.completed).length / Math.max(1, runs.length);
}

export function summariseQuests(runs: readonly QuestRun[]): string {
  const f = (n: number) => (Number.isNaN(n) ? '-' : n.toFixed(1));
  const lines: string[] = [];
  for (const goal of QUEST_GOALS) {
    const mine = runs.filter((run) => run.goal === goal);
    if (mine.length === 0) continue;
    const ends = new Map<string, number>();
    for (const run of mine) ends.set(run.endedBy, (ends.get(run.endedBy) ?? 0) + 1);
    const wins = mine.filter((run) => run.completed);
    lines.push(
      `${goal.padEnd(14)} runs ${mine.length}  completed ${(100 * completionShare(mine)).toFixed(1)} %  ` +
        `won-in-minutes median ${f(median(wins.map((run) => run.minutes)))}  days median ${f(median(wins.map((run) => run.days)))}  ` +
        `ends ${[...ends].map(([how, n]) => `${how} ${n}`).join(', ')}`,
    );
  }
  return lines.join('\n');
}
