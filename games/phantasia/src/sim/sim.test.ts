import { describe, expect, it } from 'vitest';
import { playFirstSaga, type FirstSaga } from './first-saga';
import { SECONDS } from './time-model';

/**
 * The first-saga targets, locked on a smaller sample than `run.ts` uses so the test stays quick.
 * The sagas are fixed by their seeds, so this is a regression guard, not a coin toss.
 */
const SAMPLE = 100;
const MEDIAN_AT_LEAST_MINUTES = 20;
const EARLY_END_MINUTES = 10;
const EARLY_END_AT_MOST = 0.05;

const sagas: FirstSaga[] = Array.from({ length: SAMPLE }, (_, n) => playFirstSaga(n));

describe("a newcomer's first saga", () => {
  it('starts after the tutorial and always ends or reaches the cap', () => {
    for (const saga of sagas) {
      expect(saga.minutes).toBeGreaterThan(SECONDS.begin / 60);
      expect(saga.capped || saga.fell !== null).toBe(true);
    }
  });

  it('lasts a median of at least twenty minutes', () => {
    const minutes = sagas.map((saga) => saga.minutes).sort((a, b) => a - b);
    expect(minutes[Math.floor(SAMPLE / 2)]).toBeGreaterThanOrEqual(MEDIAN_AT_LEAST_MINUTES);
  });

  it('ends within ten minutes for no more than one saga in twenty', () => {
    const early = sagas.filter((saga) => saga.minutes <= EARLY_END_MINUTES).length;
    expect(early / SAMPLE).toBeLessThanOrEqual(EARLY_END_AT_MOST);
  });
});
