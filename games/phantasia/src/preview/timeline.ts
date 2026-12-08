/**
 * A tiny choreographer on the painting's clock. Steps are scheduled at an offset from now and
 * run for a duration; `skip` finishes everything that is pending, in order, so a skipped scene
 * always lands in the same state as a watched one.
 */
export interface Step {
  start: number;
  duration: number;
  /** Called every frame with progress in [0, 1]. */
  tick?: (progress: number) => void;
  /** Called once when the step finishes (or is skipped). */
  done?: () => void;
  finished: boolean;
}

export const easeInOut = (t: number): number =>
  t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
export const easeOut = (t: number): number => 1 - Math.pow(1 - t, 3);
/** Up and back down: 0 → 1 → 0. */
export const there = (t: number): number => Math.sin(Math.min(1, Math.max(0, t)) * Math.PI);

export class Timeline {
  private steps: Step[] = [];
  private now = 0;

  /** Schedules a step `after` seconds from now. Returns the time it ends, relative to now. */
  add(
    after: number,
    duration: number,
    tick?: (progress: number) => void,
    done?: () => void,
  ): number {
    this.steps.push({ start: this.now + after, duration, tick, done, finished: false });
    return after + duration;
  }

  /** A one-off call at a moment. */
  at(after: number, done: () => void): number {
    return this.add(after, 0, undefined, done);
  }

  get busy(): boolean {
    return this.steps.length > 0;
  }

  update(now: number): void {
    this.now = now;
    // Steps may schedule more steps; work on a snapshot.
    for (const step of [...this.steps]) {
      if (now < step.start) continue;
      const progress = step.duration <= 0 ? 1 : Math.min(1, (now - step.start) / step.duration);
      step.tick?.(progress);
      if (progress >= 1) this.finish(step);
    }
    this.steps = this.steps.filter((step) => !step.finished);
  }

  /** Runs every pending step to its end, in start order, including steps they schedule. */
  skip(): void {
    for (let guard = 0; guard < 50 && this.steps.length > 0; guard++) {
      const pending = [...this.steps].sort((a, b) => a.start - b.start);
      this.steps = [];
      for (const step of pending) {
        if (step.finished) continue;
        // Later steps are scheduled relative to the skipped moment, as if time had passed.
        this.now = Math.max(this.now, step.start + step.duration);
        step.tick?.(1);
        this.finish(step);
      }
    }
  }

  clear(): void {
    this.steps = [];
  }

  private finish(step: Step): void {
    if (step.finished) return;
    step.finished = true;
    step.done?.();
  }
}
