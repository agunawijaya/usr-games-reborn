import {
  createSaveSlot,
  memoryStorage,
  type GameContext,
  type SaveSlotOptions,
} from '@usr-games/kit';
import { describe, expect, it } from 'vitest';
import { testHero, testSaga } from '../engine/economy-fixtures';
import { SAVE_VERSION, serializeSaga } from '../engine/save';
import type { SagaState } from '../engine/types';
import { Session } from './session';

function contextOver(storage = memoryStorage()): GameContext {
  return {
    save: <T>(options: Omit<SaveSlotOptions<T>, 'storage' | 'scope'>) =>
      createSaveSlot<T>({ storage, scope: 'ringward', ...options }),
  } as unknown as GameContext;
}

function endedSaga(name = 'Wren'): SagaState {
  const state = testSaga(testHero({ name }));
  state.ended = { cause: 'Fell in the Heartland.', day: 4 };
  return state;
}

describe('the session and the Hall of Heroes', () => {
  it('enters a fallen hero once, in a slot apart from the saga', () => {
    const storage = memoryStorage();
    const session = new Session(contextOver(storage));
    session.begin(endedSaga());
    session.begin(endedSaga());
    expect(session.hall().records.map((record) => record.name)).toEqual(['Wren']);
    expect(session.saved()).toBeNull();

    const keys = storage.keys().sort();
    expect(keys).toEqual(['usr-games:ringward:hall', 'usr-games:ringward:saga']);
    expect(new Session(contextOver(storage)).hall().records).toHaveLength(1);
  });

  it('leaves the hall alone when a saga is forgotten, and the saga alone when the hall grows', () => {
    const session = new Session(contextOver());
    session.begin(endedSaga());
    session.begin(testSaga());
    expect(session.saved()).not.toBeNull();
    session.forget();
    expect(session.hall().records).toHaveLength(1);
  });

  it('retiring enters the hero as retired and clears the saga', () => {
    const session = new Session(contextOver());
    session.begin(testSaga());
    session.retire();
    expect(session.hall().records[0]!.ending).toBe('retired');
    expect(session.saved()).toBeNull();
  });

  it('refuses a hall from a future version and never writes over it', () => {
    const storage = memoryStorage();
    const future = JSON.stringify({ v: 1, savedAt: 'x', data: { version: 9, records: [] } });
    storage.setItem('usr-games:ringward:hall', future);
    const session = new Session(contextOver(storage));
    expect(session.hall().records).toEqual([]);
    session.begin(endedSaga());
    expect(storage.getItem('usr-games:ringward:hall')).toBe(future);
  });

  it('reads a saga saved under an older envelope version', () => {
    const storage = memoryStorage();
    const text = serializeSaga(testSaga());
    storage.setItem(
      'usr-games:ringward:saga',
      JSON.stringify({ v: SAVE_VERSION - 2, savedAt: 'x', data: { saga: text, ended: null } }),
    );
    expect(new Session(contextOver(storage)).saved()).not.toBeNull();
  });
});
