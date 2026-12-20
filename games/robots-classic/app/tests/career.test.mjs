import assert from 'node:assert/strict';
import test from 'node:test';
import {
  deliveredCount, emptyCareer, isOpen, JOBS, jobById, nextJob, rankOf, RANKS, recordJob, totalMarks,
} from '../src/desk/career.mjs';
import { AI_MODES } from '../src/engine/game.js';
import { TASKS } from '../src/desk/quests.mjs';

test('twelve jobs on three shelves of four, each with three different known marks', () => {
  assert.equal(JOBS.length, 12);
  JOBS.forEach((job, i) => {
    assert.equal(job.number, i + 1);
    assert.equal(job.tasks.length, 3);
    for (const [kind] of job.tasks) assert.ok(TASKS[kind], `${job.id}: unknown mark ${kind}`);
    assert.equal(new Set(job.tasks.map(([kind]) => kind)).size, 3, `${job.id}: a mark twice`);
    assert.ok(job.goal.formes >= 1);
    assert.ok(AI_MODES.includes(job.options.ai), job.id);
    assert.ok(Number.isInteger(job.options.seed) && job.options.seed > 0, `${job.id}: fixed seed`);
  });
  assert.equal(new Set(JOBS.map((job) => job.id)).size, 12);
  const shelves = new Map();
  for (const job of JOBS) shelves.set(job.shelf, (shelves.get(job.shelf) ?? 0) + 1);
  assert.deepEqual([...shelves.values()], [4, 4, 4]);
});

test('the arc: late starts begin at forty sorts, real time only on job 9', () => {
  assert.deepEqual(JOBS.filter((j) => j.options.startLevel === 4).map((j) => j.number), [6, 10, 12]);
  assert.deepEqual(JOBS.filter((j) => j.options.realTime).map((j) => j.number), [9]);
  assert.deepEqual(JOBS.map((j) => j.options.ai).filter((ai) => ai === 'hunter').length, 3);
});

test('only the first job is open at the start; delivering one opens the next', () => {
  let career = emptyCareer();
  assert.equal(isOpen(career, 0), true);
  assert.equal(isOpen(career, 1), false);
  assert.equal(nextJob(career).id, 'handbill');
  career = recordJob(career, 'handbill', { delivered: false, marks: 0, turns: 9, score: 40 }).career;
  assert.equal(isOpen(career, 1), false, 'a lost job opens nothing');
  career = recordJob(career, 'handbill', { delivered: true, marks: 1, turns: 40, score: 103 }).career;
  assert.equal(isOpen(career, 1), true);
  assert.equal(isOpen(career, 2), false);
  assert.equal(nextJob(career).id, 'calling-cards');
});

test('a job keeps its best marks, fewest turns and best score, and counts every try', () => {
  let result = recordJob(emptyCareer(), 'handbill', { delivered: true, marks: 2, turns: 50, score: 100 });
  assert.equal(result.firstDelivery, true);
  assert.equal(result.newMarks, 2);
  result = recordJob(result.career, 'handbill', { delivered: true, marks: 1, turns: 44, score: 130 });
  assert.equal(result.firstDelivery, false);
  assert.equal(result.newMarks, 0);
  assert.deepEqual(result.career.jobs.handbill, { tries: 2, delivered: true, marks: 2, bestTurns: 44, bestScore: 130 });
  assert.equal(totalMarks(result.career), 2);
});

test('marks only count on a delivered run', () => {
  const { career } = recordJob(emptyCareer(), 'handbill', { delivered: false, marks: 3, turns: 5, score: 10 });
  assert.equal(career.jobs.handbill.marks, 0);
  assert.equal(career.jobs.handbill.bestTurns, 0);
});

test('ranks follow the jobs delivered, and a promotion is announced once', () => {
  assert.deepEqual(RANKS.map((r) => r.delivered), [0, 2, 4, 6, 9, 12]);
  let career = emptyCareer();
  assert.equal(rankOf(career).name, "Printer's devil");
  career = recordJob(career, 'handbill', { delivered: true, marks: 0, turns: 9, score: 1 }).career;
  const second = recordJob(career, 'calling-cards', { delivered: true, marks: 0, turns: 9, score: 1 });
  assert.equal(second.promoted, true);
  assert.equal(second.rank.name, 'Apprentice');
  const again = recordJob(second.career, 'calling-cards', { delivered: true, marks: 0, turns: 9, score: 1 });
  assert.equal(again.promoted, false);
});

test('delivering all twelve makes a master printer; Continue then stays on the last job', () => {
  let career = emptyCareer();
  for (const job of JOBS) career = recordJob(career, job.id, { delivered: true, marks: 3, turns: 10, score: 1 }).career;
  assert.equal(deliveredCount(career), 12);
  assert.equal(rankOf(career).name, 'Master printer');
  assert.equal(nextJob(career).id, 'folio');
  assert.equal(jobById('folio').number, 12);
  assert.equal(jobById('nope'), null);
});
