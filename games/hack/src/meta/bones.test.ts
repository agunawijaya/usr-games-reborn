import { describe, expect, it } from 'vitest';
import { act } from '../engine/act';
import { extrasOf } from '../engine/extras';
import { newGame } from '../engine/game';
import { usedBones } from '../engine/bones';
import { options } from '../engine/test-helpers';
import type { GameState } from '../engine/types';
import { createBonesStore, ghostMeta, MAX_PER_DEPTH_AND_MODE } from './bones';
import { memoryFactory } from './test-factory';

function rngOf(n: number): GameState['rng'] {
  return [Math.imul(n + 1, 2654435761) >>> 0, 0x9e3779b9, 0x85ebca6b, 0xc2b2ae35];
}

function deadAt(seed: string, depth: number, rngSeed = 0, extra = {}): GameState {
  let state = newGame(options(seed, extra));
  state.hero.hp = state.hero.hpMax = 100000;
  for (let floor = 1; floor < depth; floor += 1) {
    const current = state.floors[state.depth]!;
    state.hero.x = current.down!.x;
    state.hero.y = current.down!.y;
    state = act(state, { type: 'descend' }).state;
    state.hero.hp = state.hero.hpMax = 100000;
  }
  return {
    ...state,
    rng: rngOf(rngSeed),
    status: 'dead',
    death: { by: 'jackal', depth: state.depth },
  };
}

function storedDeath(store: ReturnType<typeof createBonesStore>, seed: string, depth: number) {
  for (let n = 0; n < 200; n += 1) {
    const record = store.onDeath(deadAt(`${seed}-${n}`, depth, n));
    if (record) return record;
  }
  throw new Error('the dice never left a record');
}

describe('bones store', () => {
  it('stores the record a death leaves and lists it', () => {
    const store = createBonesStore(memoryFactory());
    const record = storedDeath(store, 'bs-1', 4);
    expect(store.list().map((r) => r.id)).toEqual([record.id]);
    expect(ghostMeta(record)).toMatchObject({ depth: 4, heroName: 'Tester', mode: 'expedition' });
  });

  it('keeps nothing for a death on floor one, a living hero or a Relaxed run', () => {
    const store = createBonesStore(memoryFactory());
    for (let n = 0; n < 20; n += 1) expect(store.onDeath(deadAt(`bs-one-${n}`, 1, n))).toBeNull();
    expect(store.onDeath({ ...deadAt('bs-live', 3), status: 'playing' })).toBeNull();
    for (let n = 0; n < 20; n += 1) {
      expect(store.onDeath(deadAt(`bs-relaxed-${n}`, 5, n, { relaxed: true }))).toBeNull();
    }
    expect(store.list()).toEqual([]);
  });

  it('limits how many records one depth and mode keep, newest first', () => {
    const store = createBonesStore(memoryFactory());
    const ids = [1, 2, 3, 4].map((n) => storedDeath(store, `bs-cap-${n}`, 6).id);
    const kept = store.list().map((r) => r.id);
    expect(kept).toHaveLength(MAX_PER_DEPTH_AND_MODE);
    expect(kept[0]).toBe(ids[3]);
  });

  it('offers a record only to a game with the same floors, for the depth asked', () => {
    const store = createBonesStore(memoryFactory());
    const record = storedDeath(store, 'bs-pick', 3);
    const fresh = newGame(options('bs-new'));
    expect(extrasOf(store.forNewFloor(fresh, 3)).bones?.[3]?.id).toBe(record.id);
    expect(extrasOf(store.forNewFloor(fresh, 2)).bones).toBeUndefined();
    const classic = newGame(options('bs-classic', { mode: 'classic' }));
    expect(extrasOf(store.forNewFloor(classic, 3)).bones).toBeUndefined();
  });

  it('never gives a record to the Daily', () => {
    const store = createBonesStore(memoryFactory());
    storedDeath(store, 'bs-daily', 3);
    const daily = newGame(options('bs-daily-new', { mode: 'daily' }));
    expect(store.forNewFloor(daily, 3)).toBe(daily);
  });

  it('removes a record once the engine has used it, and keeps one it did not use', () => {
    const store = createBonesStore(memoryFactory());
    const record = storedDeath(store, 'bs-use', 2);
    let usedOne = false;
    for (let n = 0; n < 60 && !usedOne; n += 1) {
      let game = newGame(options(`bs-game-${n}`));
      game = store.forNewFloor(game, 2);
      game.hero.hp = game.hero.hpMax = 100000;
      const floor = game.floors[1]!;
      game.hero.x = floor.down!.x;
      game.hero.y = floor.down!.y;
      game = act(game, { type: 'descend' }).state;
      if (usedBones(game).includes(record.id)) {
        usedOne = true;
        expect(store.settleUsed(game).map((r) => r.id)).toEqual([record.id]);
        expect(store.list()).toEqual([]);
        expect(store.settleUsed(game)).toEqual([]);
      } else {
        expect(store.settleUsed(game)).toEqual([]);
        expect(store.list()).toHaveLength(1);
      }
    }
    expect(usedOne).toBe(true);
  });
});
