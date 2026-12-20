import { describe, expect, it } from 'vitest';
import { act } from './act';
import { createRng } from '@usr-games/kit';
import { newGame } from './game';
import { options } from './test-helpers';
import { canDescend } from './stairs';
import type { Action, GameState, Role } from './types';
import { HEIGHT, WIDTH } from './types';
import { passable } from './world';

const ROLES: Role[] = ['tourist', 'caver', 'brawler', 'knight', 'hunter', 'mage'];

function randomAction(state: GameState, rng: ReturnType<typeof createRng>): Action {
  const roll = rng.int(0, 99);
  const bag = state.hero.inventory;
  const pick = (prefix: string) => {
    const found = bag.filter((i) => i.type.startsWith(prefix));
    return found.length > 0 ? found[rng.int(0, found.length - 1)]! : null;
  };
  if (roll < 70) return { type: 'move', dx: rng.int(-1, 1), dy: rng.int(-1, 1) };
  if (roll < 76) return { type: 'search' };
  if (roll < 80) return { type: 'wait' };
  if (roll < 84) return { type: 'pickUp' };
  if (roll < 86 && canDescend(state)) return { type: 'descend' };
  if (roll < 88) return { type: 'ascend' };
  if (roll < 91) {
    const food = pick('food:');
    if (food) return { type: 'eat', item: food.id };
  }
  if (roll < 94) {
    const potion = pick('potion:');
    if (potion) return { type: 'quaff', item: potion.id };
  }
  if (roll < 96) {
    const scroll = pick('scroll:');
    if (scroll) return { type: 'read', item: scroll.id };
  }
  if (roll < 98) {
    const thing = bag[rng.int(0, Math.max(0, bag.length - 1))];
    if (thing) return { type: 'throw', item: thing.id, dx: rng.int(-1, 1), dy: rng.int(-1, 1) };
  }
  return { type: 'wait' };
}

function assertValid(state: GameState): void {
  const floor = state.floors[state.depth]!;
  expect(Number.isFinite(state.hero.hp)).toBe(true);
  expect(state.hero.x).toBeGreaterThanOrEqual(0);
  expect(state.hero.x).toBeLessThan(WIDTH);
  expect(state.hero.y).toBeGreaterThanOrEqual(0);
  expect(state.hero.y).toBeLessThan(HEIGHT);
  expect(passable(floor, state.hero.x, state.hero.y)).toBe(true);
  if (state.status === 'playing') expect(state.hero.hp).toBeGreaterThan(0);
  if (state.hero.hp > state.hero.hpMax) expect(state.status).not.toBe('playing');
  const occupied = new Set<number>();
  for (const m of floor.monsters) {
    expect(passable(floor, m.x, m.y)).toBe(true);
    const cell = m.y * WIDTH + m.x;
    expect(occupied.has(cell)).toBe(false);
    occupied.add(cell);
    expect(m.hp).toBeGreaterThan(0);
  }
  for (const item of state.hero.inventory) expect(item.quantity).toBeGreaterThan(0);
  expect(state.hero.worn.every((id) => state.hero.inventory.some((i) => i.id === id))).toBe(true);
  expect(
    state.hero.wielded === null || state.hero.inventory.some((i) => i.id === state.hero.wielded),
  ).toBe(true);
}

describe('sanity bot', () => {
  it('plays 300 turns of random legal actions on twenty seeds without breaking', () => {
    for (let n = 0; n < 20; n += 1) {
      let state = newGame(options(`bot-${n}`, { role: ROLES[n % ROLES.length]! }));
      const rng = createRng(`bot-actions-${n}`);
      for (let step = 0; step < 300 && state.status === 'playing'; step += 1) {
        const result = act(state, randomAction(state, rng));
        state = result.state;
        assertValid(state);
      }
    }
  });

  it('keeps act fast on full-size floors', () => {
    let state = newGame(options('speed', { role: 'knight' }));
    state.hero.hp = state.hero.hpMax = 99999;
    const rng = createRng('speed-actions');
    const started = performance.now();
    let actions = 0;
    for (let step = 0; step < 400; step += 1) {
      state = act(state, { type: 'move', dx: rng.int(-1, 1), dy: rng.int(-1, 1) }).state;
      actions += 1;
    }
    const perAction = (performance.now() - started) / actions;
    expect(perAction).toBeLessThan(5);
  });
});
