/**
 * What sits over the stage: the bag in the corner, the preview's own control panel, the red
 * flash when the axe hits, the crossfade used when motion is reduced, and the skip hint.
 */

const BAG_ART = `
<svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">
  <path class="bag-strap" d="M18 22 C18 6, 46 6, 46 22" fill="none" stroke-width="4" stroke-linecap="round"/>
  <path class="bag-body" d="M10 24 Q8 22 11 21 L53 21 Q56 22 54 24 L50 55 Q49 59 45 59 L19 59 Q15 59 14 55 Z"/>
  <path class="bag-flap" d="M11 21 L53 21 L50 36 Q32 42 14 36 Z"/>
  <path class="bag-stitch" d="M15 25 L49 25 M47 34 Q32 39 17 34" fill="none" stroke-width="1.2" stroke-dasharray="2.4 2.4"/>
  <rect class="bag-buckle" x="28" y="33" width="8" height="7" rx="1.5" fill="none" stroke-width="2"/>
</svg>`;

export class Bag {
  readonly element: HTMLElement;
  private readonly count: HTMLElement;

  constructor() {
    // A real button, so the bag opens from the mouse and the keyboard alike (B also opens it).
    const bag = document.createElement('button');
    bag.type = 'button';
    bag.title = 'Bag (B)';
    this.element = bag;
    this.element.className = 'bag';
    this.element.innerHTML = `${BAG_ART}<span class="bag-count">0</span>`;
    this.count = this.element.querySelector('.bag-count')!;
    this.set(0);
  }

  set(items: number): void {
    this.count.textContent = String(items);
    this.element.classList.toggle('empty', items === 0);
    this.element.setAttribute('aria-label', items === 1 ? 'Bag: 1 thing' : `Bag: ${items} things`);
  }

  /** The bag jumps a little when something lands in it. */
  bump(): void {
    this.element.classList.remove('bump');
    void this.element.offsetWidth;
    this.element.classList.add('bump');
  }

  /** The middle of the bag on screen, where taken things fly to. */
  centre(): { x: number; y: number } {
    const box = this.element.getBoundingClientRect();
    return { x: box.left + box.width / 2, y: box.top + box.height * 0.55 };
  }
}

export interface PreviewToggles {
  hit: boolean;
  lowLamp: boolean;
  dark: boolean;
  reducedMotion: boolean;
}

export interface PreviewPanelHandlers {
  onReplay(): void;
  onToggle(name: keyof PreviewToggles, on: boolean): void;
}

const TOGGLE_LABELS: Record<keyof PreviewToggles, [string, string]> = {
  hit: ['Axe misses', 'Axe hits'],
  lowLamp: ['Lamp full', 'Lamp low'],
  dark: ['Light', 'Dark'],
  reducedMotion: ['Full motion', 'Reduced motion'],
};

/** Only in this preview: buttons for the owner to try the variations of the look. */
export class PreviewPanel {
  readonly element: HTMLElement;
  private readonly fps: HTMLElement;
  private readonly buttons = new Map<keyof PreviewToggles, HTMLButtonElement>();

  constructor(
    private toggles: PreviewToggles,
    handlers: PreviewPanelHandlers,
  ) {
    this.element = document.createElement('aside');
    this.element.className = 'preview-panel';
    this.element.setAttribute('aria-label', 'Preview controls');
    this.element.innerHTML = `<p class="panel-title">Preview</p>`;
    const replay = document.createElement('button');
    replay.type = 'button';
    replay.textContent = 'Replay scene';
    replay.addEventListener('click', () => handlers.onReplay());
    this.element.append(replay);
    for (const name of Object.keys(TOGGLE_LABELS) as (keyof PreviewToggles)[]) {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.toggle = name;
      button.addEventListener('click', () => {
        this.toggles = { ...this.toggles, [name]: !this.toggles[name] };
        this.render(name);
        handlers.onToggle(name, this.toggles[name]);
      });
      this.buttons.set(name, button);
      this.element.append(button);
      this.render(name);
    }
    this.fps = document.createElement('p');
    this.fps.className = 'fps';
    this.element.append(this.fps);
  }

  set(name: keyof PreviewToggles, on: boolean): void {
    this.toggles = { ...this.toggles, [name]: on };
    this.render(name);
  }

  showFps(fps: number): void {
    this.fps.textContent = `${Math.round(fps)} fps`;
  }

  private render(name: keyof PreviewToggles): void {
    const button = this.buttons.get(name)!;
    const on = this.toggles[name];
    button.textContent = TOGGLE_LABELS[name][on ? 1 : 0];
    button.setAttribute('aria-pressed', String(on));
  }
}

/** Full-stage washes: the red flash of a hit and the reduced-motion crossfade. */
export class Washes {
  readonly hurt = document.createElement('div');
  readonly fade = document.createElement('div');
  readonly skipHint = document.createElement('p');

  constructor() {
    this.hurt.className = 'wash hurt';
    this.fade.className = 'wash fade';
    this.skipHint.className = 'skip-hint';
    this.skipHint.textContent = 'Click or press any key to skip';
    for (const element of [this.hurt, this.fade]) element.setAttribute('aria-hidden', 'true');
  }

  flashHurt(): void {
    this.hurt.classList.remove('on');
    void this.hurt.offsetWidth;
    this.hurt.classList.add('on');
  }

  setFade(amount: number): void {
    this.fade.style.opacity = String(amount);
  }

  showSkip(visible: boolean): void {
    this.skipHint.classList.toggle('shown', visible);
  }
}
