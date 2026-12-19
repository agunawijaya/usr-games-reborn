import { createRng } from '@usr-games/kit';
import { describe, expect, it } from 'vitest';
import { perform } from './saga';
import { randomAction, sagaFor } from './saga-fixtures';
import type { Action, SagaState } from './types';
import { pointIn } from './world';

const SEEDS = Array.from({ length: 10 }, (_, n) => `fuzz-realm-${n}`);
const STEPS = 400;

const ANY_ACTIONS: Action[] = [
  { kind: 'rest' },
  { kind: 'walk', u: 0.4, v: 0.4 },
  { kind: 'cross', edge: 'north' },
  { kind: 'seek-fight' },
  { kind: 'card', card: 'strike' },
  { kind: 'wits-answer', option: 0 },
  { kind: 'choose', option: 'help' },
  { kind: 'leave' },
];

function checkInvariants(state: SagaState, step: number): void {
  const { hero, place } = state;
  const where = `step ${step}`;
  expect(Number.isFinite(hero.energy), where).toBe(true);
  expect(hero.energy, where).toBeLessThanOrEqual(hero.maxEnergy + hero.shield + 1e-9);
  expect(hero.gold, where).toBeGreaterThanOrEqual(0);
  expect(hero.gems, where).toBeGreaterThanOrEqual(0);
  expect(hero.mana, where).toBeGreaterThanOrEqual(0);
  expect(place.u, where).toBeGreaterThan(0);
  expect(place.u, where).toBeLessThan(1);
  expect(place.v, where).toBeGreaterThan(0);
  expect(place.v, where).toBeLessThan(1);
  const point = pointIn(place.cell, place.u, place.v);
  expect(hero.x, where).toBeCloseTo(point.x, 6);
  expect(hero.y, where).toBeCloseTo(point.y, 6);
  const treasureQuestion = state.fight?.treasureOffer && state.pending?.id.startsWith('treasure:');
  if (state.fight && state.pending) expect(treasureQuestion, where).toBeTruthy();
}

describe('random play never breaks the rules', () => {
  it.each(SEEDS)('%s: 400 random actions keep every invariant', (seed) => {
    const picker = createRng(`${seed}:picker`);
    let state = sagaFor(seed);
    for (let step = 0; step < STEPS; step++) {
      state = perform(state, randomAction(state, picker)).state;
      checkInvariants(state, step);
      if (state.ended) break;
    }
  });

  it.each(SEEDS)('%s: once the tale has ended, every action is refused', (seed) => {
    const picker = createRng(`${seed}:picker`);
    let state = sagaFor(seed, 'mage');
    state = { ...state, hero: { ...state.hero, energy: 1, maxEnergy: 1, strength: 1, might: 1 } };
    for (let step = 0; step < STEPS && !state.ended; step++) {
      state = perform(state, randomAction(state, picker)).state;
    }
    if (!state.ended) return;
    for (const action of ANY_ACTIONS) {
      const outcome = perform(state, action);
      expect(outcome.happenings.map((h) => h.kind)).toEqual(['refused']);
      expect(outcome.state).toEqual(state);
    }
  });
});
