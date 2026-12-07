import assert from 'node:assert/strict';
import test from 'node:test';
import { cloneRng, nextRand, rnd, seedRng } from '../src/engine/rng.js';

test('matches the well-known first draw after srand(1)', () => {
  // The first value glibc's rand() returns after srand(1) on any Linux
  // box — independently checkable, and also what the reference port's
  // own (already golden-tested) rng.js returns; see docs/NOTES.md "Seeding".
  assert.equal(nextRand(seedRng(1)), 1804289383);
});

test('is deterministic: the same seed always draws the same sequence', () => {
  const a = seedRng(42);
  const b = seedRng(42);
  const seqA = Array.from({ length: 20 }, () => nextRand(a));
  const seqB = Array.from({ length: 20 }, () => nextRand(b));
  assert.deepEqual(seqA, seqB);
});

test('different seeds draw different sequences', () => {
  const a = seedRng(1);
  const b = seedRng(2);
  const seqA = Array.from({ length: 5 }, () => nextRand(a));
  const seqB = Array.from({ length: 5 }, () => nextRand(b));
  assert.notDeepEqual(seqA, seqB);
});

test('treats a seed of 0 the way glibc does: "make sure the seed is not 0"', () => {
  assert.equal(nextRand(seedRng(0)), nextRand(seedRng(1)));
});

test('rnd(rng, range) stays within [0, range)', () => {
  const rng = seedRng(7);
  for (let i = 0; i < 1000; i++) {
    const v = rnd(rng, 59);
    assert.ok(v >= 0 && v < 59);
  }
});

test('cloneRng produces an independent copy that continues the same sequence', () => {
  const rng = seedRng(9);
  nextRand(rng); // advance once so the clone starts mid-sequence
  const clone = cloneRng(rng);
  const fromClone = nextRand(clone);
  const fromOriginalAgain = nextRand(rng);
  assert.equal(fromClone, fromOriginalAgain);
});
