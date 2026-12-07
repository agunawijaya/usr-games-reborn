import { MAX_NOTE_CHARACTERS, noteToEnglish, noteToPig } from '../engine/notes';
import { DIALECTS, type Dialect } from '../engine/latin/pigout';
import { DIALECT_NAMES } from '../app/menus';
import { drawNotes } from '../render/scenes';
import { h } from '../ui/dom';
import type { RunHost } from './host';

/**
 * Secret Notes: a note card to write on and Truffle reading it out in a speech bubble. Write in
 * English and get Pig Latin, or paste a friend's Pig Latin and get English back (unknown words
 * are marked). Copy sends the result to the clipboard. One word longer than 1,024 letters makes
 * Pip say what the 1993 filter said: "ate too much!".
 */

export interface NotesOptions {
  dialect: Dialect;
  /** Copies text for the player; resolves to what happened, in words. */
  copy(text: string): Promise<string>;
  onWritten(): void;
  onAteTooMuch(): void;
  back(): void;
}

type Direction = 'to-pig' | 'to-english';

export class NotesRun {
  private direction: Direction = 'to-pig';
  private dialect: Dialect;
  private ateTooMuch = false;
  private talkingUntil = 0;
  private written = false;
  private readonly stops: (() => void)[] = [];
  private readonly text = h('textarea', {
    class: 'ok-note__text',
    rows: 6,
    'data-testid': 'ok-note-text',
    'aria-label': 'Your note',
    placeholder: 'Meet me by the big red barn after lunch.',
  });
  private readonly output = h('p', {
    class: 'ok-note__out',
    'data-testid': 'ok-note-out',
    'aria-live': 'polite',
  });
  private readonly status = h('p', { class: 'ok-note__status', 'aria-live': 'polite' });
  private readonly card: HTMLElement;
  private readonly bubble: HTMLElement;

  constructor(
    private readonly host: RunHost,
    private readonly options: NotesOptions,
  ) {
    this.dialect = options.dialect;
    this.text.addEventListener('input', () => this.update());
    this.card = h('section', {
      class: 'ok-panel ok-note',
      'aria-labelledby': 'ok-note-title',
      'data-testid': 'ok-notes',
    });
    this.bubble = h('section', { class: 'ok-note-bubble', 'aria-label': 'Truffle reads it out' });
    this.render();
  }

  start(): void {
    const { stage } = this.host;
    stage.sheet.append(this.card, this.bubble);
    stage.set({
      bales: false,
      draw: (ctx, look, time, still) =>
        drawNotes(ctx, look, time, still, {
          ateTooMuch: this.ateTooMuch,
          talking: time < this.talkingUntil,
        }),
    });
    const keys = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        this.options.back();
      }
    };
    this.card.addEventListener('keydown', keys);
    this.text.focus({ preventScroll: true });
    this.update();
  }

  stop(): void {
    for (const stop of this.stops) stop();
    this.card.remove();
    this.bubble.remove();
  }

  // —— for the browser tests ——

  write(text: string): void {
    this.text.value = text;
    this.update();
  }

  result(): string {
    return this.output.textContent ?? '';
  }

  private render(): void {
    const tab = (direction: Direction, label: string) =>
      h(
        'button',
        {
          type: 'button',
          role: 'tab',
          class: 'ok-switch__tab',
          'aria-selected': this.direction === direction ? 'true' : 'false',
          'data-testid': `ok-note-${direction}`,
          onclick: () => {
            this.direction = direction;
            this.render();
            this.update();
            this.text.focus({ preventScroll: true });
          },
        },
        label,
      );
    const dialects = h(
      'div',
      { class: 'ok-note__dialects', role: 'radiogroup', 'aria-label': 'Dialect' },
      ...DIALECTS.map((dialect) =>
        h(
          'label',
          { class: 'ok-pill-choice' },
          h('input', {
            type: 'radio',
            name: 'note-dialect',
            value: dialect,
            checked: this.dialect === dialect,
            onchange: () => {
              this.dialect = dialect;
              this.update();
            },
          }),
          DIALECT_NAMES[dialect],
        ),
      ),
    );
    this.text.placeholder =
      this.direction === 'to-pig'
        ? 'Meet me by the big red barn after lunch.'
        : 'Eetmay emay ybay ethay igbay edray arnbay.';
    this.card.replaceChildren(
      h(
        'header',
        { class: 'ok-page__head' },
        h('h2', { class: 'ok-page__title', id: 'ok-note-title' }, 'Secret Notes'),
        h(
          'button',
          {
            type: 'button',
            class: 'ok-button',
            onclick: () => this.options.back(),
            'data-testid': 'ok-notes-back',
          },
          '← Game menu',
          h('kbd', { class: 'ok-key' }, 'Esc'),
        ),
      ),
      h(
        'div',
        { class: 'ok-switch ok-switch__tabs', role: 'tablist', 'aria-label': 'Which way' },
        tab('to-pig', 'English → Pig Latin'),
        tab('to-english', 'Pig Latin → English'),
      ),
      this.text,
      dialects,
      h(
        'div',
        { class: 'ok-page__actions' },
        h(
          'button',
          {
            type: 'button',
            class: 'ok-button ok-button--go',
            'data-testid': 'ok-note-copy',
            onclick: () => void this.copy(),
          },
          'Copy the note',
        ),
        this.status,
      ),
    );
    this.bubble.replaceChildren(h('p', { class: 'ok-note-bubble__who' }, 'Truffle'), this.output);
  }

  private update(): void {
    const value = this.text.value.slice(0, MAX_NOTE_CHARACTERS * 4);
    const wasStuffed = this.ateTooMuch;
    if (this.direction === 'to-pig') {
      const result = noteToPig(value, this.dialect);
      this.ateTooMuch = result.ateTooMuch;
      this.output.textContent = result.text || '…';
      if (result.ateTooMuch && !wasStuffed) {
        this.host.sound.oink(0.9);
        this.host.announce('Pip says: ate too much!');
        this.options.onAteTooMuch();
      }
      this.status.textContent = result.ateTooMuch ? 'One word was far too long to eat.' : '';
    } else {
      const result = noteToEnglish(value, this.dialect);
      this.ateTooMuch = false;
      this.output.replaceChildren(result.text || '…');
      this.status.textContent =
        result.unknown.length > 0
          ? `Not sure about: ${[...new Set(result.unknown)].slice(0, 5).join(', ')}`
          : '';
    }
    if (value.trim().length > 0) this.talkingUntil = this.host.stage.time + 1.2;
    if (!this.written && value.trim().split(/\s+/).length >= 3) {
      this.written = true;
      this.options.onWritten();
    }
    this.host.stage.kick();
  }

  private async copy(): Promise<void> {
    const text = this.output.textContent ?? '';
    if (!text || text === '…') return;
    this.status.textContent = await this.options.copy(text);
  }
}
