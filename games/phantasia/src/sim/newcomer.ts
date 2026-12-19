import { createRng } from '@usr-games/kit';
import { cardInfo } from '../engine/combat';
import { currentScene } from '../engine/saga';
import { tradingPostStock } from '../engine/trading';
import { creatureThreat, threatOf, type ThreatBand } from '../engine/threat';
import { walkPlan, type Edge } from '../engine/travel';
import type { Action, SagaState, SceneLandmark } from '../engine/types';
import { cellKey } from '../engine/world';

/**
 * A bot that plays like a first-time player: it reads only what the screen shows (the danger band
 * of a creature, the cards' chances, energy, gold) and it is deliberately imperfect, sometimes
 * missing the escape it should take, sometimes skipping a rest. Every choice it makes goes
 * through `perform`, like the real interface.
 */

/** Chance of going to meet a creature it can see, by how the screen rates the danger. */
const ENGAGE_CHANCE: Record<ThreatBand, number> = {
  easy: 0.85,
  even: 0.85,
  hard: 0.4,
  deadly: 0.1,
};
const WITS_SOLVE_CHANCE = 0.75;
const FEINT_CHANCE = 0.15;
const BOLT_CHANCE = 0.3;
const SLIP_BELOW = 0.35;
const SLIP_NOTICED_CHANCE = 0.6;
const REST_BELOW = 0.5;
const REST_CHANCE = 0.7;
const HELP_AT_CART_CHANCE = 0.7;
const OUTWARD_BIAS = 0.55;
const BOLT_MANA = 3;
const ARRIVED = 0.06;
const ONE_EDGE: Record<Edge, { cx: number; cy: number }> = {
  north: { cx: 0, cy: 1 },
  south: { cx: 0, cy: -1 },
  east: { cx: 1, cy: 0 },
  west: { cx: -1, cy: 0 },
};

export interface Newcomer {
  next(state: SagaState): Action;
}

export function createNewcomer(seed: string): Newcomer {
  const rng = createRng(`${seed}:newcomer`);
  const decided = new Set<string>();
  const visited = new Set<string>();
  const avoided = new Set<string>();
  const fights = new Map<number, ThreatBand>();
  let heading: string | null = null;

  function chance(p: number): boolean {
    return rng.next() < p;
  }

  function pick<T>(items: readonly T[]): T {
    return items[Math.floor(rng.next() * items.length)]!;
  }

  function answerPending(state: SagaState): Action {
    const pending = state.pending!;
    const open = pending.options.filter((option) => option.available);
    if (pending.kind === 'trading-post') return shop(state);
    if (pending.id === 'treasure:transporter') return { kind: 'choose', option: 'no' };
    if (pending.id.startsWith('treasure:')) return { kind: 'choose', option: 'yes' };
    if (open.some((option) => option.id === 'help')) {
      return { kind: 'choose', option: chance(HELP_AT_CART_CHANCE) ? 'help' : 'walk-on' };
    }
    const accept = open.find((option) => option.id === 'accept');
    return { kind: 'choose', option: (accept ?? open[0] ?? pending.options[0]!).id };
  }

  /** The best sword the purse allows, else the best shield; then it leaves. */
  function shop(state: SagaState): Action {
    const stock = tradingPostStock(state.hero, state.hero.x);
    const wanted = ['sword', 'shield']
      .map((item) => stock.find((entry) => entry.item === item && entry.available))
      .find((entry) => entry !== undefined);
    if (!wanted) return { kind: 'leave' };
    return { kind: 'choose', option: `buy:${wanted.item}`, amount: wanted.maxQuantity };
  }

  function fightMove(state: SagaState): Action {
    const { fight, hero } = state;
    if (!fight) return { kind: 'leave' };
    if (fight.wits) {
      const { answer, options } = fight.wits;
      const option = chance(WITS_SOLVE_CHANCE) ? answer : (answer + 1) % options.length;
      return { kind: 'wits-answer', option };
    }
    const fightNumber = state.stats.fights;
    if (!fights.has(fightNumber)) {
      fights.set(fightNumber, threatOf(hero, fight.foe.monster, fight.circle).band);
    }
    const band = fights.get(fightNumber)!;
    const cards = cardInfo(fight, hero);
    const available = (id: string) => cards.find((card) => card.card === id)?.available === true;

    if ((band === 'hard' || band === 'deadly') && available('wits') && !fight.witsUsed) {
      return { kind: 'card', card: 'wits' };
    }
    if (hero.energy < SLIP_BELOW * hero.maxEnergy && chance(SLIP_NOTICED_CHANCE)) {
      return { kind: 'card', card: 'slip' };
    }
    const bolt = cards.find((card) => card.card === 'spell')?.spells?.find((s) => s.id === 'bolt');
    if (bolt?.available && chance(BOLT_CHANCE)) {
      return { kind: 'card', card: 'spell', spell: 'bolt', mana: Math.min(hero.mana, BOLT_MANA) };
    }
    if (chance(FEINT_CHANCE)) return { kind: 'card', card: 'feint' };
    return { kind: 'card', card: 'strike' };
  }

  function landmarkKey(state: SagaState, landmark: SceneLandmark): string {
    const cell = cellKey(state.place.cell);
    return landmark.kind === 'waymarker'
      ? `${cell}:${landmark.kind}`
      : `${cell}:${state.visits[cell]}:${landmark.kind}`;
  }

  function pathIsClear(state: SagaState, to: { u: number; v: number }): boolean {
    const creatures = currentScene(state).creatures.filter((c) => avoided.has(c.id));
    const plan = walkPlan(state.place, to, state.hero.level, creatures, [
      ...state.cleared,
      ...state.evaded,
    ]);
    return plan.noticedBy === null;
  }

  function exploreMove(state: SagaState): Action {
    const { hero } = state;
    const scene = currentScene(state);
    if (hero.energy < REST_BELOW * (hero.maxEnergy + hero.shield) && chance(REST_CHANCE)) {
      return { kind: 'rest' };
    }

    for (const creature of scene.creatures) {
      if (decided.has(creature.id) || state.cleared.includes(creature.id)) continue;
      if (state.evaded.includes(creature.id)) continue;
      decided.add(creature.id);
      const threat = creatureThreat(state, creature.id)!;
      if (chance(ENGAGE_CHANCE[threat.band])) return { kind: 'engage', creature: creature.id };
      avoided.add(creature.id);
    }

    for (const landmark of scene.landmarks) {
      if (!['trading-post', 'waymarker', 'cart'].includes(landmark.kind)) continue;
      const key = landmarkKey(state, landmark);
      if (visited.has(key)) continue;
      const near = Math.hypot(landmark.u - state.place.u, landmark.v - state.place.v) < ARRIVED;
      if (heading !== key && !near) {
        if (!pathIsClear(state, landmark)) {
          visited.add(key);
          continue;
        }
        heading = key;
        return { kind: 'walk', u: landmark.u, v: landmark.v };
      }
      visited.add(key);
      heading = null;
      return { kind: 'visit', landmark: landmark.kind };
    }
    return crossOn(state);
  }

  function crossOn(state: SagaState): Action {
    const scene = currentScene(state);
    const { cx, cy } = state.place.cell;
    const open = (Object.keys(ONE_EDGE) as Edge[]).filter((edge) => scene.exits[edge]);
    const distance = (edge: Edge) => Math.hypot(cx + ONE_EDGE[edge].cx, cy + ONE_EDGE[edge].cy);
    const outward = open.filter((edge) => distance(edge) > Math.hypot(cx, cy));
    const choices = outward.length > 0 && chance(OUTWARD_BIAS) ? outward : open;
    return { kind: 'cross', edge: pick(choices) };
  }

  return {
    next(state) {
      if (state.pending) return answerPending(state);
      if (state.fight) return fightMove(state);
      return exploreMove(state);
    },
  };
}
