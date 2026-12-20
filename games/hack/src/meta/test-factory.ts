import { createSaveSlot, memoryStorage, type KeyValueStorage } from '@usr-games/kit';
import type { SaveSlotFactory } from './slots';

/** A save-slot factory over memory, shaped like the kit's `context.save`. */
export function memoryFactory(storage: KeyValueStorage = memoryStorage()): SaveSlotFactory {
  return (options) => createSaveSlot({ storage, scope: 'hack', ...options });
}
