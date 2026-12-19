import type { Happening, SagaState } from '../../engine/types';
import { GLYPHS } from '../../ui/glyphs';

/**
 * The first-run tutorial: under a minute and a half, skippable at any moment. It never stages
 * anything; it watches what really happens and says the next thing worth knowing. A tip the
 * person does not take gives way to the next after a while, so no card ever sits on screen for
 * the rest of the session.
 */
type Step = 'walk' | 'waymarker' | 'creature' | 'strike' | 'slip' | 'map';

const WORDS: Record<Step, string> = {
  walk: 'Click the ground to walk there, or use the arrow keys and Enter.',
  waymarker: 'Walk to the waymarker and read it: its arrow points to the Throne Hill.',
  creature:
    'Something lives in these meadows. Walk up to a creature to face it, or press Tab to find one.',
  strike: 'Your cards are at the bottom. Press 1 to Strike.',
  slip: 'If a fight goes badly, Slip away (3) gets you out. Every card tells you its real chance.',
  map: 'Press M to open the map, to see where you have been and plan a journey.',
};

/** Seconds of play a tip waits for before it gives way, and what it gives way to. */
const PATIENCE: Record<Step, { seconds: number; then: Step | 'finish' }> = {
  walk: { seconds: 25, then: 'waymarker' },
  waymarker: { seconds: 30, then: 'creature' },
  creature: { seconds: 30, then: 'map' },
  strike: { seconds: 25, then: 'slip' },
  slip: { seconds: 25, then: 'map' },
  map: { seconds: 30, then: 'finish' },
};

/** The whole tutorial never outlasts this much play. */
const WHOLE_SECONDS = 90;
const FAREWELL_SECONDS = 3.5;
const FADE_SECONDS = 0.45;

export class Tutorial {
  private readonly coach = document.createElement('aside');
  private step: Step = 'walk';
  private stepSeconds = 0;
  private totalSeconds = 0;
  /** Counts down once the tutorial is leaving: the farewell line, then the fade. */
  private leaving: number | null = null;
  private visible = true;

  constructor(
    column: HTMLElement,
    private readonly finished: () => void,
  ) {
    this.coach.className = 'rw-coach rw-panel';
    this.coach.setAttribute('aria-live', 'polite');
    column.append(this.coach);
    this.draw();
  }

  observe(happenings: readonly Happening[], state: SagaState): void {
    if (this.leaving !== null) return;
    for (const happening of happenings) {
      if (this.step === 'walk' && happening.kind === 'moved') this.advance('waymarker');
      if (this.step === 'waymarker' && happening.kind === 'event' && happening.id === 'waymarker')
        this.advance('creature');
      // A first fight brings the fight tips forward from wherever the tutorial is.
      if (happening.kind === 'fight-started' && this.step !== 'strike' && this.step !== 'slip')
        this.advance('strike');
      if (this.step === 'strike' && happening.kind === 'hero-acted' && happening.card === 'strike')
        this.advance('slip');
    }
    if (this.step === 'slip' && !state.fight) this.advance('map');
  }

  /** Steps aside for dialogs, and in a fight shows only the fight tips, in the left column. */
  refresh(state: SagaState): void {
    if (state.ended) {
      this.dismiss();
      return;
    }
    const fightTip = this.step === 'strike' || this.step === 'slip';
    this.visible = !state.pending && (state.fight ? fightTip : !fightTip);
    this.coach.hidden = !this.visible;
    if (this.step === 'waymarker' && !state.fight && state.seen.length > 1)
      this.advance('creature');
  }

  mapOpened(open: boolean): void {
    if (open && this.step === 'map') this.leave(true);
  }

  /** Play time only: a held clock, a dialog or the map leave the tutorial where it is. */
  tick(seconds: number): void {
    if (this.leaving !== null) {
      this.leaving -= seconds;
      if (this.leaving <= FADE_SECONDS) this.coach.classList.add('rw-coach--leaving');
      if (this.leaving <= 0) this.end();
      return;
    }
    if (!this.visible) return;
    this.totalSeconds += seconds;
    this.stepSeconds += seconds;
    if (this.totalSeconds >= WHOLE_SECONDS) return this.leave(false);
    const patience = PATIENCE[this.step];
    if (this.stepSeconds < patience.seconds) return;
    if (patience.then === 'finish') this.leave(false);
    else this.advance(patience.then);
  }

  /** Gone at once, with no farewell: the tale ended or the person skipped. */
  dismiss(): void {
    if (this.coach.isConnected) this.end();
  }

  private advance(step: Step): void {
    this.step = step;
    this.stepSeconds = 0;
    this.draw();
  }

  /** A finished tutorial says goodbye; one that ran out of patience just fades. */
  private leave(completed: boolean): void {
    if (completed) {
      this.coach.innerHTML = `<p><b>That is all you need.</b> The rest you will find on the road.</p>`;
      this.leaving = FAREWELL_SECONDS;
    } else {
      this.leaving = FADE_SECONDS;
    }
  }

  private draw(): void {
    this.coach.innerHTML = `
      <span class="rw-kicker">${GLYPHS.map} First steps</span>
      <p>${WORDS[this.step]}</p>
      <button class="rw-button rw-button--small" data-skip>Skip the tutorial</button>`;
    this.coach.querySelector('[data-skip]')!.addEventListener('click', () => this.end());
  }

  private end(): void {
    this.coach.remove();
    this.finished();
  }
}
