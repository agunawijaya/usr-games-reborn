import { act, type GameState } from '../engine';
import { deepestFloor } from '../engine/score';
import { DAY, NIGHT, type Look } from '../render/looks';
import { setQuality, type QualityLevel } from '../render/quality';
import { createStage, type Stage } from '../render/stage';
import { breathe, setWorkAside } from '../render/workshop';
import { showLoading, type LoadingScreen } from '../ui/loading';
import { createMenu, lookOf, type Menu, type MenuChoice } from '../ui/menu';
import '../ui/game.css';
import { buildBackdrop, type Backdrop } from './backdrop';
import {
  DEFAULT_SETTINGS as KIT_DEFAULTS,
  type GameContext,
  type ResultReceipt,
  type ShareInput,
} from '@usr-games/kit';
import { createSoundscape } from '../audio/soundscape';
import { lookIdOf } from '../render/hero/look';
import { openJournal, type JournalScreen } from '../ui/journal';
import { openSettings, type SettingsPanel } from '../ui/settings';
import {
  createSettingsStore,
  packageTitle,
  resolveQuality,
  runStats,
  xpEvents,
  type DeepwickSettings,
  type SettingsStore,
} from '../meta';
import { createChronicle, type Chronicle } from './chronicle';
import { createCoach, tutorialState, type Coach } from './tutorial';
import { stageBeside } from './workbench-staging';
import { dailyShareInput } from './daily-share';
import { startRun, type Run, type RunResult } from './run';

/**
 * Deepwick inside the Hall: the game menu over the live cellar, then a run, then its results,
 * and round again. The Hall's dark appearance is Night and its light one is Day; its pause
 * freezes the run. The stage is made once per mount and rebuilt only when picture quality
 * changes, because quality decides the renderer's size and the fur's shells.
 */
export interface DevOptions {
  seed?: string;
  role?: MenuChoice['role'];
  quality?: QualityLevel;
  /** Skip the menu and go straight down. */
  play?: boolean;
  /** Start with three hit points, to reach the tombstone quickly. */
  frail?: boolean;
  /** End the slice below this floor instead of floor 3, to reach the end card quickly. */
  lastFloor?: number;
  /** Start on this floor, walked down the real stairs through the engine (biome reviews). */
  startDepth?: number;
  /** Workbench only: walk down to the first floor holding this and stand beside it. */
  goto?: 'shop' | 'vault' | 'amulet' | 'ghost' | 'eyes';
  /** Workbench only: let a dev-started run write the Journal and saves like a real one. */
  keep?: boolean;
}

const SAVE_KEY = 'menu';
const GOING_DOWN = 'Lighting the lantern…';

/** The game's own sliders were set against the kit's default volume; the Hall's scales them. */
const KIT_BASELINE_VOLUME = KIT_DEFAULTS.volume;

/** Seconds per auto-walk step for each Walking speed. */
const STEP_PACE = { slow: 0.24, normal: 0.16, fast: 0.1 } as const;

export class DeepwickApp {
  private stage: Stage;
  private menu: Menu | null = null;
  private backdrop: Backdrop | null = null;
  private run: Run | null = null;
  private choice: MenuChoice;
  private readonly unsubscribe: (() => void)[] = [];
  private readonly saved;
  private startedAt = 0;
  private readonly sound = createSoundscape();
  private readonly chronicle: Chronicle;
  private runHooks: ReturnType<Chronicle['hooksFor']> | null = null;
  private journalScreen: JournalScreen | null = null;
  private settingsPanel: SettingsPanel | null = null;
  private coach: Coach | null = null;
  private readonly settingsStore: SettingsStore;
  private settings: DeepwickSettings;
  private pendingQuality: QualityLevel | null = null;
  /** The scene being made, if one is; nothing is drawn or played until it is ready. */
  private loading: { screen: LoadingScreen; stop: AbortController } | null = null;
  private hallPaused = false;

  constructor(
    private readonly host: HTMLElement,
    private readonly context: GameContext,
    private readonly dev: DevOptions,
  ) {
    host.classList.add('dw-host');
    this.saved = context.save<MenuChoice>({
      key: SAVE_KEY,
      version: 1,
      defaults: () => ({
        role: 'caver',
        looks: {},
        pet: 'dog',
        petName: 'Kopi',
        quality: 'high',
        mode: 'expedition',
        relaxed: false,
      }),
    });
    // Choices saved before the new-run screen had modes and looks lack those fields.
    const saved: Partial<MenuChoice> = this.saved.load();
    this.choice = {
      role: 'caver',
      pet: 'dog',
      petName: 'Kopi',
      quality: 'high',
      looks: {},
      mode: 'expedition',
      relaxed: false,
      ...saved,
      ...(dev.role ? { role: dev.role } : {}),
      ...(dev.quality ? { quality: dev.quality } : {}),
    };
    this.settingsStore = createSettingsStore(context.save.bind(context));
    this.settings = this.settingsStore.load();
    if (!dev.quality) this.choice.quality = resolveQuality(this.settings, 'high');
    setQuality(this.choice.quality);
    this.chronicle = createChronicle(context.save.bind(context));
    this.applySettings();
    context.pauseMenuItems([
      { id: 'settings', label: 'Game settings', run: () => this.showSettings() },
    ]);
    this.stage = this.makeStage();
    this.unsubscribe.push(
      context.onAppearanceChange(() => this.applyLook()),
      context.onSettingsChange(() => this.applySettings()),
      context.onPause(() => {
        this.hallPaused = true;
        this.runHooks?.flush();
        this.sound.suspend();
        this.run?.setPaused(true);
        this.stage.stop();
      }),
      context.onResume(() => {
        this.hallPaused = false;
        this.sound.resume();
        this.goOn();
      }),
    );
    if (dev.play) this.play();
    else this.showMenu();
  }

  playAgain(): void {
    this.play();
  }

  destroy(): void {
    this.runHooks?.flush();
    this.unsubscribe.forEach((off) => off());
    this.clear();
    this.sound.dispose();
    this.stage.dispose();
    this.host.classList.remove('dw-host');
  }

  private look(): Look {
    const chosen = this.settings.appearance;
    if (chosen === 'dark') return NIGHT;
    if (chosen === 'light') return DAY;
    return this.context.appearance().appearance === 'dark' ? NIGHT : DAY;
  }

  private reducedMotion(): boolean {
    const chosen = this.settings.reducedMotion;
    return chosen === 'hall' ? this.context.appearance().reducedMotion : chosen === 'on';
  }

  /** Everything the settings decide that is not the picture quality. */
  private applySettings(): void {
    const s = this.settings;
    // The Hall's volume and mute lead; the game's own sliders stay relative levels under them.
    const hall = this.context.settings();
    this.sound.setSettings({
      master: Math.min(1, s.soundMaster * (hall.volume / KIT_BASELINE_VOLUME)),
      effects: s.soundEffects,
      ambience: s.soundAmbience,
      muted: hall.muted,
    });
    this.host.classList.toggle('dw-no-keys', !s.keyboardLetters);
    this.run?.setPace(STEP_PACE[s.autoWalkSpeed]);
    this.run?.setGentle(s.scareIntensity === 'gentle');
  }

  private showSettings(): void {
    if (this.settingsPanel) return;
    const inRun = Boolean(this.run);
    this.run?.setPaused(true);
    this.menu?.element.setAttribute('hidden', '');
    this.settingsPanel = openSettings(
      this.host,
      this.settings,
      this.look().name,
      inRun ? 'Back to the game' : 'Game menu',
      (change) => {
        this.settings = this.settingsStore.update(change);
        if (change.pet) this.choice = { ...this.choice, pet: change.pet };
        if (change.relaxed !== undefined) this.choice = { ...this.choice, relaxed: change.relaxed };
        if (change.appearance || change.reducedMotion) this.applyLook();
        this.applySettings();
        if (change.quality) {
          // Quality rebuilds the renderer, so it waits until the panel closes.
          this.pendingQuality = resolveQuality(this.settings, 'high');
        }
        return this.settings;
      },
      () => {
        this.settingsPanel?.remove();
        this.settingsPanel = null;
        this.goOn();
        this.menu?.element.removeAttribute('hidden');
        // A new quality rebuilds the renderer: at once on the title, at the next title in a run.
        if (!this.run && this.applyPendingQuality()) {
          this.showMenu();
          return;
        }
        this.menu?.element.querySelector<HTMLButtonElement>('[data-go="settings"]')?.focus();
      },
    );
  }

  private makeStage(): Stage {
    const stage = createStage(this.host, { reducedMotion: this.reducedMotion() });
    stage.setLook(this.look());
    // The workbench's performance and scene checks listen for this; the Hall ignores it.
    this.host.dispatchEvent(new CustomEvent('deepwick:stage', { detail: stage }));
    return stage;
  }

  /** Sets the world moving, unless the Hall has paused it or it is still being made. */
  private goOn(): void {
    if (this.loading || this.hallPaused) return;
    this.stage.start();
    if (!this.settingsPanel) this.run?.setPaused(false);
  }

  /**
   * Makes a scene behind the loading screen, then hands over to `ready`. The slow parts are done
   * in slices, so the page never freezes, and `clear` (leaving, or asking for another scene)
   * stops the work.
   */
  private async makeScene(message: string, build: () => void, ready: () => void): Promise<void> {
    this.stage.stop();
    const loading = {
      screen: showLoading(this.host, this.look().name, message),
      stop: new AbortController(),
    };
    this.loading = loading;
    const { signal } = loading.stop;
    await painted();
    if (signal.aborted) return;
    try {
      setWorkAside(build);
      this.run?.setPaused(true);
      const done = await this.stage.prepare({
        signal,
        onProgress: (share) => loading.screen.setProgress(share),
      });
      if (!done || signal.aborted) return;
      // The very first frame is slow, so it is drawn while the loading screen still covers it.
      this.stage.renderOnce();
    } catch (error) {
      loading.screen.say('The cellar could not be made. Try again from the Hall.');
      throw error;
    }
    this.loading = null;
    loading.screen.remove();
    ready();
    this.goOn();
  }

  private applyLook(): void {
    const look = this.look();
    this.stage.reducedMotion = this.reducedMotion();
    this.stage.setLook(look);
    this.backdrop?.setLook(look);
    this.run?.setLook(look);
    this.menu?.setAppearance(look.name);
    this.journalScreen?.setAppearance(look.name);
    this.settingsPanel?.setAppearance(look.name);
    this.coach?.setAppearance(look.name);
    this.loading?.screen.setAppearance(look.name);
  }

  private clear(): void {
    this.loading?.stop.abort();
    this.loading?.screen.remove();
    this.loading = null;
    this.runHooks?.flush();
    this.runHooks = null;
    this.journalScreen?.remove();
    this.journalScreen = null;
    this.settingsPanel?.remove();
    this.settingsPanel = null;
    this.coach?.remove();
    this.coach = null;
    this.menu?.remove();
    this.menu = null;
    this.backdrop?.dispose();
    this.backdrop = null;
    this.run?.dispose();
    this.run = null;
  }

  private setQualityLevel(level: QualityLevel): void {
    if (level === this.choice.quality) return;
    this.choice.quality = level;
    setQuality(level);
    this.clear();
    this.stage.dispose();
    this.stage = this.makeStage();
  }

  private applyPendingQuality(): boolean {
    const level = this.pendingQuality;
    this.pendingQuality = null;
    if (!level || level === this.choice.quality) return false;
    this.setQualityLevel(level);
    this.saved.save(this.choice);
    return true;
  }

  private showMenu(): void {
    this.clear();
    this.applyPendingQuality();
    this.context.setScreen('title');
    const { pet } = this.choice;
    void this.makeScene(
      'Finding the cellar steps…',
      () => {
        this.backdrop = buildBackdrop(this.stage, this.look(), undefined, {
          hero: lookOf(this.choice),
          pet,
        });
      },
      () => this.openMenu(),
    );
  }

  private openMenu(): void {
    this.menu = createMenu(this.host, this.choice, this.look().name, this.canContinue(), {
      start: (choice) => {
        this.choice = choice;
        this.saved.save(choice);
        void this.goDown();
      },
      continueRun: () => this.play(true),
      journal: () => this.showJournal(),
      settings: () => this.showSettings(),
      hall: () => this.context.navigate('hall'),
      screen: (name) => this.backdrop?.frameFor(name),
      preview: (choice, heroLook) => {
        if (choice.quality !== this.choice.quality) {
          this.setQualityLevel(choice.quality);
          this.choice = choice;
          this.saved.save(choice);
          this.showMenu();
          return;
        }
        this.backdrop?.setHero(heroLook);
        if (choice.pet !== this.choice.pet) this.backdrop?.setPet(choice.pet);
        this.choice = choice;
        this.saved.save(choice);
      },
    });
  }

  /** A new run clears the one saved in its mode, so with a run to continue the Hall asks first. */
  private async goDown(): Promise<void> {
    if (this.canContinue()) {
      const fresh = await this.context.confirm({
        title: 'Go down again?',
        body: 'The run you left in this mode is cleared, and a fresh one begins.',
        confirm: 'Go down',
        cancel: 'Keep my run',
      });
      if (!fresh || !this.menu) return;
    }
    if (!this.settings.tutorialSeen && !this.dev.play) this.offerTutorial();
    else this.play();
  }

  /** Before a first run: a ninety-second walk-through, or straight down. Asked once. */
  private offerTutorial(): void {
    this.settings = this.settingsStore.update({ tutorialSeen: true });
    const offer = document.createElement('div');
    offer.className = `dw-offer dw-${this.look().name}`;
    offer.setAttribute('role', 'dialog');
    offer.setAttribute('aria-labelledby', 'dw-offer-title');
    offer.innerHTML = `<section>
      <h2 id="dw-offer-title">First time down?</h2>
      <p>A short walk-through, about a minute and a half: doors, bottles, a rat, the stairs.</p>
      <div class="dw-offer-actions">
        <button type="button" class="dw-primary" data-go="tutorial">Show me</button>
        <button type="button" data-go="run">Skip, go down</button>
      </div></section>`;
    this.host.append(offer);
    offer.querySelector<HTMLButtonElement>('.dw-primary')?.focus();
    offer.addEventListener('click', (event) => {
      const go = (event.target as HTMLElement).closest<HTMLButtonElement>('button')?.dataset.go;
      if (!go) return;
      offer.remove();
      if (go === 'tutorial') this.playTutorial();
      else this.play();
    });
  }

  /** The walk-through: the real game on a small hand-made cellar, with a coach line. */
  private playTutorial(): void {
    this.clear();
    this.context.setScreen('play');
    let coach: Coach | null = null;
    const finish = () => {
      coach?.remove();
      coach = null;
      this.coach = null;
      this.play();
    };
    void this.makeScene(
      GOING_DOWN,
      () => {
        this.run = startRun({
          stage: this.stage,
          host: this.host,
          look: this.look(),
          seed: 'deepwick-tutorial',
          role: this.choice.role,
          petName: this.choice.petName,
          petSpecies: this.choice.pet,
          heroLook: lookOf(this.choice),
          stepSeconds: STEP_PACE[this.settings.autoWalkSpeed],
          gentle: this.settings.scareIntensity === 'gentle',
          sound: this.sound,
          lastFloor: 1,
          prepare: (state: GameState) => tutorialState(state),
          hooks: { afterAct: (events, _before, after) => coach?.observe(events, after) },
          onLastStairs: finish,
          onEnd: () => undefined,
          onNavigate: (target) => {
            if (target === 'again') this.playTutorial();
            else if (target === 'menu') this.showMenu();
            else this.context.navigate('hall');
          },
        });
      },
      () => {
        coach = createCoach(this.host, this.look().name, finish);
        this.coach = coach;
        this.announceRun();
      },
    );
  }

  /** A saved run in the mode last chosen; a Daily only on its own day. */
  private canContinue(): boolean {
    if (this.dev.play) return false;
    const mode = this.choice.mode;
    if (!this.chronicle.canContinue(mode)) return false;
    return mode !== 'daily' || this.chronicle.resumable(mode)?.seed === this.context.daily.seed();
  }

  private showJournal(): void {
    this.menu?.element.setAttribute('hidden', '');
    this.journalScreen = openJournal(
      this.host,
      this.chronicle.journal(),
      this.look().name,
      this.stage.reducedMotion,
      () => {
        this.journalScreen?.remove();
        this.journalScreen = null;
        this.menu?.element.removeAttribute('hidden');
        this.menu?.element.querySelector<HTMLButtonElement>('[data-go="journal"]')?.focus();
      },
    );
  }

  /** Workbench only: a frail hero, or one already walked down to a deeper floor. */
  private prepare(start: GameState): GameState {
    // Strong enough not to tumble down every flight under a full pack on the way.
    let state =
      this.dev.startDepth || this.dev.goto
        ? { ...start, hero: { ...start.hero, strength: 18, strengthMax: 18 } }
        : start;
    const arrived = (s: GameState) => {
      const floor = s.floors[s.depth]!;
      if (this.dev.goto === 'shop' || this.dev.goto === 'vault')
        return floor.rooms.some((r) => r.kind === this.dev.goto);
      if (this.dev.goto === 'amulet') return floor.layout === 'sanctum';
      return s.depth >= (this.dev.startDepth ?? 1);
    };
    while (!arrived(state) && state.status === 'playing') {
      const floor = state.floors[state.depth]!;
      if (!floor.down) break;
      state = act(
        { ...state, hero: { ...state.hero, x: floor.down.x, y: floor.down.y } },
        { type: 'descend' },
      ).state;
    }
    if (this.dev.goto) state = stageBeside(state, this.dev.goto);
    if (this.dev.frail) state = { ...state, hero: { ...state.hero, hp: 3, hpMax: 3 } };
    return state;
  }

  /** Hands the finished run to the Hall; a Daily also counts toward the Daily cron job. */
  private reportRun(result: RunResult): ResultReceipt {
    // The results card that follows is a page: leaving it asks nothing, and Escape steps back.
    this.context.setScreen('page');
    const daily = this.choice.mode === 'daily';
    return this.context.reportResult({
      outcome: result.outcome,
      score: result.score,
      stats: { ...runStats(result.state), ...(daily ? { dailyRuns: 1 } : {}) },
      xpEvents: xpEvents(result.state),
      daily,
      durationSeconds: Math.round((performance.now() - this.startedAt) / 1000),
      presentation: 'game',
    });
  }

  private dailyShare(result: RunResult): ShareInput {
    const { state } = result;
    // A run resumed after the Amulet was lifted has lost the floor; the deepest floor holds it.
    const amuletFloor =
      result.amuletFloor ?? (result.outcome === 'win' ? deepestFloor(state) : undefined);
    return dailyShareInput({
      dateKey: this.context.daily.dateKey(),
      floors: state.floorCount,
      deepest: deepestFloor(state),
      died: state.status === 'dead',
      ...(amuletFloor ? { amuletFloor } : {}),
      escaped: state.status === 'escaped',
      score: result.score,
      colourBlind: this.settings.colourBlindTints,
    });
  }

  private play(resume = false): void {
    const saved = resume ? this.chronicle.resumable(this.choice.mode) : null;
    // A new run replaces whatever was saved in its mode; permadeath means one run per mode.
    if (!saved && !this.dev.play) this.chronicle.abandon(this.choice.mode);
    this.clear();
    this.runHooks =
      this.dev.play && !this.dev.keep
        ? null
        : this.chronicle.hooksFor({
            lookId: lookIdOf(lookOf(this.choice)),
            petName: this.choice.petName,
            onBadge: (id) => this.context.installPackage(id),
          });
    this.context.setScreen('play');
    this.startedAt = performance.now();
    const seed =
      this.dev.seed ??
      (this.choice.mode === 'daily'
        ? this.context.daily.seed()
        : `deepwick-${Date.now().toString(36)}`);
    void this.makeScene(
      GOING_DOWN,
      () => {
        this.run = startRun({
          stage: this.stage,
          host: this.host,
          look: this.look(),
          seed,
          role: this.choice.role,
          petName: this.choice.petName,
          petSpecies: this.choice.pet,
          heroLook: lookOf(this.choice),
          stepSeconds: STEP_PACE[this.settings.autoWalkSpeed],
          gentle: this.settings.scareIntensity === 'gentle',
          ...(saved ? { resume: saved } : {}),
          ghostLooks: (name: string) => this.chronicle.ghostLook(name),
          ...(this.runHooks ? { hooks: this.runHooks } : {}),
          mode: this.choice.mode,
          relaxed: this.choice.mode !== 'daily' && this.choice.relaxed,
          sound: this.sound,
          ...(this.dev.lastFloor ? { lastFloor: this.dev.lastFloor } : {}),
          ...(this.dev.frail || this.dev.startDepth || this.dev.goto
            ? { prepare: (state: GameState) => this.prepare(state) }
            : {}),
          packageTitle,
          ...(this.choice.mode === 'daily'
            ? {
                share: {
                  inputFor: (result) => this.dailyShare(result),
                  send: (input) => this.context.share(input),
                },
              }
            : {}),
          onEnd: (result) => this.reportRun(result),
          onNavigate: (target) => {
            if (target === 'again') this.play();
            else if (target === 'menu') this.showMenu();
            else this.context.navigate('hall');
          },
        });
      },
      () => this.announceRun(),
    );
  }

  /** The workbench's autopilot and tests listen for this; the Hall ignores it. */
  private announceRun(): void {
    this.host.dispatchEvent(new CustomEvent('deepwick:run', { detail: this.run }));
  }
}

/** Lets the loading screen reach the display; a hidden tab draws no frames, so do not insist. */
function painted(): Promise<void> {
  return new Promise((resolve) => {
    const go = () => void breathe().then(resolve);
    requestAnimationFrame(go);
    setTimeout(go, 100);
  });
}
