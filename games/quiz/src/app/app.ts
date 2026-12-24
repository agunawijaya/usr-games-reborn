import type { GameContext } from '@usr-games/kit';
import { SHELVES, type Shelf, type Subject } from '../engine/bank';
import { type ClassicState, resumeClassic, saveClassic, startClassic } from '../engine/classic';
import { dailyTen } from '../engine/daily';
import type { Direction } from '../engine/directions';
import { mastery } from '../engine/learn';
import {
  MASTERED,
  PACKAGES,
  packagesForBlitz,
  packagesForClassic,
  packagesForDaily,
  packagesForLearn,
  packagesForParty,
  packagesForRecords,
  xpEventsForRound,
} from '../modes/packages';
import { clock, dailyShare } from '../modes/share';
import { type BlitzSummary, BlitzRun } from '../play/blitz-run';
import { type ClassicSummary, ClassicRun } from '../play/classic-run';
import { type DailySummary, DailyRun } from '../play/daily-run';
import { type LearnSummary, LearnRun } from '../play/learn-run';
import { lines } from '../play/lines';
import { type PartySummary, PartyRun } from '../play/party-run';
import {
  DEFAULT_KEYS,
  type KeyMap,
  type Outcome,
  type Round,
  type RoundHooks,
} from '../play/round';
import { Show } from '../play/show';
import { createShowSound, type ShowSound } from '../play/sound';
import { lookFor, type StudioLook } from '../render/look';
import { h } from '../ui/dom';
import {
  blitzScreen,
  classicScreen,
  dailyCells,
  dailyScreen,
  helpScreen,
  learnScreen,
  partyScreen,
  type ResultsAction,
  type ResultsModel,
  resultsScreen,
  type Screen,
  settingsScreen,
  titleCard,
  titleScreen,
} from './screens';
import {
  type DailyHistory,
  dailyFrom,
  learnFrom,
  openSaves,
  type Prefs,
  prefsFrom,
  type Records,
  recordsFrom,
  savedRoundFrom,
  type Saves,
} from './saves';
import { allSubjects, directionsOf, findDirection, headlineOf, subject } from './shelf';

/**
 * Either Way inside the Hall: the studio always on screen, the game menu and its pages laid over
 * it, a round run by one of the five modes, and the results card at the end. Everything the
 * game tells the Hall goes through the context: the title screen, results, packages, the Daily's
 * share line and the saves.
 */

/** What the browser tests may reach while the game runs on a development server. */
export interface QuizTestHook {
  phase(): string;
  /** The first spelling of the right answer to the question on the board. */
  answer(): string | null;
  /** The index of the right choice, when choices are showing. */
  rightChoice(): number | null;
  choosing(): boolean;
  speed(times: number): void;
  seed(seed: string): void;
}

declare global {
  interface Window {
    __ew?: QuizTestHook;
  }
}

function randomSeed(): string {
  const words = new Uint32Array(2);
  crypto.getRandomValues(words);
  return `${words[0]!.toString(36)}${words[1]!.toString(36)}`;
}

type LastRound =
  | { kind: 'classic' }
  | { kind: 'learn'; direction: Direction }
  | { kind: 'blitz' }
  | { kind: 'party' }
  | { kind: 'daily' };

export class QuizApp {
  private readonly root: HTMLElement;
  private readonly show: Show;
  private readonly sound: ShowSound;
  private readonly saves: Saves;
  private readonly live = h('div', {
    class: 'ew-sr',
    'aria-live': 'polite',
    'data-testid': 'ew-live',
  });
  private readonly offered = new Set<string>();
  private readonly stops: (() => void)[] = [];
  private screen: Screen | null = null;
  private rerender: (() => Screen) | null = null;
  private results: Screen | null = null;
  private run: Round | null = null;
  private titleFlipStop: (() => void) | null = null;
  private learnSubject: string | null = null;
  private blitzShelves: Shelf[] = [...SHELVES];
  private partyShelves: Shelf[] = [...SHELVES];
  private last: LastRound | null = null;
  private startedAt = 0;
  private roundRights = 0;
  private roundReversed = 0;
  private roundInstalled: string[] = [];
  private testSeed: string | null = null;

  constructor(
    host: HTMLElement,
    private readonly context: GameContext,
  ) {
    this.saves = openSaves(context);
    this.sound = createShowSound(context.audio);
    this.root = h('div', { class: 'ew-app', 'data-testid': 'ew-app', tabindex: '-1' });
    host.append(this.root);
    this.show = new Show({
      root: this.root,
      look: this.look(),
      reducedMotion: () => this.context.appearance().reducedMotion,
      sound: this.sound,
    });
    this.root.append(this.live);
    this.stops.push(
      context.onAppearanceChange(() => this.onLook()),
      context.onSettingsChange(() => context.audio.refresh()),
      context.onPause(() => this.pause()),
      context.onResume(() => this.resume()),
    );
    const resize = new ResizeObserver(() => this.show.resize());
    resize.observe(this.root);
    this.stops.push(() => resize.disconnect());
    const keys = (event: KeyboardEvent) => this.onKey(event);
    this.root.addEventListener('keydown', keys);
    this.stops.push(() => this.root.removeEventListener('keydown', keys));
    // A key pressed while focus has fallen out of the game (onto the page) still plays, unless the
    // Hall has a dialog or its pause menu open: it makes the game inert, and that key is the Hall's.
    const stray = (event: KeyboardEvent) => {
      if (event.target === document.body && !this.root.closest('[inert]')) keys(event);
    };
    document.addEventListener('keydown', stray);
    this.stops.push(() => document.removeEventListener('keydown', stray));
    this.showTitle();
    if (import.meta.env.DEV) this.exposeTestHook();
  }

  destroy(): void {
    this.clear();
    this.sound.stop();
    this.show.destroy();
    for (const stop of this.stops) stop();
    this.root.remove();
  }

  // —— looks, saves ——

  private look(): StudioLook {
    return lookFor(this.context.appearance().appearance === 'dark');
  }

  private prefs(): Prefs {
    return prefsFrom(this.saves.prefs.load());
  }

  private changePrefs(patch: Partial<Prefs>): void {
    this.saves.prefs.update((p) => ({ ...prefsFrom(p), ...patch }));
    this.rerenderScreen();
  }

  private records(): Records {
    return recordsFrom(this.saves.records.load());
  }

  private dailyHistory(): DailyHistory {
    return dailyFrom(this.saves.daily.load());
  }

  private onLook(): void {
    this.show.setLook(this.look());
    if (this.screen && this.rerender) this.rerenderScreen();
  }

  private announce = (text: string): void => {
    this.live.textContent = '';
    requestAnimationFrame(() => (this.live.textContent = text));
  };

  private pause(): void {
    this.show.pause();
    this.sound.murmur(false);
  }

  private resume(): void {
    this.show.resume();
    if (this.run) this.sound.murmur(true);
  }

  // —— screens ——

  private clear(): void {
    this.run?.destroy();
    this.run = null;
    this.titleFlipStop?.();
    this.titleFlipStop = null;
    this.screen?.element.remove();
    this.screen = null;
    this.rerender = null;
    this.results?.element.remove();
    this.results = null;
    this.show.clearTimers();
    this.show.spot(null);
    this.sound.murmur(false);
  }

  private display(screen: Screen, render?: () => Screen): void {
    this.screen = screen;
    this.rerender = render ?? null;
    this.root.dataset.mode = screen.isTitle ? 'title' : 'page';
    this.show.view.overlay.append(screen.element);
    this.context.setScreen(screen.isTitle ? 'title' : 'page');
    this.context.pauseMenuItems([]);
    screen.focus();
  }

  private rerenderScreen(): void {
    if (!this.rerender || !this.screen) return;
    const active = document.activeElement as HTMLElement | null;
    const testid = active?.dataset.testid;
    const fresh = this.rerender();
    this.screen.element.replaceWith(fresh.element);
    this.screen = fresh;
    const again = testid
      ? fresh.element.querySelector<HTMLElement>(`[data-testid="${testid}"]`)
      : null;
    if (again) again.focus({ preventScroll: true });
    else fresh.focus();
  }

  /** The studio between rounds: Ray at the lectern, the title card on the board. */
  private stageForMenus(onTitle: boolean): void {
    this.show.setLayout('solo');
    this.show.setSeats([]);
    this.show.setBaseMood('hosting');
    this.show.board.writeCustom(0, titleCard(false));
    this.show.board.writeCustom(1, titleCard(true));
    this.show.setCategories('Forwards', 'Backwards', false);
    this.show.setTicker(
      `${this.look().dark ? 'TONIGHT' : 'TODAY'} · ${allSubjects().length} SUBJECTS, EVERY ONE BOTH WAYS · DAILY TEN #${this.context.daily.number()} · ASK IT FORWARDS · ANSWER IT BACKWARDS`,
    );
    this.show.view.element.classList.toggle('is-paged', !onTitle);
  }

  showTitle(): void {
    this.clear();
    this.stageForMenus(true);
    this.show.say(lines.welcome(this.look().dark), 4);
    let backwards = false;
    const flip = () => {
      if (this.show.turning) return;
      backwards = !backwards;
      const hidden = this.show.board.visibleSide() === 0 ? 1 : 0;
      this.show.board.writeCustom(hidden, titleCard(backwards));
      this.show.turnBoard();
      this.show.setCategories(
        backwards ? 'Backwards' : 'Forwards',
        backwards ? 'Forwards' : 'Backwards',
        true,
      );
      this.show.setMood('flipping', 1.2);
    };
    const button = this.show.sign.flipButton;
    button.addEventListener('click', flip);
    this.titleFlipStop = () => button.removeEventListener('click', flip);
    this.display(
      titleScreen(this.titleModel(), {
        resume: () => this.resumeClassic(),
        classic: () => this.showClassic(),
        learn: () => this.showLearn(),
        blitz: () => this.showBlitz(),
        party: () => this.showParty(),
        daily: () => this.showDaily(),
        help: () => this.page(() => helpScreen(() => this.showTitle()), lines.page.help()),
        settings: () => this.showSettings(),
      }),
    );
  }

  private titleModel() {
    const prefs = this.prefs();
    const records = this.records();
    const saved = this.savedRound();
    const today = this.dailyHistory()[this.context.daily.dateKey()];
    const last = prefs.lastSubject ? subject(prefs.lastSubject) : null;
    const lastDirection = last ? this.classicDirection(last, prefs) : null;
    const wall = this.wallTiles();
    const mastered = wall.filter((tile) => tile.mastery >= MASTERED).length;
    return {
      resumeLine: saved
        ? `${saved.direction.subject.title} · ${saved.direction.ask.label} → ${saved.direction.answer.label} · question ${Math.min(saved.state.finished + 1, saved.state.options.length)} of ${saved.state.options.length}`
        : null,
      classicLine: lastDirection
        ? `${lastDirection.subject.title} · ${lastDirection.ask.label} → ${lastDirection.answer.label}`
        : 'Twenty questions on one subject',
      learnLine:
        mastered > 0
          ? `${mastered} of ${wall.length} ways round mastered`
          : 'What you miss comes back until it sticks',
      blitzLine:
        records.blitzRounds > 0
          ? `Best: ${records.bestBlitzRights} right · ${records.bestBlitzScore.toLocaleString('en')} points`
          : 'Sixty seconds, every subject',
      partyLine: 'Two to four players at the podiums',
      dailyNumber: this.context.daily.number(),
      dailyLine: today
        ? `Played: ${today.rights}/10 in ${clock(today.seconds)}`
        : 'The same ten for everyone today',
    };
  }

  private page(render: () => Screen, line: string): void {
    this.clear();
    this.stageForMenus(false);
    this.show.setBaseMood('asking');
    this.show.say(line, 3.5);
    this.display(render(), render);
  }

  // —— Classic ——

  private classicDirection(s: Subject, prefs: Prefs): Direction | null {
    const directions = directionsOf(s);
    return (
      directions.find(
        (d) => d.ask.index === prefs.lastAsk && d.answer.index === prefs.lastAnswer,
      ) ?? headlineOf(s)
    );
  }

  private showClassic(): void {
    const render = () => {
      const prefs = this.prefs();
      const subjects = allSubjects();
      const chosen = (prefs.lastSubject && subject(prefs.lastSubject)) || subjects[0]!;
      const direction = this.classicDirection(chosen, prefs)!;
      const pairs = new Map(
        directionsOf(chosen).map((d) => [
          `${d.ask.index}>${d.answer.index}`,
          { typed: d.typed, choice: d.choice, size: d.items.length },
        ]),
      );
      return classicScreen(
        {
          subjects: subjects.map((s) => ({
            id: s.id,
            title: s.title,
            shelf: s.shelf,
            size: s.rows.length,
          })),
          subject: chosen.id,
          columns: chosen.columns.map((c) => ({ index: c.index, label: c.label })),
          ask: direction.ask.index,
          answer: direction.answer.index,
          pairs,
          mode: prefs.answerMode,
          length: prefs.classicLength,
        },
        {
          subject: (id) => {
            const s = subject(id);
            const headline = s ? headlineOf(s) : null;
            this.changePrefs({
              lastSubject: id,
              lastAsk: headline?.ask.index ?? -1,
              lastAnswer: headline?.answer.index ?? -1,
            });
          },
          pair: (ask, answer) => {
            this.changePrefs({ lastSubject: chosen.id, lastAsk: ask, lastAnswer: answer });
            if (ask === direction.answer.index && answer === direction.ask.index) this.sound.flip();
          },
          mode: (mode) => this.changePrefs({ answerMode: mode }),
          length: (length) => this.changePrefs({ classicLength: length as 10 | 20 | 30 }),
          start: () => this.startClassic(),
          back: () => this.showTitle(),
        },
      );
    };
    this.page(render, lines.page.classic());
  }

  private startClassic(): void {
    const prefs = this.prefs();
    const chosen = (prefs.lastSubject && subject(prefs.lastSubject)) || allSubjects()[0]!;
    const direction = this.classicDirection(chosen, prefs);
    if (!direction) return;
    const mode = !direction.typed ? 'choice' : !direction.choice ? 'typed' : prefs.answerMode;
    const length = Math.min(prefs.classicLength, direction.items.length);
    const state = startClassic(direction, this.takeSeed(), { mode, length, tutorial: false });
    this.saves.prefs.update((p) => ({
      ...prefsFrom(p),
      lastSubject: chosen.id,
      lastAsk: direction.ask.index,
      lastAnswer: direction.answer.index,
    }));
    this.beginClassic(state);
  }

  private savedRound(): { direction: Direction; state: ClassicState } | null {
    const saved = savedRoundFrom(this.saves.round.load());
    if (!saved) return null;
    const direction = findDirection(saved.subject, saved.ask, saved.answer);
    if (!direction || direction.items.length !== saved.state.asked.length) return null;
    const state = resumeClassic(saved.state, direction);
    return state.current === null ? null : { direction, state };
  }

  private resumeClassic(): void {
    const saved = this.savedRound();
    if (!saved) return this.showTitle();
    this.beginClassic(saved.state);
  }

  private beginClassic(state: ClassicState): void {
    const directions = directionsOf(state.direction.subject);
    this.begin({ kind: 'classic' });
    const run = new ClassicRun(
      this.show,
      {
        ...this.roundHooks(),
        keep: (next) =>
          this.saves.round.save({
            subject: next.direction.subject.id,
            ask: next.direction.ask.index,
            answer: next.direction.answer.index,
            state: saveClassic(next),
            savedAt: new Date().toISOString(),
          }),
        ended: (summary) => this.finishClassic(summary),
      },
      state,
      directions,
    );
    this.startRun(run);
  }

  private finishClassic(summary: ClassicSummary): void {
    this.saves.round.save(null);
    const { tally } = summary;
    const records = this.saves.records.update((value) => {
      const r = recordsFrom(value);
      return {
        ...r,
        classicRounds: r.classicRounds + 1,
        bestClassicPercent: Math.max(r.bestClassicPercent, tally.percent),
      };
    });
    this.install(
      packagesForClassic({
        reveals: tally.reveals,
        finished: summary.finished,
        length: summary.length,
      }),
    );
    const receipt = this.report('classic', {
      score: tally.percent,
      xp: xpEventsForRound('classic', { rights: tally.rights, percent: tally.percent }),
    });
    const { direction } = summary;
    this.showResults({
      kicker: `Classic · ${direction.subject.title} · ${direction.ask.label} → ${direction.answer.label}`,
      title: lines.classicEnd(tally.percent),
      story: `${tally.rights} right of ${summary.finished}${tally.extraGuesses > 0 ? `, with ${tally.extraGuesses} extra ${tally.extraGuesses === 1 ? 'guess' : 'guesses'}` : ''}.`,
      figure: { value: `${tally.percent}%`, label: 'score' },
      stats: [
        { label: 'Rights', value: String(tally.rights) },
        { label: 'Wrongs', value: String(tally.wrongs) },
        { label: 'Extra guesses', value: String(tally.extraGuesses) },
        { label: 'Slips forgiven', value: String(tally.forgiven) },
        { label: 'Answers shown', value: String(tally.reveals) },
        { label: 'Flips', value: String(summary.flips) },
        { label: 'Best streak', value: String(summary.bestStreak) },
        { label: 'Best Classic score', value: `${records.bestClassicPercent}%` },
      ],
      footnotes: [
        ...this.receiptLines(receipt),
        'Score: rights out of rights, wrongs and extra guesses together, as the original counted.',
      ],
      actions: this.standardActions(() => this.startClassic()),
    });
  }

  // —— Learn ——

  private wallTiles() {
    const store = learnFrom(this.saves.learn.load());
    return allSubjects().flatMap((s) =>
      directionsOf(s).map((d) => ({
        subject: s.id,
        title: s.title,
        label: `${d.ask.label} → ${d.answer.label}`,
        mastery: mastery(store, d),
      })),
    );
  }

  private showLearn(): void {
    const render = () => {
      const store = learnFrom(this.saves.learn.load());
      const subjects = allSubjects();
      const chosen = (this.learnSubject && subject(this.learnSubject)) || subjects[0]!;
      const wall = this.wallTiles();
      const subjectMastery = new Map<string, number>();
      for (const s of subjects) {
        const tiles = wall.filter((tile) => tile.subject === s.id);
        subjectMastery.set(
          s.id,
          tiles.reduce((sum, tile) => sum + tile.mastery, 0) / Math.max(1, tiles.length),
        );
      }
      return learnScreen(
        {
          subjects: subjects.map((s) => ({
            id: s.id,
            title: s.title,
            shelf: s.shelf,
            size: s.rows.length,
          })),
          subject: chosen.id,
          pairs: directionsOf(chosen).map((d) => ({
            key: `${d.ask.index}>${d.answer.index}`,
            label: `${d.ask.label} → ${d.answer.label}`,
            mastery: mastery(store, d),
            size: d.items.length,
          })),
          wall,
          subjectMastery,
          mastered: wall.filter((tile) => tile.mastery >= MASTERED).length,
        },
        {
          subject: (id) => {
            this.learnSubject = id;
            this.rerenderScreen();
          },
          start: (key) => {
            const [ask, answer] = key.split('>').map(Number);
            const direction = findDirection(chosen.id, ask!, answer!);
            if (direction) this.beginLearn(direction);
          },
          back: () => this.showTitle(),
        },
      );
    };
    this.page(render, lines.page.learn());
  }

  private beginLearn(direction: Direction): void {
    this.learnSubject = direction.subject.id;
    this.begin({ kind: 'learn', direction });
    const run = new LearnRun(
      this.show,
      {
        ...this.roundHooks(),
        store: () => learnFrom(this.saves.learn.load()),
        record: (store) => this.saves.learn.save(store),
        today: () => this.context.daily.dateKey(),
        ended: (summary) => this.finishLearn(summary),
      },
      direction,
      this.prefs().answerMode,
      this.takeSeed(),
    );
    this.startRun(run);
  }

  private finishLearn(summary: LearnSummary): void {
    this.saves.records.update((value) => {
      const r = recordsFrom(value);
      return { ...r, learnAnswers: r.learnAnswers + summary.asked };
    });
    this.install(packagesForLearn(learnFrom(this.saves.learn.load()), allSubjects()));
    const receipt = this.report('learn', {
      score: summary.rights,
      xp: xpEventsForRound('learn', { rights: summary.rights }),
    });
    const { direction } = summary;
    const after = Math.round(summary.after * 100);
    const before = Math.round(summary.before * 100);
    this.showResults({
      kicker: `Learn · ${direction.subject.title} · ${direction.ask.label} → ${direction.answer.label}`,
      title: after > before ? `Mastery up to ${after} %` : `Mastery at ${after} %`,
      story: `${summary.rights} of ${summary.asked} known first time. Missed ones come back next session; known ones wait a few days.`,
      figure: { value: `${after}%`, label: 'mastery' },
      stats: [
        { label: 'Known first time', value: `${summary.rights} of ${summary.asked}` },
        { label: 'Mastery before', value: `${before} %` },
        { label: 'Mastery now', value: `${after} %` },
        { label: 'Best streak', value: String(summary.bestStreak) },
      ],
      footnotes: this.receiptLines(receipt),
      actions: this.standardActions(() => this.beginLearn(direction), 'Keep going'),
    });
  }

  // —— Blitz ——

  private subjectsOn(shelves: readonly Shelf[]): Subject[] {
    return allSubjects().filter((s) => shelves.includes(s.shelf));
  }

  private showBlitz(): void {
    const render = () => {
      const records = this.records();
      return blitzScreen(
        {
          shelves: SHELVES,
          chosen: this.blitzShelves,
          best:
            records.blitzRounds > 0
              ? { score: records.bestBlitzScore, rights: records.bestBlitzRights }
              : null,
        },
        {
          shelves: (shelves) => {
            this.blitzShelves = shelves;
            this.rerenderScreen();
          },
          start: () => this.beginBlitz(),
          back: () => this.showTitle(),
        },
      );
    };
    this.page(render, lines.page.blitz());
  }

  private beginBlitz(): void {
    this.begin({ kind: 'blitz' });
    const run = new BlitzRun(
      this.show,
      { ...this.roundHooks(), ended: (summary) => this.finishBlitz(summary) },
      this.subjectsOn(this.blitzShelves),
      this.takeSeed(),
    );
    this.startRun(run);
  }

  private finishBlitz(summary: BlitzSummary): void {
    const before = this.records();
    const records = this.saves.records.update((value) => {
      const r = recordsFrom(value);
      return {
        ...r,
        blitzRounds: r.blitzRounds + 1,
        bestBlitzScore: Math.max(r.bestBlitzScore, summary.score),
        bestBlitzRights: Math.max(r.bestBlitzRights, summary.rights),
      };
    });
    this.install(packagesForBlitz(summary.rights));
    const receipt = this.report('blitz', {
      score: summary.score,
      xp: xpEventsForRound('blitz', { rights: summary.rights }),
    });
    const best = summary.score > before.bestBlitzScore && before.blitzRounds > 0;
    this.showResults({
      kicker: 'Blitz · sixty seconds',
      title: best ? 'A new best!' : `${summary.rights} right`,
      story: `${summary.rights} right of ${summary.asked} asked, ${summary.typedRights} of them typed.`,
      figure: { value: summary.score.toLocaleString('en'), label: 'points' },
      stats: [
        { label: 'Right', value: String(summary.rights) },
        { label: 'Typed right', value: String(summary.typedRights) },
        { label: 'Asked the other way round', value: String(summary.reversedRights) },
        { label: 'Best streak', value: String(summary.bestStreak) },
        { label: 'Best Blitz', value: `${records.bestBlitzScore.toLocaleString('en')} points` },
      ],
      footnotes: this.receiptLines(receipt),
      actions: this.standardActions(() => this.beginBlitz()),
    });
  }

  // —— Party ——

  private showParty(): void {
    const render = () => {
      const prefs = this.prefs();
      return partyScreen(
        {
          players: prefs.partyPlayers,
          names: prefs.partyNames,
          colours: this.look().players,
          mode: prefs.partyMode,
          rounds: prefs.partyRounds,
          shelves: SHELVES,
          chosen: this.partyShelves,
        },
        {
          players: (partyPlayers) => this.changePrefs({ partyPlayers }),
          name: (index, name) => {
            const names = [...this.prefs().partyNames];
            names[index] = name;
            this.saves.prefs.update((p) => prefsFrom({ ...prefsFrom(p), partyNames: names }));
          },
          mode: (partyMode) => this.changePrefs({ partyMode }),
          rounds: (partyRounds) => this.changePrefs({ partyRounds }),
          shelves: (shelves) => {
            this.partyShelves = shelves;
            this.rerenderScreen();
          },
          start: () => this.beginParty(),
          back: () => this.showTitle(),
        },
      );
    };
    this.page(render, lines.page.party());
  }

  private beginParty(): void {
    // A name typed but not yet confirmed with Enter or Tab still counts.
    const fields = this.screen?.element.querySelectorAll<HTMLInputElement>('input[type="text"]');
    fields?.forEach((field) => field.dispatchEvent(new Event('change')));
    const prefs = this.prefs();
    const players = prefs.partyNames.slice(0, prefs.partyPlayers);
    this.begin({ kind: 'party' });
    const run = new PartyRun(
      this.show,
      { ...this.roundHooks(), ended: (summary) => this.finishParty(summary) },
      players,
      prefs.partyMode,
      prefs.partyRounds,
      this.subjectsOn(this.partyShelves),
      this.takeSeed(),
    );
    this.startRun(run);
  }

  private finishParty(summary: PartySummary): void {
    this.saves.records.update((value) => {
      const r = recordsFrom(value);
      return { ...r, parties: r.parties + 1 };
    });
    this.install(packagesForParty(summary.players.length));
    const receipt = this.report('party', {
      xp: xpEventsForRound('party', { rights: this.roundRights }),
    });
    const leaders = summary.standings.filter((s) => s.rank === 1);
    const top = summary.standings[0]!;
    const table = h(
      'ol',
      { class: 'ew-standings' },
      ...summary.standings.map((s) =>
        h(
          'li',
          { class: s.rank === 1 ? 'is-winner' : '' },
          h('span', { class: 'ew-standings__rank' }, String(s.rank)),
          h('span', {
            class: 'ew-standings__swatch',
            style: `background:${this.look().players[s.player]}`,
            'aria-hidden': 'true',
          }),
          h('span', { class: 'ew-standings__name' }, s.name),
          h('span', { class: 'ew-standings__score' }, `${s.score} points`),
          h('span', { class: 'ew-standings__rights' }, `${s.rights} right`),
        ),
      ),
    );
    this.showResults({
      kicker: `Party · ${summary.players.length} players`,
      title:
        leaders.length === 1
          ? `${leaders[0]!.name} wins!`
          : `A tie: ${leaders.map((l) => l.name).join(' and ')}`,
      story:
        'Points are scores only. Typed answers were worth 100, choices 60, and the other way round 20 more.',
      figure: { value: String(top.score), label: 'top score' },
      stats: [],
      extra: table,
      footnotes: this.receiptLines(receipt),
      actions: this.standardActions(() => this.beginParty()),
    });
  }

  // —— the Daily Ten ——

  private showDaily(): void {
    const dateKey = this.context.daily.dateKey();
    const render = () => {
      const history = this.dailyHistory();
      const today = history[dateKey];
      return dailyScreen(
        {
          number: this.context.daily.number(),
          dateLabel: new Date(`${dateKey}T12:00:00`).toLocaleDateString('en', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
          }),
          played: today
            ? {
                rights: today.rights,
                reversedRights: today.reversedRights,
                time: clock(today.seconds),
                cells: today.cells,
              }
            : null,
          days: Object.keys(history).length,
        },
        {
          play: () => this.beginDaily(),
          share: () => this.shareDaily(),
          back: () => this.showTitle(),
        },
      );
    };
    this.page(render, lines.page.daily());
  }

  private beginDaily(): void {
    if (this.dailyHistory()[this.context.daily.dateKey()]) return this.showDaily();
    this.begin({ kind: 'daily' });
    const run = new DailyRun(
      this.show,
      { ...this.roundHooks(), ended: (summary) => this.finishDaily(summary) },
      dailyTen(allSubjects(), this.context.daily.seed()),
      this.context.daily.number(),
    );
    this.startRun(run);
  }

  private finishDaily(summary: DailySummary): void {
    const dateKey = this.context.daily.dateKey();
    const history = this.saves.daily.update((value) => ({
      ...dailyFrom(value),
      [dateKey]: {
        number: this.context.daily.number(),
        rights: summary.rights,
        reversedRights: summary.reversedRights,
        seconds: summary.seconds,
        cells: [...summary.cells],
      },
    }));
    this.install([
      ...packagesForDaily(summary.rights),
      ...packagesForRecords(this.records(), history),
    ]);
    const perfect = summary.rights === 10;
    const receipt = this.report('daily', {
      score: summary.rights,
      xp: xpEventsForRound('daily', { rights: summary.rights, perfect }),
      daily: true,
    });
    const actions: ResultsAction[] = [
      { id: 'again', label: 'Try a Blitz', key: 'R', primary: true, run: () => this.beginBlitz() },
      { id: 'menu', label: 'Game menu', run: () => this.showTitle() },
      { id: 'hall', label: 'Back to the Hall', key: 'H', run: () => this.context.navigate('hall') },
      { id: 'share', label: 'Share', key: 'S', run: () => this.shareDaily() },
    ];
    this.showResults({
      kicker: `Daily Ten #${this.context.daily.number()}`,
      title: perfect ? 'Ten out of ten!' : `${summary.rights} out of 10`,
      story: `In ${clock(summary.seconds)}, with ${summary.reversedRights} asked the other way round answered right.`,
      figure: { value: `${summary.rights}/10`, label: 'right' },
      stats: [
        { label: 'Time', value: clock(summary.seconds) },
        { label: 'Typed right', value: String(summary.cells.filter((c) => c === 'typed').length) },
        {
          label: 'Chosen right',
          value: String(summary.cells.filter((c) => c === 'choice').length),
        },
        { label: 'Days played', value: String(Object.keys(history).length) },
      ],
      extra: dailyCells(summary.cells),
      footnotes: this.receiptLines(receipt),
      actions,
    });
  }

  private shareDaily(): void {
    const dateKey = this.context.daily.dateKey();
    const today = this.dailyHistory()[dateKey];
    if (today) void this.context.share(dailyShare(dateKey, today));
  }

  // —— Settings ——

  private showSettings(): void {
    const render = () => {
      const prefs = this.prefs();
      return settingsScreen(
        { answerMode: prefs.answerMode, chatter: prefs.chatter },
        {
          answerMode: (answerMode) => this.changePrefs({ answerMode }),
          chatter: (chatter) => this.changePrefs({ chatter }),
          hallSettings: () => this.context.openSettings(),
          forget: () => void this.context.forgetData().then((forgot) => forgot && this.showTitle()),
          back: () => this.showTitle(),
        },
      );
    };
    this.page(render, lines.page.settings());
  }

  // —— running a round ——

  private begin(last: LastRound): void {
    void this.context.audio.resume();
    this.clear();
    this.last = last;
    this.roundRights = 0;
    this.roundReversed = 0;
    this.roundInstalled = [];
    this.startedAt = performance.now();
    this.show.view.element.classList.remove('is-paged');
    this.root.dataset.mode = 'play';
    this.context.setScreen('play');
    this.context.pauseMenuItems([]);
  }

  private startRun(run: Round): void {
    this.run = run;
    this.sound.murmur(true);
    run.start();
    this.root.focus({ preventScroll: true });
    if (this.show.answer.element.hidden === false && !this.show.answer.input.disabled)
      this.show.answer.input.focus({ preventScroll: true });
  }

  private roundHooks(): RoundHooks {
    return {
      announce: this.announce,
      answered: (outcome) => this.onAnswered(outcome),
      quipHeard: (id) => {
        const records = this.saves.records.update((value) => {
          const r = recordsFrom(value);
          return r.quipsHeard.includes(id) ? r : { ...r, quipsHeard: [...r.quipsHeard, id] };
        });
        this.install(packagesForRecords(records, this.dailyHistory()));
      },
      chatter: () => this.prefs().chatter,
      keys: () => this.keyMap(),
    };
  }

  /** The flip and choice keys, with any remap the player made in the Hall's Settings. */
  private keyMap(): KeyMap {
    const remapped = this.context.settings().bindings?.[this.context.gameId] ?? {};
    return {
      flip: remapped.flip ?? DEFAULT_KEYS.flip,
      choices: DEFAULT_KEYS.choices.map((codes, i) => remapped[`choice-${i + 1}`] ?? codes),
    };
  }

  private onAnswered(outcome: Outcome): void {
    const reversed = outcome.correct && outcome.direction.reversed;
    if (outcome.correct) this.roundRights++;
    if (reversed) this.roundReversed++;
    const bard =
      outcome.correct &&
      outcome.direction.subject.id === 'shakespeare' &&
      outcome.direction.answer.label === 'Next line';
    const records = this.saves.records.update((value) => {
      const r = recordsFrom(value);
      return {
        ...r,
        rights: r.rights + (outcome.correct ? 1 : 0),
        reversedRights: r.reversedRights + (reversed ? 1 : 0),
        forgiven: r.forgiven + (outcome.kind === 'forgiven' ? 1 : 0),
        reveals: r.reveals + (outcome.kind === 'reveal' ? 1 : 0),
        bardLines: r.bardLines + (bard ? 1 : 0),
      };
    });
    this.install(packagesForRecords(records, this.dailyHistory()));
  }

  private install(ids: readonly string[]): void {
    for (const id of ids) {
      if (this.offered.has(id) || !PACKAGES.some((p) => p.id === id)) continue;
      this.offered.add(id);
      if (this.context.installPackage(id)) this.roundInstalled.push(id);
    }
  }

  private report(
    kind: 'classic' | 'learn' | 'blitz' | 'party' | 'daily',
    result: { score?: number; xp: { id: string; xp: number }[]; daily?: boolean },
  ) {
    return this.context.reportResult({
      outcome: 'complete',
      score: result.score,
      stats: {
        rights: this.roundRights,
        reversedRights: this.roundReversed,
        ...(kind === 'daily' ? { dailies: 1 } : {}),
      },
      xpEvents: result.xp,
      daily: result.daily,
      durationSeconds: Math.round((performance.now() - this.startedAt) / 1000),
      presentation: 'game',
    });
  }

  private receiptLines(receipt: { xpGained: number; packagesInstalled: string[] }): string[] {
    const lines: string[] = [];
    if (receipt.xpGained > 0) lines.push(`+${receipt.xpGained} XP`);
    for (const id of new Set([...this.roundInstalled, ...receipt.packagesInstalled])) {
      const pkg = PACKAGES.find((p) => p.id === id);
      if (pkg) lines.push(`Package installed: ${pkg.title}`);
    }
    return lines;
  }

  private standardActions(again: () => void, againLabel = 'Play again'): ResultsAction[] {
    return [
      { id: 'again', label: againLabel, key: 'R', primary: true, run: again },
      { id: 'menu', label: 'Game menu', run: () => this.showTitle() },
      { id: 'hall', label: 'Back to the Hall', key: 'H', run: () => this.context.navigate('hall') },
    ];
  }

  private showResults(model: ResultsModel): void {
    this.run?.destroy();
    this.run = null;
    this.sound.murmur(false);
    this.show.answer.element.hidden = true;
    this.show.sign.element.hidden = true;
    this.root.dataset.mode = 'results';
    this.show.view.element.classList.add('is-paged');
    this.context.setScreen('page');
    this.context.pauseMenuItems([]);
    const card = resultsScreen(model, () => this.showTitle());
    this.results = card;
    this.show.view.overlay.append(card.element);
    card.focus();
  }

  playAgain(): void {
    const last = this.last;
    if (!last) return this.showTitle();
    if (last.kind === 'classic') this.startClassic();
    else if (last.kind === 'learn') this.beginLearn(last.direction);
    else if (last.kind === 'blitz') this.beginBlitz();
    else if (last.kind === 'party') this.beginParty();
    else this.showDaily();
  }

  private takeSeed(): string {
    const seed = this.testSeed ?? randomSeed();
    this.testSeed = null;
    return seed;
  }

  // —— keys ——

  private onKey(event: KeyboardEvent): void {
    if (event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented) return;
    if (this.run && this.run.onKey(event)) event.preventDefault();
  }

  // —— the browser tests' hook ——

  private exposeTestHook(): void {
    window.__ew = {
      phase: () =>
        this.results
          ? 'results'
          : this.run
            ? 'play'
            : this.screen?.isTitle
              ? 'title'
              : this.screen
                ? 'page'
                : 'none',
      answer: () => this.run?.current?.item.answer.shown ?? null,
      rightChoice: () => {
        const current = this.run?.current;
        return current && this.run?.isChoosing ? current.correct : null;
      },
      choosing: () => this.run?.isChoosing ?? false,
      speed: (times) => {
        this.show.timeScale = times;
      },
      seed: (seed) => {
        this.testSeed = seed;
      },
    };
    this.stops.push(() => delete window.__ew);
  }
}
