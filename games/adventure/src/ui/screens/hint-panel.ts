import type { HintLadder } from '../../rooms/hints';
import { applyMotionPreference, button, el, focusSoon, type ScreenOptions } from './dom';

export type HintStep = 'nudge' | 'clue' | 'answer';

const STEPS: readonly HintStep[] = ['nudge', 'clue', 'answer'];

export interface HintPanelOptions extends ScreenOptions {
  ladders: readonly HintLadder[];
  onHintShown(step: HintStep, ladder: HintLadder): void;
}

const LAMP_ART = `
<svg viewBox="0 0 48 48" aria-hidden="true" focusable="false">
  <path class="lamp-glow" d="M24 4 Q38 12 38 26 Q38 38 24 42 Q10 38 10 26 Q10 12 24 4 Z"/>
  <path class="lamp-flame" d="M24 10 Q31 18 28 25 Q24 29 20 25 Q17 18 24 10 Z"/>
  <path class="lamp-body" d="M14 27 L34 27 L31 38 L17 38 Z"/>
  <path class="lamp-foot" d="M13 38 L35 38 L35 42 L13 42 Z"/>
  <path class="lamp-handle" d="M34 29 Q42 29 40 36 Q39 39 34 37" fill="none" stroke-width="2"/>
</svg>`;

export class HintPanel {
  readonly element: HTMLElement;
  private readonly options: HintPanelOptions;
  private readonly lamp: HTMLButtonElement;
  private readonly panel: HTMLElement;
  private readonly steps: HTMLElement;
  private readonly more: HTMLButtonElement;
  private ladder: HintLadder | null = null;
  private shownSteps = 0;

  constructor(options: HintPanelOptions) {
    this.options = options;
    this.element = el('div', 'hint-panel');
    applyMotionPreference(this.element, options.reducedMotion);

    this.lamp = button('', 'hint-lamp');
    this.lamp.setAttribute('aria-label', 'Hint');
    this.lamp.setAttribute('aria-expanded', 'false');
    this.lamp.innerHTML = LAMP_ART;
    this.lamp.addEventListener('click', () => this.onLampClick());

    this.panel = el('div', 'screen hint-note');
    this.panel.hidden = true;
    this.panel.setAttribute('role', 'region');
    this.panel.setAttribute('aria-label', 'Hint');
    this.steps = el('div', 'hint-steps');
    this.steps.setAttribute('aria-live', 'polite');
    this.more = button('Another hint?', 'screen-button small');
    this.more.addEventListener('click', () => this.revealNext());
    this.panel.append(this.steps, this.more);
    this.panel.addEventListener('keydown', (event) => this.onKeyDown(event));
    this.lamp.addEventListener('keydown', (event) => this.onKeyDown(event));

    this.element.append(this.lamp, this.panel);
  }

  get isOpen(): boolean {
    return !this.panel.hidden;
  }

  /** Picks the ladder for the reader's place. A new ladder starts over; the same one keeps its steps. */
  setRoom(location: number): void {
    this.useLadder(
      this.options.ladders.find((ladder) => ladder.locations.includes(location)) ?? null,
    );
  }

  /** The engine says the original's hint number is available here: the lamp glows softly. */
  offer(hintNumber: number): void {
    const ladder = this.options.ladders.find((candidate) => candidate.hint === hintNumber) ?? null;
    if (!ladder) return;
    this.useLadder(ladder);
    this.lamp.classList.toggle('glow', this.shownSteps === 0);
  }

  close(): void {
    if (!this.isOpen) return;
    this.panel.hidden = true;
    this.lamp.setAttribute('aria-expanded', 'false');
    focusSoon(this.lamp);
  }

  private useLadder(ladder: HintLadder | null): void {
    if (ladder?.id === this.ladder?.id) return;
    this.ladder = ladder;
    this.shownSteps = 0;
    this.lamp.classList.remove('glow');
    this.renderSteps();
  }

  private onLampClick(): void {
    if (this.isOpen) {
      this.close();
      return;
    }
    this.panel.hidden = false;
    this.panel.classList.remove('shown');
    void this.panel.offsetWidth;
    this.panel.classList.add('shown');
    this.lamp.setAttribute('aria-expanded', 'true');
    if (this.ladder && this.shownSteps === 0) this.revealNext();
    else this.renderSteps();
  }

  private revealNext(): void {
    if (!this.ladder || this.shownSteps >= STEPS.length) return;
    const step = STEPS[this.shownSteps];
    if (!step) return;
    this.shownSteps += 1;
    this.lamp.classList.remove('glow');
    this.renderSteps();
    this.options.onHintShown(step, this.ladder);
    if (this.shownSteps >= STEPS.length) focusSoon(this.panel);
  }

  private renderSteps(): void {
    this.steps.replaceChildren();
    if (!this.ladder) {
      this.steps.append(el('p', 'hint-line', 'Nothing to suggest here. Have a good look around.'));
      this.more.hidden = true;
      return;
    }
    for (const step of STEPS.slice(0, this.shownSteps)) {
      this.steps.append(el('p', `hint-line hint-${step}`, this.ladder[step]));
    }
    this.more.hidden = this.shownSteps === 0 || this.shownSteps >= STEPS.length;
  }

  private onKeyDown(event: KeyboardEvent): void {
    if (event.key !== 'Escape' || !this.isOpen) return;
    event.preventDefault();
    this.close();
  }
}
