import type { SchedulerClock } from './types';

export function createRealClock(): SchedulerClock {
  return {
    now: () => performance.now(),
    setTimer: (callback, delayMs) =>
      setTimeout(callback, Math.max(0, delayMs)) as unknown as number,
    clearTimer: (handle) => clearTimeout(handle),
  };
}

export interface ManualClock extends SchedulerClock {
  /** Moves time forward, running every timer that falls due on the way, in order. */
  advance(ms: number): void;
  pendingTimers(): number;
}

/** A clock that only moves when told to, for tests. */
export function createManualClock(): ManualClock {
  let time = 0;
  let nextHandle = 1;
  const timers = new Map<number, { due: number; callback: () => void }>();

  function earliestDue(limit: number): [number, { due: number; callback: () => void }] | null {
    let best: [number, { due: number; callback: () => void }] | null = null;
    for (const entry of timers.entries()) {
      if (entry[1].due > limit) continue;
      if (!best || entry[1].due < best[1].due) best = entry;
    }
    return best;
  }

  return {
    now: () => time,
    setTimer(callback, delayMs) {
      const handle = nextHandle++;
      timers.set(handle, { due: time + Math.max(0, delayMs), callback });
      return handle;
    },
    clearTimer: (handle) => {
      timers.delete(handle);
    },
    advance(ms) {
      const limit = time + ms;
      for (let due = earliestDue(limit); due; due = earliestDue(limit)) {
        timers.delete(due[0]);
        time = Math.max(time, due[1].due);
        due[1].callback();
      }
      time = limit;
    },
    pendingTimers: () => timers.size,
  };
}
