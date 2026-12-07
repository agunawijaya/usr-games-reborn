import type { Box } from '../render/sheet';

/** The desk's answer screen, where the player types. */
export class AnswerScreen {
  readonly element: HTMLElement;
  readonly input: HTMLInputElement;
  private readonly label: HTMLLabelElement;
  private readonly hint: HTMLElement;
  private readonly caret: HTMLElement;
  private readonly measure = document.createElement('canvas').getContext('2d');

  constructor(box: Box) {
    this.element = document.createElement('div');
    this.element.className = 'ew-answer';
    Object.assign(this.element.style, {
      left: `${box.x}px`,
      top: `${box.y}px`,
      width: `${box.width}px`,
      height: `${box.height}px`,
    });
    this.label = document.createElement('label');
    this.label.className = 'ew-answer__label';
    this.input = document.createElement('input');
    this.input.className = 'ew-answer__input';
    this.input.type = 'text';
    this.input.autocomplete = 'off';
    this.input.spellcheck = false;
    this.input.setAttribute('autocapitalize', 'off');
    this.input.id = 'ew-answer-input';
    this.label.htmlFor = this.input.id;
    this.hint = document.createElement('div');
    this.hint.className = 'ew-answer__hint';
    this.caret = document.createElement('span');
    this.caret.className = 'ew-answer__caret';
    this.caret.setAttribute('aria-hidden', 'true');
    const field = document.createElement('div');
    field.className = 'ew-answer__field';
    field.dataset.note = 'Choose on the board';
    field.append(this.input, this.caret);
    this.element.append(this.label, field, this.hint);
    for (const event of ['input', 'keyup', 'click', 'focus', 'select']) {
      this.input.addEventListener(event, () => this.placeCaret());
    }
  }

  /**
   * The screen draws its own block cursor, like a terminal's, at the insertion point; the
   * browser's thin caret is hidden while it shows.
   */
  showCaret(visible: boolean): void {
    this.element.classList.toggle('has-caret', visible);
    this.placeCaret();
  }

  private placeCaret(): void {
    if (!this.measure) return;
    if (!this.input.isConnected) {
      // Styles are only known once the screen is on the page.
      requestAnimationFrame(() => this.placeCaret());
      return;
    }
    const style = getComputedStyle(this.input);
    this.measure.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    const focused = document.activeElement === this.input;
    const at = focused
      ? (this.input.selectionStart ?? this.input.value.length)
      : this.input.value.length;
    const before = this.input.value.slice(0, at);
    const x = this.measure.measureText(before).width - this.input.scrollLeft;
    this.caret.style.transform = `translateX(${Math.max(0, x)}px)`;
  }

  setLabel(answerLabel: string): void {
    this.label.textContent = `Your answer · ${answerLabel}`;
    this.input.placeholder = `Type the ${answerLabel.toLowerCase()}`;
  }

  /** Typing, or choosing on the board (the field steps aside for a short instruction). */
  setChoosing(choosing: boolean, answerLabel: string): void {
    this.element.classList.toggle('is-choosing', choosing);
    this.input.disabled = choosing;
    this.setLabel(answerLabel);
    this.showCaret(!choosing);
  }

  /** Clears the field and puts the cursor in it. */
  ready(): void {
    this.input.value = '';
    this.input.disabled = false;
    this.input.focus({ preventScroll: true });
    this.placeCaret();
  }

  /** A wrong guess: the screen shudders and the guess is selected, ready to be typed over. */
  shake(): void {
    this.element.classList.remove('is-shaking');
    void this.element.offsetWidth;
    this.element.classList.add('is-shaking');
    this.input.select();
  }

  /** Between questions: what was typed stays visible but cannot be changed. */
  lock(locked: boolean): void {
    this.input.readOnly = locked;
    this.element.classList.toggle('is-locked', locked);
  }

  setHints(hints: readonly { key: string; text: string }[]): void {
    this.hint.replaceChildren(
      ...hints.map(({ key, text }) => {
        const item = document.createElement('span');
        const cap = document.createElement('span');
        cap.className = 'ew-key';
        cap.textContent = key;
        item.append(cap, ` ${text}`);
        return item;
      }),
    );
  }
}

/** Ray's speech bubble. */
export class SpeechBubble {
  readonly element: HTMLElement;
  private readonly line: HTMLElement;

  constructor(box: Box) {
    this.element = document.createElement('div');
    this.element.className = 'ew-bubble';
    this.element.setAttribute('role', 'status');
    Object.assign(this.element.style, {
      left: `${box.x}px`,
      top: `${box.y}px`,
      width: `${box.width}px`,
      minHeight: `${box.height}px`,
    });
    const name = document.createElement('span');
    name.className = 'ew-bubble__name';
    name.textContent = 'Ray';
    this.line = document.createElement('span');
    this.element.append(name, this.line);
  }

  say(text: string | null, tailX = 70): void {
    this.element.style.display = text ? 'flex' : 'none';
    this.element.style.setProperty('--ew-tail-x', `${tailX}%`);
    this.line.textContent = text ?? '';
  }
}
