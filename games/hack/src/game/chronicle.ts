import { localDateKey } from '@usr-games/kit';
import type { GameEvent, GameState, Mode } from '../engine';
import {
  awardBadges,
  badgesEarned,
  createBonesStore,
  createRunStore,
  ghostMeta,
  journalSlot,
  recordDiscoveries,
  recordEvents,
  recordGhost,
  recordTombstone,
  type Journal,
  type SaveSlotFactory,
} from '../meta';
import { lookFromId, type HeroLook } from '../render/hero/look';
import type { RunHooks } from './run';

/**
 * The chronicle keeps what outlives a run: the Journal, the saved run and its Relaxed
 * checkpoints, and the ghosts the dead leave behind. It listens to every action of a run and
 * writes to storage only when something worth keeping happened (a new floor, the end, a pause),
 * so play never waits on the disk.
 */
export interface Chronicle {
  journal(): Journal;
  /** The look a fallen hero wore, from their tombstone. */
  ghostLook(heroName: string): HeroLook | null;
  /** The saved run of this mode, or its last Relaxed checkpoint after a death. */
  resumable(mode: Mode): GameState | null;
  canContinue(mode: Mode): boolean;
  abandon(mode: Mode): void;
  hooksFor(look: {
    lookId: string;
    petName: string;
    /** Told once per freshly earned badge, so the Hall can install its package. */
    onBadge?: (id: string) => void;
  }): RunHooks & { flush(): void; badges(): string[] };
}

/** Save the run every so many turns as well as on each new floor. */
const SAVE_EVERY_TURNS = 40;

export function createChronicle(factory: SaveSlotFactory): Chronicle {
  const journalStore = journalSlot(factory);
  const runs = createRunStore(factory);
  const bones = createBonesStore(factory);
  let journal = journalStore.load();

  const writeJournal = () => journalStore.save(journal);

  return {
    journal: () => journal,
    ghostLook(heroName) {
      const card = journal.tombstones.find((t) => t.heroName === heroName && t.outcome === 'died');
      return card ? lookFromId(card.lookId) : null;
    },
    resumable(mode) {
      const saved = runs.loadRun(mode);
      if (saved && saved.status === 'playing') return saved;
      return runs.resumeFromCheckpoint(mode);
    },
    canContinue: (mode) => runs.hasRun(mode) || runs.hasCheckpoint(mode),
    abandon: (mode) => runs.clearRun(mode),
    hooksFor({ lookId, petName, onBadge }) {
      let primedDepth = -1;
      let lastSaved = 0;
      let earned: string[] = [];
      let latest: GameState | null = null;
      return {
        beforeAct(state) {
          // Offer a stored ghost for the floor below once per arrival; the engine decides.
          if (state.depth === primedDepth) return state;
          primedDepth = state.depth;
          return bones.forNewFloor(state);
        },
        afterAct(events: readonly GameEvent[], before: GameState, after: GameState) {
          latest = after;
          journal = recordEvents(journal, events, before, after);
          const fresh = badgesEarned({ before, after, events, journal });
          if (fresh.length > 0) {
            journal = awardBadges(journal, fresh, localDateKey());
            earned = [...earned, ...fresh];
            fresh.forEach((id) => onBadge?.(id));
          }
          if (after.depth !== before.depth) {
            for (const record of bones.settleUsed(after))
              journal = recordGhost(journal, ghostMeta(record), localDateKey());
            if (after.relaxed) runs.checkpoint(after);
          }
          const finished = after.status !== 'playing';
          if (finished) {
            if (after.status === 'dead') bones.onDeath(after);
            journal = recordDiscoveries(journal, after);
            journal = recordTombstone(journal, {
              state: after,
              lookId,
              badges: earned,
              dateKey: localDateKey(),
              petName,
            });
          }
          if (
            finished ||
            after.depth !== before.depth ||
            after.turn - lastSaved >= SAVE_EVERY_TURNS
          ) {
            lastSaved = after.turn;
            runs.saveRun(after);
            writeJournal();
          }
        },
        flush() {
          if (latest && latest.status === 'playing') runs.saveRun(latest);
          writeJournal();
        },
        badges: () => earned,
      };
    },
  };
}
