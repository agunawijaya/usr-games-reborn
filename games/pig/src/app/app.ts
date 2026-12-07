import type { GameContext } from '@usr-games/kit';
import { gossipShareText, diceShareText } from '../engine/daily';
import { dailyDice, type DiceGameState, seededDice, startGame } from '../engine/dice/game';
import { createRng } from '@usr-games/kit';
import { suspect } from '../engine/gossip/cast';
import { createMystery, dailyMystery, mysteryKey } from '../engine/gossip/mystery';
import type { Mystery } from '../engine/gossip/types';
import { loadVocab } from '../engine/latin/vocab';
import { addSticker, addStory } from '../modes/album';
import {
  type DiceSummary,
  type DrillSummary,
  type EavesdropSummary,
  PACKAGES,
  packagesForDice,
  packagesForDrill,
  packagesForEavesdrop,
  packagesForNote,
  statsForDice,
  statsForDrill,
  statsForEavesdrop,
  xpEventsForDice,
  xpEventsForDrill,
  xpEventsForEavesdrop,
} from '../modes/packages';
import { recordDice, recordDrill, recordEavesdrop, recordNote } from '../modes/records';
import { DiceRun, type DiceRunResult } from '../play/dice-run';
import { DrillRun, type DrillResult } from '../play/drill-run';
import { EavesdropRun, type EavesdropResult } from '../play/eavesdrop-run';
import type { RunHost } from '../play/host';
import { NotesRun } from '../play/notes-run';
import { createFarmSound, type FarmSound } from '../play/sound';
import { Stage } from '../play/stage';
import { type Look, lookFor } from '../render/look';
import { titleScene } from '../render/scenes';
import { h } from '../ui/dom';
import { type ResultsAction, resultsCard, type ResultsModel } from '../ui/results';
import {
  albumScreen,
  CHARACTER_NAMES,
  characterLine,
  DIALECT_NAMES,
  dailyScreen,
  drillScreen,
  helpScreen,
  newGameScreen,
  type Screen,
  settingsScreen,
  titleScreen,
  VARIANT_NAMES,
} from './menus';
import {
  dailyFrom,
  type DrillPaceChoice,
  type GameChoice,
  openSaves,
  type Prefs,
  pruneDaily,
  type Records,
  type Saves,
  type Seat,
  savedGameFrom,
} from './saves';

/**
 * Oinkway inside the Hall: the farm always behind, the game menu and its pages over it, a mode
 * running on the stage (Eavesdrop, a Decode or Encode round, Secret Notes, a game of Pig), and
 * the results card at the end. Everything the game tells the Hall goes through the context: the
 * title screen, pause items, results, packages and the Dailies' share lines.
 */

type Run = EavesdropRun | DrillRun | NotesRun | DiceRun;

/** What the browser tests may reach while the game runs on a development server. */
export interface OinkwayTestHook {
  mode(): string;
  run(): Run | null;
  /** The seed the next game or round will use. */
  nextSeed(seed: string): void;
}

declare global {
  interface Window {
    __ok?: OinkwayTestHook;
  }
}

function randomSeed(): string {
  const words = new Uint32Array(2);
  crypto.getRandomValues(words);
  return `${words[0]!.toString(36)}${words[1]!.toString(36)}`;
}

const SPEED_STEP = { gentle: 0.2, lively: 0.4 } as const;

export class OinkwayApp {
  private readonly root: HTMLElement;
  private readonly stage: Stage;
  private readonly veil = h('div', { class: 'ok-veil', hidden: true });
  private readonly live = h('div', {
    class: 'ok-sr',
    'aria-live': 'polite',
    'data-testid': 'ok-live',
  });
  private readonly saves: Saves;
  private readonly sound: FarmSound;
  private readonly offered = new Set<string>();
  private readonly stops: (() => void)[] = [];
  private screen: Screen | null = null;
  private rerender: (() => Screen) | null = null;
  private results: HTMLElement | null = null;
  private run: Run | null = null;
  private again: (() => void) | null = null;
  private testSeed: string | null = null;
  private vocabReady: Promise<void>;

  constructor(
    host: HTMLElement,
    private readonly context: GameContext,
  ) {
    this.saves = openSaves(context);
    this.sound = createFarmSound(context.audio);
    this.root = h('div', { class: 'ok-app', 'data-testid': 'ok-app', tabindex: '-1' });
    host.append(this.root);
    this.stage = new Stage(
      this.root,
      () => this.look(),
      () => this.reducedMotion(),
    );
    this.stage.sheet.before(this.veil);
    this.root.append(this.live);
    this.root.dataset.look = this.look().id;
    this.vocabReady = loadVocab();
    this.stops.push(
      context.onAppearanceChange(() => this.onLook()),
      context.onSettingsChange(() => context.audio.refresh()),
      context.onPause(() => this.stage.pause()),
      context.onResume(() => this.stage.resume()),
    );
    const resize = new ResizeObserver(() => this.stage.place());
    resize.observe(this.root);
    this.stops.push(() => resize.disconnect());
    this.stage.place();
    this.showTitle();
    if (import.meta.env.DEV) this.exposeTestHook();
  }

  destroy(): void {
    this.clear();
    this.stage.destroy();
    for (const stop of this.stops) stop();
    this.root.remove();
  }

  // —— looks, saves, the voice ——

  private look(): Look {
    return lookFor(this.context.appearance().appearance === 'dark');
  }

  private reducedMotion(): boolean {
    return this.context.appearance().reducedMotion;
  }

  private prefs(): Prefs {
    return this.saves.prefs.load();
  }

  private records(): Records {
    return this.saves.records.load();
  }

  private onLook(): void {
    this.root.dataset.look = this.look().id;
    if (this.screen && this.rerender) this.rerenderScreen();
    this.stage.kick();
  }

  private announce = (text: string): void => {
    // Cleared first, so the same words twice in a row are still read out.
    this.live.textContent = '';
    requestAnimationFrame(() => (this.live.textContent = text));
  };

  private host(): RunHost {
    return {
      root: this.root,
      stage: this.stage,
      look: () => this.look(),
      reducedMotion: () => this.reducedMotion(),
      sound: this.sound,
      announce: this.announce,
    };
  }

  private seed(): string {
    const seed = this.testSeed ?? randomSeed();
    this.testSeed = null;
    return seed;
  }

  // —— screens ——

  private show(screen: Screen, render?: () => Screen): void {
    this.clear();
    this.screen = screen;
    this.rerender = render ?? null;
    this.veil.hidden = screen.isTitle === true;
    this.root.dataset.mode = screen.isTitle ? 'title' : 'page';
    this.stage.sheet.append(screen.element);
    this.context.setOnTitleScreen(screen.isTitle === true);
    this.context.pauseMenuItems([]);
    this.stage.set({ bales: this.prefs().game === 'dice', draw: titleScene(this.prefs().game) });
    screen.focus();
  }

  private rerenderScreen(): void {
    if (!this.rerender || !this.screen) return;
    const fresh = this.rerender();
    this.screen.element.replaceWith(fresh.element);
    this.screen = fresh;
    fresh.focus();
  }

  private clear(): void {
    this.results?.remove();
    this.results = null;
    this.run?.stop();
    this.run = null;
    this.screen?.element.remove();
    this.screen = null;
    this.rerender = null;
  }

  showTitle(): void {
    const prefs = this.prefs();
    const records = this.records();
    const daily = dailyFrom(this.saves.daily.load());
    const today = this.context.daily.dateKey();
    const gossipToday = daily.gossip[today];
    const diceToday = daily.dice[today];
    const saved = savedGameFrom(this.saves.game.load());
    const album = this.saves.album.load();
    const stickers = Object.values(album.stickers).filter((s) => s.perfect).length;
    this.show(
      titleScreen(
        {
          game: prefs.game,
          eavesdropLine: `Who hid the farmer’s things? · ${prefs.gossipPace === 'lively' ? 'Lively' : 'Gentle'} · ${DIALECT_NAMES[prefs.dialect]}`,
          decodeLine:
            records.bestRush.decode > 0
              ? `Pig Latin into English · best rush ${records.bestRush.decode}`
              : 'Pig Latin into English, one word at a time',
          encodeLine: 'English into Pig Latin, with the rule shown',
          notesLine: 'Write a secret message, or read one',
          gossipNumber: this.context.daily.number(),
          gossipLine: gossipToday
            ? `Heard today: ${gossipToday.right}/${gossipToday.of}`
            : 'One mystery for everyone today',
          continueLine: saved
            ? `${VARIANT_NAMES[saved.state.variant]} to ${saved.state.target} · ${saved.seats.map((s, i) => `${s.name} ${saved.state.scores[i]}`).join(', ')}`
            : null,
          newGameLine: `${VARIANT_NAMES[prefs.variant]} to ${prefs.target} · with ${characterLine(prefs.opponents)}${prefs.extraHumans > 0 ? ' and a friend' : ''}`,
          diceNumber: this.context.daily.number(),
          diceLine: diceToday
            ? `Played today: ${diceToday.won ? 'won' : 'lost'} ${diceToday.you}–${diceToday.cow}`
            : 'The same dice for everyone, against Clover',
          albumLine: `${album.stories.length} secrets cracked · ${stickers} of 3 stickers`,
        },
        {
          switchGame: (game) => this.switchGame(game),
          eavesdrop: () => void this.beginEavesdrop(false),
          decode: () => this.showDrill('decode'),
          encode: () => this.showDrill('encode'),
          notes: () => void this.beginNotes(),
          dailyGossip: () => this.showDaily('gossip'),
          continueGame: () => this.continueGame(),
          newGame: () => this.showNewGame(),
          dailyDice: () => this.showDaily('dice'),
          album: () =>
            this.show(albumScreen(this.saves.album.load(), this.records(), () => this.showTitle())),
          help: () => this.show(helpScreen(() => this.showTitle())),
          settings: () => this.showSettings(),
        },
      ),
    );
  }

  private switchGame(game: GameChoice): void {
    this.saves.prefs.update((p) => ({ ...p, game }));
    this.showTitle();
    this.announce(game === 'latin' ? 'Pig Latin.' : 'Pig, the dice game.');
  }

  private changePrefs(patch: Partial<Prefs>): void {
    this.saves.prefs.update((p) => ({ ...p, ...patch }));
    this.rerenderScreen();
  }

  private showSettings(): void {
    const render = () =>
      settingsScreen(this.prefs(), {
        change: (patch) => {
          this.changePrefs(patch);
          if (patch.game)
            this.stage.set({ bales: patch.game === 'dice', draw: titleScene(patch.game) });
        },
        hallSettings: () => this.context.openSettings(),
        forget: () => void this.context.forgetData().then((forgot) => forgot && this.showTitle()),
        back: () => this.showTitle(),
      });
    this.show(render(), render);
  }

  private showDrill(kind: 'decode' | 'encode'): void {
    const render = () =>
      drillScreen(kind, this.prefs(), this.records(), {
        change: (patch) => this.changePrefs(patch),
        start: (pace) => void this.beginDrill(kind, pace),
        back: () => this.showTitle(),
      });
    this.show(render(), render);
  }

  private showNewGame(): void {
    const render = () =>
      newGameScreen(this.prefs(), {
        change: (patch) => this.changePrefs(patch),
        start: () => this.newDiceGame(),
        back: () => this.showTitle(),
      });
    this.show(render(), render);
  }

  private showDaily(kind: 'gossip' | 'dice'): void {
    const dateKey = this.context.daily.dateKey();
    const render = () => {
      const history = dailyFrom(this.saves.daily.load());
      const gossip = history.gossip[dateKey];
      const dice = history.dice[dateKey];
      return dailyScreen(
        {
          kind,
          number: this.context.daily.number(),
          dateLabel: new Date(`${dateKey}T12:00:00`).toLocaleDateString('en', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
          }),
          today:
            kind === 'gossip'
              ? gossip
                ? `decoded ${gossip.right}/${gossip.of}`
                : null
              : dice
                ? `${dice.won ? 'won' : 'lost'} ${dice.you}–${dice.cow}`
                : null,
          days: kind === 'gossip' ? this.records().gossipDays : this.records().diceDays,
        },
        {
          play: () => (kind === 'gossip' ? void this.beginEavesdrop(true) : this.beginDailyDice()),
          share: () => void this.shareDaily(kind),
          back: () => this.showTitle(),
        },
      );
    };
    this.show(render(), render);
  }

  private async shareDaily(kind: 'gossip' | 'dice'): Promise<void> {
    const history = dailyFrom(this.saves.daily.load());
    const today = this.context.daily.dateKey();
    const number = this.context.daily.number();
    let text: string | null = null;
    if (kind === 'gossip' && history.gossip[today]) {
      const day = history.gossip[today]!;
      text = gossipShareText(number, day.right, day.of, day.seconds);
    } else if (kind === 'dice' && history.dice[today]) {
      const day = history.dice[today]!;
      text = diceShareText(number, day.won, day.you, day.cow);
    }
    if (!text) return;
    const outcome = await this.context.share(text);
    this.announce(
      outcome === 'shared'
        ? 'Shared.'
        : outcome === 'copied'
          ? 'Copied: paste it anywhere.'
          : 'Sharing is not available here.',
    );
  }

  // —— starting a mode ——

  private beginPlay(): void {
    void this.context.audio.resume();
    this.clear();
    this.veil.hidden = true;
    this.root.dataset.mode = 'play';
    this.context.setOnTitleScreen(false);
    this.context.pauseMenuItems([]);
  }

  private async beginEavesdrop(daily: boolean): Promise<void> {
    await this.vocabReady;
    const prefs = this.prefs();
    const mystery = daily
      ? dailyMystery(this.context.daily.seed())
      : createMystery(this.seed(), prefs.dialect);
    this.beginPlay();
    const run = new EavesdropRun(this.host(), {
      mystery,
      speedStep: SPEED_STEP[prefs.gossipPace],
      daily,
      onEnd: (result) => this.finishEavesdrop(mystery, daily, result),
    });
    this.run = run;
    this.again = () => void this.beginEavesdrop(daily);
    run.start();
    this.root.focus({ preventScroll: true });
  }

  private async beginDrill(kind: 'decode' | 'encode', pace: DrillPaceChoice): Promise<void> {
    this.saves.prefs.update((p) => ({ ...p, drillPace: pace }));
    await this.vocabReady;
    const prefs = this.prefs();
    this.beginPlay();
    const run = new DrillRun(this.host(), {
      kind,
      dialect: prefs.dialect,
      pace,
      seed: this.seed(),
      onEnd: (result) => this.finishDrill(result),
    });
    this.run = run;
    this.again = () => void this.beginDrill(kind, pace);
    run.start();
  }

  private async beginNotes(): Promise<void> {
    await this.vocabReady;
    this.beginPlay();
    const run = new NotesRun(this.host(), {
      dialect: this.prefs().dialect,
      copy: async (text) => {
        const outcome = await this.context.share(text);
        return outcome === 'shared'
          ? 'Shared.'
          : outcome === 'copied'
            ? 'Copied: paste it anywhere.'
            : 'Copying is not available here: select the words instead.';
      },
      onWritten: () => this.saves.records.update(recordNote),
      onAteTooMuch: () => this.install(packagesForNote({ ateTooMuch: true })),
      back: () => this.showTitle(),
    });
    this.run = run;
    run.start();
  }

  private seatsFor(prefs: Prefs): Seat[] {
    const seats: Seat[] = [{ kind: 'you', name: 'You' }];
    if (prefs.extraHumans > 0) seats.push({ kind: 'human', name: 'Truffle' });
    for (const character of prefs.opponents) {
      seats.push({ kind: 'animal', name: CHARACTER_NAMES[character], character });
    }
    return seats.slice(0, 4);
  }

  private newDiceGame(): void {
    const prefs = this.prefs();
    const seats = this.seatsFor(prefs);
    const seed = this.seed();
    const state = startGame({
      variant: prefs.variant,
      target: prefs.target,
      playerCount: seats.length as 2 | 3 | 4,
    });
    this.beginDice(seats, state, seed, false);
  }

  private continueGame(): void {
    const saved = savedGameFrom(this.saves.game.load());
    if (!saved) return this.showTitle();
    this.beginDice(saved.seats, saved.state, saved.seed, false);
  }

  private beginDailyDice(): void {
    const seats: Seat[] = [
      { kind: 'you', name: 'You' },
      { kind: 'animal', name: CHARACTER_NAMES.cow, character: 'cow' },
    ];
    const state = startGame({ variant: 'standard', target: 100, playerCount: 2 });
    this.beginDice(seats, state, this.context.daily.seed(), true);
  }

  private beginDice(seats: Seat[], state: DiceGameState, seed: string, daily: boolean): void {
    this.beginPlay();
    const source = daily
      ? dailyDice(seed)
      : seededDice(createRng(`pig-dice:${seed}:${state.turns.length}:${state.turnRolls.length}`));
    const run = new DiceRun(this.host(), {
      seats,
      state,
      seed,
      source,
      coach: this.prefs().coach,
      daily,
      onStep: (next) => {
        if (daily) return;
        if (next.winner !== null) this.saves.game.save(null);
        else this.saves.game.save({ state: next, seats, seed, savedAt: new Date().toISOString() });
      },
      onEnd: (result) => this.finishDice(seats, daily, result),
    });
    this.run = run;
    this.again = daily ? () => this.beginDailyDice() : () => this.newDiceGame();
    if (!daily) {
      this.context.pauseMenuItems([
        {
          id: 'coach',
          label: this.prefs().coach ? 'Coach off' : 'Coach on',
          shortcut: 'C',
          run: () => {
            this.saves.prefs.update((p) => ({ ...p, coach: !p.coach }));
            this.announce(
              this.prefs().coach
                ? 'Coach on from your next turn.'
                : 'Coach off from your next turn.',
            );
          },
        },
      ]);
    }
    run.start();
    this.root.focus({ preventScroll: true });
  }

  // —— results ——

  private install(ids: readonly string[]): string[] {
    const fresh: string[] = [];
    for (const id of ids) {
      if (this.offered.has(id) || !PACKAGES.some((p) => p.id === id)) continue;
      this.offered.add(id);
      if (this.context.installPackage(id)) fresh.push(id);
    }
    return fresh;
  }

  private receiptLines(xp: number, packages: readonly string[]): string[] {
    const lines: string[] = [];
    if (xp > 0) lines.push(`+${xp} XP`);
    for (const id of new Set(packages)) {
      const pkg = PACKAGES.find((p) => p.id === id);
      if (pkg) lines.push(`Package installed: ${pkg.title}`);
    }
    return lines;
  }

  private standardActions(extra: ResultsAction[] = []): ResultsAction[] {
    return [
      { id: 'again', label: 'Play again', key: 'R', primary: true, run: () => this.playAgain() },
      { id: 'menu', label: 'Game menu', run: () => this.showTitle() },
      { id: 'hall', label: 'Back to the Hall', key: 'H', run: () => this.context.navigate('hall') },
      ...extra,
    ];
  }

  private showResults(model: ResultsModel): void {
    this.run?.stop();
    this.run = null;
    this.veil.hidden = false;
    this.root.dataset.mode = 'results';
    this.context.setOnTitleScreen(false);
    this.context.pauseMenuItems([]);
    const card = resultsCard(model, () => this.showTitle());
    this.results = card.element;
    this.stage.sheet.append(card.element);
    card.focus();
  }

  playAgain(): void {
    if (this.again) this.again();
    else this.showTitle();
  }

  private firstDailyToday(kind: 'gossip' | 'dice'): boolean {
    const history = dailyFrom(this.saves.daily.load());
    return history[kind][this.context.daily.dateKey()] === undefined;
  }

  private finishEavesdrop(mystery: Mystery, daily: boolean, result: EavesdropResult): void {
    const counts = daily && this.firstDailyToday('gossip');
    const summary: EavesdropSummary = {
      dialect: mystery.dialect,
      daily: counts,
      right: result.right,
      of: result.of,
      secretCaught: result.secretCaught,
      seconds: result.seconds,
    };
    const today = this.context.daily.dateKey();
    const records = this.saves.records.update((r) => recordEavesdrop(r, summary));
    if (counts) {
      this.saves.daily.update((d) =>
        pruneDaily(
          {
            ...d,
            gossip: {
              ...d.gossip,
              [today]: { right: result.right, of: result.of, seconds: result.seconds },
            },
          },
          today,
        ),
      );
    }
    if (result.secretCaught) {
      this.saves.album.update((album) =>
        addStory(album, {
          key: mysteryKey(mystery),
          title: mystery.title,
          object: mystery.object,
          culprit: mystery.culprit,
          date: today,
          right: result.right,
          of: result.of,
          daily,
        }),
      );
    }
    const installed = this.install(packagesForEavesdrop(summary, records));
    const receipt = this.context.reportResult({
      outcome: 'complete',
      score: result.right,
      stats: statsForEavesdrop(summary),
      xpEvents: xpEventsForEavesdrop(summary),
      daily: counts,
      durationSeconds: result.seconds,
      presentation: 'game',
    });
    const culprit = suspect(mystery.culprit).name;
    const footnotes = this.receiptLines(receipt.xpGained, [
      ...installed,
      ...receipt.packagesInstalled,
    ]);
    if (result.secretCaught) footnotes.push(`“${mystery.title}” is in your farm album.`);
    const extra: ResultsAction[] = daily
      ? [{ id: 'share', label: 'Share', key: 'S', run: () => void this.shareDaily('gossip') }]
      : [];
    this.showResults({
      kicker: `${daily ? `Daily Gossip #${this.context.daily.number()}` : 'Eavesdrop'} · ${mystery.title} · ${DIALECT_NAMES[mystery.dialect]}`,
      title: result.perfect
        ? 'Every word caught!'
        : result.secretCaught
          ? 'You caught the secret!'
          : 'The secret got away',
      story: `It was ${culprit}. You answered ${result.right} of ${result.of} questions.`,
      mood: result.secretCaught ? 'won' : 'done',
      figure: { value: `${result.right}/${result.of}`, label: 'decoded' },
      stats: [
        { label: 'Questions right', value: `${result.right} of ${result.of}` },
        {
          label: 'Time',
          value: `${Math.floor(result.seconds / 60)}:${String(result.seconds % 60).padStart(2, '0')}`,
        },
        { label: 'Secrets caught, all told', value: String(records.secretsCaught) },
      ],
      footnotes,
      actions: this.standardActions(extra),
    });
  }

  private finishDrill(result: DrillResult): void {
    const summary: DrillSummary = { ...result };
    const records = this.saves.records.update((r) => recordDrill(r, summary));
    this.saves.album.update((album) => addSticker(album, result));
    const installed = this.install(packagesForDrill(summary, records));
    const receipt = this.context.reportResult({
      outcome: 'complete',
      score: result.right,
      stats: statsForDrill(summary),
      xpEvents: xpEventsForDrill(summary),
      durationSeconds: result.seconds,
      presentation: 'game',
    });
    const footnotes = this.receiptLines(receipt.xpGained, [
      ...installed,
      ...receipt.packagesInstalled,
    ]);
    const perfect = result.pace === 'calm' && result.right === result.prompts;
    if (perfect)
      footnotes.push(`The ${DIALECT_NAMES[result.dialect]} sticker is in your farm album.`);
    const name = result.kind === 'decode' ? 'Decode' : 'Encode';
    this.showResults({
      kicker: `${name} · ${result.pace === 'calm' ? 'Calm' : 'Rush'} · ${DIALECT_NAMES[result.dialect]}`,
      title: perfect
        ? 'Ten out of ten!'
        : result.pace === 'rush'
          ? `${result.right} in ninety seconds`
          : `${result.right} of ${result.prompts} right`,
      story:
        result.kind === 'decode'
          ? 'Every word you read back is one the farmer still cannot.'
          : 'Your Pig Latin is getting fluent.',
      mood: perfect ? 'won' : 'done',
      figure: { value: String(result.right), label: 'right' },
      stats: [
        { label: 'Words tried', value: String(result.prompts) },
        { label: 'Right', value: String(result.right) },
        {
          label: result.kind === 'decode' ? 'Best decode rush' : 'Best encode rush',
          value: String(records.bestRush[result.kind]),
        },
      ],
      footnotes,
      actions: this.standardActions(),
    });
  }

  private finishDice(seats: readonly Seat[], daily: boolean, result: DiceRunResult): void {
    const state = result.state;
    const counts = daily && this.firstDailyToday('dice');
    const won = state.winner === 0;
    const opponents = seats.flatMap((s) =>
      s.kind === 'animal' && s.character ? [s.character] : [],
    );
    const summary: DiceSummary = {
      variant: state.variant,
      target: state.target,
      won,
      yourScore: state.scores[0]!,
      scores: state.scores,
      opponents,
      bestTurn: result.bestTurn,
      daily: counts,
    };
    const today = this.context.daily.dateKey();
    if (!daily) this.saves.game.save(null);
    const records = this.saves.records.update((r) => recordDice(r, summary));
    if (counts) {
      this.saves.daily.update((d) =>
        pruneDaily(
          {
            ...d,
            dice: { ...d.dice, [today]: { won, you: state.scores[0]!, cow: state.scores[1]! } },
          },
          today,
        ),
      );
    }
    const installed = this.install(packagesForDice(summary, records));
    const receipt = this.context.reportResult({
      outcome: won ? 'win' : 'loss',
      score: state.scores[0]!,
      stats: statsForDice(summary),
      xpEvents: xpEventsForDice(summary),
      daily: counts,
      presentation: 'game',
    });
    const winner = state.winner ?? 0;
    const winnerName = seats[winner]!.kind === 'you' ? 'You' : seats[winner]!.name;
    const extra: ResultsAction[] = daily
      ? [{ id: 'share', label: 'Share', key: 'S', run: () => void this.shareDaily('dice') }]
      : [];
    this.showResults({
      kicker: `${daily ? `Daily Dice #${this.context.daily.number()}` : VARIANT_NAMES[state.variant]} · to ${state.target}`,
      title: won ? 'You win!' : `${winnerName} wins`,
      story: seats
        .map((s, i) => `${s.kind === 'you' ? 'You' : s.name} ${state.scores[i]}`)
        .join(' · '),
      mood: won ? 'won' : 'lost',
      figure: { value: String(state.scores[0]), label: 'your score' },
      stats: [
        { label: 'Turns played', value: String(state.turns.length) },
        { label: 'Your best turn', value: String(result.bestTurn) },
        { label: 'Games of Pig won', value: `${records.diceWins} of ${records.diceGames}` },
      ],
      footnotes: this.receiptLines(receipt.xpGained, [...installed, ...receipt.packagesInstalled]),
      actions: this.standardActions(extra),
    });
  }

  private exposeTestHook(): void {
    window.__ok = {
      mode: () => this.root.dataset.mode ?? '',
      run: () => this.run,
      nextSeed: (seed) => (this.testSeed = seed),
    };
  }
}
