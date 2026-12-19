// The Gunnery aid's rules (owner decision 2026-12-19) and the Ship's Manual's coverage.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

const memory = new Map();
globalThis.localStorage = {
  getItem: (k) => (memory.has(k) ? memory.get(k) : null),
  setItem: (k, v) => memory.set(k, String(v)),
  removeItem: (k) => memory.delete(k),
  clear: () => memory.clear(),
};

const { aidFor, aidLocked, aidWanted, setAidWanted } = await import('../src/school/aid.js');
const { loadSchool } = await import('../src/school/progress.js');
const { save } = await import('../src/career/store.js');
const { MANUAL } = await import('../src/school/manual-entries.js');
const { lessonById } = await import('../src/school/lessons.js');

beforeEach(() => memory.clear());

const graduate = () => save('school', { ...loadSchool(), graduated: true });

test('the aid is on by default until graduation, then off', () => {
  assert.equal(aidWanted(), true);
  assert.equal(aidFor({ mode: 'service' }), true);
  graduate();
  assert.equal(aidWanted(), false);
  assert.equal(aidFor({ mode: 'service' }), false);
});

test('the player’s own choice wins over the default, either way', () => {
  setAidWanted(false);
  assert.equal(aidFor({ mode: 'service' }), false);
  graduate();
  setAidWanted(true);
  assert.equal(aidFor({ mode: 'historic' }), true);
});

test('the Daily Engagement never shows the aid, and cannot be switched', () => {
  setAidWanted(true);
  assert.equal(aidFor({ mode: 'daily' }), false);
  assert.equal(aidLocked({ mode: 'daily' }), true);
  assert.equal(aidLocked({ mode: 'service' }), false);
});

test('lessons decide for themselves', () => {
  setAidWanted(true);
  assert.equal(aidFor({ mode: 'school' }, false), false);
  assert.equal(aidFor({ mode: 'school' }, true), true);
});

test('the Manual: unique entries, short plain lines, each naming a real lesson', () => {
  const ids = MANUAL.map((e) => e.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const e of MANUAL) {
    assert.ok(lessonById(e.lesson), `${e.id} names lesson ${e.lesson}`);
    assert.ok(e.says.split(/\s+/).length <= 60, `${e.id} stays short`);
    assert.doesNotMatch(e.says, /hornblower/i);
  }
});
