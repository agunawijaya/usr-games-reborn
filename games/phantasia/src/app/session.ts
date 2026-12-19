import type { GameContext, SaveSlot } from '@usr-games/kit';
import {
  addToHall,
  emptyHall,
  hallEntriesFromRealm,
  parseHall,
  recordOf,
  RETIRED,
  type HallOfHeroes,
  type HallRecord,
} from '../engine/hall';
import { parseSaga, SAVE_VERSION, serializeSaga } from '../engine/save';
import { perform } from '../engine/saga';
import type { Action, Happening, SagaState } from '../engine/types';

/**
 * The saga or quest in play: the state, the one way to change it, and the autosave after every
 * action. A Saga and a Quest keep separate slots, so a quick quest never touches a long saga.
 * Only Saga heroes enter the Hall of Heroes.
 * The save holds the engine's own serialised text, so the engine's migrations decide what an old
 * save becomes; the kit's slot keeps it safe and versioned on disk.
 */
interface SagaSave {
  saga: string | null;
  /** The last finished tale, for the results card if the tab closed on it. */
  ended: string | null;
}

/**
 * The saga's own format version lives inside its text and the engine migrates it, so the kit's
 * envelope only has to let every older version through untouched.
 */
function passThroughMigrations(upTo: number): Record<number, (previous: unknown) => unknown> {
  const steps: Record<number, (previous: unknown) => unknown> = {};
  for (let version = 1; version <= upTo; version++) steps[version] = (previous) => previous;
  return steps;
}

export class Session {
  private readonly slots: Record<SagaState['mode'], SaveSlot<SagaSave>>;
  /** The Hall of Heroes: its own slot, so ending or forgetting a saga never touches it. */
  private readonly hallSlot: SaveSlot<unknown>;
  /** Set when the saved hall is a version this build cannot read: it is kept and never written over. */
  private hallLocked = false;
  private hallCache: HallOfHeroes | null = null;
  state: SagaState | null = null;
  private readonly acted: ((state: SagaState, happenings: readonly Happening[]) => void)[] = [];

  constructor(context: GameContext) {
    const slot = (key: string) =>
      context.save<SagaSave>({
        key,
        version: SAVE_VERSION,
        defaults: () => ({ saga: null, ended: null }),
        migrations: passThroughMigrations(SAVE_VERSION),
      });
    this.slots = { saga: slot('saga'), quest: slot('quest') };
    this.hallSlot = context.save<unknown>({ key: 'hall', version: 1, defaults: () => null });
  }

  /** Called after every action with the new state and what happened. */
  onActed(listener: (state: SagaState, happenings: readonly Happening[]) => void): void {
    this.acted.push(listener);
  }

  /** The heroes of past tales, for the Hall of Heroes screen and for new realms. */
  hall(): HallOfHeroes {
    if (this.hallCache) return this.hallCache;
    const stored = this.hallSlot.load();
    const parsed = stored === null ? emptyHall() : parseHall(stored);
    this.hallLocked = parsed === null;
    this.hallCache = parsed ?? emptyHall();
    return this.hallCache;
  }

  private enterHall(records: HallRecord[]): void {
    const hall = records.reduce(addToHall, this.hall());
    this.hallCache = hall;
    if (!this.hallLocked) this.hallSlot.save(hall);
  }

  /** Lays the current hero down by choice: the tale joins the hall and the saga is cleared. */
  retire(): void {
    const state = this.state;
    if (!state || state.ended) return;
    this.enterHall([recordOf(state, RETIRED), ...hallEntriesFromRealm(state)]);
    this.forget();
  }

  /** A saga (or a quest) to continue, if one is saved and still readable. */
  saved(mode: SagaState['mode'] = 'saga'): SagaState | null {
    const text = this.slots[mode].load().saga;
    return text ? parseSaga(text) : null;
  }

  begin(state: SagaState): void {
    this.state = state;
    this.store();
  }

  resume(mode: SagaState['mode'] = 'saga'): boolean {
    this.state = this.saved(mode);
    return this.state !== null;
  }

  act(action: Action): Happening[] {
    if (!this.state) return [];
    const outcome = perform(this.state, action);
    this.state = outcome.state;
    this.store();
    for (const listener of this.acted) listener(outcome.state, outcome.happenings);
    return outcome.happenings;
  }

  private store(): void {
    const state = this.state;
    if (!state) return;
    const slot = this.slots[state.mode];
    if (state.ended) {
      // A fallen hero's saga is over: the save is cleared, the tale kept for its results card.
      if (state.mode === 'saga') this.enterHall([recordOf(state), ...hallEntriesFromRealm(state)]);
      slot.save({ saga: null, ended: serializeSaga(state) });
    } else {
      slot.update((save) => ({ ...save, saga: serializeSaga(state) }));
    }
  }

  forget(): void {
    this.slots[this.state?.mode ?? 'saga'].save({ saga: null, ended: null });
    this.state = null;
  }
}
