import {
  canFlip,
  choose,
  type ClassicState,
  currentQuestion,
  flipClassic,
  reverseOf,
  submit,
  tally,
  type Tally,
} from '../engine/classic';
import type { Direction } from '../engine/directions';
import type { Verdict } from '../engine/judge';
import { lines } from './lines';
import { type Outcome, type Question, Round, type RoundHooks } from './round';
import type { Arrival, Show } from './show';

/**
 * Classic: the original's round of twenty (or ten, or thirty) on one subject, asked one way or,
 * after a flip, the other. Every answer goes through the engine's reproduction of the original
 * round, so rights, wrongs, extra guesses and the score are counted exactly as it counted them.
 */

export interface ClassicSummary {
  readonly direction: Direction;
  readonly tally: Tally;
  readonly finished: number;
  readonly length: number;
  readonly flips: number;
  readonly bestStreak: number;
}

export interface ClassicHooks extends RoundHooks {
  /** After every change, so a round can be continued from the game menu. */
  keep(state: ClassicState): void;
  ended(summary: ClassicSummary): void;
}

const NEXT_AFTER_RIGHT = 1.25;
const NEXT_AFTER_MISS = 2.1;

export class ClassicRun extends Round {
  private state: ClassicState;
  private flips = 0;

  constructor(
    show: Show,
    private readonly classicHooks: ClassicHooks,
    state: ClassicState,
    private readonly directions: readonly Direction[],
  ) {
    super(show, classicHooks);
    this.state = state;
  }

  protected readonly layout = 'solo' as const;

  protected begin(): void {
    this.show.setBaseMood('asking');
    this.show.say(lines.start(this.state.direction.subject.title));
    this.refreshPodium();
    this.ask('instant');
  }

  private ask(arrival: Arrival): void {
    const current = currentQuestion(this.state);
    if (!current) {
      this.finish();
      return;
    }
    const { direction } = this.state;
    const typed = this.state.options.mode === 'typed';
    const options = current.options ?? [];
    const question: Question = {
      direction,
      item: current.item,
      options,
      correct: options.indexOf(current.item.answer.shown),
      opensWith: typed ? 'typed' : 'choice',
      emptyMeans: 'reveal',
      retry: true,
      counter: `${current.number} / ${this.state.options.length}`,
      arrival,
    };
    this.put(question);
    this.refreshPodium();
  }

  protected override judgeTyped(text: string): Verdict {
    const step = submit(this.state, text);
    this.state = step.state;
    this.classicHooks.keep(this.state);
    return step.verdict;
  }

  protected override judgeChoice(index: number): boolean {
    const step = choose(this.state, index);
    this.state = step.state;
    this.classicHooks.keep(this.state);
    return step.verdict.kind === 'right';
  }

  protected override flipAvailable(): boolean {
    return canFlip(this.state, reverseOf(this.state.direction, this.directions));
  }

  protected override flip(): void {
    const reversed = reverseOf(this.state.direction, this.directions);
    if (!reversed) return;
    this.state = flipClassic(this.state, reversed);
    this.flips++;
    this.classicHooks.keep(this.state);
    this.show.setMood('flipping', 1.3);
    this.show.say(lines.flip(), 1.6);
    this.show.cheer(0.55, 1.2);
    this.ask('flip');
  }

  protected settle(outcome: Outcome): void {
    this.refreshPodium();
    const delay = outcome.correct ? NEXT_AFTER_RIGHT : NEXT_AFTER_MISS;
    this.show.after(delay, () => this.ask('swap'));
  }

  private refreshPodium(): void {
    const t = tally(this.state);
    const number = Math.min(this.state.finished + 1, this.state.options.length);
    this.show.setSeats([
      {
        seat: 0,
        name: 'YOU',
        score: String(t.rights).padStart(2, '0'),
        active: true,
        caption: `Question ${number} of ${this.state.options.length}`,
        streak: Math.min(this.streak, 5),
      },
    ]);
  }

  private finish(): void {
    this.locked = true;
    this.show.answer.element.hidden = true;
    const t = tally(this.state);
    this.show.say(lines.roundOver(), 2.4);
    this.show.setMood(t.percent >= 80 ? 'clapping' : 'hosting', 2.4);
    if (t.percent >= 80) this.show.sound.applause(t.percent / 100);
    this.show.after(1.5, () => this.report());
  }

  private report(): void {
    this.classicHooks.ended({
      direction: this.state.direction,
      tally: tally(this.state),
      finished: this.state.finished,
      length: this.state.options.length,
      flips: this.flips,
      bestStreak: this.bestStreak,
    });
  }
}
