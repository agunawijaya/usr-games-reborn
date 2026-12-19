import { describe, expect, it } from 'vitest';
import { createSaveSlot, memoryStorage, type Migration } from '@usr-games/kit';
import { Adventure, STORYBOOK, type RandomSource } from '../engine/index.ts';
import type { Journey } from '../book/game';
import {
  asJourney,
  asSlots,
  clearSlot,
  cleanSlotName,
  EMPTY_SLOTS,
  JOURNEY_SAVE,
  renameSlot,
  saveIntoSlot,
  SLOTS_SAVE,
  type SlotEntry,
} from './saves.ts';
import { FRESH_PROGRESS } from './progress.ts';

const calm: RandomSource = { ran: (range) => range - 1 };

function aJourney(): Journey {
  const game = new Adventure({ rules: STORYBOOK, random: calm });
  game.begin();
  game.input('n');
  return {
    version: 1,
    mode: 'storybook',
    engine: game.save(),
    rng: { s: 1 } as unknown as Journey['rng'],
    visits: { 1: 1 },
    usedMagicWords: [],
    hintsUsed: 0,
    turns: 1,
  };
}

const journeySlot = (storage = memoryStorage()) =>
  createSaveSlot({ storage, scope: 'adventure', ...JOURNEY_SAVE });

describe('the journey save through the kit', () => {
  it('loads a version 1 journey with the migrations map in place', () => {
    const storage = memoryStorage();
    const journey = aJourney();
    journeySlot(storage).save({ ...journey, savedAt: 1234 });
    const loaded = asJourney(journeySlot(storage).load());
    expect(loaded?.savedAt).toBe(1234);
    expect(loaded?.engine).toEqual(journey.engine);
  });

  it('gives back no journey for a save from a newer build, and leaves it on disk', () => {
    const storage = memoryStorage();
    const slot = journeySlot(storage);
    const future = JSON.stringify({ v: 2, savedAt: 'x', data: { version: 2 } });
    storage.setItem(slot.storageKey, future);
    expect(slot.load()).toBeNull();
    expect(storage.getItem(slot.storageKey)).toBe(future);
  });

  it('gives back no journey for an older save with no migration to bring it forward', () => {
    const storage = memoryStorage();
    const slot = journeySlot(storage);
    storage.setItem(slot.storageKey, JSON.stringify({ v: 0, savedAt: 'x', data: aJourney() }));
    expect(slot.load()).toBeNull();
  });

  it('runs a migration step on an older save when the slot has one', () => {
    // The mechanism the map holds for the day a version 2 exists; this entry is the test's own.
    const storage = memoryStorage();
    const addSavedAt: Migration = (old) => ({ ...(old as object), savedAt: 0 });
    const slot = createSaveSlot({
      storage,
      scope: 'adventure',
      ...JOURNEY_SAVE,
      migrations: { 1: addSavedAt },
    });
    storage.setItem(slot.storageKey, JSON.stringify({ v: 0, savedAt: 'x', data: aJourney() }));
    expect(asJourney(slot.load())?.savedAt).toBe(0);
  });

  it('drops a stored value that is not a journey of ours', () => {
    expect(asJourney({ version: 1, mode: 'weird' })).toBeNull();
    expect(asJourney('journey')).toBeNull();
    expect(asJourney(null)).toBeNull();
  });
});

describe('the slots save', () => {
  const entry = (name: string): SlotEntry => ({
    name,
    savedAt: 1,
    room: 'The road',
    score: 12,
    turns: 5,
    journey: aJourney(),
    progress: FRESH_PROGRESS,
  });

  it('starts as three empty slots', () => {
    const slot = createSaveSlot({ storage: memoryStorage(), scope: 'adventure', ...SLOTS_SAVE });
    expect(asSlots(slot.load()).slots).toEqual([null, null, null]);
  });

  it('keeps, renames and clears one slot without touching the others', () => {
    let save = saveIntoSlot(EMPTY_SLOTS, 1, entry('Grate'));
    save = saveIntoSlot(save, 2, entry('Maze'));
    save = renameSlot(save, 1, '  Down   the grate ');
    expect(save.slots.map((s) => s?.name ?? null)).toEqual([null, 'Down the grate', 'Maze']);
    expect(renameSlot(save, 1, '   ')).toBe(save);
    save = clearSlot(save, 1);
    expect(save.slots.map((s) => s?.name ?? null)).toEqual([null, null, 'Maze']);
  });

  it('survives a round trip through storage and repairs a damaged shape', () => {
    const storage = memoryStorage();
    const slot = createSaveSlot({ storage, scope: 'adventure', ...SLOTS_SAVE });
    slot.save(saveIntoSlot(EMPTY_SLOTS, 0, entry('Keep')));
    expect(asSlots(slot.load()).slots[0]?.name).toBe('Keep');
    expect(asSlots({ version: 1, slots: [{ name: 'x', journey: 3 }] }).slots).toEqual([
      null,
      null,
      null,
    ]);
    expect(cleanSlotName('x'.repeat(100))).toHaveLength(40);
  });
});
