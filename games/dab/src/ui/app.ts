import type {
  AppearanceState,
  GameContext,
  GameResult,
  GameScreen,
  PauseMenuItem,
  ResultReceipt,
} from '@usr-games/kit';
import { Sounds } from '../audio/sounds';
import { createKeyMap, type KeyMap } from '../game/keys';
import { openSaves, type Saves } from '../game/saves';
import type { Look } from '../render/look';
import { h } from './dom';

/**
 * The game's shell: one root element, one screen at a time, and the bridges to the Hall
 * (appearance, pause, saves, results, packages). Screens never talk to the Hall directly.
 */
export interface Screen {
  readonly element: HTMLElement;
  /**
   * What the Hall should treat this screen as: the game menu (Escape leaves for the Hall), a page
   * (Escape is ours, and steps back) or a round in progress (Escape pauses).
   */
  readonly kind: GameScreen;
  readonly pauseItems?: readonly PauseMenuItem[];
  /** Returns true when the key was used. */
  onKey?(event: KeyboardEvent): boolean;
  onLook?(look: Look, reducedMotion: boolean): void;
  onPause?(): void;
  onResume?(): void;
  focus?(): void;
  destroy?(): void;
}

export interface Navigator {
  title(): void;
  ladder(): void;
  ladderMatch(number: number): void;
  daily(): void;
  puzzles(): void;
  puzzle(number: number): void;
  tutorial(step?: number): void;
  local(): void;
  localSetup(): void;
  custom(): void;
  customSetup(): void;
  records(): void;
  help(): void;
  settings(): void;
}

export type ScreenFactory = (app: App) => Screen;

export class App {
  readonly root: HTMLElement;
  readonly saves: Saves;
  readonly sounds: Sounds;
  keys: KeyMap;
  look: Look;
  reducedMotion: boolean;
  /** Screens register themselves here (see index.ts) so modules do not import in circles. */
  go!: Navigator;
  private screen: Screen | null = null;
  private readonly stops: Array<() => void> = [];
  private paused = false;

  constructor(
    readonly host: HTMLElement,
    readonly context: GameContext,
  ) {
    const appearance = context.appearance();
    this.look = lookOf(appearance);
    this.reducedMotion = appearance.reducedMotion;
    this.saves = openSaves(context);
    this.sounds = new Sounds(context.audio);
    this.keys = createKeyMap(context.settings().bindings.dab);
    this.root = h('div', { class: 'dx', 'data-look': this.look, 'data-testid': 'dx-root' });
    this.applyMotion();
    host.append(this.root);
    const onKey = (event: KeyboardEvent) => this.onKey(event);
    window.addEventListener('keydown', onKey);
    this.stops.push(
      () => window.removeEventListener('keydown', onKey),
      context.onAppearanceChange((state) => this.onAppearance(state)),
      context.onSettingsChange((settings) => {
        this.keys = createKeyMap(settings.bindings.dab);
      }),
      context.onPause(() => {
        this.paused = true;
        this.screen?.onPause?.();
      }),
      context.onResume(() => {
        this.paused = false;
        this.screen?.onResume?.();
      }),
    );
  }

  get isPaused(): boolean {
    return this.paused;
  }

  show(factory: ScreenFactory) {
    this.screen?.destroy?.();
    this.root.replaceChildren();
    const screen = factory(this);
    this.screen = screen;
    this.root.append(screen.element);
    this.context.setScreen(screen.kind);
    this.context.pauseMenuItems([...(screen.pauseItems ?? [])]);
    requestAnimationFrame(() => {
      if (this.screen === screen) screen.focus?.();
    });
  }

  /** Re-sends the pause items after a screen changed them. */
  refreshPauseItems() {
    this.context.pauseMenuItems([...(this.screen?.pauseItems ?? [])]);
  }

  install(id: string) {
    this.context.installPackage(id);
  }

  report(result: Omit<GameResult, 'presentation'>): ResultReceipt {
    return this.context.reportResult({ ...result, presentation: 'game' });
  }

  private applyMotion() {
    this.root.dataset.motion = this.reducedMotion ? 'reduce' : 'full';
  }

  private onAppearance(state: AppearanceState) {
    this.look = lookOf(state);
    this.reducedMotion = state.reducedMotion;
    this.root.dataset.look = this.look;
    this.applyMotion();
    this.screen?.onLook?.(this.look, this.reducedMotion);
  }

  private onKey(event: KeyboardEvent) {
    if (this.paused || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey)
      return;
    const target = event.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable)
    ) {
      return;
    }
    if (this.screen?.onKey?.(event)) event.preventDefault();
  }

  destroy() {
    this.screen?.destroy?.();
    this.screen = null;
    for (const stop of this.stops) stop();
    this.root.remove();
  }
}

export function lookOf(state: Pick<AppearanceState, 'appearance'>): Look {
  return state.appearance === 'dark' ? 'neon' : 'chalk';
}
