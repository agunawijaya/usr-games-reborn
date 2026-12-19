/**
 * The text page beside the stage: the room's heading, its sentences appearing as their pieces
 * rise, the replies to what the reader types, and the command line with its chips.
 */

export interface TextPageHandlers {
  onCommand(text: string): void;
  /** Whole-line suggestions for what is typed so far, best first (see the parser's `complete`). */
  complete?(prefix: string): readonly string[];
}

/** What the strip at the top of the page shows. */
export interface JourneyStatus {
  score: number;
  turns: number;
  /** How much light the lamp has left, 0 to 1. */
  lamp: number;
}

/** The chips under the command line: common verbs, and the things the reader can see here. */
export interface ChipRows {
  verbs: readonly string[];
  here: readonly string[];
}

const LAMP_ICON = `
<svg viewBox="0 0 24 32" aria-hidden="true" focusable="false">
  <path class="lamp-ring" d="M8 6 a4 4 0 0 1 8 0" fill="none" stroke-width="1.8"/>
  <path class="lamp-cap" d="M5 10 L19 10 L16 6.5 L8 6.5 Z"/>
  <rect class="lamp-glass" x="7" y="10" width="10" height="11" rx="1.5"/>
  <path class="lamp-flame" d="M12 12.5 C14 15 14 17.5 12 19 C10 17.5 10 15 12 12.5 Z"/>
  <path class="lamp-font" d="M4.5 21 L19.5 21 L20.5 26 Q12 29 3.5 26 Z"/>
</svg>`;

export class TextPage {
  readonly element: HTMLElement;
  private readonly title: HTMLHeadingElement;
  private readonly story: HTMLElement;
  private readonly roomText: HTMLParagraphElement;
  private readonly chips: HTMLElement;
  private readonly hereChips: HTMLElement;
  private readonly input: HTMLInputElement;
  /** The lines played, oldest first, and where Up/Down is in them (its length: a fresh line). */
  private readonly history: string[] = [];
  private recalled = 0;
  private readonly ghost: HTMLElement;
  private lines: HTMLSpanElement[] = [];
  private autocomplete = true;
  private suggestion = '';

  constructor(handlers: TextPageHandlers) {
    this.element = document.createElement('section');
    this.element.className = 'text-page';
    this.element.setAttribute('aria-label', 'Story');
    this.element.innerHTML = `
      <header class="book-strip">
        <p class="running-head">Underfold</p>
        <dl class="journey" aria-label="Your journey">
          <div><dt>Score</dt><dd class="score">0</dd></div>
          <div><dt>Turns</dt><dd class="turns">0</dd></div>
          <div class="lamp-gauge"><dt>Lamp</dt><dd>${LAMP_ICON}<span class="lamp-bar"><span class="lamp-fill"></span></span></dd></div>
        </dl>
      </header>
      <h1 class="room-title"></h1>
      <div class="story" aria-live="polite">
        <p class="room-text"></p>
      </div>
      <form class="command-line" autocomplete="off">
        <label class="prompt" for="command">What now?</label>
        <div class="entry">
          <span aria-hidden="true" class="caret">›</span>
          <span class="field">
            <span class="ghost" aria-hidden="true"></span>
            <input id="command" name="command" spellcheck="false" autocapitalize="off" placeholder="type, or pick words below" aria-describedby="command-hint" />
          </span>
          <span id="command-hint" class="visually-hidden">Tab finishes the word shown in grey.</span>
        </div>
        <div class="chips verbs" role="group" aria-label="Things to do"></div>
        <div class="chips here" role="group" aria-label="Things you can see here"></div>
      </form>`;
    this.title = this.element.querySelector('.room-title')!;
    this.story = this.element.querySelector('.story')!;
    this.roomText = this.element.querySelector('.room-text')!;
    this.chips = this.element.querySelector('.chips.verbs')!;
    this.hereChips = this.element.querySelector('.chips.here')!;
    this.input = this.element.querySelector('input')!;
    this.ghost = this.element.querySelector('.ghost')!;
    this.element.querySelector('form')!.addEventListener('submit', (event) => {
      event.preventDefault();
      const text = this.input.value;
      this.input.value = '';
      this.showSuggestion('');
      this.remember(text);
      handlers.onCommand(text);
    });
    // Autocomplete: the rest of the best suggestion shows in grey behind what is typed; Tab (or
    // the right arrow at the end of the line) takes it.
    this.input.addEventListener('input', () => {
      if (!this.autocomplete || !handlers.complete) return this.showSuggestion('');
      const typed = this.input.value;
      const best = handlers
        .complete(typed)
        .find((line) => line.length > typed.length && line.startsWith(typed.toLowerCase()));
      this.showSuggestion(best ? typed + best.slice(typed.length) : '');
    });
    // Escape clears a half-typed line; on an empty line it means "pause". The Hall ignores Escape
    // typed in a text box, so the page passes it on from itself, outside the box.
    this.input.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || event.repeat) return;
      event.preventDefault();
      event.stopPropagation();
      if (this.input.value) {
        this.input.value = '';
        this.showSuggestion('');
        return;
      }
      this.element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    // Up and Down walk back and forth through the lines already played, as a terminal does.
    this.input.addEventListener('keydown', (event) => {
      if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
      event.preventDefault();
      const step = event.key === 'ArrowUp' ? -1 : 1;
      this.recalled = Math.max(0, Math.min(this.history.length, this.recalled + step));
      this.input.value = this.history[this.recalled] ?? '';
      this.showSuggestion('');
    });
    this.input.addEventListener('keydown', (event) => {
      const atEnd = this.input.selectionStart === this.input.value.length;
      if (!this.suggestion || !(event.key === 'Tab' || (event.key === 'ArrowRight' && atEnd)))
        return;
      event.preventDefault();
      this.input.value = `${this.suggestion} `;
      this.showSuggestion('');
    });
    this.story.addEventListener('scroll', () => this.markMoreBelow(), { passive: true });
    for (const row of [this.chips, this.hereChips]) {
      row.addEventListener('click', (event) => {
        const chip = (event.target as HTMLElement).closest('button');
        if (chip?.dataset.command) handlers.onCommand(chip.dataset.command);
      });
    }
  }

  private remember(line: string): void {
    const trimmed = line.trim();
    if (trimmed && this.history.at(-1) !== trimmed) this.history.push(trimmed);
    if (this.history.length > 50) this.history.shift();
    this.recalled = this.history.length;
  }

  /** A new room: its heading at once, its sentences waiting to be revealed. */
  openRoom(title: string, sentences: readonly string[]): void {
    this.title.textContent = title;
    for (const reply of this.story.querySelectorAll('.reply')) reply.remove();
    this.roomText.replaceChildren();
    this.lines = sentences.map((sentence) => {
      const line = document.createElement('span');
      line.className = 'line';
      line.textContent = `${sentence} `;
      this.roomText.append(line);
      return line;
    });
    this.story.scrollTop = 0;
    this.markMoreBelow();
  }

  /** Shows one sentence; a long room scrolls its column to keep the newest sentence in view. */
  reveal(index: number): void {
    const line = this.lines[index];
    if (!line) return;
    line.classList.add('shown');
    // The last sentence takes the column right to its end, so nothing is left under the fade.
    if (index === this.lines.length - 1) this.story.scrollTop = this.story.scrollHeight;
    else line.scrollIntoView({ block: 'nearest' });
    this.markMoreBelow();
  }

  revealAll(): void {
    for (const line of this.lines) line.classList.add('shown');
    this.markMoreBelow();
  }

  /**
   * The story column scrolls inside its own space and never runs under the command line; while
   * there is more above or below, that edge fades out so the reader can see the text goes on.
   */
  private markMoreBelow(): void {
    const { scrollTop, clientHeight, scrollHeight } = this.story;
    this.story.classList.toggle('more-below', scrollTop + clientHeight < scrollHeight - 2);
    this.story.classList.toggle('more-above', scrollTop > 2);
  }

  /** A reply or an event, under the room's text. `echo` is the reader's own command. */
  say(text: string, kind: 'event' | 'reply' | 'echo' = 'reply'): void {
    const paragraph = document.createElement('p');
    paragraph.className = `reply ${kind}`;
    paragraph.textContent = kind === 'echo' ? `› ${text}` : text;
    this.story.append(paragraph);
    paragraph.scrollIntoView({ block: 'nearest' });
    this.markMoreBelow();
  }

  /** While the cave is closing the page darkens at its edges with the picture; the words do not. */
  setClosing(closing: boolean): void {
    this.element.classList.toggle('closing', closing);
  }

  /** Turns the grey autocomplete on or off (a setting). */
  setAutocomplete(on: boolean): void {
    this.autocomplete = on;
    if (!on) this.showSuggestion('');
  }

  /** Shows or hides the rows of word chips (a setting); typing always works. */
  setChipsShown(shown: boolean): void {
    this.chips.hidden = !shown;
    this.hereChips.hidden = !shown;
  }

  private showSuggestion(line: string): void {
    this.suggestion = line;
    this.ghost.textContent = line;
  }

  setChips(commands: readonly string[] | ChipRows): void {
    const rows: ChipRows = Array.isArray(commands)
      ? { verbs: commands as readonly string[], here: [] }
      : (commands as ChipRows);
    this.chips.replaceChildren(...rows.verbs.map((word) => chip(word, 'chip')));
    this.hereChips.replaceChildren(...rows.here.map((word) => chip(word, 'chip thing')));
  }

  setStatus(status: JourneyStatus): void {
    this.element.querySelector('.score')!.textContent = String(status.score);
    this.element.querySelector('.turns')!.textContent = String(status.turns);
    const gauge = this.element.querySelector<HTMLElement>('.lamp-gauge')!;
    gauge.style.setProperty('--lamp', String(Math.max(0, Math.min(1, status.lamp))));
    gauge.classList.toggle('low', status.lamp < 0.15);
    gauge.setAttribute('aria-label', `Lamp ${Math.round(status.lamp * 100)} per cent`);
  }

  focusCommand(): void {
    this.input.focus({ preventScroll: true });
  }
}

function chip(word: string, className: string): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = className;
  button.dataset.command = word;
  button.textContent = word;
  return button;
}
