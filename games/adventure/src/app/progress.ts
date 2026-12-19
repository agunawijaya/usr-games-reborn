import type { SaveSlot } from '@usr-games/kit';
import type { Adventure, GameEvent } from '../engine/index.ts';
import {
  FRESH_MEMORY,
  glanceAt,
  observeTurn,
  type Glance,
  type MilestoneMemory,
} from '../meta/milestones.ts';

/** What a journey remembers beside its save: the milestone memory and the packages it earned. */
export interface ProgressSave {
  readonly version: 1;
  readonly earned: readonly string[];
  readonly memory: MilestoneMemory;
}

export const FRESH_PROGRESS: ProgressSave = { version: 1, earned: [], memory: FRESH_MEMORY };

export function isProgressSave(value: unknown): value is ProgressSave {
  const save = value as ProgressSave | null;
  return (
    typeof save === 'object' &&
    save !== null &&
    save.version === 1 &&
    Array.isArray(save.earned) &&
    typeof save.memory === 'object' &&
    save.memory !== null
  );
}

/**
 * Watches the turns of one journey for milestones. Each package is earned once per journey; the
 * Hall's `install` keeps it for good and ignores one it already has.
 */
export class Progress {
  private before: Glance | null = null;
  private save: ProgressSave;

  constructor(
    private readonly slot: SaveSlot<ProgressSave>,
    private readonly install: (id: string) => boolean,
    resume: boolean,
  ) {
    const stored = resume ? slot.load() : null;
    this.save = isProgressSave(stored) ? stored : FRESH_PROGRESS;
    if (!resume) slot.save(this.save);
  }

  /** What a save slot keeps beside its journey. */
  snapshot(): ProgressSave {
    return this.save;
  }

  get earned(): readonly string[] {
    return this.save.earned;
  }

  /** Called with the engine just before a line is played. */
  turnStarted(game: Adventure): void {
    this.before = glanceAt(game);
  }

  /** Called with the engine after the turn; returns the packages the turn earned. */
  turnEnded(game: Adventure, events: readonly GameEvent[]): readonly string[] {
    const before = this.before;
    this.before = null;
    // The opening turn (the welcome question) has nothing to compare with.
    if (before === null) return [];
    const outcome = observeTurn(
      { before, after: glanceAt(game), events },
      this.save.memory,
      new Set(this.save.earned),
    );
    const earned = [...this.save.earned, ...outcome.earned];
    const changed =
      outcome.earned.length > 0 ||
      outcome.memory.metDwarf !== this.save.memory.metDwarf ||
      outcome.memory.inTheMaze !== this.save.memory.inTheMaze;
    this.save = { version: 1, earned, memory: outcome.memory };
    if (changed) this.slot.save(this.save);
    for (const id of outcome.earned) this.install(id);
    return outcome.earned;
  }
}
