import type { Action, GameEvent, GameState, Mode, MonsterId, Role } from '../engine/types';

export type BotPolicy = 'cautious' | 'reckless';

export interface Bot {
  readonly policy: BotPolicy;
  /** Choose the next action for the hero, or null when the run is over. */
  decide(state: GameState): Action | null;
  /** Optional hook to observe the events produced by the last action. */
  observe?(state: GameState, events: readonly GameEvent[]): void;
}

export type DeathCauseSummary = MonsterId | 'hunger' | 'poison' | 'other' | 'escaped' | 'timeout';

/** Counts of actions by rough human pacing category, used to estimate real play time. */
export interface ActionPaceCounts {
  /** Auto-walk steps and resting/searching turns: fast for a human with click-to-walk. */
  routineTurns: number;
  /** Fighting, item use, stairs, shopping, and other deliberate choices. */
  deliberateTurns: number;
}

export interface RunMetrics {
  seed: string;
  role: Role;
  mode: Mode;
  policy: BotPolicy;
  deepestFloor: number;
  /** Reached the down stairs on floor 3 (either stepped on them or reached floor 4+). */
  reachedFloor3Stairs: boolean;
  escaped: boolean;
  escapedWithAmulet: boolean;
  deathCause: DeathCauseSummary;
  turns: number;
  estimatedMinutes: number;
  pace: ActionPaceCounts;
  oilRefills: number;
  oilRefillsPerFloor: number;
  oilRanOut: boolean;
  oilRanOutBeforeFloor6: boolean;
  timesHungry: number;
  timesWeak: number;
  potionsIdentified: number;
  scrollsIdentified: number;
  finalLevel: number;
  score: number;
}

export interface RoleSummary {
  role: Role;
  runs: number;
  medianDeepestFloor: number;
  meanDeepestFloor: number;
  floor3StairsRate: number;
  winRate: number;
  escapeWithoutAmuletRate: number;
  meanTurns: number;
  meanMinutes: number;
  meanOilRefillsPerFloor: number;
  oilOutBeforeFloor6Rate: number;
  hungerDeathRate: number;
  meanTimesHungry: number;
  meanTimesWeak: number;
  meanPotionsIdentified: number;
  meanScrollsIdentified: number;
}

export interface SimSummary {
  policy: BotPolicy;
  mode: Mode;
  totalRuns: number;
  runsPerRole: number;
  medianDeepestFloor: number;
  meanDeepestFloor: number;
  p25DeepestFloor: number;
  p75DeepestFloor: number;
  floor3StairsRate: number;
  winRate: number;
  escapeWithoutAmuletRate: number;
  timeoutRate: number;
  meanTurns: number;
  medianTurns: number;
  meanMinutes: number;
  medianMinutes: number;
  meanOilRefillsPerFloor: number;
  oilOutBeforeFloor6Rate: number;
  hungerDeathCount: number;
  totalDeaths: number;
  hungerDeathShareOfDeaths: number;
  meanTimesHungry: number;
  meanTimesWeak: number;
  meanPotionsIdentified: number;
  meanScrollsIdentified: number;
  topDeathCauses: Array<{ cause: DeathCauseSummary; count: number; share: number }>;
  byRole: RoleSummary[];
}

export interface SimBatchOptions {
  /** Total runs across all roles (or per role if `roles` has one entry). */
  runs: number;
  policy: BotPolicy;
  mode?: Mode;
  roles?: readonly Role[];
  seedPrefix?: string;
  maxTurns?: number;
}
