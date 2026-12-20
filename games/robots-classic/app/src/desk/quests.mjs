// Pied Type — proof marks. Every job and every Daily Sheet comes with three marks, shown as pencil
// ticks. A mark reads only the run's summary (see run.mjs), so it can be checked anywhere,
// including the tests. Pure.

/**
 * @typedef {object} RunSummary
 * @property {'career' | 'daily' | 'free'} kind
 * @property {boolean} delivered   the job's goal was reached (career)
 * @property {boolean} quit        the player walked away
 * @property {boolean} cheated
 * @property {number} turns        turns the sorts moved
 * @property {number} score
 * @property {number} formesCleared
 * @property {number} teleports    every teleport, an automatic one included
 * @property {number} maxChain     most sorts wrecked on one turn
 * @property {number} waitBonuses  wait bonuses earned
 * @property {number} pieWrecks    sorts that walked into an existing heap of pie
 * @property {number} stays        turns spent standing still with `.`, space or `>`
 * @property {boolean} hinted      the hint panel was opened
 */

/** The kinds of mark, each with its wording and its check; `n` is the mark's own number. */
export const TASKS = {
  'no-teleport': {
    text: () => 'Never teleport.',
    met: (run) => run.teleports === 0,
  },
  chain: {
    text: (n) => `Wreck ${n} sorts on a single turn.`,
    met: (run, n) => run.maxChain >= n,
  },
  'wait-bonus': {
    text: () => 'Earn a wait bonus.',
    met: (run) => run.waitBonuses > 0,
  },
  turns: {
    text: (n) => `Deliver within ${n} turns.`,
    met: (run, n) => run.turns <= n,
  },
  score: {
    text: (n) => `Reach ${n} points.`,
    met: (run, n) => run.score >= n,
  },
  'no-hints': {
    text: () => 'Never open the hint panel.',
    met: (run) => !run.hinted,
  },
  formes: {
    text: (n) => `Clear ${n} ${n === 1 ? 'forme' : 'formes'}.`,
    met: (run, n) => run.formesCleared >= n,
  },
  'no-stay': {
    text: () => 'Never stand still.',
    met: (run) => run.stays === 0,
  },
  pie: {
    text: (n) => `Wreck ${n} sorts by walking them into pie.`,
    met: (run, n) => run.pieWrecks >= n,
  },
};

/** @typedef {[keyof typeof TASKS, number?]} Task  a kind and, for some kinds, its number */

/** @param {Task} task */
export function taskText([kind, n]) {
  return TASKS[kind].text(n);
}

/** Whether the run was finished in a way that lets marks count: a job must be delivered, a Daily played out. */
function counts(summary) {
  if (summary.cheated) return false;
  if (summary.kind === 'career') return Boolean(summary.delivered);
  return !summary.quit;
}

/**
 * Which of a briefing's marks the run met.
 * @param {Task[]} tasks
 * @param {RunSummary} summary
 * @returns {boolean[]}
 */
export function tasksMet(tasks, summary) {
  const ok = counts(summary);
  return tasks.map(([kind, n]) => ok && TASKS[kind].met(summary, n));
}
