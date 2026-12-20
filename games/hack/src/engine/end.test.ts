import { describe, expect, it } from 'vitest';
import { act } from './act';
import { extrasOf } from './extras';
import { scoreOf, scoreParts } from './score';
import { addMonster, addPet, arena, giveItem, monster } from './test-helpers';
import type { GameState, Item } from './types';

function amulet(overrides: Partial<Item> = {}): Item {
  return {
    id: 0,
    type: 'amulet:amulet of Yendor',
    quantity: 1,
    enchantment: 0,
    cursed: false,
    known: false,
    ...overrides,
  };
}

function onFirstStairs(seed: string): GameState {
  const state = arena(seed);
  state.hero.x = 6;
  state.hero.y = 6;
  return state;
}

describe('the Amulet', () => {
  it('picking it up is a typed moment of its own, and the hero then carries it', () => {
    const state = arena('amulet-up');
    state.floors[1]!.items.push({ item: { ...amulet(), id: 77 }, x: 10, y: 10 });
    const { state: after, events } = act(state, { type: 'pickUp' });
    expect(after.carriesAmulet).toBe(true);
    const moment = events.find((e) => e.type === 'amuletTaken');
    expect(moment).toMatchObject({ type: 'amuletTaken', fromFloor: true });
    expect(events.findIndex((e) => e.type === 'pickedUp')).toBeLessThan(events.indexOf(moment!));
  });

  it('a copy (the kind a ghost leaves, or a wish gives) is not the Amulet', () => {
    const state = arena('amulet-copy');
    state.floors[1]!.items.push({ item: { ...amulet({ enchantment: -1 }), id: 77 }, x: 10, y: 10 });
    expect(act(state, { type: 'pickUp' }).state.carriesAmulet).toBe(false);
  });

  it('carried up to the first floor and out of the up stairs ends the run as escaped', () => {
    const state = onFirstStairs('amulet-out');
    giveItem(state, 'amulet:amulet of Yendor', { enchantment: 0 });
    state.carriesAmulet = true;
    const { state: after, events } = act(state, { type: 'ascend' });
    expect(after.status).toBe('escaped');
    expect(events).toContainEqual(expect.objectContaining({ type: 'escaped', withAmulet: true }));
    expect(act(after, { type: 'wait' }).state).toBe(after);
  });

  it('the stairs out are open to a hero without it, as in the original, for a smaller score', () => {
    const state = onFirstStairs('bare-out');
    const bare = act(state, { type: 'ascend' });
    expect(bare.state.status).toBe('escaped');
    const withIt = onFirstStairs('bare-out');
    giveItem(withIt, 'amulet:amulet of Yendor', { enchantment: 0 });
    const carried = act(withIt, { type: 'ascend' });
    expect(scoreOf(carried.state)).toBeGreaterThan(scoreOf(bare.state) * 2);
  });

  it('a hero held by something cannot leave, and one overloaded cannot climb', () => {
    const held = onFirstStairs('held-out');
    held.hero.hp = held.hero.hpMax = 5000;
    extrasOf(held).heldBy = 99;
    addMonster(held, monster({ id: 99, kind: 'owlbear', x: 7, y: 6 }));
    const stuck = act(held, { type: 'ascend' });
    expect(stuck.events).toContainEqual({ type: 'nothingHappens', why: 'held' });
    expect(stuck.state.status).toBe('playing');

    const heavy = onFirstStairs('heavy-out');
    giveItem(heavy, 'food:food ration', { quantity: 200 });
    const climb = act(heavy, { type: 'ascend' });
    expect(climb.events).toEqual([{ type: 'nothingHappens', why: 'tooHeavyToClimb' }]);
  });
});

describe('the score', () => {
  it('counts four times the experience earned, and ten for a first identification', () => {
    const state = arena('score-exp');
    addMonster(
      state,
      monster({ id: 50, kind: 'giant rat', x: 11, y: 10, hp: 1, hpMax: 1, asleep: true }),
    );
    state.hero.level = 14;
    let current = state;
    for (let n = 0; n < 20 && current.floors[1]!.monsters.length > 0; n += 1) {
      current = act(current, { type: 'move', dx: 1, dy: 0, attack: true }).state;
    }
    expect(scoreParts(current).experience).toBe(4 * (1 + 0));
    const potion = giveItem(current, 'potion:healing');
    const after = act(current, { type: 'quaff', item: potion.id }).state;
    expect(scoreParts(after).experience).toBe(4 + 10);
  });

  it('adds gold gained since the start and fifty a floor, and a dead hero loses a tenth of the gold', () => {
    const state = arena('score-gold');
    extrasOf(state).startGold = 100;
    state.hero.gold = 1100;
    extrasOf(state).maxDepth = 4;
    state.depth = 1;
    expect(scoreParts(state)).toMatchObject({ gold: 1000, depth: 200, deepBonus: 0 });
    state.status = 'dead';
    expect(scoreParts(state).gold).toBe(900);
  });

  it('pays a thousand a floor below the twentieth and ten thousand below the thirtieth', () => {
    const state = arena('score-deep');
    extrasOf(state).maxDepth = 25;
    expect(scoreParts(state).deepBonus).toBe(5000);
    extrasOf(state).maxDepth = 35;
    expect(scoreParts(state).deepBonus).toBe(10000);
  });

  it('counts gems, the Amulet and the pets that came out, and doubles it all for the real Amulet', () => {
    const state = arena('score-escape');
    extrasOf(state).startGold = state.hero.gold;
    state.hero.inventory = [];
    giveItem(state, 'gem:diamond', { quantity: 2 });
    giveItem(state, 'gem:worthless piece of white glass');
    addPet(state, 11, 10);
    state.status = 'escaped';
    const plain = scoreParts(state);
    expect(plain.gems).toBe(8000);
    expect(plain.pets).toBe(12);
    expect(plain.amulet).toBe(0);
    expect(plain.doubled).toBe(false);

    giveItem(state, 'amulet:amulet of Yendor', { enchantment: 0 });
    const real = scoreParts(state);
    expect(real.amulet).toBe(5000);
    expect(real.doubled).toBe(true);
    expect(real.total).toBe(
      2 * (real.experience + real.gold + real.depth + real.deepBonus + 8000 + 5000 + 12),
    );

    state.hero.inventory.pop();
    giveItem(state, 'amulet:amulet of Yendor', { enchantment: -1 });
    const copy = scoreParts(state);
    expect(copy.amulet).toBe(2);
    expect(copy.doubled).toBe(false);
  });

  it('gems and pets only count once the hero is out', () => {
    const state = arena('score-living');
    giveItem(state, 'gem:diamond');
    expect(scoreParts(state).gems).toBe(0);
  });
});

describe('fortune cookies', () => {
  it('eating one gives a line number out of a hundred and fifty', () => {
    const seen = new Set<number>();
    for (let n = 0; n < 60; n += 1) {
      const state = arena(`fortune-${n}`);
      const cookie = giveItem(state, 'food:fortune cookie');
      const { events } = act(state, { type: 'eat', item: cookie.id });
      const fortune = events.find((e) => e.type === 'fortune');
      expect(fortune).toBeDefined();
      if (fortune && fortune.type === 'fortune') {
        expect(fortune.index).toBeGreaterThanOrEqual(0);
        expect(fortune.index).toBeLessThan(150);
        seen.add(fortune.index);
      }
    }
    expect(seen.size).toBeGreaterThan(30);
  });

  it('a blind hero cannot read the slip', () => {
    const state = arena('fortune-blind');
    state.hero.blinded = 20;
    const cookie = giveItem(state, 'food:fortune cookie');
    const { events } = act(state, { type: 'eat', item: cookie.id });
    expect(events.some((e) => e.type === 'fortune')).toBe(false);
    expect(events).toContainEqual({ type: 'nothingHappens', why: 'fortuneUnread' });
  });
});
