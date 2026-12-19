import { applyMotionPreference, button, el, focusSoon, svgEl, type ScreenOptions } from './dom';

/** Puffs of the paper smoke: position, size and the drift each one takes while it billows. */
const PUFFS = [
  { x: 180, y: 192, r: 60, lobes: 9, dx: -10, dy: -26, tone: 1 },
  { x: 118, y: 172, r: 46, lobes: 7, dx: -34, dy: -40, tone: 2 },
  { x: 246, y: 174, r: 50, lobes: 8, dx: 30, dy: -44, tone: 2 },
  { x: 148, y: 122, r: 50, lobes: 8, dx: -18, dy: -58, tone: 3 },
  { x: 216, y: 114, r: 46, lobes: 7, dx: 22, dy: -64, tone: 3 },
  { x: 182, y: 70, r: 38, lobes: 7, dx: 2, dy: -76, tone: 4 },
  { x: 236, y: 44, r: 16, lobes: 5, dx: 18, dy: -92, tone: 4 },
  { x: 132, y: 52, r: 12, lobes: 5, dx: -16, dy: -96, tone: 4 },
] as const;

const DRIFT = 0.35;

/**
 * A storybook smoke puff: a ring of round lobes, each an outward arc between two points on the
 * circle, a little uneven so no two puffs share a silhouette.
 */
function scallopPath(cx: number, cy: number, r: number, lobes: number, seed: number): string {
  const points = Array.from({ length: lobes }, (_, i) => {
    const angle = (i / lobes) * Math.PI * 2 + seed * 0.7;
    const reach = r * (0.86 + 0.14 * Math.sin(seed * 3.1 + i * 2.3));
    return [cx + Math.cos(angle) * reach, cy + Math.sin(angle) * reach] as const;
  });
  const [first] = points;
  if (!first) return '';
  const arcs = points.map((_, i) => {
    const from = points[i] ?? first;
    const to = points[(i + 1) % lobes] ?? first;
    const bulge = Math.hypot(to[0] - from[0], to[1] - from[1]) * 0.56;
    return `A${bulge.toFixed(1)} ${bulge.toFixed(1)} 0 0 1 ${to[0].toFixed(1)} ${to[1].toFixed(1)}`;
  });
  return `M${first[0].toFixed(1)} ${first[1].toFixed(1)} ${arcs.join(' ')} Z`;
}

/** The curl drawn into a puff, the way smoke is drawn in picture books. */
function curlPath(cx: number, cy: number, r: number): string {
  const size = r * 0.42;
  return (
    `M${(cx - size).toFixed(1)} ${(cy + size * 0.2).toFixed(1)} ` +
    `a${size.toFixed(1)} ${size.toFixed(1)} 0 1 1 ${(size * 1.2).toFixed(1)} ${(size * 0.5).toFixed(1)} ` +
    `a${(size * 0.5).toFixed(1)} ${(size * 0.5).toFixed(1)} 0 1 1 ${(-size * 0.5).toFixed(1)} ${(-size * 0.55).toFixed(1)}`
  );
}

function smokeCloud(): SVGSVGElement {
  const svg = svgEl('svg', {
    class: 'smoke',
    viewBox: '0 0 360 240',
    'aria-hidden': 'true',
    focusable: 'false',
  });
  PUFFS.forEach((puff, index) => {
    const group = svgEl('g', { class: `puff tone-${puff.tone}` });
    const outline = scallopPath(puff.x, puff.y, puff.r, puff.lobes, index + 1);
    // The rim is the paper's cut edge showing behind the sheet, offset down and to the right.
    group.append(
      svgEl('path', { class: 'puff-rim', d: outline, transform: 'translate(2.5 3.5)' }),
      svgEl('path', { class: 'puff-body', d: outline }),
    );
    if (puff.r > 20)
      group.append(svgEl('path', { class: 'puff-curl', d: curlPath(puff.x, puff.y, puff.r) }));
    // Each puff drifts only part of its way out, so the cloud stays one overlapping mass.
    group.style.setProperty('--dx', `${puff.dx * DRIFT}px`);
    group.style.setProperty('--dy', `${puff.dy * DRIFT}px`);
    group.style.setProperty('--delay', `${index * 80}ms`);
    svg.append(group);
  });
  return svg;
}

export interface DeathPageOptions extends ScreenOptions {
  /**
   * Where the picture is on screen: the leaf turns over from the words page on its hinge at the
   * picture's right edge (the book's spine) and comes to rest covering the picture.
   */
  picture?: () => DOMRect;
}

/** How long the leaf takes to turn over, in milliseconds (the CSS keeps the same figure). */
const TURN = 900;

/**
 * The death page: a leaf of the book turns over from the words page and lands on the picture,
 * with the puff of orange smoke billowing on it and the original's question under it. Answering
 * turns the leaf back.
 */
export class DeathPage {
  readonly element: HTMLElement;
  private readonly leaf: HTMLElement;
  private readonly message: HTMLElement;
  private readonly yes: HTMLButtonElement;
  private readonly no: HTMLButtonElement;
  private readonly options: DeathPageOptions;
  private onAnswer: ((yes: boolean) => void) | null = null;
  private closing: ReturnType<typeof setTimeout> | null = null;

  constructor(options: DeathPageOptions = {}) {
    this.options = options;
    this.element = el('section', 'screen death-page');
    this.element.setAttribute('role', 'dialog');
    this.element.setAttribute('aria-modal', 'true');
    this.element.setAttribute('aria-label', 'A page of the book turns');
    this.element.hidden = true;
    applyMotionPreference(this.element, options.reducedMotion);

    this.leaf = el('div', 'death-leaf');
    const front = el('div', 'leaf-face leaf-front');
    const back = el('div', 'leaf-face leaf-back');
    this.message = el('p', 'death-text');
    this.message.setAttribute('aria-live', 'polite');
    const buttons = el('div', 'death-buttons');
    this.yes = button('Yes', 'screen-button primary');
    this.no = button('No', 'screen-button');
    this.yes.addEventListener('click', () => this.answer(true));
    this.no.addEventListener('click', () => this.answer(false));
    buttons.append(this.yes, this.no);
    front.append(smokeCloud(), this.message, buttons);
    this.leaf.append(front, back);
    this.element.append(this.leaf);
  }

  show(text: string, onAnswer: (yes: boolean) => void): void {
    if (this.closing) clearTimeout(this.closing);
    this.closing = null;
    this.onAnswer = onAnswer;
    this.message.textContent = text;
    this.fitToPicture();
    this.element.hidden = false;
    this.element.classList.remove('turning', 'turning-back');
    void this.element.offsetWidth;
    this.element.classList.add('turning');
    focusSoon(this.yes);
  }

  /** Turns the leaf back over to the words page, then takes it away. */
  hide(): void {
    this.onAnswer = null;
    if (this.element.hidden) return;
    const still = this.options.reducedMotion || this.element.classList.contains('still');
    this.element.classList.remove('turning');
    if (still) {
      this.element.hidden = true;
      return;
    }
    this.element.classList.add('turning-back');
    this.closing = setTimeout(() => {
      this.element.hidden = true;
      this.element.classList.remove('turning-back');
      this.closing = null;
    }, TURN);
  }

  private fitToPicture(): void {
    const picture = this.options.picture?.();
    if (!picture) return;
    Object.assign(this.leaf.style, {
      left: `${picture.left}px`,
      top: `${picture.top}px`,
      width: `${picture.width}px`,
      height: `${picture.height}px`,
    });
  }

  private answer(yes: boolean): void {
    const callback = this.onAnswer;
    this.hide();
    callback?.(yes);
  }
}
