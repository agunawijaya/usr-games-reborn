import { DEFAULT_SETTINGS as KIT_DEFAULTS, type GameContext, type SaveSlot } from '@usr-games/kit';
import { applySettings } from '../book/apply-settings';
import { GameBook, type Journey, type Mode } from '../book/game';
import { Soundtrack, soundState } from '../book/soundtrack';
import { SoundBook } from '../audio/soundbook';
import type { Adventure, GameEvent } from '../engine/index.ts';
import type { RandomSource } from '../engine';
import { HINT_LADDERS } from '../rooms/hints';
import { RECIPES } from '../rooms/recipes';
import { NO_WEBGL, showNotice, webglAvailable } from '../stage/support';
import {
  BagDrawer,
  DeathPage,
  DEFAULT_SETTINGS,
  HintPanel,
  MapPage,
  Onboarding,
  SettingsPanel,
  SlotsSheet,
  TitleScreen,
  type SettingsValues,
} from '../ui/screens';
import { showResultsCard } from '../ui/screens/results-card';
import { reportJourney } from './report';
import {
  asJourney,
  asSlots,
  clearSlot,
  JOURNEY_SAVE,
  renameSlot,
  saveIntoSlot,
  SLOTS_SAVE,
  type SlotsSave,
  type StoredJourney,
} from './saves';
import { cameBackSoon, WELCOME_BACK_LINE, WizardWord } from './welcome-back';
import { FRESH_PROGRESS, Progress, type ProgressSave } from './progress';

/**
 * Workbench and test overrides; the Hall passes none of them. Each one is a query option of
 * `dev/play.html`.
 */
export interface DevOptions {
  /** Starts a journey in this mode at once, skipping the title screen (`?mode=`). */
  mode?: Mode;
  /** Starts a new journey at once, in Storybook unless `mode` says otherwise (`?fresh`). */
  fresh?: boolean;
  seed?: string;
  /** Lines played right after the book opens, each one skipped to its end (`?script=a|b`). */
  script?: readonly string[];
  /** Shows the first-journey tour even where it would not appear (`?tour`). */
  tour?: boolean;
  /** Forces reduced motion (`?motion=reduce`). */
  reducedMotion?: boolean;
  /** Sets `window.__game` and `window.__ready` for the Playwright specs. */
  hooks?: boolean;
  /** The engine's dice, replayed from a logged game (`?replay=full`). */
  random?: RandomSource;
}

/** The sound settings were tuned against the kit's default volume; the kit's own scales them. */
const KIT_BASELINE_VOLUME = KIT_DEFAULTS.volume;
/** A beat for the last page's text to be read before the results leaf is laid over it. */
const RESULTS_DELAY_MS = 1200;
const RESULTS_DELAY_REDUCED_MS = 300;

/** What one open book owns, so leaving it releases all of it. */
interface OpenJourney {
  book: GameBook;
  mode: Mode;
  progress: Progress;
  parts: HTMLElement[];
  cleanups: (() => void)[];
  results: { destroy(): void } | null;
  resultsTimer: number | null;
  reported: boolean;
  /** The journey as the last autosave wrote it, which is what "Save here" keeps. */
  lastSaved: Journey | null;
}

/** Underfold inside the Hall (or the workbench's stand-in for it): title, journeys, results. */
export class UnderfoldApp {
  /** Resolves once the first screen is up; the module's `mount` waits for it. */
  readonly ready: Promise<void>;

  private readonly root: HTMLElement;
  private readonly journeySlot: SaveSlot<StoredJourney | null>;
  private readonly slotsSlot: SaveSlot<SlotsSave>;
  private readonly labelsSlot: SaveSlot<Record<number, string>>;
  private readonly settingsSlot: SaveSlot<SettingsValues>;
  private readonly progressSlot: SaveSlot<ProgressSave>;
  private readonly sounds = new SoundBook({ seed: 1977 });
  private readonly soundtrack = new Soundtrack(this.sounds);
  private readonly stopListening: (() => void)[] = [];
  private settings: SettingsValues;
  private title: TitleScreen | null = null;
  private open: OpenJourney | null = null;
  private paused = false;
  /** A recording took the clock; resuming from a pause must not give it back. */
  private clockHeldByHook = false;
  private destroyed = false;
  private shortcuts: { map(): void; openMap(): void; bag(): void; hint?(): void } | null = null;

  constructor(
    private readonly host: HTMLElement,
    private readonly context: GameContext,
    private readonly dev: DevOptions = {},
  ) {
    this.root = document.createElement('div');
    this.root.className = 'uf-root';
    host.append(this.root);

    this.journeySlot = context.save<StoredJourney | null>(JOURNEY_SAVE);
    this.slotsSlot = context.save<SlotsSave>(SLOTS_SAVE);
    this.labelsSlot = context.save<Record<number, string>>({
      key: 'map-labels',
      version: 1,
      defaults: () => ({}),
    });
    this.settingsSlot = context.save<SettingsValues>({
      key: 'settings',
      version: 1,
      defaults: () => DEFAULT_SETTINGS,
    });
    this.progressSlot = context.save<ProgressSave>({
      key: 'progress',
      version: 1,
      defaults: () => FRESH_PROGRESS,
    });
    this.settings = this.loadSettings();

    // Sound starts with the reader's first key or click, as browsers require.
    const unlock = () => this.sounds.unlock();
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    this.stopListening.push(
      () => window.removeEventListener('pointerdown', unlock),
      () => window.removeEventListener('keydown', unlock),
      context.onAppearanceChange(() => this.apply()),
      context.onSettingsChange(() => this.apply()),
      context.onPause(() => this.setPaused(true)),
      context.onResume(() => this.setPaused(false)),
    );
    window.addEventListener('keydown', this.onShortcut);
    this.stopListening.push(() => window.removeEventListener('keydown', this.onShortcut));

    this.ready = this.begin();
  }

  /** A new journey in the mode of the one just finished (the results card's "Play again"). */
  playAgain(): void {
    if (this.destroyed) return;
    this.startJourney(this.open?.mode ?? this.settings.mode, null, false);
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.closeJourney();
    this.title?.element.remove();
    for (const stop of this.stopListening.splice(0)) stop();
    this.sounds.dispose();
    this.context.pauseMenuItems([]);
    this.context.setOnTitleScreen(false);
    this.root.remove();
    delete (window as { __game?: unknown }).__game;
    delete (window as { __ready?: boolean }).__ready;
  }

  // --- Screens -----------------------------------------------------------------------------------

  private async begin(): Promise<void> {
    if (!webglAvailable()) {
      showNotice(this.root, NO_WEBGL);
      this.context.setScreen('title');
      this.markReady();
      return;
    }
    this.apply();
    await document.fonts.ready;
    if (this.destroyed) return;
    const asked = this.dev.mode;
    if (asked || this.dev.fresh) {
      const saved = this.dev.fresh ? null : this.savedJourney();
      this.startJourney(asked ?? 'storybook', saved, this.dev.tour ?? false);
    } else {
      this.showTitle();
    }
    this.markReady();
  }

  private showTitle(): void {
    this.closeJourney();
    this.root.replaceChildren();
    const saved = this.savedJourney();
    const reducedMotion = this.reducedMotion();
    const title = new TitleScreen({
      hasJourney: saved !== null,
      onContinue: () => saved && this.startJourney(saved.mode, saved, false),
      onNewJourney: (mode) => void this.startNewJourney(mode),
      onSlots: () => titleSlots.open(),
      onSettings: () => titleSettings.open(),
      onBackToHall: () => this.context.navigate('hall'),
      reducedMotion,
    });
    this.title = title;
    this.root.append(title.element);
    const titleSettings = this.settingsPanel(title.element, () => title.show());
    const titleSlots = this.slotsSheet(title.element, () => title.show());
    title.show();
    this.context.pauseMenuItems([]);
    this.context.setScreen('title');
  }

  /** A new journey replaces the saved one, so with a save in the book the Hall asks first. */
  private async startNewJourney(mode: Mode): Promise<void> {
    if (this.savedJourney() !== null) {
      const replace = await this.context.confirm({
        title: 'Start a new journey?',
        body: 'The journey saved in this book is replaced.',
        confirm: 'New journey',
        cancel: 'Keep my journey',
      });
      if (!replace || this.destroyed) return;
    }
    this.startJourney(mode, null, true);
  }

  private startJourney(mode: Mode, journey: Journey | null, tour: boolean): void {
    this.closeJourney();
    this.title?.element.remove();
    this.title = null;
    this.context.setScreen('play');
    this.root.replaceChildren();
    const reducedMotion = this.reducedMotion();

    const stageHost = document.createElement('main');
    stageHost.className = 'stage';
    stageHost.setAttribute('aria-label', 'The pop-up book');
    const pageHost = document.createElement('div');
    pageHost.className = 'page-host';
    this.root.append(stageHost, pageHost);

    const progress = new Progress(
      this.progressSlot,
      (id) => this.context.installPackage(id),
      journey !== null,
    );
    const parts: HTMLElement[] = [];
    const cleanups: (() => void)[] = [];
    const labels = this.labelsSlot;

    const death = new DeathPage({
      reducedMotion,
      picture: () => stageHost.getBoundingClientRect(),
    });
    const hints = new HintPanel({
      ladders: HINT_LADDERS,
      onHintShown: () => book.noteHintUsed(),
      reducedMotion,
    });
    const map = new MapPage({
      recipes: RECIPES,
      onLabel: (location, label) => labels.update((all) => ({ ...all, [location]: label })),
      onClose: () => book.text.focusCommand(),
      reducedMotion,
    });
    const drawer = new BagDrawer({
      onDrop: (name) => book.command(`drop ${name}`),
      onClose: () => book.text.focusCommand(),
      reducedMotion,
    });
    const followSound = () => {
      const view = book.view();
      const here = book.thingsHere();
      const lamp = [...view.carried, ...here].find((thing) => thing.object === 2);
      this.soundtrack.follow(
        soundState({
          lampTurnsLeft: view.lampTurnsLeft,
          carried: view.carried,
          here,
          lampLit: lamp?.state === 1,
        }),
      );
    };
    const wizard = new WizardWord();
    const book: GameBook = new GameBook(stageHost, pageHost, {
      appearance: this.context.appearance().appearance,
      reducedMotion,
      mode,
      seed: this.dev.seed ?? 'underfold',
      journey: journey ?? undefined,
      ...(this.dev.random ? { random: this.dev.random } : {}),
      onSave: (saved) => {
        if (this.open) this.open.lastSaved = saved;
        this.journeySlot.save({ ...saved, savedAt: Date.now() });
      },
      interceptCommand: (line) => wizard.answer(line),
      onHintAvailable: (hint) => hints.offer(hint),
      onDeath: (text, answer) =>
        death.show(text, (yes) => {
          death.hide();
          answer(yes);
        }),
      onMoved: (location) => {
        hints.setRoom(location);
        this.soundtrack.arrive(location, true);
      },
      onEvent: (event) => {
        this.soundtrack.event(event);
        followSound();
      },
      onCue: (cue) => this.soundtrack.moment(cue),
      onTurnStart: (engine) => progress.turnStarted(engine),
      onTurn: (engine, events) => this.open && this.afterTurn(this.open, engine, events),
    });
    this.open = {
      book,
      mode,
      progress,
      parts,
      cleanups,
      results: null,
      resultsTimer: null,
      reported: false,
      lastSaved: null,
    };

    const settingsSheet = this.settingsPanel(stageHost, () => book.text.focusCommand());
    pageHost.querySelector('.book-strip')?.append(this.settingsButton(() => settingsSheet.open()));
    stageHost.append(drawer.element, map.element);
    // The death page is a leaf of the whole book: it turns over the spine from the words page.
    this.root.append(death.element);
    parts.push(death.element);
    if (mode === 'storybook') pageHost.querySelector('.book-strip')?.append(hints.element);
    const slotsSheet =
      mode === 'storybook' ? this.slotsSheet(stageHost, () => book.text.focusCommand()) : null;

    const showMap = () => {
      map.render({
        visited: book.visited(),
        current: book.view().location,
        labels: labels.load(),
      });
    };
    const showBag = () => drawer.render(book.carriedNames().map((name) => ({ name })));
    cleanups.push(
      this.listen(book.bag.element, 'click', () => {
        showBag();
        drawer.toggle();
      }),
    );
    this.shortcuts = {
      map: () => {
        showMap();
        map.toggle();
      },
      openMap: () => {
        showMap();
        map.open();
      },
      bag: () => {
        showBag();
        drawer.toggle();
      },
      // The lamp-shaped hint button exists in Storybook only; Classic keeps the original's hints.
      ...(mode === 'storybook'
        ? { hint: () => hints.element.querySelector<HTMLElement>('.hint-lamp')?.click() }
        : {}),
    };
    this.context.pauseMenuItems([
      { id: 'map', label: 'Map', shortcut: 'M', run: () => this.shortcuts?.map() },
      { id: 'bag', label: 'Bag', shortcut: 'B', run: () => this.shortcuts?.bag() },
      ...(slotsSheet ? [{ id: 'slots', label: 'Slots', run: () => slotsSheet.open() }] : []),
      ...(mode === 'storybook'
        ? [{ id: 'hint', label: 'Hint', shortcut: 'H', run: () => this.shortcuts?.hint?.() }]
        : []),
    ]);

    book.open();
    this.apply();
    this.soundtrack.arrive(book.view().location || 1, false);
    followSound();
    book.text.focusCommand();
    if (journey && cameBackSoon((journey as StoredJourney).savedAt, Date.now())) {
      // Said once, as an aside in the story; the next typed line may be the wizard's word.
      book.text.say(WELCOME_BACK_LINE, 'event');
      wizard.arm();
    }
    if (tour && mode === 'storybook') {
      const onboarding = new Onboarding({
        targets: {
          command: pageHost.querySelector('.entry')!,
          chips: pageHost.querySelector('.chips')!,
          stage: stageHost,
          bag: book.bag.element,
        },
        onDone: () => book.text.focusCommand(),
        reducedMotion,
      });
      this.root.append(onboarding.element);
      parts.push(onboarding.element);
      onboarding.start();
    }
    if (this.dev.hooks) this.installHooks(book);
    for (const line of this.dev.script ?? []) {
      book.command(line);
      book.skip();
    }
    if (this.paused) book.stage.clock.hold();
  }

  /** Releases the open book: its frame loop, its renderer, its pages and its listeners. */
  private closeJourney(): void {
    const open = this.open;
    if (!open) return;
    this.open = null;
    this.shortcuts = null;
    if (open.resultsTimer !== null) window.clearTimeout(open.resultsTimer);
    open.results?.destroy();
    for (const cleanup of open.cleanups) cleanup();
    for (const part of open.parts) part.remove();
    open.book.destroy();
    this.root.replaceChildren();
    // The cave's bed has no off switch of its own; the title screen is silent by muting.
    this.apply();
  }

  // --- Turns, packages and the end ---------------------------------------------------------------

  private afterTurn(open: OpenJourney, engine: Adventure, events: readonly GameEvent[]): void {
    open.progress.turnEnded(engine, events);
    if (!open.reported && events.some((event) => event.type === 'game-over')) {
      open.reported = true;
      this.finish(open, engine, events);
    }
  }

  /** The journey is over: report it to the Hall once, forget the save, and show the last page. */
  private finish(open: OpenJourney, engine: Adventure, events: readonly GameEvent[]): void {
    // A finished journey has nothing to continue; the title offers a new one.
    this.journeySlot.save(null);
    const { summary, result } = reportJourney(engine, open.mode, open.progress.earned, events);
    const receipt = this.context.reportResult(result);
    const shown = { ...summary, xp: receipt.xpGained };
    const reducedMotion = this.reducedMotion();
    open.resultsTimer = window.setTimeout(
      () => {
        open.resultsTimer = null;
        // The results card is a page: leaving it asks nothing, and Escape goes to the game menu.
        this.context.setScreen('page');
        open.results = showResultsCard(
          this.root,
          shown,
          {
            playAgain: () => this.playAgain(),
            gameMenu: () => this.context.navigate('game-menu'),
            hall: () => this.context.navigate('hall'),
          },
          { reducedMotion },
        );
      },
      reducedMotion ? RESULTS_DELAY_REDUCED_MS : RESULTS_DELAY_MS,
    );
  }

  // --- Settings, appearance, pause ---------------------------------------------------------------

  /** The sheet of three slots; Save here is offered only inside a running Storybook journey. */
  private slotsSheet(host: HTMLElement, onClose: () => void): SlotsSheet {
    const sheet: SlotsSheet = new SlotsSheet({
      slots: () => asSlots(this.slotsSlot.load()).slots,
      canSave: () => this.open?.mode === 'storybook',
      onSave: (index) => this.saveToSlot(index),
      onLoad: (index) => this.loadSlot(index),
      onRename: (index, name) =>
        this.slotsSlot.save(renameSlot(asSlots(this.slotsSlot.load()), index, name)),
      onClear: (index) => this.slotsSlot.save(clearSlot(asSlots(this.slotsSlot.load()), index)),
      onClose,
      reducedMotion: this.reducedMotion(),
    });
    host.append(sheet.element);
    return sheet;
  }

  private saveToSlot(index: number): boolean {
    const open = this.open;
    const journey = open?.lastSaved;
    if (!open || !journey) return false;
    const room = RECIPES.get(open.book.view().location)?.title ?? 'The cave';
    const view = open.book.view();
    this.slotsSlot.save(
      saveIntoSlot(asSlots(this.slotsSlot.load()), index, {
        name: room,
        savedAt: Date.now(),
        room,
        score: view.score,
        turns: journey.turns,
        journey,
        progress: open.progress.snapshot(),
      }),
    );
    return true;
  }

  /** A slot becomes the journey in play; the autosave follows it from the next turn. */
  private loadSlot(index: number): void {
    const entry = asSlots(this.slotsSlot.load()).slots[index];
    if (!entry) return;
    this.progressSlot.save(entry.progress);
    this.journeySlot.save(entry.journey);
    this.startJourney(entry.journey.mode, entry.journey, false);
  }

  private loadSettings(): SettingsValues {
    const stored = this.settingsSlot.load();
    return { ...DEFAULT_SETTINGS, ...(typeof stored === 'object' && stored ? stored : {}) };
  }

  private savedJourney(): StoredJourney | null {
    return asJourney(this.journeySlot.load());
  }

  private reducedMotion(): boolean {
    return (
      this.settings.reducedMotion ||
      this.context.appearance().reducedMotion ||
      this.dev.reducedMotion === true
    );
  }

  /**
   * Pushes the reader's settings and the Hall's state into the page, the book and the sound. The
   * kit's volume and mute scale and silence the book's own sliders; a pause silences everything.
   */
  private apply(): void {
    if (this.destroyed) return;
    const hall = this.context.settings();
    const scale = hall.volume / KIT_BASELINE_VOLUME;
    const { volumes } = this.settings;
    applySettings(
      {
        ...this.settings,
        reducedMotion: this.reducedMotion(),
        volumes: { ...volumes, master: Math.min(1, volumes.master * scale) },
        muted: this.settings.muted || hall.muted || this.paused || this.open === null,
      },
      {
        book: this.open?.book ?? null,
        sounds: this.sounds,
        hall: this.context.appearance().appearance,
      },
    );
  }

  private setPaused(paused: boolean): void {
    this.paused = paused;
    const book = this.open?.book;
    if (book) {
      if (paused) book.stage.clock.hold();
      else if (!this.clockHeldByHook) book.stage.clock.release();
    }
    this.apply();
  }

  private settingsPanel(host: HTMLElement, onClose: () => void): SettingsPanel {
    const panel = new SettingsPanel({
      values: this.settings,
      onChange: (values) => {
        this.settings = values;
        this.settingsSlot.save(values);
        this.apply();
      },
      onForget: () => void this.forget(),
      onClose,
      reducedMotion: this.reducedMotion(),
    });
    host.append(panel.element);
    return panel;
  }

  /** The Hall asks first and removes the saves; the book then starts over from its title. */
  private async forget(): Promise<void> {
    if (!(await this.context.forgetData()) || this.destroyed) return;
    this.settings = { ...DEFAULT_SETTINGS };
    this.apply();
    this.showTitle();
  }

  private settingsButton(onClick: () => void): HTMLButtonElement {
    const gear = document.createElement('button');
    gear.type = 'button';
    gear.className = 'strip-settings';
    gear.setAttribute('aria-label', 'Settings');
    gear.title = 'Settings';
    gear.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M20.04 10.37 L22.71 10.60 L22.71 13.40 L20.04 13.63 L19.58 15.12 L18.83 16.53 L20.56 18.58 L18.58 20.56 L16.53 18.83 L15.16 19.57 L13.63 20.04 L13.40 22.71 L10.60 22.71 L10.37 20.04 L8.88 19.58 L7.47 18.83 L5.42 20.56 L3.44 18.58 L5.17 16.53 L4.43 15.16 L3.96 13.63 L1.29 13.40 L1.29 10.60 L3.96 10.37 L4.42 8.88 L5.17 7.47 L3.44 5.42 L5.42 3.44 L7.47 5.17 L8.84 4.43 L10.37 3.96 L10.60 1.29 L13.40 1.29 L13.63 3.96 L15.12 4.42 L16.53 5.17 L18.58 3.44 L20.56 5.42 L18.83 7.47 L19.57 8.84 Z M12 8.6 A3.4 3.4 0 1 0 12 15.4 A3.4 3.4 0 1 0 12 8.6 Z"/></svg>`;
    gear.addEventListener('click', onClick);
    return gear;
  }

  // --- Keys and hooks ----------------------------------------------------------------------------

  /**
   * M opens the map, B the bag and (in Storybook) H the hint, unless the reader is typing or a
   * modifier is held.
   */
  private readonly onShortcut = (event: KeyboardEvent): void => {
    if (!this.shortcuts || event.ctrlKey || event.metaKey || event.altKey) return;
    if ((event.target as HTMLElement).closest('input, textarea')) return;
    const key = event.key.toLowerCase();
    const run =
      key === 'm'
        ? this.shortcuts.map
        : key === 'b'
          ? this.shortcuts.bag
          : key === 'h'
            ? this.shortcuts.hint
            : undefined;
    if (!run) return;
    // Closing a sheet hands focus back to the command line; the key must not be typed there.
    event.preventDefault();
    run();
  };

  private listen(target: HTMLElement, type: string, handler: () => void): () => void {
    target.addEventListener(type, handler);
    return () => target.removeEventListener(type, handler);
  }

  private markReady(): void {
    if (this.dev.hooks) Object.assign(window, { __ready: true });
  }

  /** The Playwright specs and the capture scripts drive the book through these. */
  private installHooks(book: GameBook): void {
    Object.assign(window, {
      __game: {
        command: (line: string) => book.command(line),
        skip: () => book.skip(),
        busy: () => book.busy,
        view: () => book.view(),
        lookCloser: (view: string | null) => book.lookCloser(view),
        // Plays a signature moment in the current room with stand-in data, for the captures:
        // riffle, long-riffle, closing, pirate, pirate-rustle, troll-leaves, troll-returns,
        // bridge-collapse, dragon-dies, beanstalk-grows, axe, first-light. False when the room
        // cannot show it.
        moment: (name: string) => book.playMoment(name),
        // Sets the engine up (place, things in hand, fields) and plays one real turn from there.
        arrange: (setup: Parameters<GameBook['arrange']>[0], line: string) =>
          book.arrange(setup, line),
        // Shows a room's page without moving the game, so a moment can be captured where it happens.
        room: (location: number) => book.showRoom(location),
        fps: () => book.stage.fps,
        // What the book holds on the graphics card and how many rooms it keeps built.
        memory: () => ({ ...book.stage.renderer.info.memory, rooms: book.roomsBuilt }),
        // What a click at a point would do ("way west", "examine wall", "thing 2"), or null.
        clickAt: (x: number, y: number) => book.clickAt(x, y),
        openMap: () => this.shortcuts?.openMap(),
        // The recording holds the book's clock and steps it, so every frame is the same on every run.
        hold: () => {
          this.clockHeldByHook = true;
          book.stage.clock.hold();
        },
        release: () => {
          this.clockHeldByHook = false;
          book.stage.clock.release();
        },
        advance: (seconds: number) => {
          book.stage.clock.advance(seconds);
          book.stage.draw();
        },
      },
    });
  }
}
