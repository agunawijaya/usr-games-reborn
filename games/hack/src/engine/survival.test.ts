import { describe, expect, it } from 'vitest';
import { act } from './act';
import { hungerState } from './hunger';
import { lanternRadius, oilState, OIL_FULL } from './oil';
import { arena, giveItem } from './test-helpers';
import { OIL_FLASK_KEY } from './extras';
import { displayName } from './display';
import { experienceFor } from './combat';
import { experienceForNextLevel } from './hero';
import { monsterData } from './tables';
import { newGame } from './game';
import { options } from './test-helpers';
import { EXPEDITION_TUNING } from './tuning';

describe('hunger', () => {
  it('uses the original thresholds', () => {
    expect(hungerState(1001)).toBe('satiated');
    expect(hungerState(1000)).toBe('fed');
    expect(hungerState(151)).toBe('fed');
    expect(hungerState(150)).toBe('hungry');
    expect(hungerState(51)).toBe('hungry');
    expect(hungerState(50)).toBe('weak');
    expect(hungerState(1)).toBe('weak');
    expect(hungerState(0)).toBe('fainting');
    expect(hungerState(-40)).toBe('fainting');
  });

  it('starts at 900 and falls by one a turn, with an event at each threshold', () => {
    let state = arena('hunger');
    state.hero.hp = state.hero.hpMax = 9999;
    expect(state.hero.nutrition).toBe(900);
    state.hero.nutrition = 152;
    const seen: string[] = [];
    for (let n = 0; n < 110; n += 1) {
      const result = act(state, { type: 'wait' });
      state = result.state;
      for (const e of result.events) if (e.type === 'hunger') seen.push(e.state);
    }
    expect(seen.slice(0, 2)).toEqual(['hungry', 'weak']);
    expect(state.hero.nutrition).toBeLessThan(50);
  });

  it('weakness costs a point of strength, which comes back with a meal', () => {
    let state = arena('weak');
    state.hero.hp = state.hero.hpMax = 9999;
    state.hero.nutrition = 52;
    const before = state.hero.strength;
    for (let n = 0; n < 5; n += 1) state = act(state, { type: 'wait' }).state;
    expect(state.hero.strength).toBe(before - 1);
    const ration = giveItem(state, 'food:food ration');
    state = act(state, { type: 'eat', item: ration.id }).state;
    expect(state.hero.strength).toBe(before);
  });

  it('starves to death far enough below zero', () => {
    let state = arena('starving');
    state.hero.hp = state.hero.hpMax = 9999;
    state.hero.nutrition = -(200 + 25 * state.hero.level) + 3;
    for (let n = 0; n < 400 && state.status === 'playing'; n += 1)
      state = act(state, { type: 'wait' }).state;
    expect(state.status).toBe('dead');
    expect(state.death).toEqual({ by: 'hunger', depth: 1 });
  });

  it('eating passes time for the food delay and adds its nutrition', () => {
    const state = arena('eat');
    state.hero.nutrition = 300;
    const ration = giveItem(state, 'food:food ration');
    const result = act(state, { type: 'eat', item: ration.id });
    expect(result.events.find((e) => e.type === 'ate')).toBeTruthy();
    expect(result.state.hero.nutrition).toBeGreaterThan(300 + 700 - 20);
    expect(result.state.turn).toBeGreaterThan(state.turn + 4);
    expect(result.state.hero.inventory.some((i) => i.id === ration.id)).toBe(false);
  });
});

describe('lantern oil', () => {
  it('shrinks the lantern radius by the thresholds', () => {
    expect([1000, 401, 400, 201, 200, 81, 80, 1, 0].map(lanternRadius)).toEqual([
      5, 5, 4, 4, 3, 3, 2, 2, 1,
    ]);
    expect([1000, 201, 200, 81, 80, 1, 0].map(oilState)).toEqual([
      'full',
      'full',
      'low',
      'low',
      'flickering',
      'flickering',
      'out',
    ]);
  });

  it('burns one a turn and announces each threshold once', () => {
    let state = arena('oil');
    state.hero.hp = state.hero.hpMax = 9999;
    expect(state.hero.oil).toBe(OIL_FULL);
    state.hero.oil = 83;
    const seen: string[] = [];
    for (let n = 0; n < 90; n += 1) {
      const result = act(state, { type: 'wait' });
      state = result.state;
      for (const e of result.events) if (e.type === 'oil') seen.push(e.state);
    }
    expect(seen).toEqual(['flickering', 'out']);
    expect(state.hero.oil).toBe(0);
  });

  it('is topped up by a flask, capped at a full lantern', () => {
    const state = arena('refill');
    state.hero.oil = 300;
    const flasks = giveItem(state, OIL_FLASK_KEY, { quantity: 3, enchantment: 600 });
    const once = act(state, { type: 'refill', item: flasks.id });
    expect(once.events).toContainEqual({ type: 'refilled', oil: 900 });
    expect(once.state.hero.oil).toBe(899);
    expect(once.state.hero.inventory.find((i) => i.id === flasks.id)!.quantity).toBe(2);
    const twice = act(once.state, { type: 'refill', item: flasks.id });
    expect(twice.state.hero.oil).toBeLessThanOrEqual(OIL_FULL);
    const topped = { ...twice.state, hero: { ...twice.state.hero, oil: OIL_FULL } };
    const full = act(topped, { type: 'refill', item: flasks.id });
    expect(full.events).toEqual([{ type: 'nothingHappens', why: 'lanternFull' }]);
  });

  it('has a named flask in the item list', () => {
    const state = arena('names');
    const flask = giveItem(state, OIL_FLASK_KEY);
    expect(displayName(state, flask)).toEqual({ name: 'Flask of lantern oil', known: true });
  });
});

describe('experience', () => {
  it('follows the original formulas', () => {
    expect([1, 2, 3, 4].map(experienceForNextLevel)).toEqual([10, 20, 40, 80]);
    expect(experienceFor(monsterData('jackal'))).toBe(1);
    expect(experienceFor(monsterData('giant ant'))).toBe(1 + 3 * 3 + 2 * 3);
    expect(experienceFor(monsterData('minotaur'))).toBe(1 + 15 * 15 + 50);
  });

  it('the hero starts as the kit says', () => {
    const classic = newGame(options('kit', { role: 'tourist', mode: 'classic' }));
    expect(classic.hero).toMatchObject({ hp: 10, level: 1, nutrition: 900, oil: 1000 });
    expect(
      classic.hero.inventory.filter((i) => i.type === 'potion:extra healing')[0]!.quantity,
    ).toBe(2);
    expect(classic.hero.gold).toBeGreaterThan(0);
    const expedition = newGame(options('kit', { role: 'tourist', mode: 'expedition' }));
    expect(expedition.hero).toMatchObject({
      hp: 10 + EXPEDITION_TUNING.startingHpBonus,
      level: 1,
      nutrition: 900,
      oil: 1000,
    });
    const caver = newGame(options('kit', { role: 'caver' }));
    expect(caver.hero.fast && caver.hero.stealth).toBe(true);
  });
});
