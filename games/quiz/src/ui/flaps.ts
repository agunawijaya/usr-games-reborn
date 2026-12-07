import type { Box } from '../render/sheet';

/**
 * The category sign above the board: two split-flap tiles naming the question and answer
 * columns, with the flip button between them. When the direction reverses, every letter cell
 * clatters from its old letter to its new one, a little after its neighbour, like a station
 * departure board.
 */

const MIN_CELLS = 7;
const MAX_CELLS = 14;

export interface FlapProgress {
  /** 0 before the change starts, 1 when every cell has settled. */
  readonly t: number;
}

export class CategorySign {
  readonly element: HTMLElement;
  readonly flipButton: HTMLButtonElement;
  private readonly tiles: [HTMLElement, HTMLElement];
  private labels: [string, string] = ['', ''];
  private previous: [string, string] = ['', ''];

  constructor(box: Box) {
    this.element = document.createElement('div');
    this.element.className = 'ew-header';
    Object.assign(this.element.style, {
      left: `${box.x}px`,
      top: `${box.y}px`,
      width: `${box.width}px`,
      height: `${box.height}px`,
    });
    const left = document.createElement('div');
    left.className = 'ew-flaps';
    const right = document.createElement('div');
    right.className = 'ew-flaps';
    this.tiles = [left, right];
    this.flipButton = document.createElement('button');
    this.flipButton.type = 'button';
    this.flipButton.className = 'ew-flip-button';
    this.flipButton.setAttribute('aria-label', 'Flip it: ask the other way round (F)');
    this.flipButton.innerHTML =
      '<svg viewBox="0 0 42 42" aria-hidden="true"><path d="M8 15h24M25 8l7 7-7 7M34 27H10M17 20l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    this.element.append(left, this.flipButton, right);
    this.element.setAttribute('role', 'group');
  }

  /** Shows the labels at rest. */
  set(ask: string, answer: string): void {
    this.previous = [ask, answer];
    this.labels = [ask, answer];
    this.render({ t: 1 });
  }

  /** Starts a change: from now on `render` animates from the old labels to these. */
  change(ask: string, answer: string): void {
    this.previous = this.labels;
    this.labels = [ask, answer];
  }

  render(progress: FlapProgress): void {
    const cells = Math.min(
      MAX_CELLS,
      Math.max(
        MIN_CELLS,
        ...this.labels.map((l) => l.length),
        ...this.previous.map((l) => l.length),
      ),
    );
    this.element.setAttribute(
      'aria-label',
      `Asking ${this.labels[0]}, answering ${this.labels[1]}`,
    );
    this.tiles.forEach((tile, index) => {
      const from = pad(this.previous[index]!, cells);
      const to = pad(this.labels[index]!, cells);
      while (tile.children.length < cells) tile.append(makeCell());
      while (tile.children.length > cells) tile.lastElementChild!.remove();
      for (let i = 0; i < cells; i++) {
        // Each cell starts a moment after the one to its left, and the second tile after the first.
        const start = (i / cells) * 0.55 + index * 0.12;
        const local = clamp01((progress.t - start) / 0.33);
        setCell(tile.children[i] as HTMLElement, from[i]!, to[i]!, local);
      }
    });
  }
}

function pad(label: string, cells: number): string {
  const text = label.toUpperCase().slice(0, cells);
  const before = Math.floor((cells - text.length) / 2);
  return ' '.repeat(before) + text + ' '.repeat(cells - text.length - before);
}

function makeCell(): HTMLElement {
  const cell = document.createElement('span');
  cell.className = 'ew-flap';
  cell.setAttribute('aria-hidden', 'true');
  cell.innerHTML =
    '<span class="ew-flap__half ew-flap__half--top"><span></span></span>' +
    '<span class="ew-flap__half ew-flap__half--bottom"><span></span></span>' +
    '<span class="ew-flap__leaf ew-flap__leaf--front"><span></span></span>' +
    '<span class="ew-flap__leaf ew-flap__leaf--back"><span></span></span>';
  return cell;
}

/**
 * A cell mid-change: the top half already shows the new letter behind the falling leaf, the
 * bottom half still the old one until the leaf's back lands on it.
 */
function setCell(cell: HTMLElement, from: string, to: string, t: number): void {
  const [top, bottom, front, back] = Array.from(cell.children) as HTMLElement[];
  const settled = t >= 1 || from === to;
  const resting = settled ? to : from;
  top!.firstElementChild!.textContent = settled ? to : t > 0 ? to : from;
  bottom!.firstElementChild!.textContent = settled ? to : resting;
  front!.firstElementChild!.textContent = from;
  back!.firstElementChild!.textContent = to;
  const moving = !settled && t > 0;
  front!.style.display = moving && t < 0.5 ? 'block' : 'none';
  back!.style.display = moving && t >= 0.5 ? 'block' : 'none';
  front!.style.transform = `rotateX(${-t * 180}deg)`;
  back!.style.transform = `rotateX(${(1 - t) * 180}deg)`;
}

function clamp01(value: number): number {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}
