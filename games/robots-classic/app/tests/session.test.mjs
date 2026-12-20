import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';
import { advance, arrange, mustTelep, newGame, setCheat } from '../src/engine/game.js';

// The session reads localStorage lazily, so a shim installed before the first use is enough.
const storage = new Map();
globalThis.localStorage = {
  getItem: (key) => (storage.has(key) ? storage.get(key) : null),
  setItem: (key, value) => void storage.set(key, String(value)),
  removeItem: (key) => void storage.delete(key),
};

const { Session } = await import('../src/session.js');

beforeEach(() => storage.clear());

const feed = (keys) => {
  const chars = Array.from(keys, (c) => c.charCodeAt(0));
  return () => chars.shift() ?? null;
};

const newSession = () => new Session({}, { name: 'tester' });

/** One pass of the engine as the page does it, handed to the session. */
function play(session, game, keys) {
  const cornered = mustTelep(game);
  const { events } = advance(game, feed(keys));
  session.turn(events, game, { cornered });
  return events;
}

const CHAIN = [[8, 9], [8, 10], [8, 11]];

/** Start a run and wreck three sorts on one turn; `extra` robots stay alive far away. */
function startedGame(session, spec, { extra = [], safeWait = true } = {}) {
  const game = newGame({ ...spec.options, safeWait });
  session.begin(spec, game);
  arrange(game, { my: [10, 10], robots: [...CHAIN, ...extra] });
  play(session, game, '.');
  return game;
}

/** Stand still, then let a sort walk onto you (the unsafe wait is only allowed with safeWait off). */
function dieOn(session, game) {
  arrange(game, { my: [10, 10], robots: [[9, 9], [20, 40]] });
  play(session, game, 'w');
  assert.equal(game.phase, 'over');
}

const free = () => ({ kind: 'free', name: 'Free play', options: { seed: 3 }, tasks: [] });
const careerOf = (session) => JSON.stringify(session.career);

test('(a) a job delivered after the Override records nothing but the stamped day book', () => {
  const session = newSession();
  const before = careerOf(session);
  const spec = session.jobSpec('handbill');
  const game = newGame({ ...spec.options, safeWait: true });
  session.begin(spec, game);
  session.cheated();
  setCheat(game, 'invulnerable', true);
  arrange(game, { my: [10, 10], robots: CHAIN });
  play(session, game, '.');
  assert.equal(session.finished, true);

  const model = session.finish('delivered', game);
  assert.equal(model.cheated, true);
  assert.equal(careerOf(session), before);
  assert.equal(storage.has('usr-games:robots-classic:career'), false);
  assert.deepEqual(session.scores(), []);
  assert.equal(storage.has('usr-games:robots-classic:scores'), false);
  assert.deepEqual(session.dailyRecord.days, {});
  assert.equal(session.earned.size, 0);
  assert.deepEqual(model.packages, []);
  assert.equal(session.lifetime().runs, 0);
  assert.equal(storage.has('usr-games:robots-classic:tally'), false);
  assert.equal(model.rankPlace, -1);
  assert.equal(model.replay, null);
  assert.equal(session.ledger().length, 1);
  assert.equal(session.ledger()[0].cheated, true);
  assert.equal(session.ledger()[0].lines.at(-1), 'Stamped CHEATED: kept out of the records.');
});

test('(a) setCheat on the game alone is enough: the counters read game.cheated', () => {
  const session = newSession();
  const spec = session.jobSpec('handbill');
  const game = newGame({ ...spec.options, safeWait: true });
  session.begin(spec, game);
  setCheat(game, 'safeTeleport', true);
  arrange(game, { my: [10, 10], robots: CHAIN });
  play(session, game, '.');
  const model = session.finish('delivered', game);
  assert.equal(model.cheated, true);
  assert.equal(session.career.jobs.handbill, undefined);
  assert.deepEqual(session.scores(), []);
});

test('(b) a clean delivery records the career, a high score with its replay, and the tally', () => {
  const session = newSession();
  const spec = session.jobSpec('handbill');
  const game = startedGame(session, spec);
  assert.equal(session.finished, true);

  const model = session.finish('delivered', game);
  assert.equal(model.cheated, false);
  assert.equal(model.title, 'Delivered');
  assert.equal(session.career.jobs.handbill.delivered, true);
  assert.equal(session.career.jobs.handbill.tries, 1);
  assert.equal(session.scores().length, 1);
  assert.equal(session.scores()[0].name, 'tester');
  assert.equal(model.rankPlace, 0);
  assert.equal(session.lastRank, 0);
  assert.equal(model.replay.v, 1);
  assert.equal(model.replay.opts.seed, spec.options.seed);
  assert.equal(session.lifetime().runs, 1);
  assert.equal(session.lifetime().bestChain, 3);
  assert.equal(model.next, 'Job 2 · Calling cards');
  assert.ok(model.packages.includes('First forme'));
  assert.ok(model.packages.includes('Stet, stet, stet'));
  // Saved, so the next boot reads it back.
  assert.equal(newSession().career.jobs.handbill.delivered, true);
  assert.equal(newSession().jobSpec('calling-cards').kind, 'career');
});

test('a job that is still shut cannot be started', () => {
  assert.equal(newSession().jobSpec('calling-cards'), null);
  assert.equal(newSession().jobSpec('nope'), null);
});

test('(c) a death in free play enters the high-score table and sets lastRank', () => {
  const session = newSession();
  const game = startedGame(session, free(), { extra: [[20, 50]], safeWait: false });
  assert.equal(session.finished, false);
  dieOn(session, game);
  const model = session.finish('over', game);
  assert.equal(model.score, 30);
  assert.equal(model.rankPlace, 0);
  assert.equal(session.lastRank, 0);
  assert.equal(session.scores().length, 1);
  assert.equal(session.scores()[0].score, 30);
  assert.match(model.title, /^Caught on forme 1/);
  assert.equal(session.lifetime().runs, 1);
});

test('(d) a quit records no score and no career', () => {
  const session = newSession();
  const spec = session.jobSpec('handbill');
  const game = newGame({ ...spec.options, safeWait: true });
  session.begin(spec, game);
  arrange(game, { my: [10, 10], robots: [...CHAIN, [20, 50]] });
  play(session, game, '.');
  const before = careerOf(session);
  const model = session.finish('quit', game);
  assert.equal(model.rankPlace, -1);
  assert.equal(model.replay, null);
  assert.equal(model.title, 'Left the forme');
  assert.equal(careerOf(session), before);
  assert.equal(session.career.jobs.handbill, undefined);
  assert.deepEqual(session.scores(), []);
  assert.equal(session.lifetime().runs, 0);
});

test('(e) the first finished Daily counts and keeps its share line; the second is practice', () => {
  const session = newSession();
  const first = session.dailySpec();
  assert.equal(first.counts, true);
  const game = startedGame(session, first, { extra: [[20, 50]], safeWait: false });
  dieOn(session, game);
  const model = session.finish('over', game);
  const stored = session.dailyRecord.days[first.sheet.key];
  assert.ok(stored);
  assert.equal(stored.share, model.share);
  assert.match(model.share, new RegExp(`^Pied Type #${first.sheet.number} · ${first.sheet.name} · forme \\d+ · \\d+ pts · [✓✗]{3}$`));
  assert.equal(session.dailyInfo().done, true);

  const second = session.dailySpec();
  assert.equal(second.counts, false);
  const practice = newGame({ ...second.options, safeWait: false });
  session.begin(second, practice);
  arrange(practice, { my: [10, 10], robots: [[9, 9], [20, 40]] });
  play(session, practice, 'w');
  const model2 = session.finish('over', practice);
  assert.match(model2.kicker, /practice/);
  assert.deepEqual(session.dailyRecord.days[first.sheet.key], stored, 'practice never overwrites');
  assert.equal(newSession().dailyInfo().share, stored.share);
});

test('(f) the first three codex pages are open from the start, "epitaph" follows a death', () => {
  const session = newSession();
  const found = () => session.codexPages().filter((p) => p.found).map((p) => p.id);
  assert.deepEqual(found(), ['forme', 'sorts', 'maple']);
  assert.deepEqual(newSession().codexPages().filter((p) => p.found).map((p) => p.id), ['forme', 'sorts', 'maple']);

  const game = startedGame(session, free(), { extra: [[20, 50]], safeWait: false });
  dieOn(session, game);
  const model = session.finish('over', game);
  assert.ok(found().includes('epitaph'));
  assert.ok(found().includes('stet'));
  assert.equal(model.pages.length, found().length - 3);
});

test('(g) abandon after finish does nothing, and finish twice returns nothing', () => {
  const session = newSession();
  const game = startedGame(session, free(), { extra: [[20, 50]], safeWait: false });
  dieOn(session, game);
  session.finish('over', game);
  const snapshot = JSON.stringify({ s: session.scores(), l: session.ledger(), t: session.lifetime(), c: [...session.codex] });
  assert.doesNotThrow(() => session.abandon(game));
  assert.equal(session.finish('over', game), null);
  assert.equal(JSON.stringify({ s: session.scores(), l: session.ledger(), t: session.lifetime(), c: [...session.codex] }), snapshot);
  assert.equal(session.run.quit, false, 'the finished run is not rewritten as a quit');
});

test('abandon before a finish writes the run up as a quit', () => {
  const session = newSession();
  const spec = session.jobSpec('handbill');
  const game = newGame({ ...spec.options, safeWait: true });
  session.begin(spec, game);
  arrange(game, { my: [10, 10], robots: [...CHAIN, [20, 50]] });
  play(session, game, '.');
  session.abandon(game);
  assert.equal(session.career.jobs.handbill, undefined);
  assert.deepEqual(session.scores(), []);
  assert.equal(session.ledger().length, 1);
});
