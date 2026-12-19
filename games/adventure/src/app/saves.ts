import type { Migration } from '@usr-games/kit';
import type { Journey } from '../book/game';
import type { ProgressSave } from './progress';

/**
 * The shapes the game keeps through the kit's save slots, and the options each slot is opened
 * with. Every shape is version 1; a change to one adds an entry to its migrations map and raises
 * its version, and the kit runs the entries in order on older saves. Nothing needs one yet.
 */

/** The autosaved journey, with the time it was written (epoch ms) for the welcome-back line. */
export type StoredJourney = Journey & { savedAt?: number };

export const SLOT_COUNT = 3;

/** One of the three named slots: a journey the reader chose to keep, with what the sheet lists. */
export interface SlotEntry {
  readonly name: string;
  /** Epoch ms. */
  readonly savedAt: number;
  readonly room: string;
  readonly score: number;
  readonly turns: number;
  readonly journey: Journey;
  readonly progress: ProgressSave;
}

export interface SlotsSave {
  readonly version: 1;
  /** Always SLOT_COUNT long; null is an empty slot. */
  readonly slots: readonly (SlotEntry | null)[];
}

export const EMPTY_SLOTS: SlotsSave = { version: 1, slots: [null, null, null] };

const NO_MIGRATIONS: Readonly<Record<number, Migration>> = {};

export const JOURNEY_SAVE = {
  key: 'journey',
  version: 1,
  defaults: (): StoredJourney | null => null,
  migrations: NO_MIGRATIONS,
};

export const SLOTS_SAVE = {
  key: 'slots',
  version: 1,
  defaults: (): SlotsSave => EMPTY_SLOTS,
  migrations: NO_MIGRATIONS,
};

/** The kit hands back whatever was stored; anything that is not a journey of ours is dropped. */
export function asJourney(value: unknown): StoredJourney | null {
  const journey = value as StoredJourney | null;
  const known =
    typeof journey === 'object' &&
    journey !== null &&
    journey.version === 1 &&
    (journey.mode === 'storybook' || journey.mode === 'classic');
  return known ? journey : null;
}

export function asSlots(value: unknown): SlotsSave {
  const save = value as SlotsSave | null;
  if (typeof save !== 'object' || save === null || save.version !== 1) return EMPTY_SLOTS;
  if (!Array.isArray(save.slots)) return EMPTY_SLOTS;
  const slots = Array.from({ length: SLOT_COUNT }, (_, index) => {
    const entry = save.slots[index] as SlotEntry | null | undefined;
    return entry && asJourney(entry.journey) && typeof entry.name === 'string' ? entry : null;
  });
  return { version: 1, slots };
}

function withSlot(save: SlotsSave, index: number, entry: SlotEntry | null): SlotsSave {
  return { version: 1, slots: save.slots.map((old, i) => (i === index ? entry : old)) };
}

export function saveIntoSlot(save: SlotsSave, index: number, entry: SlotEntry): SlotsSave {
  return withSlot(save, index, entry);
}

export function clearSlot(save: SlotsSave, index: number): SlotsSave {
  return withSlot(save, index, null);
}

/** A name is what the reader typed, trimmed and kept short; empty means "leave it as it was". */
export const MAX_SLOT_NAME = 40;
export function cleanSlotName(typed: string): string {
  return typed.trim().replace(/\s+/g, ' ').slice(0, MAX_SLOT_NAME);
}

export function renameSlot(save: SlotsSave, index: number, typed: string): SlotsSave {
  const entry = save.slots[index];
  const name = cleanSlotName(typed);
  return entry && name !== '' ? withSlot(save, index, { ...entry, name }) : save;
}
