import { Vector3 } from 'three';
import { Heartland } from '../../rings/heartland';
import type { Appearance } from '../../rings/ring';
import { QUALITY, type QualityLevel, type Stage } from '../../stage/stage';
import { wind } from '../../world/wind';

/**
 * The game menu: the camera drifts slowly over the Heartland towards the ridge and the throne
 * beyond it, with the title and the ways in. Escape here goes back to the Hall (the Hall's own
 * key); "Back to the Hall" does the same by mouse.
 */
export interface TitleHandlers {
  continueSaga: (() => void) | null;
  newSaga(): void;
  /** A quest left unfinished, to go back to. */
  continueQuest: (() => void) | null;
  dailyQuest(): void;
  quest(): void;
  hallOfHeroes(): void;
  backToHall(): void;
  settings(): void;
  /** The day's number, for the Daily Quest's button. */
  dailyNumber: number;
}

export class TitleScreen {
  private readonly root = document.createElement('section');
  private readonly ring: Heartland;
  private destroyed = false;
  private readonly eye = new Vector3();
  private readonly target = new Vector3();

  constructor(
    host: HTMLElement,
    private readonly stage: Stage,
    appearance: Appearance,
    quality: QualityLevel,
    private readonly reducedMotion: boolean,
    handlers: TitleHandlers,
  ) {
    this.ring = new Heartland({ quality: QUALITY[quality], appearance });
    stage.scene = this.ring.scene;
    this.root.className = 'rw-hud rw-title';
    this.root.innerHTML = `
      <div class="rw-title__card">
        <p class="rw-kicker">Reborn from phantasia, 1986</p>
        <h1>Ringward</h1>
        <p class="rw-title__tagline">Walk outward. Take the crown. Mind the mist.</p>
        <nav class="rw-title__menu" aria-label="Game menu">
          ${handlers.continueSaga ? `<button class="rw-button rw-button--go" data-continue>Continue your saga</button>` : ''}
          <button class="rw-button ${handlers.continueSaga ? '' : 'rw-button--go'}" data-new>New saga</button>
          ${handlers.continueQuest ? `<button class="rw-button" data-continue-quest>Continue your quest</button>` : ''}
          <button class="rw-button" data-daily>Daily Quest <small>#${handlers.dailyNumber}</small></button>
          <button class="rw-button" data-quest>Quest</button>
          <button class="rw-button" data-heroes>Hall of Heroes</button>
          <button class="rw-button" data-settings>Settings</button>
        </nav>
      </div>
      <button class="rw-button rw-title__back" data-back>← Back to the Hall</button>`;
    host.append(this.root);
    this.root
      .querySelector('[data-continue]')
      ?.addEventListener('click', () => handlers.continueSaga?.());
    this.root.querySelector('[data-new]')!.addEventListener('click', () => handlers.newSaga());
    this.root
      .querySelector('[data-continue-quest]')
      ?.addEventListener('click', () => handlers.continueQuest?.());
    this.root.querySelector('[data-daily]')!.addEventListener('click', () => handlers.dailyQuest());
    this.root.querySelector('[data-quest]')!.addEventListener('click', () => handlers.quest());
    this.root.querySelector('[data-heroes]')!.addEventListener('click', () => handlers.hallOfHeroes());
    this.root
      .querySelector('[data-settings]')!
      .addEventListener('click', () => handlers.settings());
    this.root.querySelector('[data-back]')!.addEventListener('click', () => handlers.backToHall());
    this.root.querySelector<HTMLButtonElement>('.rw-title__menu button')?.focus();
    stage.onFrame((now, delta) => {
      if (!this.destroyed) this.frame(now, delta);
    });
  }

  setAppearance(appearance: Appearance): void {
    this.ring.setAppearance(appearance);
  }

  /** A slow glide over the meadow, rising a little as it nears the ridge, then easing back. */
  private frame(now: number, delta: number): void {
    wind.uTime.value = now;
    const t = this.reducedMotion ? 0 : (Math.sin(now * 0.035 - Math.PI / 2) + 1) / 2;
    this.eye.set(6 - t * 8, 3.2 + t * 1.6, 16 - t * 22);
    this.target.set(-2 - t * 2, 2.6, -40);
    this.stage.camera.position.copy(this.eye);
    this.stage.camera.lookAt(this.target);
    this.ring.update(now, delta, this.eye.clone().setY(0));
    this.ring.aimFill(this.eye, this.target);
  }

  destroy(): void {
    this.destroyed = true;
    this.root.remove();
  }
}
