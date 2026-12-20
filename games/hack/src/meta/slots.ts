import type { SaveSlot } from '@usr-games/kit';

/** The shape of the kit's `context.save`, so every store can be handed an in-memory one in tests. */
export type SaveSlotFactory = <T>(options: {
  key: string;
  version: number;
  defaults: () => T;
  migrations?: Record<number, (previous: unknown) => unknown>;
}) => SaveSlot<T>;
