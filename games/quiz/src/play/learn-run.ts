import { createRng, type Rng } from '@usr-games/kit';
import { makeChoices } from '../engine/choices';
import type { AnswerMode } from '../engine/classic';
import type { Direction, QuestionItem } from '../engine/directions';
import { learnPick, learnRecord, type LearnStore, mastery } from '../engine/learn';
import { lines } from './lines';
import { type Outcome, Round, type RoundHooks } from './round';
import type { Show } from './show';

/**
 * Learn: the original's tutorial grown into spaced repetition. Questions missed this session
 * come back soon, the ones due today come back, and a few new ones join; each answer moves its
 * card between boxes. A question counts as known only when it is answered without a slip.
 */

export const LEARN_SESSION = 15;

export interface LearnSummary {
  readonly direction: Direction;
  readonly asked: number;
  readonly rights: number;
  readonly before: number;
  readonly after: number;
  readonly bestStreak: number;
}

export interface LearnHooks extends RoundHooks {
  store(): LearnStore;
  record(store: LearnStore): void;
  today(): string;
  ended(summary: LearnSummary): void;
}

export class LearnRun extends Round {
  private readonly rng: Rng;
  private readonly missed = new Set<string>();
  private readonly before: number;
  private asked = 0;
  private rights = 0;
  private last: QuestionItem | null = null;

  constructor(
    show: Show,
    private readonly learnHooks: LearnHooks,
    private readonly direction: Direction,
    private readonly mode: AnswerMode,
    seed: string,
  ) {
    super(show, learnHooks);
    this.rng = createRng(seed);
    this.before = mastery(learnHooks.store(), direction);
  }

  protected readonly layout = 'solo' as const;

  protected begin(): void {
    this.show.setBaseMood('asking');
    this.show.say(lines.learnGo());
    this.next('instant');
  }

  private pick(): QuestionItem {
    const store = this.learnHooks.store();
    const today = this.learnHooks.today();
    let item = learnPick(store, this.direction, today, this.missed, this.rng);
    // Never the same question twice running, when there is anything else to ask.
    for (let tries = 0; tries < 4 && item === this.last && this.direction.items.length > 1; tries++)
      item = learnPick(store, this.direction, today, this.missed, this.rng);
    return item;
  }

  private next(arrival: 'instant' | 'swap'): void {
    if (this.asked >= LEARN_SESSION) {
      this.finish();
      return;
    }
    const item = this.pick();
    this.last = item;
    const typed = this.direction.typed && (this.mode === 'typed' || !this.direction.choice);
    const choices = makeChoices(this.direction, item, this.rng);
    this.put({
      direction: this.direction,
      item,
      options: choices.options,
      correct: choices.correct,
      opensWith: typed ? 'typed' : 'choice',
      emptyMeans: 'reveal',
      retry: true,
      counter: `${this.asked + 1} / ${LEARN_SESSION}`,
      arrival,
    });
    this.refreshPodium();
  }

  protected settle(outcome: Outcome): void {
    this.asked++;
    const known = outcome.correct && outcome.misses === 0;
    if (known) {
      this.rights++;
      this.missed.delete(outcome.item.key);
    } else {
      this.missed.add(outcome.item.key);
    }
    this.learnHooks.record(
      learnRecord(
        this.learnHooks.store(),
        this.direction,
        outcome.item,
        known,
        this.learnHooks.today(),
      ),
    );
    this.refreshPodium();
    this.show.after(outcome.correct ? 1.2 : 2.1, () => this.next('swap'));
  }

  private refreshPodium(): void {
    const percent = Math.round(mastery(this.learnHooks.store(), this.direction) * 100);
    this.show.setSeats([
      {
        seat: 0,
        name: 'YOU',
        score: String(percent),
        active: true,
        caption: `Mastery ${percent} %`,
        streak: Math.min(this.streak, 5),
      },
    ]);
  }

  private finish(): void {
    this.locked = true;
    this.show.answer.element.hidden = true;
    const after = mastery(this.learnHooks.store(), this.direction);
    this.show.say(lines.learnDone(Math.round(after * 100)));
    this.learnHooks.ended({
      direction: this.direction,
      asked: this.asked,
      rights: this.rights,
      before: this.before,
      after,
      bestStreak: this.bestStreak,
    });
  }
}
