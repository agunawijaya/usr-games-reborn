import type { Ctx } from './context';
import { extrasOf } from './extras';
import { objectData } from './tables';
import type { GameState } from './types';

/** `more_experienced` (hack.do.c:553): the score keeps four times the experience, plus bonuses. */
export function addScoreExperience(ctx: Ctx, experience: number, bonus = 0): void {
  const extras = extrasOf(ctx.state);
  extras.scoreExperience = (extras.scoreExperience ?? 0) + 4 * experience + bonus;
}

/** What each part of the final score is worth (`done`, hack.end.c:176 and 230). */
export interface ScoreParts {
  /** Four times the experience earned, plus ten for each thing first identified by use. */
  experience: number;
  /** Gold gained since the start; a hero who died keeps nine tenths of it. */
  gold: number;
  /** Fifty for each floor reached. */
  depth: number;
  /** One thousand a floor below the twentieth, ten thousand once below the thirtieth. */
  deepBonus: number;
  /** Gems carried out of the dungeon, at their value. */
  gems: number;
  /** Five thousand for the Amulet of Yendor, two for a copy. */
  amulet: number;
  /** Hit points of the pets that came out alive with the hero. */
  pets: number;
  /** The whole sum is doubled when the real Amulet is carried out. */
  doubled: boolean;
  total: number;
}

export function deepestFloor(state: GameState): number {
  return Math.max(extrasOf(state).maxDepth ?? 1, state.depth);
}

const REAL_AMULET_VALUE = 5000;
const COPY_VALUE = 2;

/** True when the Amulet in hand is the real one (`spe >= 0`; a ghost's copy carries -1). */
export function isRealAmulet(item: { type: string; enchantment: number }): boolean {
  return item.type === 'amulet:amulet of Yendor' && item.enchantment >= 0;
}

/**
 * `done` (hack.end.c:176): the score of a run, in the parts the results card shows. Works on any
 * state; the escape-only parts (gems, Amulet, pets) count only once the hero has got out.
 */
export function scoreParts(state: GameState): ScoreParts {
  const extras = extrasOf(state);
  const escaped = state.status === 'escaped';
  const gained = Math.max(0, state.hero.gold - (extras.startGold ?? 0));
  const gold = state.status === 'dead' ? gained - Math.trunc(gained / 10) : gained;
  const floors = deepestFloor(state);
  const depth = 50 * floors;
  const deepBonus = floors > 20 ? 1000 * (floors > 30 ? 10 : floors - 20) : 0;

  let gems = 0;
  let amulet = 0;
  let carriesReal = false;
  let pets = 0;
  if (escaped) {
    for (const item of state.hero.inventory) {
      const data = objectData(item.type);
      if (data?.objectClass === 'gem') gems += item.quantity * (data.gemValue ?? 0);
      if (item.type === 'amulet:amulet of Yendor') {
        carriesReal ||= isRealAmulet(item);
        amulet += isRealAmulet(item) ? REAL_AMULET_VALUE : COPY_VALUE;
      }
    }
    for (const monster of state.floors[state.depth]?.monsters ?? []) {
      if (monster.tame && escapedWithHero(state, monster)) pets += monster.hp;
    }
  }
  const experience = extras.scoreExperience ?? 0;
  const sum = experience + gold + depth + deepBonus + gems + amulet + pets;
  const doubled = escaped && carriesReal;
  return {
    experience,
    gold,
    depth,
    deepBonus,
    gems,
    amulet,
    pets,
    doubled,
    total: doubled ? 2 * sum : sum,
  };
}

/** `keepdogs` at the exit: tame creatures next to the hero walk out with them. */
function escapedWithHero(
  state: GameState,
  monster: { x: number; y: number; asleep: boolean },
): boolean {
  const { hero } = state;
  const near = (monster.x - hero.x) ** 2 + (monster.y - hero.y) ** 2 < 3;
  return near && !monster.asleep;
}

/** The score as one number. */
export function scoreOf(state: GameState): number {
  return scoreParts(state).total;
}
