import { loadGame, saveGame, SaveError, type SaveGame } from '../engine/save';
import type { GameState, Mode } from '../engine/types';
import type { SaveSlotFactory } from './slots';

const SLOT_VERSION = 1;

/** Relaxed runs stop a floor in five. */
export const CHECKPOINT_EVERY = 5;

interface RunData {
  save: SaveGame | null;
}

interface CheckpointData extends RunData {
  depth: number;
}

const MODES: readonly Mode[] = ['expedition', 'daily', 'classic'];

export interface RunStore {
  /** Writes the run. A finished run (dead or escaped) clears it instead: permadeath. */
  saveRun(state: GameState): void;
  loadRun(mode: Mode): GameState | null;
  hasRun(mode: Mode): boolean;
  /** Abandons the run and its checkpoint. */
  clearRun(mode: Mode): void;
  /** Keeps a Relaxed run's state as it arrives on floors 5, 10, ...; true when one was kept. */
  checkpoint(state: GameState): boolean;
  hasCheckpoint(mode: Mode): boolean;
  /** The last checkpoint, which also becomes the saved run again; null when there is none. */
  resumeFromCheckpoint(mode: Mode): GameState | null;
}

/** A Relaxed run is for play, not for the day's shared standings. */
export function countsForDaily(state: GameState): boolean {
  return state.mode === 'daily' && !state.relaxed;
}

function readState(save: SaveGame | null): GameState | null {
  if (!save) return null;
  try {
    return loadGame(save);
  } catch (error) {
    if (error instanceof SaveError) return null;
    throw error;
  }
}

export function createRunStore(factory: SaveSlotFactory): RunStore {
  const runs = new Map(
    MODES.map((mode) => [
      mode,
      factory<RunData>({
        key: `run-${mode}`,
        version: SLOT_VERSION,
        defaults: () => ({ save: null }),
      }),
    ]),
  );
  const checkpoints = new Map(
    MODES.map((mode) => [
      mode,
      factory<CheckpointData>({
        key: `checkpoint-${mode}`,
        version: SLOT_VERSION,
        defaults: () => ({ save: null, depth: 0 }),
      }),
    ]),
  );
  const runSlot = (mode: Mode) => runs.get(mode)!;
  const checkpointSlot = (mode: Mode) => checkpoints.get(mode)!;

  function hasCheckpoint(mode: Mode): boolean {
    return checkpointSlot(mode).load().save !== null;
  }

  return {
    saveRun(state) {
      if (state.status === 'playing') {
        runSlot(state.mode).save({ save: saveGame(state) });
        return;
      }
      runSlot(state.mode).clear();
      const canResume = state.status === 'dead' && state.relaxed && hasCheckpoint(state.mode);
      if (!canResume) checkpointSlot(state.mode).clear();
    },
    loadRun: (mode) => readState(runSlot(mode).load().save),
    hasRun: (mode) => runSlot(mode).load().save !== null,
    clearRun(mode) {
      runSlot(mode).clear();
      checkpointSlot(mode).clear();
    },
    checkpoint(state) {
      const onCheckpointFloor = state.depth > 0 && state.depth % CHECKPOINT_EVERY === 0;
      if (!state.relaxed || state.status !== 'playing' || !onCheckpointFloor) return false;
      const slot = checkpointSlot(state.mode);
      // Climbing back to an earlier checkpoint floor must not undo a deeper checkpoint.
      if (slot.load().depth >= state.depth) return false;
      slot.save({ save: saveGame(state), depth: state.depth });
      return true;
    },
    hasCheckpoint,
    resumeFromCheckpoint(mode) {
      const state = readState(checkpointSlot(mode).load().save);
      if (state) runSlot(mode).save({ save: saveGame(state) });
      return state;
    },
  };
}
