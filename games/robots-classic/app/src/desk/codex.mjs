// Pied Type — the specimen book. Pages of the print shop's own lore, each found by doing something
// for the first time: wrecking a sort, jumping out of a corner, standing a forme of forty. They
// change nothing in play; they are there to be read. The wording lives in codex-text.mjs; this
// file decides when a page is found. Pure.

// The wording is written apart from these rules. A missing file or id degrades to the bare id so
// that the rules still work (and can be tested) on their own.
const { PAGE_TEXT = {} } = await import('./codex-text.mjs').catch(() => ({}));

/**
 * @typedef {object} Moment  what a finished run tells the book
 * @property {object} run
 * @property {ReturnType<import('./run.mjs').summarize>} summary
 * @property {object | null} job      the career job, if it was one
 * @property {boolean | object | null} daily
 * @property {object} career          the career after this run
 * @property {boolean} [ranked]       the run entered the high-score table
 */

/** The rules, in the book's order. */
const RULES = [
  ['forme', () => true],
  ['sorts', () => true],
  ['maple', () => true],
  ['stet', (m) => m.summary.wrecked > 0],
  ['pied', (m) => m.summary.pieWrecks > 0],
  ['teleport', (m) => m.summary.teleports > 0],
  ['wait', (m) => m.summary.waitBonuses > 0],
  ['advance', (m) => m.summary.startLevel > 1],
  ['typo-guard', (m) => m.summary.refused > 0],
  ['forty', (m) => m.summary.maxFormeSize >= 40],
  ['realtime', (m) => Boolean(m.summary.realTime)],
  ['autobot', (m) => Boolean(m.summary.autoBot)],
  ['coordinated', (m) => m.summary.ai === 'coordinated'],
  ['hunter', (m) => m.summary.ai === 'hunter'],
  ['epitaph', (m) => m.summary.died],
  ['arnold', (m) => Boolean(m.job) && m.summary.delivered],
  ['hang', (m) => m.summary.countDropped > 0],
  ['scores', (m) => Boolean(m.ranked)],
];

/** @type {Array<{ id: string, title: string, hint: string, text: string[], found: (m: Moment) => boolean }>} */
export const PAGES = RULES.map(([id, found]) => ({
  id,
  title: PAGE_TEXT[id]?.title ?? id,
  hint: PAGE_TEXT[id]?.hint ?? '',
  text: PAGE_TEXT[id]?.text ?? [],
  found,
}));

/** @returns {string[]} the ids of pages found so far */
export function emptyCodex() {
  return [];
}

/**
 * Pages this moment finds that were not found before, in the book's order.
 * @param {string[] | Set<string>} found
 * @param {Moment} moment
 * @returns {{ found: string[], fresh: string[] }}
 */
export function discover(found, moment) {
  const known = new Set(found);
  const fresh = PAGES.filter((page) => !known.has(page.id) && page.found(moment)).map((page) => page.id);
  return { found: [...known, ...fresh], fresh };
}
