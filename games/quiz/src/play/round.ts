import type { Direction, QuestionItem } from '../engine/directions';
import { judge, type Verdict } from '../engine/judge';
import type { BoardFace, BoardOption, BoardVerdict, PromptStyle } from '../ui/board';
import { lines } from './lines';
import type { Arrival, Show, ShowLayout } from './show';

/**
 * What every mode shares: a question on the board, the answer typed on the desk or picked from
 * four, the verdict shown and heard, Ray's reaction, the streak that sets the lights chasing.
 * A mode decides which question comes next, how an answer is scored, and when the round ends.
 */

export type AnswerHow = 'typed' | 'choice';

export interface Question {
  readonly direction: Direction;
  readonly item: QuestionItem;
  readonly options: readonly string[];
  readonly correct: number;
  readonly opensWith: AnswerHow;
  /** Enter on an empty answer shows the answer (the original), or offers the four choices. */
  readonly emptyMeans: 'reveal' | 'choices';
  /** A wrong typed answer may be tried again (Classic, Learn) or ends the question. */
  readonly retry: boolean;
  readonly counter: string;
  readonly arrival: Arrival;
}

export interface Outcome {
  readonly correct: boolean;
  readonly how: AnswerHow;
  readonly kind: 'right' | 'forgiven' | 'wrong' | 'reveal';
  /** Wrong typed answers before the end of the question. */
  readonly misses: number;
  readonly direction: Direction;
  readonly item: QuestionItem;
}

export interface RoundHooks {
  /** For screen readers. */
  announce(text: string): void;
  /** Every finished question, for records and packages. */
  answered(outcome: Outcome): void;
  quipHeard(id: string): void;
  chatter(): 'full' | 'quiet';
  /** The player's keys for the flip and the four choices (remappable in the Hall's Settings). */
  keys(): KeyMap;
}

export interface KeyMap {
  readonly flip: readonly string[];
  readonly choices: readonly (readonly string[])[];
}

export const DEFAULT_KEYS: KeyMap = {
  flip: ['KeyF'],
  choices: [1, 2, 3, 4].map((n) => [`Digit${n}`, `Numpad${n}`]),
};

const STREAK_STEP = 5;

/** Morse is shown as dots and dashes that sit on the middle of the line, a hair apart. */
function shownAs(kind: string, text: string): string {
  if (kind !== 'morse') return text;
  return [...text].map((c) => (c === '.' ? '•' : c === '-' ? '—' : c)).join('\u2009');
}
const PROMPT_STYLES: Readonly<Record<string, PromptStyle>> = {
  verse: 'verse',
  morse: 'mono',
  command: 'mono',
  sequence: 'mono',
  glyph: 'glyph',
};

export abstract class Round {
  protected question: Question | null = null;
  protected choosing = false;
  protected locked = true;
  protected misses = 0;
  protected streak = 0;
  protected bestStreak = 0;
  private quippedThisQuestion = false;
  /** The face the current question is written on, so focus goes to its own choices. */
  private currentFace: HTMLElement | null = null;
  private readonly stops: (() => void)[] = [];

  constructor(
    protected readonly show: Show,
    protected readonly hooks: RoundHooks,
  ) {}

  /** Which studio the mode plays in. */
  protected abstract readonly layout: ShowLayout;

  /** The mode's own opening, once the studio is set and wired. */
  protected abstract begin(): void;

  start(): void {
    this.show.setLayout(this.layout);
    this.wire();
    this.begin();
  }

  /** Listens to the furniture of the studio just built: the answer field, the choices, the flip. */
  private wire(): void {
    const { show } = this;
    const input = show.answer.input;
    const onEnter = (event: KeyboardEvent) => {
      if (event.key !== 'Enter' || event.isComposing) return;
      event.preventDefault();
      this.submitTyped(input.value);
    };
    input.addEventListener('keydown', onEnter);
    this.stops.push(() => input.removeEventListener('keydown', onEnter));
    show.board.onChoose = (index) => this.choose(index);
    const flip = () => this.requestFlip();
    show.sign.flipButton.addEventListener('click', flip);
    this.stops.push(() => show.sign.flipButton.removeEventListener('click', flip));
  }

  get current(): Question | null {
    return this.locked ? null : this.question;
  }

  get isChoosing(): boolean {
    return this.choosing && !this.locked;
  }

  /** The mode's bookkeeping once a question is decided; usually schedules the next one. */
  protected abstract settle(outcome: Outcome): void;

  /** Classic overrides these to run its answers through the original's round. */
  protected judgeTyped(text: string, question: Question): Verdict {
    return judge(text, question.item, question.direction);
  }

  protected judgeChoice(index: number, question: Question): boolean {
    return index === question.correct;
  }

  /** Whether the flip button works in this mode right now. */
  protected flipAvailable(): boolean {
    return false;
  }

  protected flip(): void {}

  destroy(): void {
    for (const stop of this.stops) stop();
    this.show.board.onChoose = null;
    this.show.clearTimers();
  }

  // —— asking ——

  protected put(question: Question): void {
    this.question = question;
    this.misses = 0;
    this.quippedThisQuestion = false;
    this.choosing = question.opensWith === 'choice';
    this.locked = false;
    const { direction } = question;
    this.show.setCategories(
      direction.ask.label,
      direction.answer.label,
      question.arrival !== 'instant',
    );
    this.currentFace = this.show.present(this.face(), question.arrival);
    this.prepareDesk();
    this.updateFlipButton();
    this.hooks.announce(
      `${direction.ask.label}: ${this.spoken(question)}. Which ${direction.answer.label}?`,
    );
  }

  private prepareDesk(): void {
    const question = this.question!;
    const answer = this.show.answer;
    const label = question.direction.answer.label;
    const party = this.show.layoutName === 'party';
    answer.element.hidden = party && this.choosing;
    answer.lock(false);
    answer.setChoosing(this.choosing, label);
    if (this.choosing) {
      answer.setHints([
        { key: '1–4', text: 'choose' },
        ...(this.flipAvailable() ? [{ key: 'F', text: 'flip it' }] : []),
      ]);
      // Straight to the first choice: the field that had focus is disabled now, and a key
      // pressed with focus nowhere would be lost.
      this.currentFace
        ?.querySelector<HTMLButtonElement>('.ew-option')
        ?.focus({ preventScroll: true });
      return;
    }
    answer.ready();
    answer.setHints([
      { key: 'Enter', text: 'answer' },
      {
        key: 'Enter',
        text: question.emptyMeans === 'reveal' ? 'on empty shows it' : 'on empty: 4 choices',
      },
      ...(this.flipAvailable() ? [{ key: '↑', text: 'flip it' }] : []),
    ]);
  }

  private updateFlipButton(): void {
    const button = this.show.sign.flipButton;
    const available = this.flipAvailable();
    button.hidden = !available && this.show.layoutName === 'party';
    button.setAttribute('aria-disabled', String(!available));
    button.classList.toggle('is-disabled', !available);
  }

  /** The board's face for the current question, with choices and a verdict when there are. */
  protected face(verdict?: BoardVerdict, marks?: { chosen: number | null }): BoardFace {
    const question = this.question!;
    const { direction, item } = question;
    const askKind = direction.ask.kind;
    const isFlagPrompt = askKind === 'flag';
    const decorativeFlag = isFlagPrompt ? undefined : this.flagBeside(question);
    const options: BoardOption[] | undefined = this.choosing
      ? question.options.map((text, index) => ({
          key: String(index + 1),
          text:
            direction.answer.kind === 'flag'
              ? this.countryOfFlag(direction, text)
              : shownAs(direction.answer.kind, text),
          flag: direction.answer.kind === 'flag' ? text : undefined,
          state: marks
            ? index === question.correct
              ? 'right'
              : index === marks.chosen
                ? 'wrong'
                : undefined
            : undefined,
        }))
      : undefined;
    return {
      subject: direction.subject.title,
      counter: question.counter,
      askLabel: direction.ask.label,
      prompt: isFlagPrompt ? '' : shownAs(askKind, item.prompt.shown),
      promptStyle: PROMPT_STYLES[askKind] ?? 'plain',
      flag: isFlagPrompt ? item.prompt.shown : decorativeFlag,
      answerLabel: direction.answer.label,
      options,
      verdict,
      typing: !this.choosing && this.show.layoutName === 'party' && !verdict,
    };
  }

  /** The country's flag beside its name, when the subject draws flags and it gives nothing away. */
  private flagBeside(question: Question): string | undefined {
    const { direction, item } = question;
    if (direction.ask.index !== 0 || direction.answer.kind === 'flag') return undefined;
    const flagColumn = direction.subject.columns.find((column) => column.kind === 'flag');
    if (!flagColumn) return undefined;
    return item.row.cells[flagColumn.index]?.shown;
  }

  private countryOfFlag(direction: Direction, code: string): string {
    const flagColumn = direction.answer.index;
    const row = direction.subject.rows.find((r) => r.cells[flagColumn]?.shown === code);
    return row?.cells[0]?.shown ?? code;
  }

  private spoken(question: Question): string {
    if (question.direction.ask.kind === 'flag')
      return `the flag of ${this.countryOfFlag(question.direction, question.item.prompt.shown)}`;
    return question.item.prompt.shown;
  }

  // —— answering ——

  submitTyped(text: string): void {
    const question = this.question;
    if (!question || this.locked || this.choosing) return;
    if (text.trim() === '' && question.emptyMeans === 'choices') {
      this.offerChoices();
      return;
    }
    const verdict = this.judgeTyped(text, question);
    if (verdict.kind === 'right' || verdict.kind === 'forgiven') {
      this.decide({ kind: verdict.kind, correct: true, how: 'typed' }, verdict);
      return;
    }
    if (verdict.kind === 'reveal') {
      this.decide({ kind: 'reveal', correct: false, how: 'typed' }, verdict);
      return;
    }
    if (question.retry) {
      this.misses++;
      this.show.sound.wrong();
      this.show.answer.shake();
      this.show.setMood('deadpan', 1.4);
      this.show.say(this.wrongLine(verdict));
      this.hooks.announce(
        `Not right. ${verdict.otherAnswer ? `${verdict.otherAnswer} answers a different question.` : 'Try again.'}`,
      );
      return;
    }
    this.decide({ kind: 'wrong', correct: false, how: 'typed' }, verdict);
  }

  /** Escalation in the quick modes: an empty answer swaps typing for four choices. */
  protected offerChoices(): void {
    if (!this.question || this.choosing) return;
    this.choosing = true;
    this.show.sound.key();
    this.currentFace = this.show.rewrite(this.face());
    this.prepareDesk();
  }

  choose(index: number): void {
    const question = this.question;
    if (!question || this.locked || !this.choosing) return;
    if (index < 0 || index >= question.options.length) return;
    const right = this.judgeChoice(index, question);
    this.decide({ kind: right ? 'right' : 'wrong', correct: right, how: 'choice' }, null, index);
  }

  requestFlip(): void {
    if (this.locked || this.show.turning) return;
    if (!this.flipAvailable()) {
      this.show.say(lines.cannotFlip());
      return;
    }
    this.flip();
  }

  private decide(
    result: Pick<Outcome, 'kind' | 'correct' | 'how'>,
    verdict: Verdict | null,
    chosen: number | null = null,
  ): void {
    const question = this.question!;
    this.locked = true;
    this.show.answer.lock(true);
    const outcome: Outcome = {
      ...result,
      misses: this.misses,
      direction: question.direction,
      item: question.item,
    };
    this.show.rewrite(
      this.face(this.verdictFor(outcome, verdict), this.choosing ? { chosen } : undefined),
    );
    this.react(outcome, verdict);
    this.hooks.answered(outcome);
    this.settle(outcome);
  }

  private verdictFor(outcome: Outcome, verdict: Verdict | null): BoardVerdict | undefined {
    const shown = this.answerShown(outcome.item, outcome.direction);
    if (outcome.kind === 'forgiven' && verdict?.kind === 'forgiven')
      return {
        tone: 'forgiven',
        text: verdict.shown,
        note: `accepted · did you mean “${verdict.meant}”?`,
      };
    if (outcome.how === 'choice') return undefined;
    if (outcome.kind === 'right')
      return {
        tone: 'right',
        text:
          verdict?.kind === 'right' ? shownAs(outcome.direction.answer.kind, verdict.shown) : shown,
      };
    return { tone: outcome.kind === 'reveal' ? 'reveal' : 'wrong', text: shown };
  }

  private answerShown(item: QuestionItem, direction: Direction): string {
    return direction.answer.kind === 'flag'
      ? this.countryOfFlag(direction, item.answer.shown)
      : shownAs(direction.answer.kind, item.answer.shown);
  }

  private react(outcome: Outcome, verdict: Verdict | null): void {
    const { show } = this;
    const full = this.hooks.chatter() === 'full';
    const shown = this.answerShown(outcome.item, outcome.direction);
    if (outcome.correct) {
      this.streak++;
      this.bestStreak = Math.max(this.bestStreak, this.streak);
      if (outcome.kind === 'forgiven' && verdict?.kind === 'forgiven') {
        show.sound.forgiven();
        show.say(lines.forgiven(verdict.meant));
      } else {
        show.sound.right();
        if (full) show.say(this.misses > 0 ? lines.rightAfterTries() : lines.right());
      }
      show.cheer(0.35);
      if (this.streak % STREAK_STEP === 0) {
        show.chase();
        show.sound.streak();
        show.cheer(0.9, 2.4);
        show.setMood('cheering', 2);
        show.say(lines.streak(this.streak));
      } else {
        show.setMood(outcome.kind === 'forgiven' ? 'hosting' : 'cheering', 1.1);
      }
      this.hooks.announce(outcome.kind === 'forgiven' ? `Accepted: ${shown}.` : `Right: ${shown}.`);
      return;
    }
    this.streak = 0;
    if (outcome.kind === 'reveal') {
      show.sound.reveal();
      show.setMood('thinking', 1.6);
      show.say(lines.reveal(shown));
    } else {
      show.sound.wrong();
      show.setMood('deadpan', 1.6);
      show.say(
        outcome.how === 'typed' && verdict
          ? this.wrongLine(verdict)
          : (this.quip() ?? lines.reveal(shown)),
      );
    }
    this.hooks.announce(`The answer was ${shown}.`);
  }

  /** Once a question, a wrong answer earns the subject's own quip; after that, plainer words. */
  private wrongLine(verdict: Verdict): string {
    if (verdict.kind === 'wrong' && verdict.otherAnswer)
      return lines.otherAnswer(verdict.otherAnswer);
    return this.quip() ?? lines.wrong();
  }

  private quip(): string | null {
    const question = this.question;
    if (!question || this.quippedThisQuestion) return null;
    const quips = question.direction.subject.quips;
    if (quips.length === 0) return null;
    this.quippedThisQuestion = true;
    const index = Math.floor(Math.random() * quips.length);
    this.hooks.quipHeard(`${question.direction.subject.id}#${index}`);
    return quips[index]!;
  }

  // —— keys ——

  /** Keys the mode handles beyond the answer field: choices by number, and the flip. */
  onKey(event: KeyboardEvent): boolean {
    const typing = (event.target as HTMLElement | null)?.closest?.('input, textarea') !== null;
    // A key that types a letter belongs to the answer field while it has focus.
    const usable = (code: string) => code === event.code && !(typing && event.key.length === 1);
    const keys = this.hooks.keys();
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown' || keys.flip.some(usable)) {
      this.requestFlip();
      return true;
    }
    if (this.choosing && !this.locked) {
      const index = keys.choices.findIndex((codes) => codes.some(usable));
      if (index >= 0) {
        this.choose(index);
        return true;
      }
    }
    return false;
  }
}
