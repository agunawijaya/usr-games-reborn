import type { DailyQuestion } from '../engine/daily';
import { lines } from './lines';
import { type Outcome, Round, type RoundHooks } from './round';
import type { Arrival, Show } from './show';

/**
 * The Daily Ten: the same ten questions for everyone today, across the shelf. Type for a green
 * square, or take four choices for a yellow one. The time it takes is kept for the share line;
 * a perfect ten fires the confetti cannons and earns Ray's slow clap.
 */

export type DailyCell = 'typed' | 'choice' | 'wrong';

export interface DailySummary {
  readonly rights: number;
  readonly reversedRights: number;
  readonly seconds: number;
  readonly cells: readonly DailyCell[];
}

export interface DailyHooks extends RoundHooks {
  ended(summary: DailySummary): void;
}

export class DailyRun extends Round {
  private readonly cells: DailyCell[] = [];
  private index = 0;
  private reversedRights = 0;
  private startedAt = 0;
  private lastReversed = false;

  constructor(
    show: Show,
    private readonly dailyHooks: DailyHooks,
    private readonly questions: readonly DailyQuestion[],
    private readonly number: number,
  ) {
    super(show, dailyHooks);
  }

  protected readonly layout = 'solo' as const;

  protected begin(): void {
    this.show.setBaseMood('asking');
    this.show.say(lines.dailyGo(), 2.2);
    this.startedAt = this.show.clock;
    this.refreshPodium();
    this.next('instant');
  }

  private next(arrival?: Arrival): void {
    const asked = this.questions[this.index];
    if (!asked) {
      this.finish();
      return;
    }
    const how: Arrival = arrival ?? (asked.reversed !== this.lastReversed ? 'flip' : 'swap');
    this.lastReversed = asked.reversed;
    this.put({
      direction: asked.direction,
      item: asked.item,
      options: asked.options,
      correct: asked.options.indexOf(asked.item.answer.shown),
      opensWith: asked.direction.typed ? 'typed' : 'choice',
      emptyMeans: 'choices',
      retry: false,
      counter: `#${this.number} · ${this.index + 1} / ${this.questions.length}`,
      arrival: how,
    });
    this.refreshPodium();
  }

  protected settle(outcome: Outcome): void {
    this.cells.push(outcome.correct ? outcome.how : 'wrong');
    if (outcome.correct && outcome.direction.reversed) this.reversedRights++;
    this.index++;
    this.refreshPodium();
    this.show.after(outcome.correct ? 1.2 : 2.1, () => this.next());
  }

  private refreshPodium(): void {
    const rights = this.cells.filter((cell) => cell !== 'wrong').length;
    this.show.setSeats([
      {
        seat: 0,
        name: 'YOU',
        score: String(rights).padStart(2, '0'),
        active: true,
        caption: `Daily Ten #${this.number}`,
        streak: Math.min(this.streak, 5),
      },
    ]);
  }

  private finish(): void {
    this.locked = true;
    this.show.answer.element.hidden = true;
    const rights = this.cells.filter((cell) => cell !== 'wrong').length;
    const seconds = Math.round(this.show.clock - this.startedAt);
    const perfect = rights === this.questions.length;
    if (perfect) {
      this.show.fireConfetti();
      this.show.setMood('clapping', 5);
      this.show.sound.slowClap();
      this.show.cheer(1, 4.5);
      this.show.chase(4.5);
      this.show.say(lines.dailyPerfect(), 4.5);
    } else {
      this.show.setMood(rights >= 8 ? 'cheering' : 'hosting', 2);
      this.show.say(lines.dailyEnd(rights), 3);
      if (rights >= 8) this.show.sound.applause(0.6);
    }
    this.show.after(perfect ? 4.2 : 1.8, () =>
      this.dailyHooks.ended({
        rights,
        reversedRights: this.reversedRights,
        seconds,
        cells: this.cells,
      }),
    );
  }
}
