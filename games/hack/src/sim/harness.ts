import { act } from '../engine/act';
import { newGame } from '../engine/game';
import { scoreOf } from '../engine/score';
import { canDescend } from '../engine/stairs';
import type { Action, GameState, Mode, Role } from '../engine/types';
import { createCautiousBot } from './bot-cautious';
import { createRecklessBot } from './bot-reckless';
import { visibleHostiles } from './navigation';
import type {
  ActionPaceCounts,
  Bot,
  BotPolicy,
  DeathCauseSummary,
  RoleSummary,
  RunMetrics,
  SimBatchOptions,
  SimSummary,
} from './types';

export const ALL_ROLES: readonly Role[] = [
  'tourist',
  'caver',
  'brawler',
  'knight',
  'hunter',
  'mage',
];

export const DEFAULT_MAX_TURNS = 10_000;

/**
 * Human-pace conversion constants (see `docs/simulation.md` for derivation).
 * - Routine turns (click-to-auto-walk in clear rooms/corridors, resting/searching): 1.0 s/turn
 *   including the 3D move tween (~0.2 s) and brief orientation pauses between clicks.
 * - Deliberate turns (combat, movement with enemies in sight, inventory, stairs, shops): 3.2 s/turn
 *   (blending fast melee steps ~1.8 s with bag/scroll/shop interactions ~5 s).
 */
export const SECONDS_PER_ROUTINE_TURN = 1.0;
export const SECONDS_PER_DELIBERATE_TURN = 3.2;

export function estimateHumanMinutes(pace: ActionPaceCounts): number {
  const seconds =
    pace.routineTurns * SECONDS_PER_ROUTINE_TURN +
    pace.deliberateTurns * SECONDS_PER_DELIBERATE_TURN;
  return seconds / 60;
}

export function createBot(policy: BotPolicy): Bot {
  return policy === 'cautious' ? createCautiousBot() : createRecklessBot();
}

function isRoutineAction(state: GameState, action: Action): boolean {
  if (action.type === 'search' || action.type === 'wait') {
    return visibleHostiles(state).length === 0;
  }
  if (action.type === 'move') {
    return visibleHostiles(state).length === 0;
  }
  return false;
}

/** Play one complete seeded run to death, escape, or the turn cap, collecting metrics. */
export function runSimulation(options: {
  seed: string;
  role: Role;
  policy: BotPolicy;
  mode?: Mode;
  maxTurns?: number;
}): RunMetrics {
  const mode = options.mode ?? 'expedition';
  const maxTurns = options.maxTurns ?? DEFAULT_MAX_TURNS;
  let state = newGame({
    seed: options.seed,
    mode,
    relaxed: false,
    role: options.role,
    heroName: 'Sim',
    petName: 'Kopi',
    petSpecies: 'dog',
  });
  const bot = createBot(options.policy);

  let deepestFloor = state.depth;
  let reachedFloor3Stairs = false;
  let oilRefills = 0;
  let oilRanOut = false;
  let oilRanOutBeforeFloor6 = false;
  let timesHungry = 0;
  let timesWeak = 0;
  let escapedWithAmulet = false;
  const pace: ActionPaceCounts = { routineTurns: 0, deliberateTurns: 0 };

  let actionCount = 0;
  const maxActions = maxTurns * 2;

  while (state.status === 'playing' && state.turn < maxTurns && actionCount < maxActions) {
    const action = bot.decide(state);
    if (!action) break;

    const routine = isRoutineAction(state, action);
    const prevTurn = state.turn;
    const { state: next, events } = act(state, action);
    actionCount += 1;
    bot.observe?.(next, events);

    const turnDelta = Math.max(0, next.turn - prevTurn);
    if (turnDelta > 0) {
      if (routine) pace.routineTurns += turnDelta;
      else pace.deliberateTurns += turnDelta;
    }

    for (const event of events) {
      if (event.type === 'refilled') oilRefills += 1;
      else if (event.type === 'hunger' && event.state === 'hungry') timesHungry += 1;
      else if (event.type === 'hunger' && event.state === 'weak') timesWeak += 1;
      else if (event.type === 'escaped' && event.withAmulet) escapedWithAmulet = true;
    }

    state = next;
    if (state.depth > deepestFloor) deepestFloor = state.depth;
    if (!reachedFloor3Stairs && (deepestFloor >= 4 || (state.depth === 3 && canDescend(state)))) {
      reachedFloor3Stairs = true;
    }
    if (state.hero.oil === 0) {
      oilRanOut = true;
      if (deepestFloor < 6) oilRanOutBeforeFloor6 = true;
    }
  }

  const escaped = state.status === 'escaped';
  let deathCause: DeathCauseSummary;
  if (escaped) {
    deathCause = 'escaped';
  } else if (state.status === 'dead' && state.death) {
    deathCause = state.death.by;
  } else {
    deathCause = 'timeout';
  }

  let potionsIdentified = 0;
  let scrollsIdentified = 0;
  for (const [key, disc] of Object.entries(state.discoveries)) {
    if (!disc.known) continue;
    if (key.startsWith('potion:')) potionsIdentified += 1;
    else if (key.startsWith('scroll:')) scrollsIdentified += 1;
  }

  return {
    seed: options.seed,
    role: options.role,
    mode,
    policy: options.policy,
    deepestFloor,
    reachedFloor3Stairs,
    escaped,
    escapedWithAmulet,
    deathCause,
    turns: state.turn,
    estimatedMinutes: estimateHumanMinutes(pace),
    pace,
    oilRefills,
    oilRefillsPerFloor: oilRefills / Math.max(1, deepestFloor),
    oilRanOut,
    oilRanOutBeforeFloor6,
    timesHungry,
    timesWeak,
    potionsIdentified,
    scrollsIdentified,
    finalLevel: state.hero.level,
    score: scoreOf(state),
  };
}

/** Run a batch of seeds distributed evenly across the requested roles. */
export function runBatch(options: SimBatchOptions): { runs: RunMetrics[]; summary: SimSummary } {
  const mode = options.mode ?? 'expedition';
  const roles = options.roles && options.roles.length > 0 ? options.roles : ALL_ROLES;
  const prefix = options.seedPrefix ?? 'sim';
  const runsPerRole = Math.max(1, Math.round(options.runs / roles.length));
  const runs: RunMetrics[] = [];

  for (const role of roles) {
    for (let i = 1; i <= runsPerRole; i += 1) {
      const seed = `${prefix}-${role}-${i}`;
      runs.push(
        runSimulation({
          seed,
          role,
          policy: options.policy,
          mode,
          maxTurns: options.maxTurns,
        }),
      );
    }
  }

  return { runs, summary: summarizeRuns(runs, options.policy, mode) };
}

/** Run a fixed list of (seed, role) pairs for fast, deterministic regression tests. */
export function runSeedList(options: {
  seeds: ReadonlyArray<{ seed: string; role: Role }>;
  policy: BotPolicy;
  mode?: Mode;
  maxTurns?: number;
}): { runs: RunMetrics[]; summary: SimSummary } {
  const mode = options.mode ?? 'expedition';
  const runs = options.seeds.map(({ seed, role }) =>
    runSimulation({ seed, role, policy: options.policy, mode, maxTurns: options.maxTurns }),
  );
  return { runs, summary: summarizeRuns(runs, options.policy, mode) };
}

export function summarizeRuns(
  runs: readonly RunMetrics[],
  policy: BotPolicy,
  mode: Mode,
): SimSummary {
  const n = runs.length || 1;
  const depths = runs.map((r) => r.deepestFloor);
  const turns = runs.map((r) => r.turns);
  const minutes = runs.map((r) => r.estimatedMinutes);

  const totalFloors = runs.reduce((s, r) => s + r.deepestFloor, 0);
  const totalRefills = runs.reduce((s, r) => s + r.oilRefills, 0);

  const deaths = runs.filter((r) => r.deathCause !== 'escaped' && r.deathCause !== 'timeout');
  const hungerDeaths = deaths.filter((r) => r.deathCause === 'hunger').length;

  const causeCounts = new Map<DeathCauseSummary, number>();
  for (const r of runs) {
    causeCounts.set(r.deathCause, (causeCounts.get(r.deathCause) ?? 0) + 1);
  }
  const topDeathCauses = [...causeCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([cause, count]) => ({ cause, count, share: count / n }));

  const rolesPresent = ALL_ROLES.filter((role) => runs.some((r) => r.role === role));
  const byRole: RoleSummary[] = rolesPresent.map((role) => summarizeRole(role, runs));

  return {
    policy,
    mode,
    totalRuns: runs.length,
    runsPerRole: rolesPresent.length > 0 ? Math.round(runs.length / rolesPresent.length) : 0,
    medianDeepestFloor: percentile(depths, 0.5),
    meanDeepestFloor: mean(depths),
    p25DeepestFloor: percentile(depths, 0.25),
    p75DeepestFloor: percentile(depths, 0.75),
    floor3StairsRate: runs.filter((r) => r.reachedFloor3Stairs).length / n,
    winRate: runs.filter((r) => r.escapedWithAmulet).length / n,
    escapeWithoutAmuletRate: runs.filter((r) => r.escaped && !r.escapedWithAmulet).length / n,
    timeoutRate: runs.filter((r) => r.deathCause === 'timeout').length / n,
    meanTurns: mean(turns),
    medianTurns: percentile(turns, 0.5),
    meanMinutes: mean(minutes),
    medianMinutes: percentile(minutes, 0.5),
    meanOilRefillsPerFloor: totalFloors > 0 ? totalRefills / totalFloors : 0,
    oilOutBeforeFloor6Rate: runs.filter((r) => r.oilRanOutBeforeFloor6).length / n,
    hungerDeathCount: hungerDeaths,
    totalDeaths: deaths.length,
    hungerDeathShareOfDeaths: deaths.length > 0 ? hungerDeaths / deaths.length : 0,
    meanTimesHungry: mean(runs.map((r) => r.timesHungry)),
    meanTimesWeak: mean(runs.map((r) => r.timesWeak)),
    meanPotionsIdentified: mean(runs.map((r) => r.potionsIdentified)),
    meanScrollsIdentified: mean(runs.map((r) => r.scrollsIdentified)),
    topDeathCauses,
    byRole,
  };
}

function summarizeRole(role: Role, allRuns: readonly RunMetrics[]): RoleSummary {
  const subset = allRuns.filter((r) => r.role === role);
  const n = subset.length || 1;
  const depths = subset.map((r) => r.deepestFloor);
  const totalFloors = subset.reduce((s, r) => s + r.deepestFloor, 0);
  const totalRefills = subset.reduce((s, r) => s + r.oilRefills, 0);
  const deaths = subset.filter((r) => r.deathCause !== 'escaped' && r.deathCause !== 'timeout');
  const hungerDeaths = deaths.filter((r) => r.deathCause === 'hunger').length;

  return {
    role,
    runs: subset.length,
    medianDeepestFloor: percentile(depths, 0.5),
    meanDeepestFloor: mean(depths),
    floor3StairsRate: subset.filter((r) => r.reachedFloor3Stairs).length / n,
    winRate: subset.filter((r) => r.escapedWithAmulet).length / n,
    escapeWithoutAmuletRate: subset.filter((r) => r.escaped && !r.escapedWithAmulet).length / n,
    meanTurns: mean(subset.map((r) => r.turns)),
    meanMinutes: mean(subset.map((r) => r.estimatedMinutes)),
    meanOilRefillsPerFloor: totalFloors > 0 ? totalRefills / totalFloors : 0,
    oilOutBeforeFloor6Rate: subset.filter((r) => r.oilRanOutBeforeFloor6).length / n,
    hungerDeathRate: deaths.length > 0 ? hungerDeaths / deaths.length : 0,
    meanTimesHungry: mean(subset.map((r) => r.timesHungry)),
    meanTimesWeak: mean(subset.map((r) => r.timesWeak)),
    meanPotionsIdentified: mean(subset.map((r) => r.potionsIdentified)),
    meanScrollsIdentified: mean(subset.map((r) => r.scrollsIdentified)),
  };
}

function mean(values: readonly number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

function percentile(values: readonly number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const pos = (sorted.length - 1) * p;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  if (lo === hi) return sorted[lo]!;
  return sorted[lo]! * (hi - pos) + sorted[hi]! * (pos - lo);
}
