import type { Subject } from '../engine/bank';
import { type BlitzEvent, blitzProgress, type BlitzQuestion, blitzStream } from '../engine/blitz';
import { lines } from './lines';
import { type Outcome, Round, type RoundHooks } from './round';
import type { Arrival, Show } from './show';

/**
 * Blitz: sixty seconds of mixed subjects. Type for full points or, with an empty Enter, take
 * four choices for fewer; every fifth right in a row raises the combo and sets the lights
 * chasing. The clock is show time, so pausing stops it.
 */

export const BLITZ_SECONDS = 60;

export interface BlitzSummary {
  readonly score: number;
  readonly rights: number;
  readonly asked: number;
  readonly typedRights: number;
  readonly bestStreak: number;
  readonly reversedRights: number;
}

export interface BlitzHooks extends RoundHooks {
  ended(summary: BlitzSummary): void;
}

export class BlitzRun extends Round {
  private readonly stream: Generator<BlitzQuestion, never, void>;
  private readonly events: BlitzEvent[] = [];
  private startedAt = 0;
  private lastWhole = BLITZ_SECONDS;
  private lastReversed = false;
  private reversedRights = 0;
  private over = false;
  /** Seconds of play to run: the demo plays shorter rounds. */
  seconds = BLITZ_SECONDS;

  constructor(
    show: Show,
    private readonly blitzHooks: BlitzHooks,
    subjects: readonly Subject[],
    seed: string,
  ) {
    super(show, blitzHooks);
    this.stream = blitzStream(subjects, seed);
  }

  protected readonly layout = 'solo' as const;

  protected begin(): void {
    this.show.setBaseMood('asking');
    this.show.say(lines.blitzGo(), 2);
    this.startedAt = this.show.clock;
    this.refreshPodium();
    this.next('instant');
    this.tick();
  }

  get remaining(): number {
    return Math.max(0, this.seconds - (this.show.clock - this.startedAt));
  }

  private tick(): void {
    if (this.over) return;
    const left = this.remaining;
    const whole = Math.ceil(left);
    this.show.board.setCounter(clockText(left), left <= 10);
    if (whole !== this.lastWhole) {
      this.lastWhole = whole;
      if (whole <= 10 && whole > 0) this.show.sound.tick(whole <= 3);
      if (whole === 10) this.show.say(lines.blitzLast(), 1.4);
    }
    if (left <= 0) {
      this.finish();
      return;
    }
    this.show.after(0.1, () => this.tick());
  }

  private next(arrival?: Arrival): void {
    if (this.over) return;
    const asked = this.stream.next().value;
    const reversed = asked.reversed;
    const how: Arrival = arrival ?? (reversed !== this.lastReversed ? 'flip' : 'swap');
    this.lastReversed = reversed;
    this.put({
      direction: asked.direction,
      item: asked.item,
      options: asked.options,
      correct: asked.options.indexOf(asked.item.answer.shown),
      opensWith: asked.direction.typed ? 'typed' : 'choice',
      emptyMeans: 'choices',
      retry: false,
      counter: clockText(this.remaining),
      arrival: how,
    });
  }

  protected settle(outcome: Outcome): void {
    this.events.push({ correct: outcome.correct, how: outcome.how });
    if (outcome.correct && outcome.direction.reversed) this.reversedRights++;
    this.refreshPodium();
    this.show.after(outcome.correct ? 0.55 : 1.15, () => this.next());
  }

  private refreshPodium(): void {
    const progress = blitzProgress(this.events);
    const rights = this.events.filter((event) => event.correct).length;
    this.show.setSeats([
      {
        seat: 0,
        name: 'YOU',
        score: String(rights).padStart(2, '0'),
        active: true,
        caption: `${progress.score.toLocaleString('en')} pts · ×${progress.combo}`,
        streak: Math.min(progress.streak, 5),
      },
    ]);
  }

  private finish(): void {
    this.over = true;
    this.locked = true;
    this.show.clearTimers();
    this.show.answer.lock(true);
    this.show.answer.element.hidden = true;
    this.show.board.setCounter('0:00', true);
    this.show.sound.horn();
    const progress = blitzProgress(this.events);
    const rights = this.events.filter((event) => event.correct).length;
    this.show.say(lines.blitzEnd(rights), 3);
    this.show.setMood(rights >= 10 ? 'clapping' : 'hosting', 2.5);
    if (rights >= 10) this.show.sound.applause(Math.min(1, rights / 20));
    this.show.after(1.6, () =>
      this.blitzHooks.ended({
        score: progress.score,
        rights,
        asked: this.events.length,
        typedRights: this.events.filter((e) => e.correct && e.how === 'typed').length,
        bestStreak: progress.bestStreak,
        reversedRights: this.reversedRights,
      }),
    );
  }
}

function clockText(seconds: number): string {
  const whole = Math.ceil(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}
