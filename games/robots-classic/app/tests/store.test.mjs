import assert from 'node:assert/strict';
import test from 'node:test';
import { loadSaved, migrate, save, VERSION } from '../src/desk/store.mjs';

const PREFIX = 'usr-games:robots-classic:';

/** A tiny in-memory stand-in for localStorage. */
function fakeStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    map,
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => void map.set(key, String(value)),
    removeItem: (key) => void map.delete(key),
  };
}

const envelope = (v, data) => JSON.stringify({ v, data });

test('a save round-trips inside a versioned envelope', () => {
  const storage = fakeStorage();
  save('career', { jobs: { handbill: { tries: 1 } } }, storage);
  assert.equal(JSON.parse(storage.map.get(`${PREFIX}career`)).v, VERSION);
  assert.deepEqual(loadSaved('career', () => null, storage), { jobs: { handbill: { tries: 1 } } });
});

test('a missing, foreign-version or broken save reads as the fallback', () => {
  const storage = fakeStorage({
    [`${PREFIX}old`]: envelope(1, { a: 1 }),
    [`${PREFIX}junk`]: '{not json',
  });
  assert.deepEqual(loadSaved('nothing', () => ['fresh'], storage), ['fresh']);
  assert.equal(loadSaved('old', 'fallback', storage), 'fallback');
  assert.equal(loadSaved('junk', 'fallback', storage), 'fallback');
});

test('storage that is missing or full never throws', () => {
  const full = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('quota'); } };
  assert.equal(loadSaved('x', 7, full), 7);
  assert.doesNotThrow(() => save('x', 1, full));
  assert.doesNotThrow(() => migrate(full));
  assert.equal(loadSaved('x', 7, { getItem: () => null }), 7);
});

test('v1 envelopes are upgraded: the daily record gains an empty task list', () => {
  const storage = fakeStorage({
    [`${PREFIX}daily`]: envelope(1, { key: '2026-10-02', score: 300 }),
    [`${PREFIX}career`]: envelope(1, { jobs: { handbill: { tries: 2 } } }),
  });
  const result = migrate(storage);
  assert.deepEqual(result.upgraded.sort(), ['career', 'daily']);
  assert.deepEqual(loadSaved('daily', null, storage), { key: '2026-10-02', score: 300, tasks: [] });
  assert.deepEqual(loadSaved('career', null, storage), { jobs: { handbill: { tries: 2 } } });
});

test('the earlier port’s scores and settings are imported once, cheated scores dropped', () => {
  const storage = fakeStorage({
    'robots.pied-type.scores.v1': JSON.stringify([
      { score: 900, level: 3, name: 'AB', date: '2026-01-01', opts: { ai: 'hunter' } },
      { score: 99999, level: 9, name: 'XX', date: '2026-01-02', cheated: true },
      { score: 400, level: 2, name: 'CD', date: '2026-01-03', cheated: false },
    ]),
    'robots.pied-type.settings.v1': JSON.stringify({ sound: false }),
  });
  const first = migrate(storage);
  assert.equal(first.importedScores, 2);
  assert.equal(first.importedSettings, true);
  assert.deepEqual(loadSaved('scores', [], storage).map((s) => s.name), ['AB', 'CD']);
  assert.deepEqual(loadSaved('settings', {}, storage), { sound: false });
  assert.equal(loadSaved('migrated', false, storage), true);

  // New scores are never overwritten by a second boot.
  save('scores', [{ score: 1, level: 1, name: 'ME', date: 'today' }], storage);
  const second = migrate(storage);
  assert.equal(second.skipped, true);
  assert.deepEqual(loadSaved('scores', [], storage).map((s) => s.name), ['ME']);
});

test('legacy data never replaces scores or settings we already hold', () => {
  const storage = fakeStorage({
    'robots.pied-type.scores.v1': JSON.stringify([{ score: 5, level: 1, name: 'OLD', date: 'x' }]),
    'robots.pied-type.settings.v1': JSON.stringify({ sound: false }),
  });
  save('scores', [{ score: 7, level: 1, name: 'NEW', date: 'y' }], storage);
  save('settings', { sound: true }, storage);
  const result = migrate(storage);
  assert.equal(result.importedScores, 0);
  assert.equal(result.importedSettings, false);
  assert.equal(loadSaved('scores', [], storage)[0].name, 'NEW');
  assert.deepEqual(loadSaved('settings', {}, storage), { sound: true });
});

test('a boot with nothing to import still leaves the marker, and bad legacy JSON is ignored', () => {
  const storage = fakeStorage({ 'robots.pied-type.scores.v1': 'oops' });
  const result = migrate(storage);
  assert.equal(result.importedScores, 0);
  assert.equal(loadSaved('migrated', false, storage), true);
});
