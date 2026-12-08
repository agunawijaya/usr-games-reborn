/**
 * The painting's clock. It normally follows the display, but the capture script can take it over
 * and step it by hand, so a frame halfway through a lunge is the same frame on every run.
 */
export class PaintClock {
  /** Seconds since the preview opened. */
  now = 0;
  private manual = false;

  tick(realSeconds: number): number {
    if (this.manual) return 0;
    // A long stall (a background tab) must not make every animation jump to its end.
    const step = Math.min(realSeconds, 1 / 20);
    this.now += step;
    return step;
  }

  /** Stops following the display; only `advance` moves time from now on. */
  hold(): void {
    this.manual = true;
  }

  release(): void {
    this.manual = false;
  }

  advance(seconds: number): void {
    this.now += seconds;
  }

  get held(): boolean {
    return this.manual;
  }
}
