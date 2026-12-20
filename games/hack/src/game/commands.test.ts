import { describe, expect, it } from 'vitest';
import { extrasOf } from '../engine/extras';
import { addMonster, arena, giveItem, item, monster } from '../engine/test-helpers';
import type { ShopkeeperState } from '../engine/types';
import {
  aimNeed,
  choosesLanding,
  directionToward,
  guardWaiting,
  iceBoxMoves,
  isGuardName,
  itemActions,
  owesKeeper,
} from './commands';

const commandsFor = (type: string) => {
  const state = arena();
  const held = giveItem(state, type);
  return itemActions(state, held, true).map((a) => a.command);
};

const keeperState = (overrides: Partial<ShopkeeperState>): ShopkeeperState => ({
  depth: 1,
  roomIndex: 0,
  kind: 'general' as ShopkeeperState['kind'],
  nameIndex: 0,
  post: { x: 30, y: 10 },
  door: { x: 31, y: 10 },
  bill: [],
  cash: 100,
  robbed: 0,
  following: false,
  visits: 1,
  ...overrides,
});

describe('what an item offers', () => {
  it('lets a wand be zapped and engraved with', () => {
    expect(commandsFor('wand:striking')).toEqual(['zap', 'engrave', 'throw', 'drop']);
  });

  it('offers a ring to put on, and to remove once it is worn', () => {
    const state = arena();
    const ring = giveItem(state, 'ring:regeneration');
    expect(itemActions(state, ring, true).map((a) => a.command)).toContain('putOn');
    state.hero.rings = { left: ring.id, right: null };
    const worn = itemActions(state, ring, true).map((a) => a.command);
    expect(worn).toContain('remove');
    expect(worn).not.toContain('putOn');
  });

  it('applies tools, but fills the lantern from the oil flask and splits the ice box', () => {
    expect(commandsFor('tool:pick-axe')).toContain('apply');
    expect(commandsFor('tool:flask of oil')).toContain('refill');
    expect(commandsFor('tool:flask of oil')).not.toContain('apply');
    expect(commandsFor('tool:ice box')).toEqual(expect.arrayContaining(['iceIn', 'iceOut']));
  });

  it('lets anything be thrown', () => {
    expect(commandsFor('potion:healing')).toContain('throw');
  });
});

describe('which way', () => {
  it('asks for a direction only where the engine reads one', () => {
    expect(aimNeed(item('wand:striking'), 'zap')).toEqual({ vertical: true });
    expect(aimNeed(item('wand:light'), 'zap')).toBeNull();
    expect(aimNeed(item('tool:pick-axe'), 'apply')).toEqual({ vertical: true });
    expect(aimNeed(item('tool:expensive camera'), 'apply')).toEqual({ vertical: true });
    expect(aimNeed(item('tool:whistle'), 'apply')).toBeNull();
    expect(aimNeed(item('potion:healing'), 'throw')).toEqual({ vertical: false });
  });

  it('turns a clicked tile on one of the eight lines into a step', () => {
    const from = { x: 10, y: 10 };
    expect(directionToward(from, { x: 14, y: 10 })).toEqual([1, 0]);
    expect(directionToward(from, { x: 8, y: 12 })).toEqual([-1, 1]);
    expect(directionToward(from, { x: 12, y: 11 })).toBeNull();
    expect(directionToward(from, from)).toBeNull();
  });
});

describe('the ice box', () => {
  it('puts carried food in and takes the contents out', () => {
    const state = arena();
    const box = giveItem(state, 'tool:ice box', { contents: [item('food:tin', { id: 900 })] });
    const apple = giveItem(state, 'food:apple');
    giveItem(state, 'potion:healing');
    expect(iceBoxMoves(state, box, 'iceIn')).toEqual({ put: [apple.id] });
    expect(iceBoxMoves(state, box, 'iceOut')).toEqual({ take: [900] });
  });
});

describe('moments the engine waits on', () => {
  it('knows when a keeper is owed', () => {
    const state = arena();
    expect(owesKeeper(state)).toBe(false);
    const keeper = addMonster(
      state,
      monster({ id: 500, kind: 'shopkeeper', x: 11, y: 10, shop: keeperState({}) }),
    );
    expect(owesKeeper(state)).toBe(false);
    keeper.shop!.bill = [{ itemId: 1, price: 20, quantity: 1, usedUp: false }];
    expect(owesKeeper(state)).toBe(true);
    keeper.x = 30;
    expect(owesKeeper(state)).toBe(false);
    extrasOf(state).places.shopRoom = 0;
    expect(owesKeeper(state)).toBe(true);
  });

  it('sees the guard waiting and only accepts a name starting with a letter', () => {
    const state = arena();
    expect(guardWaiting(state)).toBe(false);
    extrasOf(state).places.guardQuestionOpen = true;
    expect(guardWaiting(state)).toBe(true);
    expect(isGuardName('Mina')).toBe(true);
    expect(isGuardName('  Zoë ')).toBe(true);
    expect(isGuardName('7up')).toBe(false);
    expect(isGuardName('   ')).toBe(false);
  });

  it('offers a chosen landing only for a known teleport scroll with control', () => {
    const state = arena();
    const scroll = giveItem(state, 'scroll:teleportation');
    expect(choosesLanding(state, scroll, true)).toBe(false);
    state.hero.rings = { left: giveItem(state, 'ring:teleport control').id, right: null };
    expect(choosesLanding(state, scroll, true)).toBe(true);
    expect(choosesLanding(state, scroll, false)).toBe(false);
  });
});
