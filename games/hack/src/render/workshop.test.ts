import { describe, expect, it } from 'vitest';
import { doWork, finishWork, setWorkAside, type Work } from './workshop';

function counting(steps: number, log: number[]): Work {
  return (function* () {
    for (let i = 1; i <= steps; i += 1) {
      log.push(i);
      yield;
    }
  })();
}

describe('the workshop', () => {
  it('does work at once unless a scene is being set aside', () => {
    const log: number[] = [];
    doWork(counting(3, log));
    expect(log).toEqual([1, 2, 3]);
  });

  it('leaves the work of a scene set aside until it is asked for', async () => {
    const log: number[] = [];
    const built = setWorkAside(() => {
      doWork(counting(2, log));
      return 'scene';
    });
    expect(built).toBe('scene');
    expect(log).toEqual([]);

    const progress: number[] = [];
    expect(await finishWork({ onProgress: (share) => progress.push(share) })).toBe(true);
    expect(log).toEqual([1, 2]);
    expect(progress.at(-1)).toBe(1);
  });

  it('keeps unfinished work for the next scene when one is left early', async () => {
    const log: number[] = [];
    setWorkAside(() => doWork(counting(4, log)));
    const leaving = new AbortController();
    leaving.abort();
    expect(await finishWork({ signal: leaving.signal })).toBe(false);
    expect(log).toEqual([]);
    expect(await finishWork()).toBe(true);
    expect(log).toEqual([1, 2, 3, 4]);
  });

  it('works through one bench for two scenes waiting at the same time', async () => {
    const log: number[] = [];
    setWorkAside(() => doWork(counting(5, log)));
    setWorkAside(() => doWork(counting(2, log)));
    expect(await Promise.all([finishWork(), finishWork()])).toEqual([true, true]);
    expect(log).toEqual([1, 2, 3, 4, 5, 1, 2]);
  });

  it('goes back to working at once after a builder fails', () => {
    expect(() =>
      setWorkAside(() => {
        throw new Error('no scene');
      }),
    ).toThrow('no scene');
    const log: number[] = [];
    doWork(counting(1, log));
    expect(log).toEqual([1]);
  });
});
