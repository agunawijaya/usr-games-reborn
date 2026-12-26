import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { carryOut, type Job, type JobResult } from './jobs';

/** A small job with a result that is easy to recognise by its length. */
const strands = (size: number): Job => ({ kind: 'strands', density: 4, size });

function result(job: Job): JobResult {
  const steps = carryOut(job);
  let step = steps.next();
  while (!step.done) step = steps.next();
  return step.value;
}

/** The workshop keeps its bench between scenes, so every test starts with a new one. */
async function newWorkshop() {
  vi.resetModules();
  const workshop = await import('./workshop');
  const done: number[] = [];
  const order = (size: number) =>
    workshop.doJob(strands(size), (data) => done.push(Math.sqrt((data as Uint8Array).length / 4)));
  return { ...workshop, order, done };
}

afterEach(() => vi.unstubAllGlobals());

describe('the workshop without helpers', () => {
  beforeEach(() => vi.stubGlobal('Worker', undefined));

  it('does a job at once unless a scene is being set aside', async () => {
    const { order, done } = await newWorkshop();
    order(8);
    expect(done).toEqual([8]);
  });

  it('leaves the work of a scene set aside until it is asked for', async () => {
    const { order, done, setWorkAside, finishWork } = await newWorkshop();
    const built = setWorkAside(() => {
      order(8);
      order(16);
      return 'scene';
    });
    expect(built).toBe('scene');
    expect(done).toEqual([]);

    const progress: number[] = [];
    expect(await finishWork({ onProgress: (share) => progress.push(share) })).toBe(true);
    expect(done).toEqual([8, 16]);
    expect(progress.at(-1)).toBe(1);
  });

  it('keeps unfinished work for the next scene when one is left early', async () => {
    const { order, done, setWorkAside, finishWork } = await newWorkshop();
    setWorkAside(() => order(8));
    const leaving = new AbortController();
    leaving.abort();
    expect(await finishWork({ signal: leaving.signal })).toBe(false);
    expect(done).toEqual([]);
    expect(await finishWork()).toBe(true);
    expect(done).toEqual([8]);
  });

  it('works through one bench for two scenes waiting at the same time', async () => {
    const { order, done, setWorkAside, finishWork } = await newWorkshop();
    setWorkAside(() => order(32));
    setWorkAside(() => order(8));
    expect(await Promise.all([finishWork(), finishWork()])).toEqual([true, true]);
    expect(done).toEqual([32, 8]);
  });

  it('goes back to working at once after a builder fails', async () => {
    const { order, done, setWorkAside } = await newWorkshop();
    expect(() =>
      setWorkAside(() => {
        throw new Error('no scene');
      }),
    ).toThrow('no scene');
    order(8);
    expect(done).toEqual([8]);
  });
});

describe('the workshop with helpers', () => {
  /** A helper that hands its result in only when the test says so. */
  class Helper {
    static all: Helper[] = [];
    onmessage: ((event: { data: JobResult }) => void) | null = null;
    onerror: (() => void) | null = null;
    job: Job | null = null;
    home = false;
    constructor() {
      Helper.all.push(this);
    }
    postMessage(job: Job) {
      this.job = job;
    }
    terminate() {
      this.home = true;
    }
    handIn() {
      const { job } = this;
      this.job = null;
      this.onmessage?.({ data: result(job!) });
    }
  }

  beforeEach(() => {
    Helper.all = [];
    vi.stubGlobal('Worker', Helper);
    vi.stubGlobal('navigator', { hardwareConcurrency: 3 });
  });

  it('starts on a scene at once, side by side, and leaves a core for the page', async () => {
    const { order, done, setWorkAside, finishWork } = await newWorkshop();
    setWorkAside(() => [8, 16, 32].forEach(order));
    expect(Helper.all).toHaveLength(2);

    const progress: number[] = [];
    const finished = finishWork({ onProgress: (share) => progress.push(share) });
    const [first, second] = Helper.all as [Helper, Helper];
    second.handIn();
    expect(second.job).toMatchObject({ size: 32 });
    first.handIn();
    second.handIn();
    expect(await finished).toBe(true);
    expect(done).toEqual([16, 8, 32]);
    expect(progress.at(-1)).toBe(1);
    expect(Helper.all.every(({ home }) => home)).toBe(true);
  });

  it('stops waiting when the scene is left, and keeps what the helpers finish', async () => {
    const { order, done, setWorkAside, finishWork } = await newWorkshop();
    setWorkAside(() => order(8));
    const leaving = new AbortController();
    const finished = finishWork({ signal: leaving.signal });
    leaving.abort();
    expect(await finished).toBe(false);
    Helper.all[0]!.handIn();
    expect(done).toEqual([8]);
  });

  it('does everything on the page when a helper breaks', async () => {
    const { order, done, setWorkAside, finishWork } = await newWorkshop();
    setWorkAside(() => [8, 16].forEach(order));
    const finished = finishWork();
    Helper.all[0]!.onerror?.();
    expect(await finished).toBe(true);
    expect(done).toEqual([8, 16]);
    setWorkAside(() => order(32));
    expect(Helper.all).toHaveLength(2);
    expect(await finishWork()).toBe(true);
    expect(done).toEqual([8, 16, 32]);
  });
});
