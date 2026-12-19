import { createRng } from '@usr-games/kit';
import { adjustStats, experienceLevel } from './adventurer';
import { RULES, baseParams, goalParams, questGoalFor } from './quest-goals';
import type { QuestGoalId, QuestParams, QuestState } from './quest-types';
import { cellOfRival } from './rivals/views';
import { newSaga } from './saga';
import type { Adventurer, SagaState } from './types';
import { cellCentre } from './world';

/**
 * Quest mode: a twenty to thirty minute run with one clear goal in a seeded realm. The goal, its
 * numbers, the realm and its rivals all come from the seed, so the Daily Quest gives everyone the
 * same day. The hero's class and look are the player's own.
 */

export { QUEST_GOALS, questGoalFor, questStartCell } from './quest-goals';
export {
  RING_EMOJI,
  alliesOf,
  offsetWords,
  questDaysLeft,
  questDaysUsed,
  questProgress,
  questTally,
  questShareLine,
  questTarget,
  questMarks,
  questTitle,
  settleQuest,
} from './quest-settle';
export type { QuestMark } from './quest-settle';
export type { QuestGoalId, QuestParams, QuestProgressView, QuestState } from './quest-types';

/** The experience a hero needs to stand at `level`: the original's curve, read backwards. */
export function experienceFor(level: number): number {
  let experience = Math.ceil(1000 * Math.pow(level, 1 / 0.4875));
  while (experienceLevel(experience) < level) experience = Math.ceil(experience * 1.001);
  return experience;
}

/** The hero as the quest begins: set down at the seed's start cell, raised to the start level, with a purse. */
function heroAtStart(seed: string, source: Adventurer, params: QuestParams): Adventurer {
  const hero = structuredClone(source);
  const start = cellCentre(params.startCell);
  hero.x = start.x;
  hero.y = start.y;
  hero.experience = Math.max(hero.experience, experienceFor(params.startLevel));
  hero.gold = Math.max(hero.gold, params.startGold);
  adjustStats(hero, createRng(`${seed}:quest:raise`));
  return hero;
}

function questOf(params: QuestParams, goal: QuestGoalId, startedDay: number): QuestState {
  return {
    goal,
    params,
    progress: {
      reachedRing: false,
      hunterCell: null,
      crownFound: false,
      championBeaten: false,
      friends: [],
      mostAllies: 0,
    },
    startedDay,
    deadlineDay: startedDay + params.days - 1,
    outcome: null,
    endedDay: null,
  };
}

/** The champion and the crown's hunter are named by the quest, so the hero has heard of them. */
function introduceNamedRivals(state: SagaState, params: QuestParams): void {
  const ids = [params.championId, params.hunter?.rivalId].filter(
    (id): id is string => id !== undefined,
  );
  for (const id of ids) {
    const rival = state.realm.rivals.find((candidate) => candidate.adventurer.id === id)!;
    state.realm.known[id] = {
      metOn: null,
      lastSeen: { cell: cellOfRival(rival), day: state.clock.day, how: 'heard' },
      lastSaid: null,
    };
  }
}

/** Gear a shopper of this level would own: the bot's own rule of thumb, scaled by `share`. */
function gearFor(level: number, share: number): { sword: number; shield: number } {
  return { sword: Math.round(share * (level + 2)), shield: Math.round(share * 6 * (level + 3)) };
}

/** The champion is raised above the hero and armed, so the hero has to train before the duel is fair. */
function raiseChampion(state: SagaState, params: QuestParams): void {
  const champion = state.realm.rivals.find((rival) => rival.adventurer.id === params.championId)!;
  const level = params.startLevel + RULES.championLevelGap;
  const adventurer = champion.adventurer;
  adventurer.experience = Math.max(adventurer.experience, experienceFor(level));
  const rng = createRng(`${state.seed}:quest:champion`);
  adjustStats(adventurer, rng);
  const gear = gearFor(level, RULES.championGear);
  adventurer.sword = Math.max(adventurer.sword, gear.sword);
  adventurer.shield = Math.max(adventurer.shield, gear.shield);
  adjustStats(adventurer, rng);
  adventurer.energy = adventurer.maxEnergy + adventurer.shield;
}

/**
 * A new quest. `template` picks the goal; left out, the seed picks it. Nothing in the goal depends
 * on the hero, so two heroes on the same seed play the same realm, rivals and goal.
 */
export function startQuest(seed: string, hero: Adventurer, template?: QuestGoalId): SagaState {
  const goal = template ?? questGoalFor(seed);
  const state = newSaga(seed, heroAtStart(seed, hero, baseParams(seed, goal)), 'quest');
  const params = goalParams(seed, goal, state.realm);
  state.quest = questOf(params, goal, state.clock.day);
  if (params.championId) raiseChampion(state, params);
  introduceNamedRivals(state, params);
  return state;
}
