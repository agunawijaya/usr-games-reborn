/**
 * Where the slow work of making a scene is done: textures painted pixel by pixel, bodies sculpted
 * from distance fields. Together they take seconds, and done in one go they would freeze the page
 * for that long.
 *
 * A piece of work is a generator that yields often. Normally it runs to its end at once, so every
 * builder can keep returning finished objects. Inside `setWorkAside` it is only put on the bench:
 * the builder returns the scene with its surfaces still blank, and `finishWork` then does the work
 * in slices short enough for the page to keep scrolling, typing and drawing in between.
 */
export type Work = Generator<void, void, void>;

/** Short enough to leave room for a frame at 60 a second. */
const SLICE_MS = 8;

const bench: Work[] = [];
let settingAside = false;

/** Does `work` now, or leaves it on the bench when a scene is being set aside. */
export function doWork(work: Work): void {
  if (settingAside) bench.push(work);
  else while (!work.next().done);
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

export interface FinishOptions {
  /** Stops waiting. Unfinished work stays on the bench for the next scene that needs it. */
  signal?: AbortSignal;
  /** The share of the work done so far, 0 to 1. */
  onProgress?: (share: number) => void;
}

/**
 * Works through the whole bench, whoever put the work there: textures and bodies are shared, so a
 * scene may be waiting for one that another scene asked for first. Resolves to false if stopped.
 */
export async function finishWork({ signal, onProgress }: FinishOptions = {}): Promise<boolean> {
  const total = bench.length;
  while (bench.length > 0) {
    await breathe();
    if (signal?.aborted) return false;
    const until = performance.now() + SLICE_MS;
    while (bench.length > 0 && performance.now() < until) {
      const work = bench[0]!;
      if (work.next().done && bench[0] === work) bench.shift();
    }
    onProgress?.(1 - bench.length / Math.max(total, bench.length, 1));
  }
  return !signal?.aborted;
}
