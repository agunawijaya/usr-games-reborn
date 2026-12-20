import { bonesFit, makeBones, usedBones, withBones, type BonesRecord } from '../engine/bones';
import type { GameState } from '../engine/types';
import type { GhostMeta } from './journal';
import type { SaveSlotFactory } from './slots';

const SLOT_VERSION = 1;

/** Records are whole floors, so the store stays small: a couple per depth and mode, a few overall. */
export const MAX_PER_DEPTH_AND_MODE = 2;
export const MAX_RECORDS = 16;

interface BonesData {
  /** Newest first. */
  records: BonesRecord[];
}

export interface BonesStore {
  /** Keeps the record a dead hero leaves, when the engine says there is one. */
  onDeath(state: GameState): BonesRecord | null;
  /**
   * Hands a stored record for `depth` (the floor about to be reached) to the game. The engine
   * decides whether it is actually used when the floor is made.
   */
  forNewFloor(state: GameState, depth?: number): GameState;
  /**
   * Removes the records this game has used from storage and returns what they were, so the
   * Journal can note the ghosts met. Safe to call after every floor change.
   */
  settleUsed(state: GameState): BonesRecord[];
  list(): BonesRecord[];
}

function keep(records: BonesRecord[]): BonesRecord[] {
  const counts = new Map<string, number>();
  const kept = records.filter((record) => {
    const slot = `${record.mode}:${record.depth}`;
    const seen = counts.get(slot) ?? 0;
    counts.set(slot, seen + 1);
    return seen < MAX_PER_DEPTH_AND_MODE;
  });
  return kept.slice(0, MAX_RECORDS);
}

export function ghostMeta(record: BonesRecord): GhostMeta {
  return {
    id: record.id,
    heroName: record.heroName,
    role: record.heroRole,
    depth: record.depth,
    mode: record.mode,
  };
}

export function createBonesStore(factory: SaveSlotFactory): BonesStore {
  const slot = factory<BonesData>({
    key: 'bones',
    version: SLOT_VERSION,
    defaults: () => ({ records: [] }),
  });

  return {
    onDeath(state) {
      // A Relaxed death can be undone from a checkpoint, so it leaves no ghost behind.
      if (state.relaxed) return null;
      const record = makeBones(state);
      if (!record) return null;
      slot.update((data) => ({
        records: keep([record, ...data.records.filter((r) => r.id !== record.id)]),
      }));
      return record;
    },
    forNewFloor(state, depth = state.depth + 1) {
      // The Daily is the same dungeon for everyone, so one player's ghost must not change it.
      if (state.mode === 'daily' || state.floors[depth]) return state;
      const record = slot.load().records.find((r) => r.depth === depth && bonesFit(state, r));
      return record ? withBones(state, record) : state;
    },
    settleUsed(state) {
      const used = new Set(usedBones(state));
      if (used.size === 0) return [];
      const spent = slot.load().records.filter((record) => used.has(record.id));
      if (spent.length > 0) {
        slot.update((data) => ({ records: data.records.filter((r) => !used.has(r.id)) }));
      }
      return spent;
    },
    list: () => slot.load().records,
  };
}
