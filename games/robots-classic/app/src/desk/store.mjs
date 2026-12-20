// Pied Type — saved progress. Kept under the collection's `usr-games:` prefix so the Hall's
// "Forget everything" clears the career, the day book, the specimen book and the Daily Sheet with
// the rest. Storage can be missing or full (a private window, a preview): every call fails quietly
// and the game plays on with fresh defaults.

const PREFIX = 'usr-games:robots-classic:';

/** Bumped when a saved shape changes; `migrate` brings older envelopes forward. */
export const VERSION = 2;

/** Every name this game saves under; `migrate` walks these (storage has no portable key listing). */
export const NAMES = ['career', 'daily', 'ledger', 'codex', 'packages', 'scores', 'settings', 'tally', 'migrated'];

/** The owner's earlier standalone port wrote these on the same origin. */
export const LEGACY_SCORES_KEY = 'robots.pied-type.scores.v1';
export const LEGACY_SETTINGS_KEY = 'robots.pied-type.settings.v1';

const storageOf = (storage) => storage ?? globalThis.localStorage;

/**
 * @template T
 * @param {string} name
 * @param {T | (() => T)} fallback  a value, or a function making a fresh one (for objects)
 * @param {Storage} [storage]
 * @returns {T}
 */
export function loadSaved(name, fallback, storage) {
  const fresh = () => (typeof fallback === 'function' ? fallback() : fallback);
  try {
    const raw = storageOf(storage)?.getItem(PREFIX + name);
    if (!raw) return fresh();
    const saved = JSON.parse(raw);
    return saved && saved.v === VERSION ? saved.data : fresh();
  } catch (_) {
    return fresh();
  }
}

/** @param {string} name @param {unknown} data @param {Storage} [storage] */
export function save(name, data, storage) {
  try {
    storageOf(storage)?.setItem(PREFIX + name, JSON.stringify({ v: VERSION, data }));
  } catch (_) {
    // A full or blocked storage loses this save; the shift at the press goes on.
  }
}

/**
 * The one version rule so far: a v1 daily record had no `tasks`, so it gets an empty list. Every
 * other v1 save has the same shape as v2 and is only re-wrapped.
 */
function upgradeV1(name, data) {
  if (name === 'daily' && data && typeof data === 'object' && !Array.isArray(data) && !('tasks' in data)) {
    return { ...data, tasks: [] };
  }
  return data;
}

function readJson(storage, key) {
  try {
    const raw = storage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch (_) {
    return null;
  }
}

const isEmpty = (value) =>
  value == null || (Array.isArray(value) ? value.length === 0 : typeof value === 'object' && Object.keys(value).length === 0);

function upgradeEnvelopes(storage) {
  const upgraded = [];
  for (const name of NAMES) {
    const saved = readJson(storage, PREFIX + name);
    if (saved?.v !== 1) continue;
    try {
      storage.setItem(PREFIX + name, JSON.stringify({ v: VERSION, data: upgradeV1(name, saved.data) }));
      upgraded.push(name);
    } catch (_) {
      // Left as v1: it is read as empty and rewritten on the next save.
    }
  }
  return upgraded;
}

/** Old scores keep their fields; a cheated one never belonged in the records. */
function importScores(storage) {
  const old = readJson(storage, LEGACY_SCORES_KEY);
  if (!Array.isArray(old)) return 0;
  const kept = old.filter((entry) => entry && typeof entry === 'object' && !entry.cheated);
  if (kept.length === 0) return 0;
  save('scores', kept, storage);
  return kept.length;
}

function importSettings(storage) {
  const old = readJson(storage, LEGACY_SETTINGS_KEY);
  if (!old || typeof old !== 'object' || Array.isArray(old) || isEmpty(old)) return false;
  save('settings', old, storage);
  return true;
}

/**
 * Runs once at boot: upgrades v1 envelopes, then imports the earlier port's scores and settings
 * into empty slots of ours and leaves a `migrated` marker so it never repeats.
 * @param {Storage} [storage]
 * @returns {{ upgraded: string[], importedScores: number, importedSettings: boolean, skipped: boolean }}
 */
export function migrate(storage) {
  const target = storageOf(storage);
  const result = { upgraded: [], importedScores: 0, importedSettings: false, skipped: false };
  if (!target) return result;
  try {
    result.upgraded = upgradeEnvelopes(target);
    if (loadSaved('migrated', false, target)) {
      result.skipped = true;
      return result;
    }
    if (isEmpty(loadSaved('scores', null, target))) result.importedScores = importScores(target);
    if (isEmpty(loadSaved('settings', null, target))) result.importedSettings = importSettings(target);
    save('migrated', true, target);
  } catch (_) {
    // Whatever failed is retried at the next boot; nothing was half-written that matters.
  }
  return result;
}
