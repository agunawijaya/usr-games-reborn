// Pied Type — the Apprenticeship. Twelve print jobs, three shelves of four, each adding something:
// more sorts, the sidestepping ones, the late start with forty at once, the hunter, the real-time
// clock. A job is delivered when the run clears its forme goal; delivering one opens the next; its
// ticks are the most proof marks ever met on it; the rank follows the jobs delivered. Pure.
//
// Every seed below was found with scripts/calibrate.mjs: the hint planner plays the job with the
// page's rules (safe wait on) and must deliver it with a forme to spare. Re-check with
// `node ../scripts/calibrate.mjs --verify` from the app folder. The bot's result at the goal:
//
//   job               seed  goal  bot turns  teleports  best chain  wait bonuses  pie wrecks
//    1 Handbill          1     1       52         2          2           1            6
//    2 Calling cards     3     1       63         2          2           1            6
//    3 Broadside         2     2       80         4          3           2            9
//    4 Playbill          5     2       98         3          6           1           18
//    5 Almanac           4     1      168         5          2           0            0
//    6 Timetable         2     1       36         3          6           1           10
//    7 Gazette           6     2       94         5          5           0            0
//    8 Posting bill      8     1      222         6          4           0            2
//    9 Evening edition   7     2      150         7          4           2            8   (turn mode, see below)
//   10 Atlas sheet       4     1       52         2          7           0           16
//   11 Quarto            9     2       76         1          3           2           20
//   12 Folio            22     2       90         3          6           2           39
//
// Job 9 is real time: a bot that thinks between keys cannot play it, so its seed was calibrated in
// turn mode. The layouts are the same; a human has to beat the clock on top of that. The bot is a
// floor for how few turns a job needs, not a target; the "turns" marks leave a human room.

/**
 * @typedef {object} Job
 * @property {string} id
 * @property {number} number
 * @property {string} name
 * @property {string} shelf     the group of four it sits in
 * @property {string} idea      what is new about it, in one line
 * @property {object} options   the engine's own options, with a fixed seed (src/engine/game.js)
 * @property {{ formes: number }} goal  formes to clear for the job to be delivered
 * @property {import('./quests.mjs').Task[]} tasks
 */

/** @type {Job[]} */
export const JOBS = [
  {
    id: 'handbill',
    number: 1,
    name: 'Handbill',
    shelf: 'The Jobbing Case',
    idea: 'One forme of ten sorts. Learn the step, the stay and the wait.',
    options: { seed: 1, startLevel: 1, ai: 'classic' },
    goal: { formes: 1 },
    tasks: [['no-hints'], ['turns', 70], ['chain', 2]],
  },
  {
    id: 'calling-cards',
    number: 2,
    name: 'Calling cards',
    shelf: 'The Jobbing Case',
    idea: 'The same forme, a different layout. Let the sorts crash into each other.',
    options: { seed: 3, startLevel: 1, ai: 'classic' },
    goal: { formes: 1 },
    tasks: [['wait-bonus'], ['chain', 3], ['no-teleport']],
  },
  {
    id: 'broadside',
    number: 3,
    name: 'Broadside',
    shelf: 'The Jobbing Case',
    idea: 'Two formes in a row, the second with twenty sorts.',
    options: { seed: 2, startLevel: 1, ai: 'classic' },
    goal: { formes: 2 },
    tasks: [['pie', 3], ['chain', 3], ['turns', 110]],
  },
  {
    id: 'playbill',
    number: 4,
    name: 'Playbill',
    shelf: 'The Jobbing Case',
    idea: 'Two formes again, and the pie piles up.',
    options: { seed: 5, startLevel: 1, ai: 'classic' },
    goal: { formes: 2 },
    tasks: [['chain', 4], ['no-hints'], ['turns', 120]],
  },
  {
    id: 'almanac',
    number: 5,
    name: 'Almanac',
    shelf: 'The Newsroom',
    idea: 'These sorts are coordinated: they step round a heap of pie instead of into it.',
    options: { seed: 4, startLevel: 1, ai: 'coordinated' },
    goal: { formes: 1 },
    tasks: [['no-hints'], ['turns', 150], ['wait-bonus']],
  },
  {
    id: 'timetable',
    number: 6,
    name: 'Timetable',
    shelf: 'The Newsroom',
    idea: 'A late start: forty sorts on the very first forme.',
    options: { seed: 2, startLevel: 4, ai: 'classic' },
    goal: { formes: 1 },
    tasks: [['chain', 5], ['wait-bonus'], ['no-teleport']],
  },
  {
    id: 'gazette',
    number: 7,
    name: 'Gazette',
    shelf: 'The Newsroom',
    idea: 'Coordinated sorts, two formes.',
    options: { seed: 6, startLevel: 1, ai: 'coordinated' },
    goal: { formes: 2 },
    tasks: [['chain', 4], ['no-hints'], ['turns', 130]],
  },
  {
    id: 'posting-bill',
    number: 8,
    name: 'Posting bill',
    shelf: 'The Newsroom',
    idea: 'One sort is a hunter: it takes two steps where the rest take one.',
    options: { seed: 8, startLevel: 1, ai: 'hunter' },
    goal: { formes: 1 },
    tasks: [['no-hints'], ['chain', 3], ['turns', 240]],
  },
  {
    id: 'evening-edition',
    number: 9,
    name: 'Evening edition',
    shelf: 'The Fine Press',
    idea: 'Real time: stand still too long and the sorts move without you.',
    options: { seed: 7, startLevel: 1, ai: 'classic', realTime: true },
    goal: { formes: 2 },
    tasks: [['no-hints'], ['chain', 3], ['wait-bonus']],
  },
  {
    id: 'atlas-sheet',
    number: 10,
    name: 'Atlas sheet',
    shelf: 'The Fine Press',
    idea: 'A late start against coordinated sorts: forty of them, none walking into pie.',
    options: { seed: 4, startLevel: 4, ai: 'coordinated' },
    goal: { formes: 1 },
    tasks: [['chain', 6], ['wait-bonus'], ['no-hints']],
  },
  {
    id: 'quarto',
    number: 11,
    name: 'Quarto',
    shelf: 'The Fine Press',
    idea: 'The hunter again, two formes.',
    options: { seed: 9, startLevel: 1, ai: 'hunter' },
    goal: { formes: 2 },
    tasks: [['no-teleport'], ['pie', 3], ['turns', 110]],
  },
  {
    id: 'folio',
    number: 12,
    name: 'Folio',
    shelf: 'The Fine Press',
    idea: 'The master job: a late start, a hunter among forty, two formes.',
    options: { seed: 22, startLevel: 4, ai: 'hunter' },
    goal: { formes: 2 },
    tasks: [['no-hints'], ['chain', 5], ['wait-bonus']],
  },
];

/** Ranks by jobs delivered. */
export const RANKS = [
  { name: "Printer's devil", delivered: 0 },
  { name: 'Apprentice', delivered: 2 },
  { name: 'Improver', delivered: 4 },
  { name: 'Journeyman', delivered: 6 },
  { name: 'Compositor', delivered: 9 },
  { name: 'Master printer', delivered: 12 },
];

/**
 * @typedef {object} JobRecord
 * @property {number} tries
 * @property {boolean} delivered
 * @property {number} marks      the most proof marks met in one delivered run
 * @property {number} bestTurns  fewest turns of a delivered run, 0 until delivered
 * @property {number} bestScore  best score of a delivered run
 */

/** @returns {{ jobs: Record<string, JobRecord> }} */
export function emptyCareer() {
  return { jobs: {} };
}

export function jobById(id) {
  return JOBS.find((job) => job.id === id) ?? null;
}

export function deliveredCount(career) {
  return JOBS.filter((job) => career.jobs[job.id]?.delivered).length;
}

export function totalMarks(career) {
  return JOBS.reduce((sum, job) => sum + (career.jobs[job.id]?.marks ?? 0), 0);
}

/** The first job is always open; each other opens when the one before it is delivered. */
export function isOpen(career, index) {
  if (index === 0) return true;
  const before = JOBS[index - 1];
  return Boolean(before && career.jobs[before.id]?.delivered);
}

export function rankOf(career) {
  const delivered = deliveredCount(career);
  let rank = RANKS[0];
  for (const r of RANKS) if (delivered >= r.delivered) rank = r;
  return rank;
}

/** The job "Continue" leads to: the first not yet delivered, or the last one once all are. */
export function nextJob(career) {
  return JOBS.find((job, i) => isOpen(career, i) && !career.jobs[job.id]?.delivered) ?? JOBS[JOBS.length - 1];
}

/**
 * Records a finished run on a job. Returns the new career and what changed.
 * @param {{ jobs: Record<string, JobRecord> }} career
 * @param {string} jobId
 * @param {{ delivered: boolean, marks: number, turns: number, score: number }} outcome
 */
export function recordJob(career, jobId, outcome) {
  const before = career.jobs[jobId] ?? { tries: 0, delivered: false, marks: 0, bestTurns: 0, bestScore: 0 };
  const rankBefore = rankOf(career);
  const won = outcome.delivered;
  const record = {
    tries: before.tries + 1,
    delivered: before.delivered || won,
    marks: Math.max(before.marks, won ? outcome.marks : 0),
    bestTurns: won && (!before.bestTurns || outcome.turns < before.bestTurns) ? outcome.turns : before.bestTurns,
    bestScore: won ? Math.max(before.bestScore, outcome.score) : before.bestScore,
  };
  const next = { ...career, jobs: { ...career.jobs, [jobId]: record } };
  const rankAfter = rankOf(next);
  return {
    career: next,
    firstDelivery: won && !before.delivered,
    newMarks: record.marks - before.marks,
    promoted: rankAfter !== rankBefore,
    rank: rankAfter,
  };
}
