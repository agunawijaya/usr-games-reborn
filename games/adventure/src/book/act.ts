/**
 * Everything that moves in the book is an act: a move between rooms, the dwarf's ambush, an
 * object flying into the bag. One act plays at a time on the book's clock. Any key or click skips
 * the act to its last frame, which must leave the book exactly as if it had played through.
 */
export interface Act {
  readonly length: number;
  /** Draws the act at `t` seconds in; `t` never exceeds `length`. */
  update(t: number): void;
  /** Called once, after the last frame, to settle state that outlives the act. */
  finish?(): void;
}

/**
 * An act, or a recipe for one. A queued recipe is only turned into its act when its turn comes,
 * because setting an act up places things on stage (the dwarf behind its boulder) that must not
 * show while the act before it is still playing.
 */
export type Cue = Act | (() => Act);

const ready = (cue: Cue): Act => (typeof cue === 'function' ? cue() : cue);

/** How fast the book unfolds (a setting): as drawn, twice as fast, or straight to the end. */
export type Unfolding = 'full' | 'quick' | 'off';

const PACE: Record<Unfolding, number> = { full: 1, quick: 2, off: Infinity };

export class Director {
  private playing: { act: Act; start: number } | null = null;
  private readonly waiting: Cue[] = [];
  private pace = 1;

  setUnfolding(unfolding: Unfolding): void {
    this.pace = PACE[unfolding];
  }

  /** How many seconds of act pass in one second of the clock (1 as drawn, 2 when quick). */
  get speed(): number {
    return this.pace;
  }

  /** Plays `cue` after whatever is already queued. With unfolding off, it ends at once. */
  play(cue: Cue, now: number): void {
    if (this.playing) this.waiting.push(cue);
    else this.playing = { act: ready(cue), start: now };
    if (this.pace === Infinity) this.skipAll(now);
  }

  get busy(): boolean {
    return this.playing !== null;
  }

  /** Runs the current act to its end and every queued act after it. */
  skipAll(now: number): void {
    while (this.playing) {
      this.end(this.playing.act);
      this.next(now);
    }
  }

  frame(now: number): void {
    if (!this.playing) return;
    const t = (now - this.playing.start) * this.pace;
    if (t < this.playing.act.length) {
      this.playing.act.update(Math.max(0, t));
      return;
    }
    this.end(this.playing.act);
    this.next(now);
  }

  private end(act: Act): void {
    act.update(act.length);
    act.finish?.();
  }

  private next(now: number): void {
    const cue = this.waiting.shift();
    this.playing = cue ? { act: ready(cue), start: now } : null;
  }
}
