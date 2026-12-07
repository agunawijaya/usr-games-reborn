import { suspect } from '../engine/gossip/cast';
import type { GossipQuestion, Mystery, Speaker } from '../engine/gossip/types';
import type { FarmerMood } from '../render/characters/farmer';
import { drawEavesdrop, type EavesdropView } from '../render/scenes';
import { h } from '../ui/dom';
import { DIALECT_NAMES } from '../app/menus';
import { isTyping, type RunHost } from './host';

/**
 * A game of Eavesdrop: the piglets whisper a mystery over five rounds of six lines, each round
 * faster, while the farmer peeks round the barn door. After each round come its questions in
 * English (keys 1–4); twice a game the player may hear a round again. Every round caught makes
 * the farmer lean further out; a game that ends with the culprit named brings him out to say
 * it, and if every answer was right the piglets blush to the ears.
 */

export interface EavesdropResult {
  right: number;
  of: number;
  secretCaught: boolean;
  perfect: boolean;
  seconds: number;
}

export interface EavesdropOptions {
  mystery: Mystery;
  /** How much faster each round is than the one before: 0.4 lively, 0.2 gentle. */
  speedStep: number;
  daily: boolean;
  onEnd(result: EavesdropResult): void;
}

/** Letters whispered per second in the first round; later rounds multiply it. */
const LETTERS_PER_SECOND = 10;
/** How long a finished line stays up in the first round, in seconds. */
const LINE_HOLD = 1.9;
const LINE_GAP = 0.4;
const ROUND_INTRO = 1.6;
const ANSWER_PAUSE = 1.2;
const REPLAYS_PER_GAME = 2;

type Phase =
  | { kind: 'intro'; until: number }
  | { kind: 'line'; line: number; start: number; reveal: number; hold: number; replay: boolean }
  | { kind: 'gap'; line: number; until: number; replay: boolean }
  | { kind: 'quiz'; question: number; chosen: number | null; at: number }
  | { kind: 'react'; until: number; caught: boolean }
  | { kind: 'finale'; at: number };

export class EavesdropRun {
  private round = 0;
  private phase: Phase = { kind: 'intro', until: 0 };
  private right = 0;
  private asked = 0;
  private roundsCaught = 0;
  private replaysLeft = REPLAYS_PER_GAME;
  private roundRight = 0;
  private secretCaught = false;
  private startedAt = 0;
  private endedAt = 0;
  private lastShown = -1;
  private farmerMood: FarmerMood = 'sneaky';
  private ended = false;
  private readonly stops: (() => void)[] = [];
  private readonly chip = h('div', { class: 'ok-panel ok-chip', 'data-testid': 'ok-chip' });
  private readonly progress = h('div', { class: 'ok-panel ok-progress' });
  private readonly strip = h('div', { class: 'ok-panel ok-strip' });
  private readonly quiz = h('section', {
    class: 'ok-panel ok-quiz',
    'data-testid': 'ok-quiz',
    'aria-live': 'polite',
  });

  constructor(
    private readonly host: RunHost,
    private readonly options: EavesdropOptions,
  ) {}

  get mystery(): Mystery {
    return this.options.mystery;
  }

  start(): void {
    const { stage } = this.host;
    stage.sheet.append(this.chip, this.progress, this.strip, this.quiz);
    this.quiz.hidden = true;
    this.startedAt = stage.time;
    this.beginRound(0);
    stage.set({
      bales: false,
      draw: (ctx, look, time, still) => drawEavesdrop(ctx, look, time, still, this.view(time)),
    });
    this.stops.push(stage.onTick((time) => this.tick(time)));
    const keys = (event: KeyboardEvent) => this.onKey(event);
    this.host.root.addEventListener('keydown', keys);
    this.stops.push(() => this.host.root.removeEventListener('keydown', keys));
  }

  stop(): void {
    for (const stop of this.stops) stop();
    this.stops.length = 0;
    for (const panel of [this.chip, this.progress, this.strip, this.quiz]) panel.remove();
  }

  // —— for the browser tests ——

  currentQuestion(): GossipQuestion | null {
    return this.phase.kind === 'quiz' && this.phase.chosen === null
      ? this.questions()[this.phase.question]!
      : null;
  }

  answer(option: number): void {
    this.choose(option);
  }

  /** Jumps the whisper ahead to the next line (Space does the same). */
  skip(): void {
    const time = this.host.stage.time;
    if (this.phase.kind === 'line')
      this.phase = { ...this.phase, start: time - this.phase.reveal - this.phase.hold };
    else if (this.phase.kind === 'intro' || this.phase.kind === 'gap')
      this.phase = { ...this.phase, until: time };
    this.tick(time);
  }

  // —— the timeline ——

  private speed(): number {
    return 1 + this.options.speedStep * this.round;
  }

  private rounds() {
    return this.options.mystery.rounds;
  }

  private questions(): readonly GossipQuestion[] {
    return this.rounds()[this.round]!.questions;
  }

  private beginRound(round: number): void {
    this.round = round;
    this.roundRight = 0;
    this.phase = {
      kind: 'intro',
      until: this.host.stage.time + (this.host.reducedMotion() ? 1.2 : ROUND_INTRO),
    };
    this.farmerMood = 'sneaky';
    this.renderChip();
    this.renderIntro();
    this.quiz.hidden = true;
    this.host.announce(
      `Round ${round + 1} of 5. ${round > 0 ? `Faster, times ${this.speed().toFixed(1)}.` : 'Listen in.'}`,
    );
  }

  private startLine(line: number, replay: boolean): void {
    const text = this.rounds()[this.round]!.lines[line]!;
    const time = this.host.stage.time;
    this.phase = {
      kind: 'line',
      line,
      start: time,
      reveal: text.pig.length / (LETTERS_PER_SECOND * this.speed()),
      hold: LINE_HOLD / this.speed(),
      replay,
    };
    this.farmerMood = 'straining';
    this.lastShown = -1;
    this.renderListening(line);
    this.host.announce(`${text.speaker === 'truffle' ? 'Truffle' : 'Pip'} whispers: ${text.pig}`);
    this.host.sound.oink(text.speaker === 'pip' ? 1.45 : 1.25);
  }

  private tick(time: number): void {
    const phase = this.phase;
    if (phase.kind === 'intro' && time >= phase.until) this.startLine(0, false);
    else if (phase.kind === 'line') {
      const said = (time - phase.start) / phase.reveal;
      const letters = Math.floor(said * 24);
      if (said < 1 && letters !== this.lastShown) {
        this.lastShown = letters;
        if (letters % 4 === 0) this.host.sound.whisper();
      }
      if (time - phase.start >= phase.reveal + phase.hold) {
        const lines = this.rounds()[this.round]!.lines.length;
        if (phase.line + 1 < lines) {
          this.phase = {
            kind: 'gap',
            line: phase.line + 1,
            until: time + LINE_GAP / this.speed(),
            replay: phase.replay,
          };
        } else this.openQuiz(phase.replay);
      }
    } else if (phase.kind === 'gap' && time >= phase.until)
      this.startLine(phase.line, phase.replay);
    else if (phase.kind === 'quiz' && phase.chosen !== null && time - phase.at >= ANSWER_PAUSE)
      this.nextQuestion();
    else if (phase.kind === 'react' && time >= phase.until) {
      if (this.round + 1 < this.rounds().length) this.beginRound(this.round + 1);
      else this.finale();
    } else if (phase.kind === 'finale' && time - phase.at >= 4.5) this.end();
  }

  private openQuiz(replay: boolean): void {
    const resume = replay && this.resumeQuestion !== null ? this.resumeQuestion : 0;
    this.resumeQuestion = null;
    this.phase = { kind: 'quiz', question: resume, chosen: null, at: this.host.stage.time };
    this.farmerMood = 'sneaky';
    this.renderQuiz();
  }

  private resumeQuestion: number | null = null;

  private replay(): void {
    if (this.phase.kind !== 'quiz' || this.phase.chosen !== null || this.replaysLeft <= 0) return;
    this.replaysLeft -= 1;
    this.resumeQuestion = this.phase.question;
    this.quiz.hidden = true;
    this.startLine(0, true);
  }

  private choose(option: number): void {
    const phase = this.phase;
    if (phase.kind !== 'quiz' || phase.chosen !== null) return;
    const question = this.questions()[phase.question]!;
    if (option < 0 || option >= question.options.length) return;
    const right = option === question.answer;
    this.asked += 1;
    if (right) {
      this.right += 1;
      this.roundRight += 1;
    }
    if (question.secret) this.secretCaught = right;
    this.phase = { ...phase, chosen: option, at: this.host.stage.time };
    if (right) this.host.sound.right();
    else this.host.sound.wrong();
    this.host.announce(
      right ? 'Right!' : `Not quite: it was ${question.options[question.answer]}.`,
    );
    this.renderQuiz();
  }

  private nextQuestion(): void {
    const phase = this.phase;
    if (phase.kind !== 'quiz') return;
    if (phase.question + 1 < this.questions().length) {
      this.phase = {
        kind: 'quiz',
        question: phase.question + 1,
        chosen: null,
        at: this.host.stage.time,
      };
      this.renderQuiz();
      return;
    }
    const caught = this.roundRight === this.questions().length;
    if (caught) this.roundsCaught += 1;
    this.quiz.hidden = true;
    const last = this.round + 1 >= this.rounds().length;
    this.phase = { kind: 'react', until: this.host.stage.time + (last ? 0.2 : 1.4), caught };
    this.farmerMood = caught ? 'gasp' : 'sneaky';
    if (caught && !last) this.host.sound.farmer();
  }

  private finale(): void {
    this.endedAt = this.host.stage.time;
    this.phase = { kind: 'finale', at: this.endedAt };
    const culprit = suspect(this.options.mystery.culprit).name;
    this.farmerMood = this.secretCaught ? 'delighted' : 'gasp';
    this.progress.hidden = true;
    this.strip.hidden = false;
    this.strip.replaceChildren(
      h('strong', {}, this.secretCaught ? 'The farmer heard it!' : 'The secret slipped away'),
      h(
        'span',
        {},
        this.secretCaught ? `It was ${culprit}.` : `It was ${culprit}. The piglets are giggling.`,
      ),
      h('span', { class: 'ok-pill' }, 'Enter: go on'),
    );
    if (this.secretCaught) {
      this.host.sound.farmer();
      if (this.right === this.asked) this.host.sound.chorus();
    } else this.host.sound.oink(1.5);
    this.host.announce(
      this.secretCaught ? `The farmer heard it: it was ${culprit}!` : `It was ${culprit}.`,
    );
  }

  private end(): void {
    if (this.phase.kind !== 'finale' || this.ended) return;
    this.ended = true;
    this.options.onEnd({
      right: this.right,
      of: this.asked,
      secretCaught: this.secretCaught,
      perfect: this.right === this.asked,
      seconds: Math.round(this.endedAt - this.startedAt),
    });
  }

  // —— keys ——

  private onKey(event: KeyboardEvent): void {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || isTyping(event))
      return;
    const phase = this.phase;
    if (phase.kind === 'quiz' && phase.chosen === null) {
      const number = Number(event.key);
      if (number >= 1 && number <= 4) {
        event.preventDefault();
        this.choose(number - 1);
        return;
      }
      if (event.key.toLowerCase() === 'a') {
        event.preventDefault();
        this.replay();
      }
      return;
    }
    if (event.key === ' ' || event.key === 'Enter') {
      if (phase.kind === 'finale') {
        if (this.host.stage.time - phase.at > 0.8) this.end();
      } else if (phase.kind !== 'quiz') this.skip();
      event.preventDefault();
    }
  }

  // —— the scene ——

  private view(time: number): EavesdropView {
    const phase = this.phase;
    const round = this.rounds()[this.round]!;
    let speaker: Speaker = round.lines[0]!.speaker;
    let bubble: EavesdropView['bubble'] = null;
    if (phase.kind === 'line') {
      const line = round.lines[phase.line]!;
      speaker = line.speaker;
      const age = time - phase.start;
      const end = phase.reveal + phase.hold;
      const fade = this.host.reducedMotion() ? 1 : Math.min(1, age / 0.15, (end - age) / 0.25);
      bubble = {
        text: line.pig,
        reveal: Math.min(1, age / phase.reveal),
        opacity: Math.max(0, fade),
      };
    } else if (phase.kind === 'gap') speaker = round.lines[phase.line]!.speaker;
    const finale = phase.kind === 'finale';
    const caughtLean = 0.1 + (this.roundsCaught / this.rounds().length) * 0.6;
    const lean = finale ? (this.secretCaught ? 1 : 0.7) : caughtLean;
    const blushAge = finale ? time - phase.at : 0;
    const perfect = this.right === this.asked;
    return {
      speaker,
      bubble,
      farmerLean: lean,
      farmerMood: this.farmerMood,
      missing: this.options.mystery.object,
      phase: finale
        ? this.secretCaught
          ? 'caught'
          : 'missed'
        : phase.kind === 'quiz' || phase.kind === 'react'
          ? 'quiz'
          : 'gossip',
      blush: finale && this.secretCaught ? Math.min(1, blushAge * 1.5) * (perfect ? 1 : 0.5) : 0,
      farmerSays: finale
        ? this.secretCaught
          ? `So it was ${suspect(this.options.mystery.culprit).name}!`
          : 'Who was it, then?'
        : null,
    };
  }

  // —— panels ——

  private renderChip(): void {
    const title = this.options.daily ? 'Daily Gossip' : 'Eavesdrop';
    this.chip.replaceChildren(
      h('span', { class: 'ok-chip__badge', 'aria-hidden': 'true' }, String(this.round + 1)),
      h(
        'div',
        {},
        h('p', { class: 'ok-chip__title' }, title),
        h(
          'p',
          { class: 'ok-chip__sub' },
          `Round ${this.round + 1} of ${this.rounds().length} · ${this.options.mystery.title}`,
        ),
      ),
    );
  }

  private renderIntro(): void {
    this.progress.hidden = false;
    this.progress.replaceChildren(
      h('span', {}, this.round === 0 ? 'Listen in…' : `Faster ×${this.speed().toFixed(1)}`),
    );
    this.strip.hidden = false;
    this.strip.replaceChildren(
      h('strong', {}, this.round === 0 ? 'Listen in' : `Round ${this.round + 1}`),
      h('span', {}, 'The questions come when the gossip ends.'),
      h('span', { class: 'ok-pill' }, `Faster ×${this.speed().toFixed(1)}`),
      h('span', { class: 'ok-pill' }, DIALECT_NAMES[this.options.mystery.dialect]),
    );
  }

  private renderListening(line: number): void {
    const count = this.rounds()[this.round]!.lines.length;
    this.progress.hidden = false;
    this.progress.replaceChildren(
      h('span', {}, `Line ${line + 1} of ${count}`),
      h(
        'ol',
        { class: 'ok-dots', 'aria-hidden': 'true' },
        ...Array.from({ length: count }, (_, i) =>
          h('li', { class: i < line ? 'is-done' : i === line ? 'is-now' : '' }),
        ),
      ),
    );
    this.strip.hidden = false;
    this.strip.replaceChildren(
      h('strong', {}, 'Listen in'),
      h('span', {}, 'The questions come when the gossip ends.'),
      h('span', { class: 'ok-pill' }, `Faster ×${this.speed().toFixed(1)}`),
      h('span', { class: 'ok-pill' }, 'Space: next line'),
    );
  }

  private renderQuiz(): void {
    const phase = this.phase;
    if (phase.kind !== 'quiz') return;
    const questions = this.questions();
    const question = questions[phase.question]!;
    this.strip.hidden = true;
    this.progress.hidden = false;
    this.progress.replaceChildren(
      h(
        'span',
        {},
        question.secret
          ? 'The big question'
          : `Question ${phase.question + 1} of ${questions.length}`,
      ),
    );
    const answered = phase.chosen !== null;
    const options = question.options.map((text, i) => {
      const state = !answered
        ? ''
        : i === question.answer
          ? ' is-right'
          : i === phase.chosen
            ? ' is-wrong'
            : ' is-faded';
      return h(
        'button',
        {
          type: 'button',
          class: `ok-option${state}`,
          'data-testid': `ok-option-${i}`,
          'aria-keyshortcuts': String(i + 1),
          disabled: answered,
          onclick: () => this.choose(i),
        },
        h('kbd', { class: 'ok-key' }, String(i + 1)),
        h('span', {}, text),
      );
    });
    this.quiz.hidden = false;
    this.quiz.dataset.secret = String(question.secret);
    this.quiz.replaceChildren(
      h('p', { class: 'ok-kicker' }, question.secret ? 'Who did it?' : 'What did they say?'),
      h('h2', { class: 'ok-quiz__ask', id: 'ok-quiz-ask' }, question.ask),
      h(
        'div',
        { class: 'ok-quiz__options', role: 'group', 'aria-labelledby': 'ok-quiz-ask' },
        ...options,
      ),
      h(
        'div',
        { class: 'ok-quiz__foot' },
        h(
          'button',
          {
            type: 'button',
            class: 'ok-button',
            'data-testid': 'ok-replay',
            'aria-keyshortcuts': 'A',
            disabled: answered || this.replaysLeft <= 0,
            onclick: () => this.replay(),
          },
          'Hear it again',
          h('kbd', { class: 'ok-key' }, 'A'),
        ),
        h(
          'span',
          { class: 'ok-quiz__left' },
          `${this.replaysLeft} of ${REPLAYS_PER_GAME} left this game`,
        ),
      ),
    );
    if (!answered) options[0]!.focus({ preventScroll: true });
  }
}
