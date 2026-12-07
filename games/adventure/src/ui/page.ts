/**
 * The text page beside the stage: the room's heading, its sentences appearing as their pieces
 * rise, the replies to what the reader types, and the command line with its chips.
 */

export interface TextPageHandlers {
  onCommand(text: string): void;
}

export class TextPage {
  readonly element: HTMLElement;
  private readonly title: HTMLHeadingElement;
  private readonly story: HTMLElement;
  private readonly roomText: HTMLParagraphElement;
  private readonly chips: HTMLElement;
  private readonly input: HTMLInputElement;
  private lines: HTMLSpanElement[] = [];

  constructor(handlers: TextPageHandlers) {
    this.element = document.createElement('section');
    this.element.className = 'text-page';
    this.element.setAttribute('aria-label', 'Story');
    this.element.innerHTML = `
      <p class="running-head">Colossal Cave <span aria-hidden="true">·</span> a paper preview</p>
      <h1 class="room-title"></h1>
      <div class="story" aria-live="polite">
        <p class="room-text"></p>
      </div>
      <p class="preview-note">[preview text] placeholder lines in our own words</p>
      <form class="command-line" autocomplete="off">
        <label class="prompt" for="command">What now?</label>
        <div class="entry">
          <span aria-hidden="true" class="caret">›</span>
          <input id="command" name="command" spellcheck="false" autocapitalize="off" placeholder="go south" />
        </div>
        <div class="chips" role="group" aria-label="Commands you can try"></div>
      </form>`;
    this.title = this.element.querySelector('.room-title')!;
    this.story = this.element.querySelector('.story')!;
    this.roomText = this.element.querySelector('.room-text')!;
    this.chips = this.element.querySelector('.chips')!;
    this.input = this.element.querySelector('input')!;
    this.element.querySelector('form')!.addEventListener('submit', (event) => {
      event.preventDefault();
      const text = this.input.value;
      this.input.value = '';
      handlers.onCommand(text);
    });
    this.chips.addEventListener('click', (event) => {
      const chip = (event.target as HTMLElement).closest('button');
      if (chip?.dataset.command) handlers.onCommand(chip.dataset.command);
    });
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
  }

  reveal(index: number): void {
    this.lines[index]?.classList.add('shown');
  }

  revealAll(): void {
    for (const line of this.lines) line.classList.add('shown');
  }

  /** A reply or an event, under the room's text. `echo` is the reader's own command. */
  say(text: string, kind: 'event' | 'reply' | 'echo' = 'reply'): void {
    const paragraph = document.createElement('p');
    paragraph.className = `reply ${kind}`;
    paragraph.textContent = kind === 'echo' ? `› ${text}` : text;
    this.story.append(paragraph);
    paragraph.scrollIntoView({ block: 'nearest' });
  }

  setChips(commands: readonly string[]): void {
    this.chips.replaceChildren(
      ...commands.map((command) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'chip';
        chip.dataset.command = command;
        chip.textContent = command;
        return chip;
      }),
    );
  }

  focusCommand(): void {
    this.input.focus({ preventScroll: true });
  }
}
