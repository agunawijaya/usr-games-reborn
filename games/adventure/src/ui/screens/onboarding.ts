import { applyMotionPreference, button, el, focusSoon, svgEl, type ScreenOptions } from './dom';

export interface OnboardingTargets {
  command: HTMLElement;
  chips: HTMLElement;
  stage: HTMLElement;
  bag: HTMLElement;
}

export interface OnboardingOptions extends ScreenOptions {
  targets: OnboardingTargets;
  onDone(): void;
}

interface TourStep {
  target: keyof OnboardingTargets;
  text: string;
}

const STEPS: readonly TourStep[] = [
  {
    target: 'command',
    text: "Type what you'd like to do. Two words are plenty: go north, take lamp.",
  },
  { target: 'chips', text: 'Or pick words here, and the line fills itself in.' },
  {
    target: 'stage',
    text: 'Click anything in the picture to look at it, or a dark opening to walk that way.',
  },
  { target: 'bag', text: 'What you carry goes in the bag.' },
];

const NOTE_WIDTH = 300;
const NOTE_HEIGHT = 150;
/** The Hall's pause pill and toast corner stay free of the tour's note. */
const TOP_RIGHT_ZONE = { width: 220, height: 64 };
const BOTTOM_LEFT_ZONE = { width: 400, height: 64 };

interface Point {
  x: number;
  y: number;
}

export class Onboarding {
  readonly element: HTMLElement;
  private readonly options: OnboardingOptions;
  private readonly note: HTMLElement;
  private readonly text: HTMLElement;
  private readonly counter: HTMLElement;
  private readonly arrow: SVGSVGElement;
  private readonly back: HTMLButtonElement;
  private readonly next: HTMLButtonElement;
  private index = 0;
  private running = false;
  private readonly onDocumentKey = (event: KeyboardEvent): void => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    this.finish();
  };

  constructor(options: OnboardingOptions) {
    this.options = options;
    this.element = el('div', 'screen onboarding');
    this.element.hidden = true;
    applyMotionPreference(this.element, options.reducedMotion);

    this.arrow = svgEl('svg', { class: 'tour-arrow', 'aria-hidden': 'true', focusable: 'false' });
    this.note = el('div', 'tour-note');
    this.note.tabIndex = -1;
    this.note.setAttribute('role', 'region');
    this.note.setAttribute('aria-live', 'polite');
    this.counter = el('p', 'tour-counter');
    this.text = el('p', 'tour-text');
    const actions = el('div', 'tour-actions');
    const skip = button('Skip', 'screen-link');
    skip.addEventListener('click', () => this.finish());
    this.back = button('Back', 'screen-button small');
    this.back.addEventListener('click', () => this.go(this.index - 1));
    this.next = button('Next', 'screen-button primary small');
    this.next.addEventListener('click', () => this.advance());
    actions.append(skip, this.back, this.next);
    this.note.append(this.counter, this.text, actions);

    this.element.append(this.arrow, this.note);
  }

  get isRunning(): boolean {
    return this.running;
  }

  get stepIndex(): number {
    return this.index;
  }

  start(): void {
    this.running = true;
    this.element.hidden = false;
    document.addEventListener('keydown', this.onDocumentKey);
    this.go(0);
  }

  private advance(): void {
    if (this.index >= STEPS.length - 1) this.finish();
    else this.go(this.index + 1);
  }

  private go(index: number): void {
    this.index = Math.min(Math.max(index, 0), STEPS.length - 1);
    const step = STEPS[this.index];
    if (!step) return;
    this.counter.textContent = `Step ${this.index + 1} of ${STEPS.length}`;
    this.text.textContent = step.text;
    this.back.hidden = this.index === 0;
    this.next.textContent = this.index === STEPS.length - 1 ? 'Done' : 'Next';
    this.note.classList.remove('settle');
    void this.note.offsetWidth;
    this.note.classList.add('settle');
    this.place(this.options.targets[step.target]);
    focusSoon(this.note);
  }

  private finish(): void {
    if (!this.running) return;
    this.running = false;
    this.element.hidden = true;
    document.removeEventListener('keydown', this.onDocumentKey);
    this.options.onDone();
  }

  /** Puts the note on the side of the target with the most room, then draws the arrow to it. */
  private place(target: HTMLElement): void {
    const rect = target.getBoundingClientRect();
    const width = window.innerWidth || 1280;
    const height = window.innerHeight || 720;
    const targetCentre: Point = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    const above = rect.top > height - rect.bottom;
    const left = clamp(targetCentre.x - NOTE_WIDTH / 2, 16, width - NOTE_WIDTH - 16);
    const wanted = above ? rect.top - NOTE_HEIGHT - 56 : rect.bottom + 56;
    const top = this.keepOutOfSafeZones(
      left,
      clamp(wanted, 16, height - NOTE_HEIGHT - 16),
      width,
      height,
    );

    this.note.style.left = `${left}px`;
    this.note.style.top = `${top}px`;
    const from: Point = { x: left + NOTE_WIDTH / 2, y: above ? top + NOTE_HEIGHT : top };
    const to: Point = { x: targetCentre.x, y: above ? rect.top : rect.bottom };
    this.drawArrow(from, to, width, height);
  }

  private keepOutOfSafeZones(left: number, top: number, width: number, height: number): number {
    const hitsTopRight =
      top < TOP_RIGHT_ZONE.height && left + NOTE_WIDTH > width - TOP_RIGHT_ZONE.width;
    const hitsBottomLeft =
      top + NOTE_HEIGHT > height - BOTTOM_LEFT_ZONE.height && left < BOTTOM_LEFT_ZONE.width;
    if (hitsTopRight) return TOP_RIGHT_ZONE.height + 8;
    if (hitsBottomLeft) return height - BOTTOM_LEFT_ZONE.height - NOTE_HEIGHT - 8;
    return top;
  }

  /** A looping curve with a hand-drawn head, so it reads as inked rather than plotted. */
  private drawArrow(from: Point, to: Point, width: number, height: number): void {
    this.arrow.setAttribute('viewBox', `0 0 ${width} ${height}`);
    this.arrow.replaceChildren();
    const bend = (to.x - from.x) * 0.25;
    const control: Point = { x: (from.x + to.x) / 2 + bend, y: (from.y + to.y) / 2 - 18 };
    const angle = Math.atan2(to.y - control.y, to.x - control.x);
    const head = (offset: number): string =>
      `${to.x - Math.cos(angle + offset) * 14} ${to.y - Math.sin(angle + offset) * 14}`;
    const shaft = svgEl('path', {
      class: 'arrow-line',
      d: `M${from.x} ${from.y} Q${control.x} ${control.y} ${to.x} ${to.y}`,
    });
    const tip = svgEl('path', {
      class: 'arrow-line',
      d: `M${head(0.45)} L${to.x} ${to.y} L${head(-0.45)}`,
    });
    this.arrow.append(shaft, tip);
  }
}

function clamp(value: number, low: number, high: number): number {
  return Math.min(Math.max(value, low), Math.max(low, high));
}
