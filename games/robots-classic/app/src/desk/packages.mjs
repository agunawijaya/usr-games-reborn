// Pied Type — what a finished run earns the Hall. The package ids are the ones in manifest.json;
// the weekly cron jobs read `cronStats`; `xpEvents` is the run's own share of XP (the Hall caps it
// per session). A cheated run earns nothing. Pure.

const BIG_CHAIN = 8;
const FIRST_CHAIN = 3;
const DEEP_FORME = 40;
const CLEAN_RUN_FORMES = 6;

/**
 * The packages this run earned (each is offered to the Hall once per visit by the host).
 * @param {ReturnType<import('./run.mjs').summarize>} summary
 * @returns {string[]}
 */
export function earnedPackages(summary) {
  if (summary.cheated) return [];
  const earned = [];
  const add = (id, when) => when && earned.push(id);
  add('first-forme', summary.formesCleared >= 1);
  add('first-chain', summary.maxChain >= FIRST_CHAIN);
  // A teleport that left you standing after the sorts' next step, from a square where every
  // neighbour was covered: the host's `cornered` flag plus the same pass ending without a death.
  add('safe-teleport', summary.safeCorneredTeleports >= 1);
  add('daily-pull', summary.kind === 'daily' && !summary.quit);
  add('advance-bonus', summary.advanceBonus);
  add('wait-bonus', summary.waitBonuses >= 1);
  add('hunter-killer-clear', summary.ai === 'hunter' && summary.formesCleared >= 1);
  add('coordinated-clear', summary.ai === 'coordinated' && summary.formesCleared >= 1);
  add('big-chain', summary.maxChain >= BIG_CHAIN);
  add('deep-forme', summary.largestFormeCleared >= DEEP_FORME);
  add('clean-run', summary.bestNoTeleportStreak >= CLEAN_RUN_FORMES);
  return earned;
}

/** The numbers the weekly cron goals count (manifest `cronGoals`). */
export function cronStats(summary) {
  if (summary.cheated) return { levelsCleared: 0, chainKills: 0 };
  return { levelsCleared: summary.formesCleared, chainKills: summary.maxChain };
}

const XP_DELIVERED = 10;
const XP_DAILY = 8;
const XP_PER_MARK = 3;
const XP_PROMOTION = 6;
const XP_PER_FORME = 2;
const XP_FORME_LIMIT = 5;

/**
 * XP for the Hall's result: a delivered job, a played-out Daily or a free run's formes, plus its
 * marks and any promotion.
 * @param {ReturnType<import('./run.mjs').summarize>} summary
 * @param {{ marks?: number, promoted?: boolean }} [details]
 * @returns {Array<{ id: string, xp: number }>}
 */
export function xpEvents(summary, details = {}) {
  if (summary.cheated) return [];
  const events = [];
  const marks = details.marks ?? 0;
  if (summary.kind === 'career') {
    if (!summary.delivered) return events;
    events.push({ id: 'delivered', xp: XP_DELIVERED });
  } else if (summary.kind === 'daily') {
    if (summary.quit) return events;
    events.push({ id: 'daily', xp: XP_DAILY });
  } else if (summary.formesCleared > 0) {
    events.push({ id: 'formes', xp: Math.min(summary.formesCleared, XP_FORME_LIMIT) * XP_PER_FORME });
  }
  if (marks > 0 && events.length > 0) events.push({ id: 'marks', xp: marks * XP_PER_MARK });
  if (details.promoted && events.length > 0) events.push({ id: 'promotion', xp: XP_PROMOTION });
  return events;
}
