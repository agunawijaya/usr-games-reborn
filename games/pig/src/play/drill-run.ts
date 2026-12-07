import {
  CALM_PROMPTS,
  createDrill,
  type DrillKind,
  type DrillPrompt,
  type DrillVerdict,
  RUSH_SECONDS,
} from '../engine/drill/drill';
import type { Explanation } from '../engine/latin/decode';
import type { Dialect } from '../engine/latin/pigout';
import type { DrillPaceChoice } from '../app/saves';
import { DIALECT_NAMES } from '../app/menus';
import { drawDrill, type DrillView, type SignWord } from '../render/scenes';
import { h } from '../ui/dom';
import type { RunHost } from './host';

/**
 * A Decode or Encode round. The word sits on the plank sign as wooden tiles; the player types
 * the answer and the tiles hop to show the rule at work: decoding, the moved letters jump back
 * to the front and the "ay" tumbles off; encoding, they jump to the back and the "ay" lands with
 * a squeak. A wrong answer waits for Enter so the rule can be read. Calm is ten words; Rush is
 * as many as fit in ninety seconds.
 */

export interface DrillResult {
  kind: DrillKind;
  dialect: Dialect;
  pace: DrillPaceChoice;
  prompts: number;
  right: number;
  rightByTag: { qu: number; y: number };
  allCapsPhraseRight: boolean;
  seconds: number;
}

export interface DrillOptions {
  kind: DrillKind;
  dialect: Dialect;
  pace: DrillPaceChoice;
  seed: string;
  onEnd(result: DrillResult): void;
}

const HOP_SECONDS = 1.1;
const RIGHT_PAUSE = 1.3;

const TOPIC_NAMES: Record<string, string> = {
  vowel: 'Vowel words',
  single: 'One letter hops',
  cluster: 'Clusters',
  qu: '“qu” words',
  y: '“y” words',
  capitalised: 'Capitals',
  phrase: 'Phrases',
};

/** The tiles for each word of the English, from the rule that made its Pig Latin. */
export function signWords(
  verdictSteps: readonly { english: string; explanation: Explanation }[],
): SignWord[] {
  return verdictSteps.map(({ english, explanation }) =>
    explanation.kind === 'vowel'
      ? { rest: english, moved: '', suffix: explanation.suffix }
      : { rest: explanation.rest, moved: explanation.moved, suffix: explanation.suffix },
  );
}

/** Plain words for the rule chips under the answer. */
export function ruleChips(
  kind: DrillKind,
  english: string,
  explanation: Explanation,
): { text: string; tone: 'moved' | 'suffix' | 'plain' }[] {
  if (explanation.kind === 'vowel') {
    return [
      {
        text: `“${english.toLowerCase()}” starts with a vowel and keeps its letters`,
        tone: 'plain',
      },
      {
        text:
          kind === 'decode'
            ? `“${explanation.suffix.toLowerCase()}” drops off`
            : `“${explanation.suffix.toLowerCase()}” goes on the end`,
        tone: 'suffix',
      },
    ];
  }
  const moved = explanation.moved.toLowerCase();
  const chips: { text: string; tone: 'moved' | 'suffix' | 'plain' }[] = [
    {
      text: kind === 'decode' ? `“${moved}” hops back to the front` : `“${moved}” hops to the end`,
      tone: 'moved',
    },
    { text: kind === 'decode' ? '“ay” drops off' : '“ay” lands after it', tone: 'suffix' },
  ];
  if (explanation.quUnit) chips.push({ text: '“qu” travels together', tone: 'plain' });
  if (explanation.yStops)
    chips.push({ text: '“y” counts as a vowel inside a word', tone: 'plain' });
  if (explanation.capitalised)
    chips.push({ text: 'the capital stays at the front', tone: 'plain' });
  if (explanation.allCaps) chips.push({ text: 'all capitals stay capitals', tone: 'plain' });
  return chips;
}

type Phase =
  { kind: 'asking' } | { kind: 'shown'; verdict: DrillVerdict; at: number } | { kind: 'over' };

export class DrillRun {
  private readonly drill;
  private index = 0;
  private prompt: DrillPrompt;
  private phase: Phase = { kind: 'asking' };
  private right = 0;
  private asked = 0;
  private streak = 0;
  private rightByTag = { qu: 0, y: 0 };
  private allCapsPhraseRight = false;
  private startedAt = 0;
  private squeakAt: number | null = null;
  private hopped = false;
  /** The starting form's tiles for the prompt on the sign, worked out once per prompt. */
  private pending: SignWord[] = [];
  private readonly stops: (() => void)[] = [];
  private readonly chip = h('div', { class: 'ok-panel ok-chip', 'data-testid': 'ok-chip' });
  private readonly progress = h('div', {
    class: 'ok-panel ok-progress',
    'data-testid': 'ok-progress',
  });
  private readonly input = h('input', {
    id: 'ok-drill-input',
    type: 'text',
    autocomplete: 'off',
    autocapitalize: 'off',
    spellcheck: 'false',
    'data-testid': 'ok-drill-input',
  });
  private readonly verdictLine = h('span', { class: 'ok-answer__verdict', 'aria-live': 'polite' });
  private readonly rules = h('ul', { class: 'ok-rule' });
  private readonly next = h(
    'button',
    { type: 'button', class: 'ok-button ok-button--go', 'data-testid': 'ok-drill-next' },
    'Next',
    h('kbd', { class: 'ok-key' }, 'Enter'),
  );
  private readonly panel: HTMLElement;
  private readonly timerBar = h('span');

  constructor(
    private readonly host: RunHost,
    private readonly options: DrillOptions,
  ) {
    this.drill = createDrill({ kind: options.kind, dialect: options.dialect, seed: options.seed });
    this.prompt = this.drill.prompt(0);
    this.next.addEventListener('click', () => this.advance());
    // The Hall ignores Escape typed into a text box, so the answer box hands it on: it steps
    // out of the box and raises Escape again from the game, where the Hall pauses as usual.
    this.input.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      event.preventDefault();
      event.stopPropagation();
      this.host.root.focus({ preventScroll: true });
      this.host.root.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true }),
      );
    });
    const label =
      options.kind === 'decode' ? 'What did they say? Type the English.' : 'Say it in Pig Latin.';
    this.panel = h(
      'form',
      { class: 'ok-panel ok-answer', 'data-testid': 'ok-answer' },
      h('label', { for: 'ok-drill-input' }, label),
      h('div', { class: 'ok-answer__row' }, this.input, this.verdictLine, this.next),
      this.rules,
    );
    this.panel.addEventListener('submit', (event) => {
      event.preventDefault();
      if (this.phase.kind === 'asking') this.check(this.input.value);
      else this.advance();
    });
  }

  start(): void {
    const { stage } = this.host;
    stage.sheet.append(this.chip, this.progress, this.panel);
    this.startedAt = stage.time;
    stage.set({
      bales: true,
      draw: (ctx, look, time, still) => drawDrill(ctx, look, time, still, this.view(time)),
    });
    this.stops.push(stage.onTick((time) => this.tick(time)));
    this.ask();
  }

  stop(): void {
    for (const stop of this.stops) stop();
    this.stops.length = 0;
    this.chip.remove();
    this.progress.remove();
    this.panel.remove();
  }

  // —— for the browser tests ——

  current(): DrillPrompt {
    return this.prompt;
  }

  submit(text: string): void {
    this.input.value = text;
    this.check(text);
  }

  // —— flow ——

  private rush(): boolean {
    return this.options.pace === 'rush';
  }

  private ask(): void {
    this.phase = { kind: 'asking' };
    this.pending = signWords(this.drill.check(this.prompt, this.prompt.english).steps);
    this.hopped = false;
    this.squeakAt = null;
    this.input.value = '';
    this.input.disabled = false;
    this.input.classList.remove('is-right', 'is-wrong');
    this.verdictLine.textContent = '';
    this.rules.replaceChildren();
    this.next.hidden = true;
    this.renderChip();
    this.renderProgress();
    this.input.focus({ preventScroll: true });
    const shown = this.options.kind === 'decode' ? this.prompt.pig : this.prompt.english;
    this.host.announce(`${this.options.kind === 'decode' ? 'Decode' : 'Encode'}: ${shown}`);
  }

  private check(typed: string): void {
    if (this.phase.kind !== 'asking') return;
    const verdict = this.drill.check(this.prompt, typed);
    this.asked += 1;
    if (verdict.right) {
      this.right += 1;
      this.streak += 1;
      if (this.prompt.tags.includes('qu')) this.rightByTag.qu += 1;
      if (this.prompt.tags.includes('y')) this.rightByTag.y += 1;
      if (
        this.prompt.kind === 'phrase' &&
        this.prompt.caps === 'all' &&
        this.options.kind === 'decode'
      ) {
        this.allCapsPhraseRight = true;
      }
    } else this.streak = 0;
    this.phase = { kind: 'shown', verdict, at: this.host.stage.time };
    this.input.disabled = true;
    this.input.classList.add(verdict.right ? 'is-right' : 'is-wrong');
    this.verdictLine.textContent = verdict.right
      ? '✓ Right!'
      : typed.trim() === ''
        ? `Passed: ${verdict.expected}`
        : `✗ It was “${verdict.expected}”`;
    const first = verdict.steps[0];
    const chips = first ? ruleChips(this.options.kind, first.english, first.explanation) : [];
    if (verdict.steps.length > 1) chips.push({ text: 'the same for every word', tone: 'plain' });
    const from = this.options.kind === 'decode' ? this.prompt.pig : this.prompt.english;
    const to = this.options.kind === 'decode' ? this.prompt.english : this.prompt.pig;
    this.rules.replaceChildren(
      ...chips.map((chip) =>
        h(
          'li',
          { class: chip.tone === 'moved' ? 'is-moved' : chip.tone === 'suffix' ? 'is-suffix' : '' },
          chip.text,
        ),
      ),
      h('li', {}, `${from.toLowerCase()} → ${to.toLowerCase()}`),
    );
    if (verdict.right) this.host.sound.right();
    else this.host.sound.wrong();
    this.host.announce(`${this.verdictLine.textContent} ${chips.map((c) => c.text).join(', ')}.`);
    this.next.hidden = verdict.right;
    if (!verdict.right) this.next.focus({ preventScroll: true });
    this.renderChip();
    this.renderProgress();
  }

  private advance(): void {
    if (this.phase.kind !== 'shown') return;
    if (!this.rush() && this.index + 1 >= CALM_PROMPTS) return this.finish();
    this.index += 1;
    this.prompt = this.drill.prompt(this.index);
    this.ask();
  }

  private finish(): void {
    if (this.phase.kind === 'over') return;
    this.phase = { kind: 'over' };
    this.options.onEnd({
      kind: this.options.kind,
      dialect: this.options.dialect,
      pace: this.options.pace,
      prompts: this.rush() ? this.asked : CALM_PROMPTS,
      right: this.right,
      rightByTag: this.rightByTag,
      allCapsPhraseRight: this.allCapsPhraseRight,
      seconds: Math.round(this.host.stage.time - this.startedAt),
    });
  }

  private tick(time: number): void {
    if (this.rush() && this.phase.kind !== 'over') {
      const left = RUSH_SECONDS - (time - this.startedAt);
      this.timerBar.style.width = `${Math.max(0, (left / RUSH_SECONDS) * 100)}%`;
      if (left <= 0) return this.finish();
    }
    const phase = this.phase;
    if (phase.kind !== 'shown') return;
    const age = time - phase.at;
    const hopTime = this.host.reducedMotion() ? 0.05 : HOP_SECONDS;
    if (!this.hopped && age > 0.1) {
      this.hopped = true;
      this.host.sound.hop();
    }
    if (this.squeakAt === null && age >= hopTime * (this.options.kind === 'encode' ? 1 : 0.4)) {
      this.squeakAt = time;
      this.host.sound.squeak();
    }
    if (phase.verdict.right && age >= hopTime + RIGHT_PAUSE) this.advance();
  }

  // —— drawing ——

  private view(time: number): DrillView {
    const phase = this.phase;
    const verdict = phase.kind === 'shown' ? phase.verdict : null;
    const words = verdict ? signWords(verdict.steps) : this.pending;
    const hopTime = this.host.reducedMotion() ? 0.05 : HOP_SECONDS;
    return {
      words,
      direction: this.options.kind,
      hop: verdict && phase.kind === 'shown' ? Math.min(1, (time - phase.at) / hopTime) : 0,
      mood: verdict ? (verdict.right ? 'right' : 'wrong') : 'thinking',
      squeakAt: this.squeakAt,
    };
  }

  private topic(): string {
    const p = this.prompt;
    if (p.kind === 'phrase') return TOPIC_NAMES.phrase!;
    if (p.caps !== 'lower') return TOPIC_NAMES.capitalised!;
    for (const tag of ['qu', 'y', 'cluster', 'single', 'vowel'])
      if (p.tags.includes(tag as never)) return TOPIC_NAMES[tag]!;
    return TOPIC_NAMES.single!;
  }

  private renderChip(): void {
    const title = this.options.kind === 'decode' ? 'Decode' : 'Encode';
    this.chip.replaceChildren(
      h('span', { class: 'ok-chip__badge', 'aria-hidden': 'true' }, String(this.index + 1)),
      h(
        'div',
        {},
        h('p', { class: 'ok-chip__title' }, title),
        h(
          'p',
          { class: 'ok-chip__sub' },
          `${this.topic()} · ${DIALECT_NAMES[this.options.dialect]}${this.streak >= 3 ? ` · Streak ${this.streak}` : ''}`,
        ),
      ),
    );
  }

  private renderProgress(): void {
    if (this.rush()) {
      this.progress.replaceChildren(
        h('span', {}, 'Rush'),
        h('div', { class: 'ok-timer', 'aria-hidden': 'true' }, this.timerBar),
        h('span', {}, `${this.right} right`),
      );
      return;
    }
    this.progress.replaceChildren(
      h('span', {}, `${Math.min(this.index + 1, CALM_PROMPTS)} of ${CALM_PROMPTS}`),
      h(
        'ol',
        { class: 'ok-dots', 'aria-hidden': 'true' },
        ...Array.from({ length: CALM_PROMPTS }, (_, i) =>
          h('li', { class: i < this.index ? 'is-done' : i === this.index ? 'is-now' : '' }),
        ),
      ),
    );
  }
}
