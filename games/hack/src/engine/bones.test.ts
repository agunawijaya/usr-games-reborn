import { describe, expect, it } from 'vitest';
import { act } from './act';
import { bonesFit, makeBones, usedBones, withBones, type BonesRecord } from './bones';
import { extrasOf } from './extras';
import { newGame } from './game';
import { addPet, giveItem, options } from './test-helpers';
import type { GameState } from './types';

/** A well-mixed random state for trial number n (small integers make poor generator states). */
function rngOf(n: number): GameState['rng'] {
  return [Math.imul(n + 1, 2654435761) >>> 0, 0x9e3779b9, 0x85ebca6b, 0xc2b2ae35];
}

/** A game taken down the stairs to a floor, then ended by a death on it. */
function deadAt(
  seed: string,
  depth: number,
  mode: 'expedition' | 'classic' = 'expedition',
): GameState {
  let state = newGame(options(seed, { mode }));
  state.hero.hp = state.hero.hpMax = 100000;
  for (let floor = 1; floor < depth; floor += 1) {
    const current = state.floors[state.depth]!;
    state.hero.x = current.down!.x;
    state.hero.y = current.down!.y;
    state = act(state, { type: 'descend' }).state;
    state.hero.hp = state.hero.hpMax = 100000;
  }
  return state;
}

function die(state: GameState): GameState {
  return { ...state, status: 'dead', death: { by: 'jackal', depth: state.depth } };
}

function recordFrom(seedBase: string, depth: number): BonesRecord {
  for (let n = 0; n < 200; n += 1) {
    const state = deadAt(`${seedBase}-${n}`, depth);
    giveItem(state, 'ring:levitation');
    giveItem(state, 'amulet:amulet of Yendor', { enchantment: 0 });
    state.hero.gold = 500;
    const record = makeBones({ ...die(state), rng: rngOf(n) });
    if (record) return record;
  }
  throw new Error('no record in 200 tries');
}

describe('making bones', () => {
  it('only a dead hero leaves a record, and the first floor never does', () => {
    const state = deadAt('bones-alive', 4);
    expect(makeBones(state)).toBeNull();
    for (let n = 0; n < 30; n += 1) {
      expect(makeBones(die(deadAt(`bones-one-${n}`, 1)))).toBeNull();
    }
  });

  it('deeper floors leave a record more often', () => {
    const count = (depth: number) => {
      let made = 0;
      for (let n = 0; n < 60; n += 1) {
        const state = deadAt(`bones-rate-${depth}`, depth);
        made += makeBones({ ...die(state), rng: rngOf(n) }) ? 1 : 0;
      }
      return made;
    };
    expect(count(2)).toBeLessThan(count(8));
  });

  it('puts everything the hero carried, and a purse, on the death square, mostly cursed and aged', () => {
    const record = recordFrom('bones-loot', 4);
    const { floor } = record;
    const here = floor.items.filter(
      (e) => e.x === floor.monsters.find((m) => m.kind === 'ghost')!.x,
    );
    expect(here.some((e) => e.item.type === 'ring:levitation')).toBe(true);
    expect(here.some((e) => e.item.type === 'gold piece' && e.item.quantity >= 1 + 4 * 1)).toBe(
      true,
    );
    expect(floor.remembered).toEqual([]);
    expect(record.depth).toBe(4);
    expect(record.floorCount).toBe(12);
  });

  it('the real Amulet becomes a cursed copy, and a sleeping ghost waits at the spot', () => {
    const record = recordFrom('bones-ghost', 5);
    const copy = record.floor.items.find((e) => e.item.type === 'amulet:amulet of Yendor')!.item;
    expect(copy.enchantment).toBe(-1);
    expect(copy.cursed).toBe(true);
    const ghost = record.floor.monsters.find((m) => m.kind === 'ghost')!;
    expect(ghost.asleep).toBe(true);
    expect(ghost.ghostOf).toBe('Tester');
  });

  it('about four fifths of the belongings are cursed', () => {
    let cursed = 0;
    let total = 0;
    for (let n = 0; n < 120; n += 1) {
      const state = deadAt(`bones-curse-${n}`, 6);
      state.hero.inventory = [];
      for (let i = 0; i < 5; i += 1) giveItem(state, 'food:apple', { quantity: 1, enchantment: i });
      const record = makeBones({ ...die(state), rng: rngOf(n) });
      if (!record) continue;
      for (const e of record.floor.items.filter((x) => x.item.type === 'food:apple')) {
        total += 1;
        cursed += e.item.cursed ? 1 : 0;
      }
    }
    expect(total).toBeGreaterThan(50);
    expect(cursed / total).toBeGreaterThan(0.65);
    expect(cursed / total).toBeLessThan(0.95);
  });

  it("turns the dead hero's pet hostile", () => {
    for (let n = 0; n < 60; n += 1) {
      const state = deadAt(`bones-pet-${n}`, 6);
      addPet(state, state.hero.x + 1, state.hero.y);
      const record = makeBones({ ...die(state), rng: rngOf(n) });
      if (!record) continue;
      expect(record.floor.monsters.some((m) => m.tame || m.pet)).toBe(false);
      return;
    }
    throw new Error('no record');
  });

  it('is plain JSON that survives a round trip unchanged', () => {
    const record = recordFrom('bones-json', 5);
    expect(JSON.parse(JSON.stringify(record))).toEqual(record);
  });
});

describe('finding bones', () => {
  it('only fits a game with the same number of floors', () => {
    const record = recordFrom('bones-fit', 5);
    expect(bonesFit(newGame(options('fit')), record)).toBe(true);
    expect(bonesFit(newGame(options('fit', { mode: 'classic' })), record)).toBe(false);
    const other = withBones(newGame(options('fit', { mode: 'classic' })), record);
    expect(extrasOf(other).bones).toBeUndefined();
  });

  it('uses the record for its floor about one time in three, and then the record is spent', () => {
    const record = recordFrom('bones-find', 3);
    let used = 0;
    let ordinary = 0;
    for (let n = 0; n < 60; n += 1) {
      const fresh = newGame(options(`bones-new-${n}`));
      fresh.hero.hp = fresh.hero.hpMax = 100000;
      let state = withBones(fresh, record);
      for (let floor = 1; floor < 3; floor += 1) {
        const current = state.floors[state.depth]!;
        state.hero.x = current.down!.x;
        state.hero.y = current.down!.y;
        state = act(state, { type: 'descend' }).state;
        state.hero.hp = state.hero.hpMax = 100000;
      }
      expect(state.depth).toBe(3);
      const ghost = state.floors[3]!.monsters.find((m) => m.kind === 'ghost');
      if (usedBones(state).length > 0) {
        used += 1;
        expect(usedBones(state)).toEqual([record.id]);
        expect(ghost).toBeDefined();
        expect(state.floors[3]!.up).not.toBeNull();
        const ids = [
          ...state.floors[3]!.monsters.map((m) => m.id),
          ...state.floors[3]!.items.map((e) => e.item.id),
        ];
        expect(new Set(ids).size).toBe(ids.length);
      } else {
        ordinary += 1;
        expect(ghost).toBeUndefined();
      }
      expect(extrasOf(state).bones?.[3]).toBeUndefined();
    }
    expect(used).toBeGreaterThan(8);
    expect(ordinary).toBeGreaterThan(used);
  });

  it('leaves the game it was given untouched', () => {
    const record = recordFrom('bones-pure', 3);
    const fresh = newGame(options('bones-pure-game'));
    const before = JSON.stringify(fresh);
    withBones(fresh, record);
    expect(JSON.stringify(fresh)).toBe(before);
  });

  it('a record for a floor already visited is ignored', () => {
    const record = recordFrom('bones-late', 2);
    let state = newGame(options('bones-late-game'));
    const floor = state.floors[1]!;
    state.hero.x = floor.down!.x;
    state.hero.y = floor.down!.y;
    state = act(state, { type: 'descend' }).state;
    expect(withBones(state, record)).toBe(state);
  });
});
