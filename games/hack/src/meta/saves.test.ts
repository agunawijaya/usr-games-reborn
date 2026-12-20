import { describe, expect, it } from 'vitest';
import { act } from '../engine/act';
import { stateHash } from '../engine/hash';
import { newGame } from '../engine/game';
import { options } from '../engine/test-helpers';
import type { GameState } from '../engine/types';
import { countsForDaily, createRunStore } from './saves';
import { memoryFactory } from './test-factory';

function walked(mode: 'expedition' | 'classic' | 'daily', relaxed = false): GameState {
  let state = newGame(options('save-run', { mode, relaxed }));
  for (let i = 0; i < 10; i += 1) state = act(state, { type: 'wait' }).state;
  return state;
}

/** The engine builds floors lazily, so tests relabel the depth of a copied floor instead. */
function arrivedAt(state: GameState, depth: number): GameState {
  const copy = structuredClone(state);
  copy.floors[depth] = { ...copy.floors[1]!, depth };
  copy.depth = depth;
  return copy;
}

describe('run saves', () => {
  it('round-trips a run exactly', () => {
    const store = createRunStore(memoryFactory());
    const state = walked('expedition');
    store.saveRun(state);
    expect(store.hasRun('expedition')).toBe(true);
    const loaded = store.loadRun('expedition')!;
    expect(stateHash(loaded)).toBe(stateHash(state));
  });

  it('keeps each mode in its own slot', () => {
    const store = createRunStore(memoryFactory());
    store.saveRun(walked('classic'));
    expect(store.loadRun('expedition')).toBeNull();
    expect(store.loadRun('classic')).not.toBeNull();
  });

  it('clears the save on death: permadeath', () => {
    const store = createRunStore(memoryFactory());
    const state = walked('classic');
    store.saveRun(state);
    store.saveRun({ ...state, status: 'dead', death: { by: 'newt', depth: 1 } });
    expect(store.hasRun('classic')).toBe(false);
    expect(store.loadRun('classic')).toBeNull();
  });

  it('clears the save when the hero escapes', () => {
    const store = createRunStore(memoryFactory());
    const state = walked('expedition');
    store.saveRun(state);
    store.saveRun({ ...state, status: 'escaped' });
    expect(store.hasRun('expedition')).toBe(false);
  });

  it('answers null for a damaged save instead of throwing', () => {
    const factory = memoryFactory();
    const store = createRunStore(factory);
    factory({ key: 'run-classic', version: 1, defaults: () => ({}) }).save({
      save: { saveVersion: 1, game: { nonsense: true } },
    });
    expect(store.loadRun('classic')).toBeNull();
  });

  it('survives a reload: a second store over the same storage sees the run', () => {
    const factory = memoryFactory();
    createRunStore(factory).saveRun(walked('expedition'));
    expect(createRunStore(factory).hasRun('expedition')).toBe(true);
  });
});

describe('Relaxed checkpoints', () => {
  it('keeps a checkpoint only on floors 5, 10, ... of a Relaxed run', () => {
    const store = createRunStore(memoryFactory());
    const relaxed = walked('expedition', true);
    expect(store.checkpoint(arrivedAt(relaxed, 4))).toBe(false);
    expect(store.checkpoint(arrivedAt(relaxed, 5))).toBe(true);
    const strict = walked('expedition', false);
    expect(store.checkpoint(arrivedAt(strict, 10))).toBe(false);
  });

  it('does not let a return to an earlier floor undo a deeper checkpoint', () => {
    const store = createRunStore(memoryFactory());
    const relaxed = walked('expedition', true);
    store.checkpoint(arrivedAt(relaxed, 10));
    expect(store.checkpoint(arrivedAt(relaxed, 5))).toBe(false);
    expect(store.resumeFromCheckpoint('expedition')!.depth).toBe(10);
  });

  it('resumes after a death in Relaxed and makes it the saved run again', () => {
    const store = createRunStore(memoryFactory());
    const relaxed = walked('expedition', true);
    const arrived = arrivedAt(relaxed, 5);
    store.checkpoint(arrived);
    store.saveRun({ ...arrived, depth: 7, status: 'dead', death: { by: 'newt', depth: 7 } });
    expect(store.hasRun('expedition')).toBe(false);
    expect(store.hasCheckpoint('expedition')).toBe(true);
    const resumed = store.resumeFromCheckpoint('expedition')!;
    expect(resumed.depth).toBe(5);
    expect(resumed.status).toBe('playing');
    expect(store.hasRun('expedition')).toBe(true);
  });

  it('drops the checkpoint when a strict run dies or a run is abandoned', () => {
    const store = createRunStore(memoryFactory());
    const relaxed = walked('classic', true);
    store.checkpoint(arrivedAt(relaxed, 5));
    store.saveRun({ ...relaxed, status: 'escaped' });
    expect(store.hasCheckpoint('classic')).toBe(false);
    store.checkpoint(arrivedAt(relaxed, 5));
    store.clearRun('classic');
    expect(store.resumeFromCheckpoint('classic')).toBeNull();
  });

  it('never counts a Relaxed run for the Daily', () => {
    expect(countsForDaily(walked('daily', false))).toBe(true);
    expect(countsForDaily(walked('daily', true))).toBe(false);
    expect(countsForDaily(walked('expedition', false))).toBe(false);
  });
});
