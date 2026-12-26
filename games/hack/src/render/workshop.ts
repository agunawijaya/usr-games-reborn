import { carryOut, type Job, type JobResult, type JobResults } from './jobs';

/**
 * Where the slow work of making a scene is done: textures painted pixel by pixel, bodies sculpted
 * from distance fields. Together they take seconds, and done in one go they would freeze the page
 * for that long.
 *
 * Normally a job is done at once, so every builder can keep returning finished objects. Inside
 * `setWorkAside` it goes to the bench instead: the builder returns the scene with its surfaces
 * still blank, helpers (workers) take the jobs from the bench side by side, and `finishWork` waits
 * for them. Where workers cannot run, `finishWork` does the jobs itself, in slices short enough
 * for the page to keep scrolling, typing and drawing in between.
 */
interface Task {
  job: Job;
  receive: (result: JobResult) => void;
  /** The job begun on the page, when no helper does it. */
  steps?: Generator<void, JobResult, void>;
}

/** Short enough to leave room for a frame at 60 a second. */
const SLICE_MS = 8;

/** Enough for a floor's surfaces and bodies; more would leave the laptop's other programs short. */
const MOST_HELPERS = 6;

const bench: Task[] = [];
/** Each helper with the task it is on. */
const helpers = new Map<Worker, Task | null>();
let settingAside = false;
let helpersWork = typeof Worker !== 'undefined';
/** Woken whenever a helper hands something in or gives up. */
let waiting: (() => void)[] = [];

/** Does `job` now, or leaves it on the bench when a scene is being set aside. */
export function doJob<J extends Job>(
  job: J,
  receive: (result: JobResults[J['kind']]) => void,
): void {
  const task: Task = { job, receive: receive as Task['receive'] };
  if (settingAside) {
    bench.push(task);
    handOut();
  } else {
    while (!advance(task));
  }
}

/** Runs `build` with its slow work left on the bench. Show nothing of it before `finishWork`. */
export function setWorkAside<T>(build: () => T): T {
  const outer = settingAside;
  settingAside = true;
  try {
    return build();
  } finally {
    settingAside = outer;
  }
}

/** Does one step of a task on the page. True once it is done and handed over. */
function advance(task: Task): boolean {
  task.steps ??= carryOut(task.job);
  const step = task.steps.next();
  if (step.done) task.receive(step.value);
  return Boolean(step.done);
}

/** Gives every free helper a job, hiring up to one for each spare processor core. */
function handOut(): void {
  if (!helpersWork) return;
  const taken = new Set(helpers.values());
  const free = [...helpers].filter(([, task]) => !task).map(([worker]) => worker);
  const most = Math.min(MOST_HELPERS, Math.max(1, (navigator.hardwareConcurrency || 2) - 1));
  // Bodies take longest, so they are begun first; at the end nobody waits for a late one.
  const queue = bench.filter((task) => !taken.has(task));
  queue.sort((a, b) => Number(b.job.kind === 'body') - Number(a.job.kind === 'body'));
  for (const task of queue) {
    const worker = free.pop() ?? (helpers.size < most ? hire() : null);
    if (!worker) return;
    helpers.set(worker, task);
    worker.postMessage(task.job);
  }
}

function hire(): Worker | null {
  try {
    const worker = new Worker(new URL('./workshop-worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }: MessageEvent<JobResult>) => {
      const task = helpers.get(worker)!;
      helpers.set(worker, null);
      bench.splice(bench.indexOf(task), 1);
      task.receive(data);
      handOut();
      if (bench.length === 0) sendHelpersHome();
      wakeWaiting();
    };
    worker.onerror = workAlone;
    return worker;
  } catch {
    workAlone();
    return null;
  }
}

/** Workers are blocked or broken here: everything still on the bench is done on the page. */
function workAlone(): void {
  helpersWork = false;
  sendHelpersHome();
  wakeWaiting();
}

function sendHelpersHome(): void {
  for (const worker of helpers.keys()) worker.terminate();
  helpers.clear();
}

function wakeWaiting(): void {
  const all = waiting;
  waiting = [];
  for (const wake of all) wake();
}

/** Lets the browser answer input and draw before the next slice (a timer would add 4 ms each). */
export function breathe(): Promise<void> {
  return new Promise((resolve) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => {
      port1.close();
      resolve();
    };
    port2.postMessage(null);
  });
}

/** Until a helper has news, or the scene is no longer wanted. */
function news(signal?: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal?.aborted) return resolve();
    waiting.push(resolve);
    signal?.addEventListener('abort', () => resolve(), { once: true });
  });
}

function workASlice(): void {
  const until = performance.now() + SLICE_MS;
  while (bench.length > 0 && performance.now() < until) {
    const task = bench[0]!;
    if (advance(task)) bench.shift();
  }
}

export interface FinishOptions {
  /** Stops waiting. Unfinished work stays on the bench for the next scene that needs it. */
  signal?: AbortSignal;
  /** The share of the work done so far, 0 to 1. */
  onProgress?: (share: number) => void;
}

/**
 * Waits until the whole bench is done, whoever put the work there: textures and bodies are shared,
 * so a scene may be waiting for one that another scene asked for first. Resolves to false if
 * stopped.
 */
export async function finishWork({ signal, onProgress }: FinishOptions = {}): Promise<boolean> {
  const total = bench.length;
  while (bench.length > 0) {
    if (helpersWork) {
      await news(signal);
    } else {
      await breathe();
      if (!signal?.aborted) workASlice();
    }
    if (signal?.aborted) return false;
    onProgress?.(1 - bench.length / Math.max(total, bench.length, 1));
  }
  return !signal?.aborted;
}

/** Runs `build` for things that will be needed later, and does their slow work on the side. */
export function workAhead(build: () => void): void {
  setWorkAside(build);
  void finishWork();
}
