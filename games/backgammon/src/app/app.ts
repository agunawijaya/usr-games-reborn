import type { GameContext, PauseMenuItem, ResultReceipt } from '@usr-games/kit';
import { dailyShareText, type DailyVerdict } from '../engine/daily';
import { startingPosition } from '../engine/board';
import { LESSONS } from '../engine/lessons/lessons';
import type { Lesson } from '../engine/lessons/types';
import {
  PACKAGES,
  packagesForDaily,
  packagesForGame,
  packagesForLessons,
  packagesForMatch,
  statsForTable,
  xpEventsForTable,
} from '../modes/packages';
import { CoachClient } from '../play/coach-client';
import { DailyRun } from '../play/daily-run';
import { LessonRun } from '../play/lesson-run';
import { opponentSeat, OPPONENTS, type SeatSpec } from '../play/seats';
import { createTableSound } from '../play/sound';
import { TableStage } from '../play/stage';
import {
  type GameSummary,
  type SavedTable,
  TableRun,
  type TableRunOptions,
  type TableSummary,
} from '../play/table-run';
import { checkerSpot, pointGeometry } from '../render/layout';
import { lookFor } from '../render/look';
import { h } from '../ui/dom';
import { resultsCard, type ResultsModel } from '../ui/results';
import {
  dailyScreen,
  helpScreen,
  learnScreen,
  matchScreen,
  type Screen,
  settingsScreen,
  titleScreen,
} from './menus';
import {
  cleanPrefs,
  cleanRecords,
  cleanTable,
  openSaves,
  type Prefs,
  type Records,
  type Saves,
} from './saves';

/**
 * Homeward inside the Hall: the table always there, the game menu and its pages over it, one
 * run at a time on the board (a match or a two-player table, a lesson, the Daily Position),
 * and the results card at the end. Everything the game tells the Hall goes through the
 * context: the title screen, pause items, results, packages and the Daily's share line.
 */

type Run = TableRun | LessonRun | DailyRun;

/** What the browser tests may reach while the game runs on a development server. */
export interface HomewardTestHook {
  mode(): string;
  run(): Run | null;
  stage(): TableStage;
  nextSeed(seed: string): void;
  /** Where the bottom seat's own point sits on the canvas: 1–24, the bar (25) or the tray (0). */
  point(own: number): { x: number; y: number };
}

declare global {
  interface Window {
    __hw?: HomewardTestHook;
  }
}

function randomSeed(): string {
  const words = new Uint32Array(2);
  crypto.getRandomValues(words);
  return `${words[0]!.toString(36)}${words[1]!.toString(36)}`;
}

export class HomewardApp {
  private readonly root: HTMLElement;
  private readonly stage: TableStage;
  private readonly saves: Saves;
  private readonly live = h('div', {
    class: 'hw-sr',
    'aria-live': 'polite',
    'data-testid': 'hw-live',
  });
  private readonly veil = h('div', { class: 'hw-veil' });
  private readonly stops: (() => void)[] = [];
  private coachClient: CoachClient | null = null;
  private screen: Screen | null = null;
  private rerender: (() => Screen) | null = null;
  private results: HTMLElement | null = null;
  private run: Run | null = null;
  private again: (() => void) | null = null;
  private testSeed: string | null = null;

  constructor(
    host: HTMLElement,
    private readonly context: GameContext,
  ) {
    this.saves = openSaves(context);
    this.root = h('div', { class: 'hw-app', 'data-testid': 'hw-app', tabindex: '-1' });
    host.append(this.root);
    this.root.dataset.look = this.look().id;
    this.stage = new TableStage(this.root, startingPosition(), {
      look: () => this.look(),
      reducedMotion: () => context.appearance().reducedMotion,
      sound: createTableSound(context.audio),
      onAction: (id) => this.run?.action(id),
    });
    this.stage.sheet.prepend(this.veil);
    this.root.append(this.live);
    const keys = (event: KeyboardEvent) => this.onKey(event);
    window.addEventListener('keydown', keys);
    const resize = new ResizeObserver(() => this.stage.place());
    resize.observe(this.root);
    this.stops.push(
      () => window.removeEventListener('keydown', keys),
      () => resize.disconnect(),
      context.onAppearanceChange(() => this.onLook()),
      context.onSettingsChange(() => context.audio.refresh()),
      context.onPause(() => this.stage.pause()),
      context.onResume(() => this.stage.resume()),
    );
    this.showTitle();
    if (import.meta.env.DEV) this.exposeTestHook();
  }

  destroy(): void {
    this.clear();
    this.coachClient?.dispose();
    this.stage.destroy();
    for (const stop of this.stops) stop();
    this.root.remove();
  }

  playAgain(): void {
    if (this.again) this.again();
    else this.showTitle();
  }

  // —— looks, saves, the voice ——

  private look() {
    return lookFor(this.context.appearance().appearance === 'dark');
  }

  private onLook(): void {
    this.root.dataset.look = this.look().id;
    this.stage.view.invalidate();
    if (this.screen && this.rerender) this.rerenderScreen();
    this.run?.refresh();
  }

  private prefs(): Prefs {
    return cleanPrefs(this.saves.prefs.load());
  }

  private records(): Records {
    return cleanRecords(this.saves.records.load());
  }

  private coach(): CoachClient {
    this.coachClient ??= new CoachClient();
    return this.coachClient;
  }

  private readonly announce = (text: string): void => {
    // Cleared first, so the same words twice in a row are still read out.
    this.live.textContent = '';
    requestAnimationFrame(() => (this.live.textContent = text));
  };

  private seed(): string {
    const seed = this.testSeed ?? randomSeed();
    this.testSeed = null;
    return seed;
  }

  private onKey(event: KeyboardEvent): void {
    if (event.defaultPrevented || this.root.dataset.mode !== 'play' || this.results) return;
    if (this.run?.key(event)) event.preventDefault();
  }

  // —— screens ——

  private show(screen: Screen, render?: () => Screen): void {
    this.clear();
    this.screen = screen;
    this.rerender = render ?? null;
    this.root.dataset.mode = screen.isTitle ? 'title' : 'page';
    this.stage.sheet.append(screen.element);
    this.context.setScreen(screen.isTitle ? 'title' : 'page');
    this.context.pauseMenuItems([]);
    this.setTableAtRest();
    screen.focus();
  }

  /** The menus sit over a quiet table: the opening set-up, the cube in the middle. */
  private setTableAtRest(): void {
    this.stage.setPosition(startingPosition());
    this.stage.clearDice();
    this.stage.clearCelebration();
    this.stage.arrows = [];
    this.stage.targets = [];
    this.stage.selected = null;
    this.stage.cursor = null;
    this.stage.cube = { value: 1, owner: null, offer: 0 };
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
    const saved = cleanTable(this.saves.table.load());
    const today = this.context.daily.dateKey();
    const day = this.saves.daily.load()[today];
    const done = records.lessonsDone.filter((id) =>
      LESSONS.some((lesson) => lesson.id === id),
    ).length;
    const nextLesson = LESSONS.find((lesson) => !records.lessonsDone.includes(lesson.id));
    this.again = null;
    this.show(
      titleScreen(
        {
          continueLine: saved ? continueLine(saved) : null,
          matchLine: `${OPPONENTS[prefs.opponent].name} · to ${prefs.length} · ${prefs.cube && prefs.length > 1 ? 'cube on' : 'no cube'}${prefs.ranked ? ' · ranked' : prefs.coach ? ' · coach on' : ''}`,
          learnLine: nextLesson
            ? `Lesson ${nextLesson.number}: ${nextLesson.title} · ${done} of 9 done`
            : 'All nine lessons done: replay any',
          dailyNumber: this.context.daily.number(),
          dailyLine: day
            ? `Today: ${verdictWords(day)}`
            : 'One best move, the same for everyone today',
          recordLine:
            records.gamesPlayed > 0
              ? `${records.gamesWon} of ${records.gamesPlayed} games won · ${records.matchesWon} ${records.matchesWon === 1 ? 'match' : 'matches'}`
              : 'From the 1980 Berkeley backgammon and its tutor',
        },
        {
          continueMatch: () => this.continueMatch(),
          match: () => this.showMatch(),
          learn: () => this.showLearn(),
          daily: () => this.showDaily(),
          table: () => void this.beginFresh(this.tableForTwo()),
          classic: () => void this.beginFresh(this.classicChallenge()),
          help: () => this.show(helpScreen(() => this.showTitle())),
          settings: () => this.showSettings(),
        },
      ),
    );
  }

  private changePrefs(patch: Partial<Prefs>): void {
    this.saves.prefs.update((p) => ({ ...cleanPrefs(p), ...patch }));
    this.rerenderScreen();
  }

  private showMatch(): void {
    const render = () =>
      matchScreen(this.prefs(), {
        change: (patch) => this.changePrefs(patch),
        start: () => void this.beginFresh(this.matchSetup()),
        back: () => this.showTitle(),
      });
    this.show(render(), render);
  }

  private showLearn(): void {
    const render = () =>
      learnScreen(LESSONS, this.records().lessonsDone, {
        open: (lesson) => this.beginLesson(lesson),
        back: () => this.showTitle(),
      });
    this.show(render(), render);
  }

  private showDaily(): void {
    const dateKey = this.context.daily.dateKey();
    const render = () => {
      const day = this.saves.daily.load()[dateKey];
      return dailyScreen(
        {
          number: this.context.daily.number(),
          dateLabel: new Date(`${dateKey}T12:00:00`).toLocaleDateString('en', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
          }),
          today: day ? verdictWords(day) : null,
          solvedDays: this.records().dailySolved,
        },
        {
          play: () => this.beginDaily(),
          share: () => void this.shareDaily(),
          back: () => this.showTitle(),
        },
      );
    };
    this.show(render(), render);
  }

  private showSettings(): void {
    const render = () =>
      settingsScreen(this.prefs(), {
        change: (patch) => this.changePrefs(patch),
        hallSettings: () => this.context.openSettings(),
        forget: () => void this.context.forgetData().then((forgot) => forgot && this.showTitle()),
        back: () => this.showTitle(),
      });
    this.show(render(), render);
  }

  // —— starting a run ——

  private beginPlay(): void {
    void this.context.audio.resume();
    this.clear();
    this.root.dataset.mode = 'play';
    this.context.setScreen('play');
    this.context.pauseMenuItems([]);
    this.setTableAtRest();
    this.root.focus({ preventScroll: true });
  }

  private matchSetup(): Omit<
    TableRunOptions,
    'seed' | 'checkpoint' | 'onGameEnd' | 'onFinish' | 'announce' | 'setCoach'
  > {
    const prefs = this.prefs();
    return {
      mode: 'match',
      seats: [
        { kind: 'human', name: 'You', role: 'Light checkers, ringed' },
        opponentSeat(prefs.opponent),
      ],
      length: prefs.length,
      cube: prefs.cube && prefs.length > 1,
      coachAllowed: !prefs.ranked,
      coachOn: prefs.coach,
    };
  }

  private tableForTwo(): ReturnType<HomewardApp['matchSetup']> {
    const prefs = this.prefs();
    return {
      mode: 'table',
      seats: [
        { kind: 'human', name: 'Light', role: 'Bottom seat' },
        { kind: 'human', name: 'Dark', role: 'Top seat' },
      ],
      length: 1,
      cube: false,
      coachAllowed: true,
      coachOn: prefs.coach,
    };
  }

  private classicChallenge(): ReturnType<HomewardApp['matchSetup']> {
    return {
      mode: 'classic',
      seats: [
        { kind: 'human', name: 'You', role: 'Typing in 1980 notation' },
        opponentSeat('gamekeeper'),
      ],
      length: 1,
      cube: false,
      coachAllowed: false,
      coachOn: false,
    };
  }

  private continueMatch(): void {
    const saved = cleanTable(this.saves.table.load());
    if (!saved) return this.showTitle();
    this.beginTable(
      {
        mode: saved.mode,
        seats: saved.seats,
        length: saved.length,
        cube: saved.cube,
        coachAllowed: saved.coachAllowed,
        coachOn: this.prefs().coach,
      },
      saved.seed,
      saved,
    );
  }

  /** A new match, table or classic game takes the saved match's place, so ask before it does. */
  private async beginFresh(setup: ReturnType<HomewardApp['matchSetup']>): Promise<void> {
    if (cleanTable(this.saves.table.load())) {
      const replace = await this.context.confirm({
        title: 'Start a new game?',
        body: 'Your saved match will be replaced.',
        confirm: 'Start new',
        cancel: 'Keep my match',
      });
      if (!replace) return;
    }
    this.beginTable(setup, this.seed());
  }

  private beginTable(
    setup: ReturnType<HomewardApp['matchSetup']>,
    seed: string,
    saved?: SavedTable,
  ): void {
    this.beginPlay();
    const you = youOf(setup.seats);
    const level = setup.seats.find((seat) => seat.kind === 'ai')?.level ?? null;
    const ranked = setup.mode === 'match' && !setup.coachAllowed;
    const run: TableRun = new TableRun(this.stage, this.coach(), {
      ...setup,
      seed,
      saved,
      checkpoint: (snapshot) => this.saves.table.save(snapshot),
      onGameEnd: (summary) => this.gameEnded(summary, level, setup.length > 1),
      onFinish: (summary) => this.finishTable(summary, you, level, ranked),
      announce: this.announce,
      setCoach: (on) => this.changePrefs({ coach: on }),
    });
    this.run = run;
    this.again = () => this.beginTable(setup, this.seed());
    this.tableMenu(run, setup.coachAllowed);
    run.start();
  }

  private tableMenu(run: TableRun, coachAllowed: boolean): void {
    const items: PauseMenuItem[] = [];
    if (coachAllowed) {
      items.push({
        id: 'coach',
        label: run.coachActive ? 'Turn the coach off' : 'Turn the coach on',
        shortcut: 'C',
        run: () => {
          const on = !run.coachActive;
          run.setCoach(on);
          this.saves.prefs.update((p) => ({ ...cleanPrefs(p), coach: on }));
          this.tableMenu(run, coachAllowed);
        },
      });
    }
    items.push({ id: 'resign', label: 'Resign this game', run: () => run.resignFromMenu() });
    this.context.pauseMenuItems(items);
  }

  private gameEnded(
    summary: GameSummary,
    level: TableRunOptions['seats'][number]['level'] | null,
    inMatch: boolean,
  ): void {
    this.install(packagesForGame(summary, level ?? null, inMatch));
    if (summary.you === null) return;
    const won = summary.result.winner === summary.you;
    this.saves.records.update((r) => {
      const records = cleanRecords(r);
      return {
        ...records,
        gamesPlayed: records.gamesPlayed + 1,
        gamesWon: records.gamesWon + (won ? 1 : 0),
        gammons:
          records.gammons +
          (won && summary.result.kind !== 'single' && summary.result.kind !== 'passed' ? 1 : 0),
      };
    });
  }

  private finishTable(
    summary: TableSummary,
    you: 0 | 1 | null,
    level: SeatSpec['level'] | null,
    ranked: boolean,
  ): void {
    this.saves.table.save(null);
    const won = you !== null && summary.winner === you;
    if (won && summary.mode === 'match')
      this.saves.records.update((r) => ({
        ...cleanRecords(r),
        matchesWon: cleanRecords(r).matchesWon + 1,
      }));
    const installed = this.install(packagesForMatch(summary, level ?? null, you));
    const receipt = this.context.reportResult({
      outcome: you === null ? 'complete' : won ? 'win' : 'loss',
      score: you === null ? undefined : summary.match.score[you],
      stats: statsForTable(summary, you, summary.mode),
      xpEvents: xpEventsForTable(summary, you, ranked),
      durationSeconds: summary.seconds,
      presentation: 'game',
    });
    const winnerName = summary.winner === 0 ? 'Light' : 'Dark';
    const rival = level ? OPPONENTS[level].name : null;
    const score = `${summary.match.score[0]}–${summary.match.score[1]}`;
    const title =
      you === null
        ? `${winnerName} wins`
        : won
          ? summary.match.length > 1
            ? 'You win the match!'
            : 'You win!'
          : `${rival ?? 'Your rival'} wins${summary.match.length > 1 ? ' the match' : ''}`;
    const lines = summary.games.map((game, i) => {
      const who =
        you === null
          ? game.result.winner === 0
            ? 'Light'
            : 'Dark'
          : game.result.winner === you
            ? 'You'
            : rival;
      const kind =
        game.result.kind === 'single'
          ? 'won'
          : game.result.kind === 'passed'
            ? 'won (pass)'
            : `won a ${game.result.kind}`;
      return `Game ${i + 1}: ${who} ${kind}, ${game.result.points} ${game.result.points === 1 ? 'point' : 'points'}`;
    });
    this.showResults(
      {
        title,
        subtitle:
          summary.match.length > 1
            ? `Match to ${summary.match.length} · ${score}`
            : summary.mode === 'classic'
              ? 'Classic notation challenge'
              : 'One game',
        lines: lines.slice(-6),
        receipt,
        packageTitles: titlesFor(installed, receipt),
        againLabel: 'Play again',
      },
      false,
    );
  }

  private beginLesson(lesson: Lesson): void {
    this.beginPlay();
    const run = new LessonRun(this.stage, {
      lesson,
      announce: this.announce,
      onDone: () => this.finishLesson(lesson),
    });
    this.run = run;
    this.again = () => this.beginLesson(LESSONS[lesson.number] ?? lesson);
    this.context.pauseMenuItems([
      { id: 'restart', label: 'Start this lesson again', run: () => run.restart() },
      { id: 'lessons', label: 'All lessons', run: () => this.showLearn() },
    ]);
    run.start();
  }

  private finishLesson(lesson: Lesson): void {
    let done = 0;
    this.saves.records.update((r) => {
      const records = cleanRecords(r);
      const lessonsDone = records.lessonsDone.includes(lesson.id)
        ? records.lessonsDone
        : [...records.lessonsDone, lesson.id];
      done = lessonsDone.length;
      return { ...records, lessonsDone };
    });
    const installed = this.install(packagesForLessons(done, LESSONS.length));
    const receipt = this.context.reportResult({
      outcome: 'complete',
      score: lesson.number,
      stats: { lessonsDone: 1 },
      xpEvents: [{ id: 'lesson', xp: 5 }],
      presentation: 'game',
    });
    const next = LESSONS[lesson.number];
    this.showResults(
      {
        title: `Lesson ${lesson.number} done`,
        subtitle: lesson.title,
        lines: [
          `${done} of ${LESSONS.length} lessons done.`,
          next ? `Next: ${next.title}.` : 'That was the last one: you have the whole course.',
        ],
        receipt,
        packageTitles: titlesFor(installed, receipt),
        againLabel: next ? 'Next lesson' : 'Lesson again',
      },
      false,
    );
  }

  private beginDaily(): void {
    this.beginPlay();
    const number = this.context.daily.number();
    const dateKey = this.context.daily.dateKey();
    const run = new DailyRun(this.stage, this.coach(), {
      seed: this.context.daily.seed(),
      number,
      announce: this.announce,
      onSolved: (verdict, chosen, best) => {
        const first = this.saves.daily.load()[dateKey] === undefined;
        this.saves.daily.update((days) => ({
          ...days,
          [dateKey]: days[dateKey] === 'best' ? 'best' : verdict,
        }));
        let solved = this.records().dailySolved;
        if (first && verdict === 'best') {
          solved += 1;
          this.saves.records.update((r) => ({ ...cleanRecords(r), dailySolved: solved }));
        }
        const installed = this.install(packagesForDaily(solved));
        const receipt = this.context.reportResult({
          outcome: 'complete',
          score: verdict === 'best' ? 3 : verdict === 'close' ? 2 : 1,
          stats: { dailyBest: verdict === 'best' ? 1 : 0 },
          xpEvents: verdict === 'best' ? [{ id: 'daily-best', xp: 10 }] : [],
          daily: true,
          durationSeconds: run.seconds,
          presentation: 'game',
        });
        window.setTimeout(() => {
          if (this.run !== run) return;
          this.showResults(
            {
              title:
                verdict === 'best'
                  ? 'Best move found'
                  : verdict === 'close'
                    ? 'A close second'
                    : 'A new move learned',
              subtitle: `Daily Position #${number}`,
              lines: [`You played ${chosen}.`, `The best move: ${best}.`],
              receipt,
              packageTitles: titlesFor(installed, receipt),
              againLabel: 'Look again',
              share: true,
            },
            true,
          );
        }, 2600);
      },
    });
    this.run = run;
    this.again = () => this.beginDaily();
    run.start();
  }

  private async shareDaily(): Promise<void> {
    const day = this.saves.daily.load()[this.context.daily.dateKey()];
    if (!day) return;
    const outcome = await this.context.share(dailyShareText(this.context.daily.number(), day));
    this.announce(
      outcome === 'shared'
        ? 'Shared.'
        : outcome === 'copied'
          ? 'Copied: paste it anywhere.'
          : 'Sharing is not available here.',
    );
  }

  // —— results ——

  private showResults(model: ResultsModel, daily: boolean): void {
    this.results?.remove();
    this.context.pauseMenuItems([]);
    const card = resultsCard(model, {
      again: () => this.playAgain(),
      menu: () => this.showTitle(),
      hall: () => this.context.navigate('hall'),
      share: daily ? () => void this.shareDaily() : undefined,
    });
    this.results = card;
    // The card is a page as far as the Hall is concerned: Escape on it goes to the game menu.
    this.context.setScreen('page');
    this.stage.sheet.append(card);
    card.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true });
  }

  private install(ids: readonly string[]): string[] {
    const installed: string[] = [];
    for (const id of ids) if (this.context.installPackage(id)) installed.push(id);
    return installed;
  }

  private exposeTestHook(): void {
    window.__hw = {
      mode: () => this.root.dataset.mode ?? '',
      run: () => this.run,
      stage: () => this.stage,
      nextSeed: (seed) => (this.testSeed = seed),
      point: (own) => {
        const layout = this.stage.view.layout;
        if (own === 25) return checkerSpot(layout, 0, 25, 0, 1);
        if (own === 0)
          return { x: layout.tray.x + layout.tray.w / 2, y: layout.tray.y + layout.tray.h * 0.7 };
        const geometry = pointGeometry(layout, own);
        return {
          x: geometry.base.x,
          y: geometry.base.y - geometry.direction * layout.pointLength * 0.35,
        };
      },
    };
  }
}

function youOf(seats: readonly [SeatSpec, SeatSpec]): 0 | 1 | null {
  if (seats[0].kind === 'human' && seats[1].kind === 'ai') return 0;
  if (seats[1].kind === 'human' && seats[0].kind === 'ai') return 1;
  return null;
}

function continueLine(saved: SavedTable): string {
  const [a, b] = saved.seats;
  const what =
    saved.mode === 'table'
      ? 'Table for two'
      : saved.mode === 'classic'
        ? 'Classic notation'
        : `Match to ${saved.length}`;
  return `${what} · ${a.name} ${saved.match.score[0]}, ${b.name} ${saved.match.score[1]}`;
}

function verdictWords(verdict: DailyVerdict): string {
  return verdict === 'best'
    ? 'found the best move'
    : verdict === 'close'
      ? 'a close second'
      : 'learned a new move';
}

function titlesFor(installed: readonly string[], receipt: ResultReceipt): string[] {
  const ids = new Set([
    ...installed,
    ...receipt.packagesInstalled.map((key) => key.split('/').pop()!),
  ]);
  return PACKAGES.filter((p) => ids.has(p.id)).map((p) => p.title);
}
