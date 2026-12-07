import { flagSvg } from '../render/flags';
import type { Box } from '../render/sheet';

/**
 * The giant two-sided board. One side holds the question as it is asked now; when the direction
 * reverses, the panel turns over on its axle and the other side, already written with the
 * reversed question, comes up. The panel is a real 3D box (two faces and two edges), so the turn
 * shows its thickness and the text stays sharp and readable by screen readers.
 */

export type PromptStyle = 'plain' | 'verse' | 'mono' | 'glyph';

export interface BoardOption {
  readonly key: string;
  readonly text: string;
  /** An ISO code: the option is this flag, with `text` as its spoken name. */
  readonly flag?: string;
  readonly state?: 'right' | 'wrong' | 'picked';
}

/** What the board says once a question is judged, in place of "which …?". */
export interface BoardVerdict {
  readonly tone: 'right' | 'forgiven' | 'reveal' | 'wrong';
  readonly text: string;
  readonly note?: string;
}

export interface BoardFace {
  readonly subject: string;
  readonly counter: string;
  readonly askLabel: string;
  readonly prompt: string;
  readonly promptStyle?: PromptStyle;
  /** An ISO code: the flag drawn beside the prompt, or as the prompt when `prompt` is empty. */
  readonly flag?: string;
  readonly answerLabel: string;
  readonly options?: readonly BoardOption[];
  readonly verdict?: BoardVerdict;
  /** The answer is typed on the board (a Party): the bottom row is kept clear for the field. */
  readonly typing?: boolean;
}

const BULB_SPACING = 40;

export class FlipBoard {
  readonly element: HTMLElement;
  private readonly panel: HTMLElement;
  private readonly sides: [HTMLElement, HTMLElement];
  private readonly bulbs: HTMLElement[][] = [[], []];
  private rotation = 0;
  /** Called with the option's index when a choice tile is pressed. */
  onChoose: ((index: number) => void) | null = null;

  constructor(box: Box) {
    this.element = el('div', 'ew-board');
    Object.assign(this.element.style, {
      left: `${box.x}px`,
      top: `${box.y}px`,
      width: `${box.width}px`,
      height: `${box.height}px`,
    });
    this.element.style.setProperty('--ew-board-height', `${box.height}px`);
    this.panel = el('div', 'ew-board__panel');
    const front = el('div', 'ew-board__side ew-board__side--front');
    const back = el('div', 'ew-board__side ew-board__side--back');
    this.sides = [front, back];
    const top = el('div', 'ew-board__edge ew-board__edge--top');
    const bottom = el('div', 'ew-board__edge ew-board__edge--bottom');
    this.panel.append(top, bottom, front, back);
    this.element.append(this.panel);
    this.sides.forEach((side, index) => this.addBulbs(side, index, box));
    this.element.addEventListener('click', (event) => {
      const option = (event.target as HTMLElement).closest<HTMLElement>('.ew-option');
      if (!option || !this.onChoose || option.closest('[aria-hidden="true"]')) return;
      this.onChoose(Number(option.dataset.index));
    });
  }

  /** Puts any content on a side: the title card, a menu page. */
  writeCustom(side: 0 | 1, content: HTMLElement): void {
    const target = this.sides[side];
    target.querySelector('.ew-face')?.remove();
    content.classList.add('ew-face');
    target.append(content);
    target.setAttribute('aria-hidden', String(this.visibleSide() !== side));
  }

  /** Changes the counter in the visible face's corner (the Blitz clock) without redrawing it. */
  setCounter(text: string, urgent = false): void {
    const counter = this.sides[this.visibleSide()].querySelector<HTMLElement>('.ew-face__counter');
    if (!counter) return;
    counter.textContent = text;
    counter.classList.toggle('is-urgent', urgent);
  }

  /** The visible face's choice tiles, for focus. */
  optionButtons(): HTMLButtonElement[] {
    return [...this.sides[this.visibleSide()].querySelectorAll<HTMLButtonElement>('.ew-option')];
  }

  get currentRotation(): number {
    return this.rotation;
  }

  /** Writes a face; `side` 0 is the front, 1 the back. Returns the face, for focus. */
  write(side: 0 | 1, face: BoardFace): HTMLElement {
    const target = this.sides[side];
    target.querySelector('.ew-face')?.remove();
    const written = renderFace(face);
    target.append(written);
    target.setAttribute('aria-hidden', String(this.visibleSide() !== side));
    return written;
  }

  /** Turns the panel: 0 shows the front, 180 the back; anything between is mid-flip. */
  setRotation(degrees: number): void {
    this.rotation = degrees;
    this.panel.style.transform = `rotateX(${degrees}deg)`;
    const visible = this.visibleSide();
    this.sides.forEach((side, index) =>
      side.setAttribute('aria-hidden', String(index !== visible)),
    );
  }

  visibleSide(): 0 | 1 {
    const turned = ((this.rotation % 360) + 360) % 360;
    return turned > 90 && turned < 270 ? 1 : 0;
  }

  /**
   * Lights the chaser bulbs round both faces. `phase` runs round the frame; `chase` 0 is a slow
   * shimmer and 1 the fast run of a streak.
   */
  lightBulbs(phase: number, chase: number): void {
    for (const bulbs of this.bulbs) {
      bulbs.forEach((bulb, i) => {
        const shimmer = Math.sin(phase * 1.2 + i * 0.8) > -0.35;
        const run = (((i - phase * 16) % 5) + 5) % 5 < 2;
        bulb.classList.toggle('is-on', chase > 0.5 ? run : shimmer);
      });
    }
  }

  private addBulbs(side: HTMLElement, index: number, box: Box): void {
    const inset = 11;
    const points: [number, number][] = [];
    const across = Math.floor((box.width - 2 * inset) / BULB_SPACING);
    const down = Math.floor((box.height - 2 * inset) / BULB_SPACING);
    const stepX = (box.width - 2 * inset) / across;
    const stepY = (box.height - 2 * inset) / down;
    for (let i = 0; i < across; i++) points.push([inset + i * stepX, inset]);
    for (let i = 0; i < down; i++) points.push([box.width - inset, inset + i * stepY]);
    for (let i = 0; i < across; i++)
      points.push([box.width - inset - i * stepX, box.height - inset]);
    for (let i = 0; i < down; i++) points.push([inset, box.height - inset - i * stepY]);
    for (const [x, y] of points) {
      const bulb = el('span', 'ew-bulb');
      bulb.style.left = `${x}px`;
      bulb.style.top = `${y}px`;
      side.append(bulb);
      this.bulbs[index]!.push(bulb);
    }
  }
}

function renderFace(face: BoardFace): HTMLElement {
  const root = el('div', 'ew-face');
  const top = el('div', 'ew-face__top');
  top.append(
    text('span', 'ew-face__subject', face.subject),
    text('span', 'ew-face__counter', face.counter),
  );
  const middle = el('div', 'ew-face__middle');
  middle.append(text('div', 'ew-face__ask', face.askLabel));
  const prompt = el(
    'div',
    `ew-face__prompt${face.promptStyle && face.promptStyle !== 'plain' ? ` ew-face__prompt--${face.promptStyle}` : ''}`,
  );
  if (face.flag) {
    const svg = flagSvg(
      face.flag,
      face.prompt ? `Flag of ${face.prompt}` : 'A flag',
      'ew-face__flag',
    );
    if (svg) prompt.insertAdjacentHTML('beforeend', svg);
  }
  if (face.prompt) prompt.append(text('span', 'ew-face__prompt-text', face.prompt));
  prompt.style.setProperty('--ew-prompt-size', `${promptSize(face)}px`);
  middle.append(prompt);
  const bottom = el('div', 'ew-face__bottom');
  if (face.options) {
    bottom.append(renderOptions(face.options));
    if (face.verdict) bottom.append(renderVerdict(face.verdict, true));
  } else if (face.verdict) {
    bottom.append(renderVerdict(face.verdict, false));
  } else if (face.typing) {
    bottom.append(el('div', 'ew-face__typing'));
  } else {
    const wants = el('div', 'ew-face__wants');
    wants.innerHTML = `${ARROW}<span>which <b></b>?</span>`;
    wants.querySelector('b')!.textContent = face.answerLabel;
    bottom.append(wants);
  }
  root.append(top, middle, bottom);
  return root;
}

/** The prompt's size: as large as fits, never below 60 sheet pixels (40 px in a 1280 × 720 window). */
function promptSize(face: BoardFace): number {
  const length = face.prompt.length + (face.flag ? 4 : 0);
  const roomy = face.options ? 0.78 : 1;
  const base = face.promptStyle === 'verse' ? 64 : face.promptStyle === 'glyph' ? 150 : 104;
  const size = length <= 10 ? base : base * Math.sqrt(10 / length) * 1.08;
  return Math.round(Math.max(60, Math.min(base, size * roomy)));
}

function renderVerdict(verdict: BoardVerdict, compact: boolean): HTMLElement {
  const box = el('div', `ew-verdict is-${verdict.tone}${compact ? ' is-compact' : ''}`);
  const mark = { right: '✓', forgiven: '✓', reveal: '→', wrong: '✗' }[verdict.tone];
  box.append(
    text('span', 'ew-verdict__mark', mark),
    text('span', 'ew-verdict__text', verdict.text),
  );
  if (verdict.note) box.append(text('span', 'ew-verdict__note', verdict.note));
  return box;
}

function renderOptions(options: readonly BoardOption[]): HTMLElement {
  const grid = el('div', 'ew-options');
  grid.setAttribute('role', 'group');
  grid.setAttribute('aria-label', 'Choices');
  if (options.some((option) => option.flag)) grid.classList.add('has-flags');
  options.forEach((option, index) => {
    const button = el(
      'button',
      `ew-option${option.state ? ` is-${option.state}` : ''}`,
    ) as HTMLButtonElement;
    button.type = 'button';
    button.dataset.key = option.key;
    button.dataset.index = String(index);
    button.setAttribute('aria-keyshortcuts', option.key);
    button.append(text('span', 'ew-option__key', option.key));
    const flag = option.flag ? flagSvg(option.flag, option.text, 'ew-option__flag') : null;
    if (flag) button.insertAdjacentHTML('beforeend', flag);
    else button.append(text('span', 'ew-option__text', option.text));
    if (option.state === 'right' || option.state === 'wrong') {
      const mark = text('span', 'ew-option__mark', option.state === 'right' ? '✓' : '✗');
      mark.setAttribute('aria-label', option.state === 'right' ? 'right answer' : 'not this one');
      button.append(mark);
    }
    grid.append(button);
  });
  return grid;
}

const ARROW =
  '<svg class="ew-face__arrow" viewBox="0 0 34 20" aria-hidden="true"><path d="M2 10h26M20 3l8 7-8 7" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';

function el(tag: string, className: string): HTMLElement {
  const node = document.createElement(tag);
  node.className = className;
  return node;
}

function text(tag: string, className: string, content: string): HTMLElement {
  const node = el(tag, className);
  node.textContent = content;
  return node;
}
