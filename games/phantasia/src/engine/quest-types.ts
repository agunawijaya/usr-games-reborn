import type { Cell, RingId } from './types';

/**
 * The shapes of Quest mode: one clear goal in a seeded realm, played in twenty to thirty minutes.
 * Plain JSON, so a quest saves and hashes with the rest of the saga.
 */

export type QuestGoalId = 'throne' | 'ring-and-back' | 'allies' | 'champion' | 'lost-crown';

/** What a template fixes once the seed has chosen it: the goal's own numbers and the way it starts. */
export interface QuestParams {
  /** Where the hero begins: the same cell for everyone who plays the day's quest. */
  startCell: Cell;
  startLevel: number;
  startGold: number;
  /** Days the hero has, counting the first. */
  days: number;
  /** `ring-and-back`, `lost-crown` and `allies`: the named ring. */
  ring?: RingId;
  /** `allies`: how many rivals must warm to the hero, at least one of them made in `ring` or beyond. */
  alliesWanted?: number;
  /** `champion`: the rival to beat, chosen from the realm's own roster. */
  championId?: string;
  /** `lost-crown`: the cell the crown lies in, the rival that hunts it, and how fast it walks. */
  crownCell?: Cell;
  hunter?: { rivalId: string; cellsPerDay: number; startDay: number };
}

/** What happens during the run and is kept so the next screen can say it honestly. */
export interface QuestProgress {
  /** `ring-and-back`: the hero has stood in the named ring. */
  reachedRing: boolean;
  /** `lost-crown`: where the hunter stands today. */
  hunterCell: Cell | null;
  /** `lost-crown`: the hero holds the crown. */
  crownFound: boolean;
  /** `champion`: the champion has been beaten in a duel. */
  championBeaten: boolean;
  /** `allies`: each rival that warmed, with the ring the hero stood in when it did. */
  friends: { id: string; ring: RingId }[];
  /** The most rivals warm to the hero at once, for the results card. */
  mostAllies: number;
}

export interface QuestState {
  goal: QuestGoalId;
  params: QuestParams;
  progress: QuestProgress;
  startedDay: number;
  /** The last day on which the goal can still be met. */
  deadlineDay: number;
  outcome: null | 'won' | 'lost';
  /** The day the outcome was settled. */
  endedDay: number | null;
}

export interface QuestProgressView {
  outcome: QuestState['outcome'];
  /** One honest sentence for the HUD. */
  progressWords: string;
  /** 0 to 1; 1 only once the goal is met. */
  progressShare: number;
}
