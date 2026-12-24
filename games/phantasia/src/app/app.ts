import type { GameContext } from '@usr-games/kit';
import { MONSTER_STATS } from '../data/monster-stats';
import { cellOf, pointIn } from '../engine/world';
import type { AdventurerLook } from '../actors/adventurer/look';
import { SHOWCASE_LOOKS } from '../actors/adventurer/showcase';
import { newSaga, rollHero } from '../engine/saga';
import { sceneContents } from '../engine/scenes';
import type { Adventurer, SagaState } from '../engine/types';
import type { Appearance } from '../rings/ring';
import { Stage, type QualityLevel } from '../stage/stage';
import { PlayController, type PlaySettings } from './play/play';
import { Tutorial } from './play/tutorial';
import { NewHeroScreen } from './screens/new-hero';
import { ResultsScreen } from './screens/results';
import { createRng } from '@usr-games/kit';
import { rivalsHere, rivalsNear } from '../engine/rivals';
import { grailPlace } from '../engine/rivals/realm';
import { remember } from '../engine/rivals/memory';
import { HERO } from '../engine/rivals/types';
import type { RingId } from '../engine/types';
import { hermitCell } from '../engine/world';
import { adjustStats, experienceLevel } from '../engine/adventurer';
import { SettingsPanel } from './screens/settings';
import { createRingwardSound, DEFAULT_LEVELS, type CueName, type RingwardSound } from '../audio';
import type { RulerWord } from '../engine/rivals/types';
import { TitleScreen } from './screens/title';
import { HallOfHeroesScreen } from './screens/hall-of-heroes';
import { checkPackages, EMPTY_PACKAGE_MEMORY, type PackageMemory } from './package-watch';
import { questDaysUsed, questShareLine, questTally, questTitle, startQuest } from '../engine/quest';
import type { XpEvent } from '@usr-games/kit';
import type { Happening } from '../engine/types';
import { Session } from './session';

/** Workbench and test overrides; the Hall never sets them. */
export interface DevOptions {
  seed?: string;
  quality?: QualityLevel;
  /** Open straight into play with a new hero of this class, skipping the menus. */
  quickStart?: Adventurer['classId'];
  tutorial?: boolean;
  /** What the quick hero is called if crowned (a new hero picks it; staging names it here). */
  rulerWord?: RulerWord;
  /** Changes to the quick hero's showcase look, so a staged queen or king looks the part. */
  look?: Partial<AdventurerLook>;
  /** Start the quick hero at this point of the plane, or on the Grail's cell (staging). */
  at?: { x: number; y: number } | 'grail' | { hutOf: RingId };
}

interface Screen {
  destroy(): void;
  setAppearance?(appearance: Appearance): void;
}

interface Preferences {
  quality: QualityLevel;
  witsTimer: PlaySettings['witsTimer'];
  tutorialSeen: boolean;
  /** Follow the Hall's look, or hold this game to one. */
  appearance?: 'hall' | Appearance;
  motion?: 'hall' | 'reduced' | 'full';
  gentleStart?: boolean;
  music?: number;
  effects?: number;
  keyLetters?: boolean;
  textSize?: 'standard' | 'large' | 'larger';
  /** What the packages need remembered across sagas. */
  packages?: PackageMemory;
  /** Every creature met, by its index in the monster table, for the Bestiary. */
  bestiary?: number[];
}

/** One stretch of play between entering a saga or quest and leaving it: what the Hall is told. */
interface Run {
  startedAt: number;
  mode: SagaState['mode'];
  /** The day's number when this is the Daily Quest. */
  daily: number | null;
  xp: XpEvent[];
  fightsWonBefore: number;
  levelBefore: number;
  reported: boolean;
}

/** The small milestones the Hall turns into XP; it clamps and caps them (progression rules). */
const XP_FOR: Partial<Record<Happening['kind'], { id: string; xp: number }>> = {
  'level-up': { id: 'level-up', xp: 4 },
  crowned: { id: 'crowned', xp: 15 },
  'joined-circle': { id: 'circle-of-sages', xp: 20 },
  lightbearer: { id: 'lightbearer', xp: 25 },
  'quest-won': { id: 'quest-won', xp: 20 },
};
/** Shorter stretches of play report nothing: opening a saga to look at the map is not a session. */
const MIN_REPORTED_SECONDS = 90;

/** What a preference left unset means: added since the first saves, so read through these. */
const PREFERENCE_DEFAULTS: Required<Omit<Preferences, 'quality' | 'witsTimer' | 'tutorialSeen'>> = {
  appearance: 'hall',
  motion: 'hall',
  gentleStart: true,
  music: DEFAULT_LEVELS.music,
  effects: DEFAULT_LEVELS.effects,
  keyLetters: true,
  textSize: 'standard',
  packages: EMPTY_PACKAGE_MEMORY,
  bestiary: [],
};

/**
 * Ringward in the Hall: the stage, the saga and the screens between them. Title, a new hero, play
 * and the results card share one painting stage; each screen owns its scene while it is shown.
 */
export class RingwardApp {
  readonly stage: Stage;
  readonly session: Session;
  play: PlayController | null = null;
  private screen: Screen | null = null;
  private readonly stageHost = document.createElement('main');
  private readonly preferences;
  private readonly stops: (() => void)[] = [];
  private startedAt = 0;
  private readonly sound: RingwardSound;
  private run: Run | null = null;
  private hallPaused = false;

  constructor(
    private readonly host: HTMLElement,
    private readonly context: GameContext,
    private readonly dev: DevOptions = {},
  ) {
    this.preferences = context.save<Preferences>({
      key: 'preferences',
      version: 1,
      defaults: () => ({ quality: 'balanced', witsTimer: 'normal', tutorialSeen: false }),
    });
    this.stageHost.className = 'stage';
    this.stageHost.setAttribute('aria-label', 'Ringward');
    host.classList.add('rw-root');
    host.append(this.stageHost);
    this.stage = new Stage(this.stageHost);
    this.stage.setQuality(dev.quality ?? this.preferences.load().quality);
    this.session = new Session(context);
    this.session.onActed((state, happenings) => this.afterAct(state, happenings));
    this.sound = createRingwardSound(context.audio, () => {
      const p = this.prefs();
      return { music: p.music, effects: p.effects };
    });
    this.applyAppearance();
    this.applyReading();
    this.stops.push(context.onAppearanceChange(() => this.applyAppearance()));
    this.stops.push(
      context.onPause(() => {
        this.hallPaused = true;
        this.play?.setPaused(true);
        this.sound.pause();
      }),
    );
    this.stops.push(
      context.onResume(() => {
        this.hallPaused = false;
        this.play?.setPaused(false);
        this.sound.resume();
      }),
    );
    // The Hall only pauses a hidden tab in play; the title's music must go quiet there too.
    const onVisibility = () => {
      if (document.hidden) this.sound.pause();
      else if (!this.hallPaused) this.sound.resume();
    };
    document.addEventListener('visibilitychange', onVisibility);
    this.stops.push(() => document.removeEventListener('visibilitychange', onVisibility));
    this.stage.start();
    if (dev.quickStart) this.quickStart(dev.quickStart);
    else this.showTitle();
  }

  /** The saved preferences with every later addition filled in. */
  private prefs(): Required<Preferences> {
    return { ...PREFERENCE_DEFAULTS, ...this.preferences.load() } as Required<Preferences>;
  }

  private get appearance(): Appearance {
    const chosen = this.prefs().appearance;
    if (chosen !== 'hall') return chosen;
    return this.context.appearance().appearance === 'dark' ? 'dark' : 'light';
  }

  private get reducedMotion(): boolean {
    const chosen = this.prefs().motion;
    return chosen === 'hall' ? this.context.appearance().reducedMotion : chosen === 'reduced';
  }

  /** Key letters on buttons and the text size, as attributes the stylesheet reads. */
  private applyReading(): void {
    const p = this.prefs();
    this.host.dataset.keys = p.keyLetters ? 'on' : 'off';
    this.host.dataset.text = p.textSize;
  }

  private applyAppearance(): void {
    const appearance = this.appearance;
    this.host.dataset.look = appearance;
    this.screen?.setAppearance?.(appearance);
    this.play?.setAppearance(appearance);
    this.play?.setReducedMotion(this.reducedMotion);
  }

  private clear(): void {
    // Leaving play by any door (the game menu, the Hall, a new screen) closes the session.
    if (this.play && this.session.state && !this.session.state.ended)
      this.reportRun(this.session.state, 'complete');
    this.screen?.destroy();
    this.screen = null;
    this.play?.destroy();
    this.play = null;
    this.context.pauseMenuItems([]);
  }

  // ——— Screens ———

  showTitle(): void {
    this.clear();
    this.context.setScreen('title');
    this.sound.setScene('heartland', this.appearance);
    const saved = this.session.saved();
    this.screen = new TitleScreen(
      this.host,
      this.stage,
      this.appearance,
      this.quality(),
      this.reducedMotion,
      {
        continueSaga: saved ? () => this.continueSaga() : null,
        newSaga: () => this.showNewHero('saga'),
        continueQuest: this.session.saved('quest') ? () => this.continueQuest() : null,
        dailyQuest: () => this.showNewHero('daily'),
        quest: () => this.showNewHero('quest'),
        hallOfHeroes: () => this.showHallOfHeroes(),
        backToHall: () => this.context.navigate('hall'),
        settings: () => this.openSettings(),
        dailyNumber: this.context.daily.number(),
      },
    );
  }

  /** The new-hero screen for a saga, a quest of the player's own, or the day's quest. */
  private showNewHero(kind: 'saga' | 'quest' | 'daily'): void {
    this.clear();
    this.context.setScreen('page');
    // Everyone who plays the day's quest rolls from the same seed: the same realm, goal and dice.
    const seed = kind === 'daily' ? this.context.daily.seed() : (this.dev.seed ?? freshSeed());
    const kicker =
      kind === 'saga'
        ? 'A new saga'
        : kind === 'daily'
          ? `Daily Quest #${this.context.daily.number()}`
          : 'A quest';
    this.screen = new NewHeroScreen(
      this.host,
      this.stage,
      this.appearance,
      this.quality(),
      seed,
      kind === 'saga' && !this.preferences.load().tutorialSeen,
      {
        begin: (hero, sagaSeed, tutorial, word) =>
          void this.beginAfterAsking(kind, () =>
            kind === 'saga'
              ? this.begin(hero, sagaSeed, tutorial, word)
              : this.beginQuest(hero, sagaSeed, kind === 'daily', word),
          ),
        back: () => this.showTitle(),
      },
      kicker,
    );
  }

  /** Beginning replaces whatever is saved in the same slot, so with one there the Hall asks first. */
  private async beginAfterAsking(
    kind: 'saga' | 'quest' | 'daily',
    begin: () => void,
  ): Promise<void> {
    const saga = kind === 'saga';
    if (this.session.saved(saga ? 'saga' : 'quest')) {
      const shown = this.screen;
      const replace = await this.context.confirm({
        title: saga ? 'Begin a new saga?' : 'Begin a new quest?',
        body: saga ? 'The saga you left here is replaced.' : 'The quest you left here is replaced.',
        confirm: saga ? 'New saga' : 'New quest',
        cancel: saga ? 'Keep my saga' : 'Keep my quest',
      });
      // The player may have left the screen (the Hall, a remount) while the question was open.
      if (!replace || this.screen !== shown) return;
    }
    begin();
  }

  private beginQuest(hero: Adventurer, seed: string, daily: boolean, word: RulerWord): void {
    this.sound.cue('travel');
    this.session.begin(startQuest(seed, hero));
    this.session.act({ kind: 'ruler-word', word });
    this.startPlay(false, daily ? this.context.daily.number() : null);
  }

  private continueQuest(): void {
    if (!this.session.resume('quest')) return this.showTitle();
    const state = this.session.state!;
    const daily = state.seed === this.context.daily.seed() ? this.context.daily.number() : null;
    this.startPlay(false, daily);
  }

  private showHallOfHeroes(): void {
    this.clear();
    this.context.setScreen('page');
    this.screen = new HallOfHeroesScreen(
      this.host,
      this.session.hall().records,
      this.prefs().bestiary,
      {
        back: () => this.showTitle(),
      },
    );
  }

  private begin(hero: Adventurer, seed: string, tutorial: boolean, word: RulerWord): void {
    this.sound.cue('travel');
    // Staged beside the Grail: a few strides south of the cup, on its cell.
    const grail = grailPlace(seed, 0);
    const wanted = this.dev.at;
    const at =
      wanted === 'grail'
        ? { x: grail.x, y: grail.y - 6 }
        : wanted && 'hutOf' in wanted
          ? pointIn(hermitCell(seed, wanted.hutOf), 0.5, 0.2)
          : wanted;
    const placed = at ? { ...hero, x: at.x, y: at.y } : startingPlace(seed, hero);
    this.session.begin(newSaga(seed, placed, 'saga', this.session.hall()));
    this.session.act({ kind: 'ruler-word', word });
    this.startPlay(tutorial);
  }

  private continueSaga(): void {
    if (this.session.resume()) this.startPlay(false);
    else this.showTitle();
  }

  private quickStart(classId: Adventurer['classId']): void {
    const seed = this.dev.seed ?? 'quick';
    const look = { ...SHOWCASE_LOOKS[classId], ...this.dev.look };
    this.begin(
      rollHero(seed, { id: 'hero', name: 'Wren', classId, look }, 0),
      seed,
      this.dev.tutorial ?? false,
      this.dev.rulerWord ?? 'Ruler',
    );
  }

  private startPlay(tutorial: boolean, daily: number | null = null): void {
    this.clear();
    this.syncGentleStart();
    this.context.setScreen('play');
    this.startedAt = performance.now();
    const state = this.session.state!;
    this.run = {
      startedAt: this.startedAt,
      mode: state.mode,
      daily,
      xp: [],
      fightsWonBefore: state.stats.won,
      levelBefore: state.hero.level,
      reported: false,
    };
    const play = new PlayController(
      this.host,
      this.stage,
      this.session,
      { ...this.playSettings(), dailyNumber: daily },
      {
        ended: (state) => this.ended(state),
        cue: (name) => this.sound.cue(name as CueName),
        scene: (ring) => this.sound.setScene(ring, this.appearance),
      },
    );
    this.play = play;
    if (tutorial) {
      play.tutorial = new Tutorial(play.hud.side, () => {
        play.tutorial = null;
        this.preferences.update((p) => ({ ...p, tutorialSeen: true }));
      });
    }
    play.start();
    this.context.pauseMenuItems([
      { id: 'map', label: 'Open the map', shortcut: 'M', run: () => play.toggleMap(true) },
      { id: 'rest', label: 'Rest a while', shortcut: 'R', run: () => play.rest() },
      { id: 'ringward-settings', label: 'Ringward settings', run: () => this.openSettings() },
    ]);
  }

  private ended(state: SagaState): void {
    const quest = state.mode === 'quest' && state.quest ? state.quest : null;
    const won = quest?.outcome === 'won';
    this.reportRun(state, quest ? (won ? 'win' : 'loss') : 'complete');
    const daily = this.run?.daily ?? null;
    this.play?.setPaused(true);
    this.play?.conceal();
    const portrait = this.play?.paintPortrait() ?? null;
    const shareLine = quest && daily !== null ? questShareLine(state, daily) : null;
    this.screen = new ResultsScreen(
      this.host,
      state,
      portrait,
      {
        again: () => this.showNewHero(quest ? 'quest' : 'saga'),
        menu: () => this.showTitle(),
        hall: () => this.context.navigate('hall'),
      },
      quest
        ? {
            goal: questTitle(state),
            won,
            tally: questTally(state),
            days: questDaysUsed(state),
            shareLine,
            share: () => {
              if (shareLine) void this.context.share(shareLine);
            },
          }
        : null,
    );
  }

  /**
   * Tells the Hall about one stretch of play, once: its length, the milestones as XP, and the
   * counters the weekly cron goals read. A Saga is a long tale played in sittings, so each sitting
   * that lasted a while is a completed session; a short look in reports nothing.
   */
  private reportRun(state: SagaState, outcome: 'complete' | 'win' | 'loss'): void {
    const run = this.run;
    if (!run || run.reported) return;
    run.reported = true;
    const seconds = Math.round((performance.now() - run.startedAt) / 1000);
    if (outcome === 'complete' && seconds < MIN_REPORTED_SECONDS) return;
    const dailyWon = run.daily !== null && outcome === 'win';
    this.context.reportResult({
      outcome,
      stats: {
        days: state.clock.day,
        level: state.hero.level,
        levelsGained: Math.max(0, state.hero.level - run.levelBefore),
        fightsWon: Math.max(0, state.stats.won - run.fightsWonBefore),
        witsWon: state.stats.witsWon,
        helped: state.stats.helped,
        questsWon: outcome === 'win' ? 1 : 0,
        dailyQuestsWon: dailyWon ? 1 : 0,
        dailyQuestsAsRuler: dailyWon && state.hero.title === 'ruler' ? 1 : 0,
      },
      xpEvents: run.xp,
      daily: run.daily !== null,
      durationSeconds: seconds,
      presentation: 'game',
    });
  }

  /** After every action: XP milestones, creatures for the Bestiary, packages earned. */
  private afterAct(state: SagaState, happenings: readonly Happening[]): void {
    const prefs = this.prefs();
    const bestiary = new Set(prefs.bestiary);
    for (const happening of happenings) {
      const xp = XP_FOR[happening.kind];
      const mine = !('who' in happening) || happening.who === 'hero';
      if (xp && mine && this.run) this.run.xp.push({ ...xp });
      if (happening.kind === 'fight-started') bestiary.add(happening.foe.monster);
    }
    const check = checkPackages(state, prefs.packages);
    const earned = happenings.some((h) => h.kind === 'quest-won')
      ? [...check.earned, 'quest-complete']
      : check.earned;
    for (const id of earned) this.context.installPackage(id);
    this.preferences.update((p) => ({ ...p, packages: check.memory, bestiary: [...bestiary] }));
  }

  // ——— Settings ———

  private quality(): QualityLevel {
    return this.dev.quality ?? this.preferences.load().quality;
  }

  private playSettings(): PlaySettings {
    const preferences = this.preferences.load();
    return {
      appearance: this.appearance,
      reducedMotion: this.reducedMotion,
      quality: this.quality(),
      witsTimer: preferences.witsTimer,
    };
  }

  private openSettings(): void {
    // Play holds still while the settings are open over it.
    const wasRunning = !!this.play && !this.play.isPaused;
    if (wasRunning) this.play!.setPaused(true);
    const panel = new SettingsPanel(this.host, this.prefs(), {
      change: (change) => {
        const next = this.preferences.update((p) => ({ ...p, ...change }));
        this.stage.setQuality(next.quality);
        if (change.appearance !== undefined || change.motion !== undefined) this.applyAppearance();
        if (change.keyLetters !== undefined || change.textSize !== undefined) this.applyReading();
        if (change.gentleStart !== undefined) this.syncGentleStart();
        if (change.witsTimer) this.play?.setWitsTimer(change.witsTimer);
        if (change.effects !== undefined) this.sound.cue('ui-tap');
      },
      hallSettings: () => this.context.openSettings(),
      close: () => {
        panel.destroy();
        if (wasRunning) this.play?.setPaused(false);
      },
    });
  }

  /** The saga follows the Gentle start setting; an unchanged setting costs no action. */
  private syncGentleStart(): void {
    const state = this.session.state;
    const on = this.prefs().gentleStart;
    if (state && !state.ended && (state.gentleStart ?? true) !== on)
      this.session.act({ kind: 'gentle-start', on });
  }

  /** Hooks for the workbench, the tests and the recording. */
  debug() {
    return {
      snapshot: () => this.play?.snapshot() ?? null,
      walk: (x: number, z: number) => this.play?.walkToward(x, z),
      propose: (x: number, z: number) => this.play?.proposeAt(x, z),
      send: (action: Parameters<PlayController['send']>[0]) => this.play?.send(action),
      card: (
        card: Parameters<PlayController['playCard']>[0],
        spell?: Parameters<PlayController['playCard']>[1],
      ) => this.play?.playCard(card, spell),
      map: (open: boolean) => this.play?.toggleMap(open),
      rest: () => this.play?.rest(),
      compass: (edge: 'north' | 'south' | 'east' | 'west') => this.play?.compassMove(edge),
      state: () => this.session.state,
      /** The painting's clock, held and stepped for frame-exact captures. */
      hold: () => this.stage.clock.hold(),
      release: () => this.stage.clock.release(),
      advance: (seconds: number, steps = 1) => {
        for (let k = 0; k < steps; k++) {
          this.stage.clock.advance(seconds / steps);
          this.stage.draw(seconds / steps);
        }
      },
      /** The nearest cell (within a few scenes) holding a landmark of this kind, for scripted runs. */
      findLandmark: (kind: string) => {
        const state = this.session.state;
        if (!state) return null;
        const { cx, cy } = state.place.cell;
        let best: { cx: number; cy: number; d: number } | null = null;
        for (let dx = -6; dx <= 6; dx++) {
          for (let dy = -6; dy <= 6; dy++) {
            const cell = { cx: cx + dx, cy: cy + dy };
            const visit = (state.visits[`${cell.cx},${cell.cy}`] ?? 0) + 1;
            if (!sceneContents(state.seed, cell, visit).landmarks.some((l) => l.kind === kind))
              continue;
            const d = Math.hypot(dx, dy);
            if (d > 0 && (!best || d < best.d)) best = { ...cell, d };
          }
        }
        return best ? { cx: best.cx, cy: best.cy } : null;
      },
      journey: (cell: { cx: number; cy: number }) => this.play?.journeyTo(cell),
      /** Rivals within a few cells (nearest first), and those standing in this scene. */
      rivalsNear: (radius = 8) =>
        this.session.state ? rivalsNear(this.session.state, radius) : [],
      rivalsHere: () => (this.session.state ? rivalsHere(this.session.state) : []),
      /** Where the rival figures stand in the painted scene, for scripted checks. */
      rivalFigures: () => this.play?.rivalFigures() ?? [],
      meet: (id: string) => this.play?.openMeeting(id),
      rivalPanel: () => this.play?.toggleRivalPanel(),
      grailSpot: () => this.play?.grailSpot() ?? null,
      /**
       * Staging only: brings `count` rivals to the hero's cell (or `cell`), the first `friends` of them grateful
       * for gifts (so they kneel at a coronation), the rest as they were.
       */
      gather: (count: number, friends = count, cell?: { cx: number; cy: number }) => {
        const state = this.session.state;
        if (!state) return;
        const at = cell ? pointIn(cell, 0.5, 0.5) : state.hero;
        state.realm.rivals.slice(0, count).forEach((rival, index) => {
          rival.adventurer.x = at.x + (index - count / 2) * 3;
          rival.adventurer.y = at.y + 2;
          rival.mind.intent = 'rest';
          rival.mind.goal = null;
          if (index < friends) {
            for (const day of [state.clock.day, state.clock.day])
              rival.mind.memories = remember(rival.mind.memories, rival.mind.personality, {
                kind: 'gifted',
                about: HERO,
                day,
                gold: 400,
              });
          }
        });
        this.play?.syncRivals();
      },
      /** The brush as it runs now: the review scripts fail a frame painted more weakly than the Ember Wood. */
      brush: () => this.stage.pipeline.brush(),
      /** The painting's measured frame rate, and the quality switch, for the timing run. */
      fps: () => this.stage.fps,
      quality: (level: QualityLevel) => this.stage.setQuality(level),
      /** Staging only: the Circle of Sages' welcome, played where the hero stands. */
      welcomeSage: () => this.play?.stageWelcome(),
      /** Staging only: raise the hero's level, or hand over crowns, gold or mana. */
      grant: (what: {
        level?: number;
        crowns?: number;
        gold?: number;
        mana?: number;
        title?: Adventurer['title'];
        shadow?: number;
      }) => {
        const state = this.session.state;
        if (!state) return;
        const hero = state.hero;
        if (what.level !== undefined) {
          while (experienceLevel(hero.experience) < what.level)
            hero.experience = Math.max(1000, hero.experience * 1.15);
          adjustStats(hero, createRng(`grant:${what.level}`));
        }
        if (what.crowns !== undefined) hero.crowns = what.crowns;
        if (what.gold !== undefined) hero.gold = what.gold;
        if (what.mana !== undefined) hero.mana = what.mana;
        if (what.title !== undefined) hero.title = what.title;
        if (what.shadow !== undefined) hero.shadow = what.shadow;
        this.play?.refresh();
      },
      /** What stands in the four cells around the hero, for scripted runs. */
      around: () => {
        const state = this.session.state;
        if (!state) return [];
        const { cx, cy } = state.place.cell;
        const edges = [
          ['north', 0, 1],
          ['south', 0, -1],
          ['east', 1, 0],
          ['west', -1, 0],
        ] as const;
        return edges.map(([edge, dx, dy]) => ({
          edge,
          landmarks: sceneContents(
            state.seed,
            { cx: cx + dx, cy: cy + dy },
            (state.visits[`${cx + dx},${cy + dy}`] ?? 0) + 1,
          ).landmarks.map((l) => l.kind),
        }));
      },
    };
  }

  destroy(): void {
    this.clear();
    this.sound.destroy();
    for (const stop of this.stops) stop();
    this.stage.scene = null;
    this.stageHost.remove();
  }
}

function freshSeed(): string {
  const bytes = new Uint32Array(2);
  crypto.getRandomValues(bytes);
  return `saga-${bytes[0]!.toString(36)}${bytes[1]!.toString(36)}`;
}

/**
 * Where a new hero starts. The original drops a hero anywhere near the throne; Ringward keeps that
 * and nudges the start into the nearest meadow with a waymarker, so the first scene has something
 * to walk to and read, preferring one whose creature a new hero can meet and survive.
 */
function startingPlace(seed: string, hero: Adventurer): Adventurer {
  const home = cellOf(hero.x, hero.y);
  let best: { cx: number; cy: number; score: number } | null = null;
  for (let cx = -2; cx <= 2; cx++) {
    for (let cy = -2; cy <= 2; cy++) {
      if (cx === 0 && cy === 0) continue;
      const contents = sceneContents(seed, { cx, cy }, 1);
      if (contents.ring !== 'heartland' || !contents.landmarks.some((l) => l.kind === 'waymarker'))
        continue;
      // A first meeting worth having but not a cruel one: a weak creature is best, a strong one worst.
      const strongest = Math.max(
        0,
        ...contents.creatures.map(
          (c) => MONSTER_STATS[c.monster]!.strength * (1 + contents.circle / 2),
        ),
      );
      const meeting = contents.creatures.length === 0 ? 0 : strongest <= 18 ? -2 : 2;
      const score = Math.hypot(cx - home.cx, cy - home.cy) + meeting;
      if (!best || score < best.score) best = { cx, cy, score };
    }
  }
  if (!best) return hero;
  const at = pointIn({ cx: best.cx, cy: best.cy }, 0.5, 0.18);
  return { ...hero, x: at.x, y: at.y };
}
