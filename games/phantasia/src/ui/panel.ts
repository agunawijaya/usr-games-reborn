import type { Appearance, RingId } from '../rings/ring';
import type { QualityLevel } from '../stage/stage';

export interface PanelState {
  ring: RingId;
  appearance: Appearance;
  reducedMotion: boolean;
  quality: QualityLevel;
  painterly: boolean;
  pathMarker: boolean;
}

export interface PanelHandlers {
  scene(ring: RingId): void;
  replayEncounter(): void;
  appearance(look: Appearance): void;
  reducedMotion(on: boolean): void;
  quality(level: QualityLevel): void;
  painterly(on: boolean): void;
  pathMarker(on: boolean): void;
}

const SCENES: [RingId, string][] = [
  ['heartland', '1 Heartland'],
  ['ember-wood', '2 Ember Wood'],
  ['last-mile', '3 Last Mile'],
];

/** The preview-only panel: scene jumps and the switches the owner compares the look with. */
export class PreviewPanel {
  private readonly root = document.createElement('details');
  private readonly fpsLine = document.createElement('div');

  constructor(
    host: HTMLElement,
    private readonly handlers: PanelHandlers,
  ) {
    this.root.className = 'preview-panel panel';
    this.root.open = true;
    this.fpsLine.className = 'fps';
    host.append(this.root);
  }

  render(state: PanelState): void {
    const pressed = (on: boolean) => `aria-pressed="${on}"`;
    this.root.innerHTML = `
      <summary>Preview panel <span class="key">P</span></summary>
      <div class="group"><span>Scene</span>
        ${SCENES.map(([id, label]) => `<button data-scene="${id}" ${pressed(state.ring === id)}>${label}</button>`).join('')}
        <button data-replay>Replay encounter</button></div>
      <div class="group"><span>Look</span>
        <button data-look="light" ${pressed(state.appearance === 'light')}>Light</button>
        <button data-look="dark" ${pressed(state.appearance === 'dark')}>Dark</button>
        <button data-motion ${pressed(state.reducedMotion)}>Reduced motion</button></div>
      <div class="group"><span>Quality</span>
        <button data-quality="high" ${pressed(state.quality === 'high')}>High</button>
        <button data-quality="balanced" ${pressed(state.quality === 'balanced')}>Balanced</button></div>
      <div class="group"><span>Compare</span>
        <button data-paint ${pressed(state.painterly)}>Painterly filter</button>
        <button data-marker ${pressed(state.pathMarker)}>Path marker</button></div>`;
    this.root.append(this.fpsLine);
    this.root.open = true;
    const on = (selector: string, action: (button: HTMLButtonElement) => void) => {
      for (const button of this.root.querySelectorAll<HTMLButtonElement>(selector)) {
        button.addEventListener('click', () => action(button));
      }
    };
    on('[data-scene]', (b) => this.handlers.scene(b.dataset.scene as RingId));
    on('[data-replay]', () => this.handlers.replayEncounter());
    on('[data-look]', (b) => this.handlers.appearance(b.dataset.look as Appearance));
    on('[data-motion]', () => this.handlers.reducedMotion(!state.reducedMotion));
    on('[data-quality]', (b) => this.handlers.quality(b.dataset.quality as QualityLevel));
    on('[data-paint]', () => this.handlers.painterly(!state.painterly));
    on('[data-marker]', () => this.handlers.pathMarker(!state.pathMarker));
  }

  showFps(fps: number): void {
    this.fpsLine.textContent = `${Math.round(fps)} fps`;
  }

  toggle(): void {
    document.body.classList.toggle('hide-panel');
  }
}
