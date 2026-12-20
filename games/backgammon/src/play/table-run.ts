import { createRng, restoreRng, type Rng } from '@usr-games/kit';
import type { Mind } from '../engine/ai/minds';
import { homePointsMade, longestPrime } from '../engine/ai/features';
import { BAR, other, pipCount, type Position, type Side } from '../engine/board';
import { type Note, noteOnPlay, noteOnRivalPlay, unbroken } from '../engine/coach';
import { openingRoll, rollDice } from '../engine/dice';
import {
  applyPlay,
  applyRoll,
  beginWithOpening,
  canDouble,
  CUBE_CEILING,
  type GameResult,
  type GameState,
  newGame,
  offerDouble,
  passDouble,
  resign,
  takeDouble,
} from '../engine/game';
import {
  cubeInPlayNext,
  isCrawfordGame,
  type MatchState,
  matchWinner,
  newMatch,
  pointsAway,
  recordGame,
} from '../engine/match';
import { applySteps, type Dice, legalPlays, type Play, type Step } from '../engine/moves';
import {
  completions,
  formatCompact,
  matchLegalPlay,
  parseNotation,
  resolveMoves,
} from '../engine/notation';
import { TurnPlan } from '../engine/turn';
import type { ActionButton, Banner, CoachNote, HudState, LogLine } from '../ui/hud';
import type { CoachClient } from './coach-client';
import { Hand } from './hand';
import { arrowsFor, describeRoll, isTyping } from './helpers';
import { mindFor, type SeatSpec } from './seats';
import type { TableStage } from './stage';
import { fromWire, toWire, type WirePosition } from './wire';

/**
 * One sitting at the table: a match against an opponent, a game between two people with the
 * gamekeeper watching, or the Classic notation challenge. The run is a plain async loop (open,
 * roll, move, pass the dice) that waits on the players: a person through the hand, the buttons,
 * the keys and the Notation box; an opponent through its mind (the Champion thinks in the
 * Coach's worker). Between turns it leaves a checkpoint, so a match can be picked up later.
 */

export type TableMode = 'match' | 'table' | 'classic';

export interface TableRunOptions {
  readonly mode: TableMode;
  readonly seats: readonly [SeatSpec, SeatSpec];
  readonly length: number;
  readonly cube: boolean;
  /** Whether the Coach may speak and hint at all (off in ranked matches and the Daily). */
  readonly coachAllowed: boolean;
  readonly coachOn: boolean;
  readonly seed: string;
  readonly saved?: SavedTable;
  checkpoint(saved: SavedTable | null): void;
  onGameEnd(summary: GameSummary): void;
  onFinish(summary: TableSummary): void;
  announce(text: string): void;
  setCoach(on: boolean): void;
}

/** What one finished game meant, for packages, stats and the results card. */
export interface GameSummary {
  readonly result: GameResult;
  /** The person's side against an opponent; null at a two-player table. */
  readonly you: Side | null;
  readonly cubeValue: number;
  /** The largest pip deficit the winner came back from. */
  readonly comeback: number;
  readonly typedOnly: boolean;
  readonly primeOfSix: boolean;
  readonly closeout: boolean;
  readonly barEscape: boolean;
  readonly checkersHome: number;
}

export interface TableSummary {
  readonly mode: TableMode;
  readonly match: MatchState;
  readonly winner: Side;
  readonly games: readonly GameSummary[];
  readonly seconds: number;
  readonly quit: boolean;
}

/** A match paused between turns: enough to set the table again exactly. */
export interface SavedTable {
  readonly mode: TableMode;
  readonly seats: readonly [SeatSpec, SeatSpec];
  readonly length: number;
  readonly cube: boolean;
  readonly coachAllowed: boolean;
  readonly seed: string;
  readonly match: MatchState;
  readonly game: {
    readonly position: WirePosition;
    readonly turn: Side;
    readonly cube: { value: number; owner: Side | null };
    readonly cubeInPlay: boolean;
    /** True when the next game has not started yet: the opening throw comes first. */
    readonly opening: boolean;
  };
  readonly log: readonly LogLine[];
  readonly rng: readonly [number, number, number, number];
  readonly seconds: number;
  readonly savedAt: string;
}

type Waiting =
  | { kind: 'pre-roll'; resolve: (choice: 'roll' | 'double') => void }
  | { kind: 'answer'; resolve: (take: boolean) => void }
  | { kind: 'move'; resolve: (play: Play) => void }
  | { kind: 'next'; resolve: () => void }
  | { kind: 'resign'; resolve: (sure: boolean) => void };

const THINK = 0.55;

export class TableRun {
  private match: MatchState;
  private state: GameState;
  private readonly rng: Rng;
  private readonly minds: [Mind | null, Mind | null];
  private readonly hand: Hand;
  private waiting: Waiting | null = null;
  private plan: TurnPlan | null = null;
  private busy = false;
  private log: LogLine[];
  private note: Note | null = null;
  private refusal: string | null = null;
  private hint: { text: string; steps: readonly Step[] } | null = null;
  private notationMessage: { text: string; tone: 'error' | 'info' } | null = null;
  private callout: HudState['callout'] = null;
  private banner: Banner | null = null;
  private coachOn: boolean;
  private stopped = false;
  private readonly started: number;
  private readonly secondsBefore: number;
  private readonly games: GameSummary[] = [];
  private gameTrack = freshTrack();
  private turnTyped = false;
  private turnByHand = false;
  private readonly stops: (() => void)[] = [];

  constructor(
    private readonly stage: TableStage,
    private readonly coach: CoachClient,
    private readonly options: TableRunOptions,
  ) {
    const saved = options.saved;
    this.rng = saved
      ? restoreRng([...saved.rng] as [number, number, number, number])
      : createRng(options.seed);
    this.match = saved?.match ?? newMatch(options.length, options.cube);
    this.state =
      saved && !saved.game.opening
        ? {
            ...newGame({
              cubeInPlay: saved.game.cubeInPlay,
              position: fromWire(saved.game.position),
              turn: saved.game.turn,
            }),
            cube: saved.game.cube,
          }
        : newGame({ cubeInPlay: cubeInPlayNext(this.match) });
    this.log = saved ? [...saved.log] : [];
    this.secondsBefore = saved?.seconds ?? 0;
    this.started = performance.now();
    this.coachOn = options.coachAllowed && options.coachOn;
    this.minds = [
      options.seats[0].kind === 'ai' ? mindFor(options.seats[0].level!) : null,
      options.seats[1].kind === 'ai' ? mindFor(options.seats[1].level!) : null,
    ];
    this.hand = new Hand({
      stage,
      plan: () => (this.busy || this.waiting?.kind !== 'move' ? null : this.plan),
      side: () => this.state.turn,
      play: (steps, dragged) => void this.playMove(steps, dragged, false),
      refuse: (reason) => this.refuse(reason),
      changed: () => this.refresh(),
    });
    const input = stage.hud.notationInput;
    const onInput = () => this.typed();
    const onKey = (event: KeyboardEvent) => this.notationKey(event);
    input.addEventListener('input', onInput);
    input.addEventListener('keydown', onKey);
    this.stops.push(() => {
      input.removeEventListener('input', onInput);
      input.removeEventListener('keydown', onKey);
    });
    stage.setPosition(this.state.position);
    this.showCube();
  }

  /** The person's side against an opponent, or null when two people share the table. */
  private get you(): Side | null {
    const [a, b] = this.options.seats;
    if (a.kind === 'human' && b.kind === 'ai') return 0;
    if (b.kind === 'human' && a.kind === 'ai') return 1;
    return null;
  }

  private get onlyNotation(): boolean {
    return this.options.mode === 'classic';
  }

  start(): void {
    void this.runMatch();
  }

  stop(): void {
    this.stopped = true;
    this.waiting = null;
    this.coach.cancel();
    this.hand.destroy();
    for (const stop of this.stops) stop();
  }

  setCoach(on: boolean): void {
    this.coachOn = this.options.coachAllowed && on;
    if (!this.coachOn) {
      this.hint = null;
      this.stage.arrows = [];
    }
    this.refresh();
  }

  get coachActive(): boolean {
    return this.coachOn;
  }

  /** Read through a method: a resignation can end the game while the loop is waiting. */
  private gameOver(): boolean {
    return this.state.phase === 'over';
  }

  /** Seconds spent at the table, across a resume. */
  private seconds(): number {
    return this.secondsBefore + Math.round((performance.now() - this.started) / 1000);
  }

  // —— the flow ——

  private async runMatch(): Promise<void> {
    while (!this.stopped && matchWinner(this.match) === null) {
      const result = await this.playGame();
      if (this.stopped || !result) return;
      const wasCrawford = isCrawfordGame(this.match);
      this.match = recordGame(this.match, result);
      const summary = this.summarise(result);
      this.games.push(summary);
      this.options.onGameEnd(summary);
      const winner = matchWinner(this.match);
      this.options.checkpoint(winner === null ? this.snapshotNextGame() : null);
      await this.ask<void>(
        (resolve) => ({ kind: 'next', resolve }),
        this.endBanner(result, winner, wasCrawford),
      );
      if (this.stopped) return;
      this.stage.clearCelebration();
      this.callout = null;
      if (winner === null) {
        this.state = newGame({ cubeInPlay: cubeInPlayNext(this.match) });
        this.log = [];
        this.note = null;
        this.gameTrack = freshTrack();
        this.stage.setPosition(this.state.position);
        this.stage.clearDice();
        this.showCube();
      }
    }
    if (this.stopped) return;
    this.options.onFinish({
      mode: this.options.mode,
      match: this.match,
      winner: matchWinner(this.match)!,
      games: this.games,
      seconds: this.seconds(),
      quit: false,
    });
  }

  private async playGame(): Promise<GameResult | null> {
    if (this.state.phase === 'opening') await this.opening();
    while (!this.stopped && this.state.phase !== 'over') {
      if (this.state.phase === 'roll') {
        this.options.checkpoint(this.snapshot());
        const rolled = await this.beforeRoll();
        if (!rolled) continue;
      }
      if (this.state.phase === 'move') await this.moveTurn();
    }
    if (this.stopped || !this.state.result) return null;
    await this.finishGame(this.state.result);
    return this.state.result;
  }

  private async opening(): Promise<void> {
    const opening = openingRoll(this.rng);
    const names = this.options.seats.map((seat) => seat.name);
    this.refresh();
    await this.stage.throwDice(
      [opening.dice[0], opening.dice[1]],
      opening.starter,
      this.diceSeed(),
    );
    if (this.stopped) return;
    this.state = beginWithOpening(this.state, opening.starter, opening.dice);
    const who = names[opening.starter]!;
    const line = `${who === 'You' ? 'You start' : `${who} starts`} with ${describeRoll(opening.dice)}.`;
    this.options.announce(line);
    this.note = {
      lead: line,
      detail: 'The higher opening die goes first and plays both numbers.',
      facts: [],
    };
  }

  /** The side on roll may turn the cube first; returns true once the dice are rolled. */
  private async beforeRoll(): Promise<boolean> {
    const side = this.state.turn;
    const mind = this.minds[side];
    let doubles = false;
    if (canDouble(this.state)) {
      if (mind) {
        await this.stage.wait(THINK * 0.6);
        doubles = mind.wantsToDouble(this.cubeView(side, side), this.rng);
      } else {
        doubles =
          (await this.ask<'roll' | 'double'>((resolve) => ({ kind: 'pre-roll', resolve }))) ===
          'double';
      }
    } else if (!mind) {
      await this.ask<'roll' | 'double'>((resolve) => ({ kind: 'pre-roll', resolve }));
    }
    if (this.stopped || this.gameOver()) return false;
    if (doubles) {
      await this.offer(side);
      if (this.state.phase === 'over') return false;
    }
    const dice = rollDice(this.rng);
    this.stage.clearDice();
    this.refresh();
    await this.stage.throwDice([dice[0], dice[1]], side, this.diceSeed());
    if (this.stopped) return false;
    this.state = applyRoll(this.state, dice);
    this.refresh();
    return true;
  }

  private async offer(doubler: Side): Promise<void> {
    const taker = other(doubler);
    this.state = offerDouble(this.state);
    if (this.stage.cube) this.stage.cube = { ...this.stage.cube, offer: 1 };
    this.stage.sound.cube();
    const doublerName = this.options.seats[doubler].name;
    const next = this.state.cube.value * 2;
    let takes: boolean;
    const takerMind = this.minds[taker];
    if (takerMind) {
      this.callout = this.overBoard(
        `${doublerName === 'You' ? 'You offer' : `${doublerName} offers`} the cube at ${next}`,
      );
      this.refresh();
      await this.stage.wait(THINK * 1.6);
      takes = takerMind.takes(this.cubeView(taker, doubler), this.rng);
    } else {
      takes = await this.ask<boolean>((resolve) => ({ kind: 'answer', resolve }), {
        title: `${doublerName === 'You' ? 'You offer' : `${doublerName} offers`} the cube at ${next}`,
        detail: `Take, and this game is worth ${next} match points from here on. Pass, and ${doublerName === 'You' ? 'you win' : `${doublerName} wins`} this game now for ${this.state.cube.value}.`,
        actions: [
          { id: 'take', label: 'Take', key: 'T', primary: true },
          { id: 'pass', label: 'Pass', key: 'P' },
        ],
      });
    }
    if (this.stopped) return;
    const takerName = this.options.seats[taker].name;
    if (takes) {
      this.state = takeDouble(this.state);
      this.note = {
        lead: `${takerName === 'You' ? 'You take' : `${takerName} takes`}: the cube is at ${this.state.cube.value}.`,
        detail: `This game now counts ${this.state.cube.value} match points, and ${takerName === 'You' ? 'you hold' : `${takerName} holds`} the cube.`,
        facts: [],
      };
    } else {
      this.state = passDouble(this.state);
      this.note = {
        lead: `${takerName === 'You' ? 'You pass' : `${takerName} passes`}.`,
        detail: `${doublerName === 'You' ? 'You win' : `${doublerName} wins`} the game for ${this.state.cube.value}.`,
        facts: [],
      };
    }
    this.callout = null;
    this.stage.sound.cube();
    this.showCube();
    this.refresh();
  }

  private async moveTurn(): Promise<void> {
    const side = this.state.turn;
    const before = this.state.position;
    const dice = this.state.dice!;
    const mind = this.minds[side];
    let play: Play;
    if (mind) {
      play = await this.opponentPlay(mind, side, before, dice);
      if (this.stopped) return;
      await this.stage.wait(THINK * 0.5);
    } else {
      this.plan = new TurnPlan(before, side, dice);
      this.turnTyped = false;
      this.turnByHand = false;
      this.hint = null;
      this.refusal = null;
      this.notationMessage = null;
      this.stage.cursor = null;
      play = await this.ask<Play>((resolve) => ({ kind: 'move', resolve }));
      this.hand.clear();
      this.plan = null;
      this.stage.arrows = [];
      this.stage.cursor = null;
      // A resignation answers the move with nothing: the game is already over.
      if (this.stopped || this.gameOver()) {
        this.stage.setPosition(this.state.position);
        return;
      }
    }
    this.track(side, before, play);
    this.state = applyPlay(this.state, play);
    this.stage.setPosition(this.state.position);
    this.stage.clearDice();
    this.recordTurn(side, dice, play, before);
    this.refresh();
  }

  private async opponentPlay(mind: Mind, side: Side, before: Position, dice: Dice): Promise<Play> {
    const plays = legalPlays(before, side, dice);
    let steps: readonly Step[];
    if (plays.length === 1) steps = plays[0]!.steps;
    else if (mind.level === 'champion') steps = await this.coach.choose(before, side, dice);
    else steps = mind.choosePlay(before, side, dice, plays, this.rng).steps;
    const played = matchLegalPlay({ position: before, side, dice }, steps) ?? plays[0]!;
    await this.stage.wait(THINK);
    for (const step of played.steps) {
      if (this.stopped) break;
      await this.stage.fly(side, step);
      this.markDice(dice, played.steps.slice(0, played.steps.indexOf(step) + 1));
      await this.stage.wait(0.12);
    }
    return { steps: played.steps, result: played.result };
  }

  private async finishGame(result: GameResult): Promise<void> {
    const winnerName = this.options.seats[result.winner].name;
    if (result.kind !== 'passed') {
      const gammon = result.kind === 'gammon' || result.kind === 'backgammon';
      this.callout = this.overBoard(
        'Home!',
        gammon
          ? `${result.kind === 'gammon' ? 'Gammon' : 'Backgammon'} — ${result.points} points`
          : undefined,
      );
      this.refresh();
      this.options.announce(
        `${winnerName === 'You' ? 'You bring' : `${winnerName} brings`} all fifteen home.`,
      );
      await this.stage.celebrate(gammon);
    }
  }

  // —— waiting on people ——

  private ask<T>(
    make: (resolve: (value: T) => void) => Waiting,
    banner: Banner | null = null,
  ): Promise<T> {
    return new Promise<T>((resolve) => {
      this.waiting = make((value: T) => {
        this.waiting = null;
        this.banner = null;
        this.refresh();
        resolve(value);
      });
      this.banner = banner;
      this.refresh();
    });
  }

  /** A button or its key. */
  action(id: string): void {
    const waiting = this.waiting;
    if (!waiting || this.busy) return;
    if (waiting.kind === 'pre-roll') {
      if (id === 'roll') waiting.resolve('roll');
      if (id === 'double' && canDouble(this.state) && this.options.cube) waiting.resolve('double');
      if (id === 'resign') void this.confirmResign();
    } else if (waiting.kind === 'answer') {
      if (id === 'take') waiting.resolve(true);
      if (id === 'pass') waiting.resolve(false);
    } else if (waiting.kind === 'next') {
      if (id === 'next') waiting.resolve();
    } else if (waiting.kind === 'resign') {
      if (id === 'resign-yes') waiting.resolve(true);
      if (id === 'resign-no') waiting.resolve(false);
    } else if (waiting.kind === 'move') {
      if (id === 'confirm' && this.plan?.complete) this.confirm(waiting);
      if (id === 'undo') this.undo();
      if (id === 'hint') void this.askCoach();
    }
  }

  private confirm(waiting: Extract<Waiting, { kind: 'move' }>): void {
    const play = this.plan?.play();
    if (!play) return;
    waiting.resolve(play);
  }

  key(event: KeyboardEvent): boolean {
    if (this.stopped || isTyping(event) || event.ctrlKey || event.metaKey || event.altKey) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
        this.action('undo');
        return true;
      }
      return false;
    }
    const kind = this.waiting?.kind;
    if (kind === 'move' && !this.onlyNotation && this.hand.key(event)) return true;
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (kind === 'pre-roll') {
      if (key === ' ') return this.press('roll');
      if (key === 'd') return this.press('double');
    }
    if (kind === 'answer') {
      if (key === 't') return this.press('take');
      if (key === 'p') return this.press('pass');
    }
    if (kind === 'next' && key === 'Enter') return this.press('next');
    if (kind === 'resign') {
      if (key === 'y') return this.press('resign-yes');
      if (key === 'n') return this.press('resign-no');
    }
    if (kind === 'move') {
      if (key === 'Enter') return this.press('confirm');
      if (key === 'z') return this.press('undo');
      if (key === 'h' && this.coachOn) return this.press('hint');
    }
    if (key === 'n' && (kind === 'move' || kind === 'pre-roll')) {
      this.stage.hud.notationInput.focus();
      return true;
    }
    return false;
  }

  private press(id: string): boolean {
    this.action(id);
    return true;
  }

  // —— a person's move ——

  private async playMove(steps: readonly Step[], dragged: boolean, typed: boolean): Promise<void> {
    const plan = this.plan;
    if (!plan || this.busy) return;
    this.busy = true;
    this.refusal = null;
    this.hint = null;
    this.stage.arrows = [];
    if (typed) this.turnTyped = true;
    else this.turnByHand = true;
    const side = this.state.turn;
    plan.move(steps);
    if (dragged) {
      this.stage.setPosition(plan.position);
      const last = steps.at(-1)!;
      if (last.to === 0) this.stage.sound.tray();
      else this.stage.sound.checker(steps.some((step) => step.hit));
    } else {
      for (const step of steps) await this.stage.fly(side, step, true);
    }
    this.stage.setPosition(plan.position);
    this.markDice(plan.dice, plan.steps);
    this.busy = false;
    this.hand.paint();
    this.refresh();
  }

  private undo(): void {
    const plan = this.plan;
    if (!plan || this.busy || !plan.undo()) return;
    this.hand.clear();
    this.refusal = null;
    this.stage.setPosition(plan.position);
    this.markDice(plan.dice, plan.steps);
    this.stage.sound.pickUp();
    this.refresh();
  }

  private refuse(reason: string): void {
    this.refusal = reason;
    this.stage.sound.refuse();
    this.options.announce(reason);
    this.refresh();
  }

  private async askCoach(): Promise<void> {
    const plan = this.plan;
    if (!plan || !this.coachOn) return;
    const side = this.state.turn;
    this.hint = { text: 'The coach is thinking…', steps: [] };
    this.refresh();
    const ranked = await this.coach.rank(
      plan.start,
      side,
      plan.dice,
      `${this.options.seed}:hint:${this.log.length}`,
    );
    if (this.plan !== plan || !ranked[0]) return;
    const best = ranked[0];
    const text =
      best.steps.length === 0
        ? 'There is no move to make with this roll.'
        : `The coach would play ${unbroken(formatCompact(best.steps))}.`;
    this.hint = { text, steps: best.steps };
    this.stage.arrows = arrowsFor(this.stage.view.layout, plan.start, side, best.steps);
    this.options.announce(text);
    this.refresh();
  }

  // —— the Notation box ——

  private typed(): void {
    this.notationMessage = null;
    this.refresh();
  }

  private notationKey(event: KeyboardEvent): void {
    const input = this.stage.hud.notationInput;
    if (event.key === 'Tab' && !event.shiftKey) {
      const first = this.notationHints()[0];
      if (first) {
        event.preventDefault();
        input.value = first;
        this.typed();
      }
      return;
    }
    if (event.key === 'Escape') {
      input.blur();
      return;
    }
    if (event.key !== 'Enter') return;
    event.preventDefault();
    this.submitNotation(input.value);
  }

  private notationHints(): string[] {
    const plan = this.plan;
    if (!plan || this.waiting?.kind !== 'move') return [];
    return completions(
      { position: plan.start, side: plan.side, dice: plan.dice },
      this.stage.hud.notationInput.value,
    ).slice(0, 6);
  }

  private submitNotation(text: string): void {
    const plan = this.plan;
    const waiting = this.waiting;
    if (!plan || waiting?.kind !== 'move' || this.busy) {
      this.notationMessage = { text: 'Wait for your roll, then type your move.', tone: 'info' };
      return this.refresh();
    }
    if (text.trim() === '' && plan.noMove) return this.confirm(waiting);
    const parsed = parseNotation(text);
    if (!parsed.ok) return this.notationError(parsed.error.message);
    const turn = { position: plan.start, side: plan.side, dice: plan.dice };
    const resolved = resolveMoves(turn, parsed.moves);
    if (!resolved.ok) return this.notationError(resolved.error.message);
    plan.reset();
    for (const step of resolved.steps) {
      if (
        !plan
          .nextSteps()
          .some((s) => s.from === step.from && s.to === step.to && s.die === step.die)
      ) {
        plan.reset();
        this.stage.setPosition(plan.start);
        return this.notationError(
          'That order strands a die the rules make you play; try the other die first.',
        );
      }
      plan.move([step]);
    }
    this.turnTyped = true;
    this.stage.setPosition(plan.position);
    this.markDice(plan.dice, plan.steps);
    this.stage.sound.checker(resolved.steps.some((step) => step.hit));
    if (plan.complete && matchLegalPlay(turn, plan.steps)) {
      this.stage.hud.notationInput.value = '';
      this.notationMessage = null;
      return this.confirm(waiting);
    }
    const left = plan.diceLeft;
    this.notationMessage = {
      text: `Still to play: ${left.join(' and ')}. Type the rest, or move by hand.`,
      tone: 'info',
    };
    this.refresh();
  }

  private notationError(message: string): void {
    this.notationMessage = { text: message, tone: 'error' };
    this.stage.sound.refuse();
    this.options.announce(message);
    this.refresh();
  }

  // —— resigning ——

  private async confirmResign(): Promise<void> {
    if (this.waiting?.kind !== 'pre-roll' && this.waiting?.kind !== 'move') return;
    const previous = this.waiting;
    const winner = this.options.seats[other(this.state.turn)].name;
    const sure = await new Promise<boolean>((resolve) => {
      this.waiting = { kind: 'resign', resolve };
      this.banner = {
        title: 'Resign this game?',
        detail: `${winner} scores ${this.state.cube.value} match ${this.state.cube.value === 1 ? 'point' : 'points'}, the cube’s value.`,
        actions: [
          { id: 'resign-no', label: 'Keep playing', key: 'N' },
          { id: 'resign-yes', label: 'Resign', key: 'Y', primary: true },
        ],
      };
      this.refresh();
    });
    this.banner = null;
    this.waiting = previous;
    if (sure) {
      const start = this.plan?.start ?? this.state.position;
      this.state = resign(this.state, this.state.turn);
      // The loop is waiting on the old question: answer it so it sees the game is over.
      if (previous.kind === 'pre-roll') previous.resolve('roll');
      else previous.resolve({ steps: [], result: start });
    }
    this.refresh();
  }

  /** Resign from the pause menu, at any point where the person could act. */
  resignFromMenu(): void {
    if (this.waiting?.kind === 'pre-roll' || this.waiting?.kind === 'move')
      void this.confirmResign();
  }

  // —— records ——

  private recordTurn(side: Side, dice: Dice, play: Play, before: Position): void {
    const name = this.options.seats[side].name;
    this.log.push({
      who: name,
      dice: `${dice[0]}-${dice[1]}`,
      move: play.steps.length === 0 ? 'no move' : formatCompact(play.steps),
      mine: this.you === null ? side === 0 : side === this.you,
    });
    const mover = this.options.seats[side];
    if (mover.kind === 'ai') {
      this.note = noteOnRivalPlay(before, play.result, side, play.steps, name);
    } else {
      const note = noteOnPlay(before, play.result, side, play.steps);
      this.note = this.you === null ? { ...note, lead: `${name}: ${note.lead}` } : note;
      if (this.coachOn && play.steps.length > 0) void this.review(before, side, dice, play);
    }
    this.options.announce(
      `${name} ${dice[0]}-${dice[1]}: ${play.steps.length === 0 ? 'no move' : formatCompact(play.steps)}.`,
    );
  }

  /** After a person's move the coach checks it against its own pick, quietly. */
  private async review(before: Position, side: Side, dice: Dice, play: Play): Promise<void> {
    const note = this.note;
    const ranked = await this.coach.rank(
      before,
      side,
      dice,
      `${this.options.seed}:review:${this.log.length}`,
    );
    if (this.note !== note || !note || ranked.length < 2) return;
    const chosen = applySteps(before, side, play.steps);
    const mine = ranked.find((entry) => samePlace(applySteps(before, side, entry.steps), chosen));
    const best = ranked[0]!;
    if (!mine || mine === best || best.equity - mine.equity < 0.03) {
      this.note = {
        ...note,
        facts: [...note.facts.slice(0, 3), { text: 'The coach’s pick too', tone: 'good' }],
      };
    } else {
      this.note = {
        ...note,
        detail: `${note.detail} The coach would have played ${unbroken(formatCompact(best.steps))}.`,
      };
    }
    this.refresh();
  }

  private track(side: Side, before: Position, play: Play): void {
    const track = this.gameTrack;
    for (const s of [0, 1] as const) {
      const behind = pipCount(play.result.sides[s]) - pipCount(play.result.sides[other(s)]);
      track.behind[s] = Math.max(track.behind[s], behind);
    }
    if (this.options.seats[side].kind !== 'human') return;
    const mine = play.result.sides[side];
    if (longestPrime(mine).length >= 6) track.prime[side] = true;
    if (homePointsMade(mine) === 6 && play.result.sides[other(side)][BAR]! > 0)
      track.closeout[side] = true;
    const entered = play.steps.some((step) => step.from === BAR);
    if (entered && homePointsMade(before.sides[other(side)]) >= 5) track.barEscape[side] = true;
    if (play.steps.length > 0) {
      if (this.turnByHand) track.byHand[side] = true;
      else if (this.turnTyped) track.typed[side] = true;
    }
  }

  private summarise(result: GameResult): GameSummary {
    const track = this.gameTrack;
    const you = this.you;
    const side = you ?? result.winner;
    return {
      result,
      you,
      cubeValue: this.state.cube.value,
      comeback: track.behind[result.winner],
      typedOnly: track.typed[side] && !track.byHand[side],
      primeOfSix: track.prime[side],
      closeout: track.closeout[side],
      barEscape: track.barEscape[side],
      checkersHome: this.state.position.sides[side][0]!,
    };
  }

  // —— checkpoints ——

  private snapshot(): SavedTable {
    return {
      mode: this.options.mode,
      seats: this.options.seats,
      length: this.match.length,
      cube: this.options.cube,
      coachAllowed: this.options.coachAllowed,
      seed: this.options.seed,
      match: this.match,
      game: {
        position: toWire(this.state.position),
        turn: this.state.turn,
        cube: this.state.cube,
        cubeInPlay: this.state.cubeInPlay,
        opening: false,
      },
      log: this.log,
      rng: this.rng.state() as [number, number, number, number],
      seconds: this.seconds(),
      savedAt: new Date().toISOString(),
    };
  }

  /** Between games the checkpoint is the fresh opening of the next one. */
  private snapshotNextGame(): SavedTable {
    const saved = this.snapshot();
    return {
      ...saved,
      game: { ...saved.game, cube: { value: 1, owner: null }, opening: true },
      log: [],
    };
  }

  // —— what the panels show ——

  private cubeView(side: Side, onRoll: Side) {
    const away = this.match.length > 1 ? pointsAway(this.match) : ([Infinity, Infinity] as const);
    return { position: this.state.position, side, onRoll, cubeValue: this.state.cube.value, away };
  }

  /** With the cube switched off it leaves the table altogether. */
  private showCube(): void {
    this.stage.cube = this.options.cube
      ? { value: this.state.cube.value, owner: this.state.cube.owner, offer: 0 }
      : null;
  }

  private markDice(dice: Dice, steps: readonly Step[]): void {
    const used = steps.length;
    if (dice[0] === dice[1]) this.stage.setDiceUsed([used >= 2, used >= 4]);
    else {
      const usedDice = steps.map((step) => step.die);
      this.stage.setDiceUsed([usedDice.includes(dice[0]), usedDice.includes(dice[1])]);
    }
  }

  private diceSeed(): string {
    return `${this.options.seed}:throw:${this.match.games.length}:${this.log.length}`;
  }

  private overBoard(text: string, detail?: string): HudState['callout'] {
    const layout = this.stage.view.layout;
    const sheet = this.stage.view.sheet;
    return {
      text,
      detail,
      x: (layout.leftField.x + layout.leftField.w / 2 - sheet.x) / sheet.scale,
      y: (layout.midY - sheet.y) / sheet.scale,
    };
  }

  private endBanner(result: GameResult, winner: Side | null, wasCrawford: boolean): Banner {
    const name = this.options.seats[result.winner].name;
    const you = name === 'You';
    const kind =
      result.kind === 'gammon' ? ' a gammon' : result.kind === 'backgammon' ? ' a backgammon' : '';
    const title = you ? `You win${kind}!` : `${name} wins${kind}`;
    const points = `${result.points} ${result.points === 1 ? 'point' : 'points'}`;
    const score = this.options.seats
      .map((seat, i) => `${seat.name} ${this.match.score[i]}`)
      .join(', ');
    const crawford =
      !wasCrawford && isCrawfordGame(this.match) ? ' Next is the Crawford game: no cube.' : '';
    const detail =
      this.match.length === 1
        ? points
        : `${points} · ${score} (to ${this.match.length}).${crawford}`;
    return {
      title,
      detail,
      actions: [
        {
          id: 'next',
          label: winner === null ? 'Next game' : 'See how it went',
          key: 'Enter',
          primary: true,
        },
      ],
    };
  }

  refresh(): void {
    if (this.stopped) return;
    this.stage.hud.update(this.hudState());
  }

  private hudState(): HudState {
    const seats = this.options.seats;
    const position = this.stage.position;
    const turn = this.state.turn;
    const card = (side: Side) => ({
      name: seats[side].name,
      role: this.roleLine(side),
      pips: pipCount(position.sides[side]),
      onTurn: this.state.phase !== 'over' && this.state.phase !== 'opening' && turn === side,
    });
    return {
      rival: card(1),
      you: card(0),
      coach: this.coachCard(),
      log: this.log,
      notation: {
        text: '',
        hints: this.notationHints(),
        visible: true,
        message: this.notationMessage ?? undefined,
        idle: this.waiting?.kind !== 'move',
      },
      actions: this.actionButtons(),
      pad: {
        title: this.match.length === 1 ? 'One game' : `Match to ${this.match.length}`,
        rows: seats.map((seat, i) => ({ name: seat.name, score: this.match.score[i]! })),
        note: this.padNote(),
      },
      callout: this.callout,
      banner: this.banner,
    };
  }

  private roleLine(side: Side): string {
    const seat = this.options.seats[side];
    if (this.state.turn === side && this.state.phase === 'move' && this.state.dice) {
      if (seat.kind === 'ai') return `Thinking about ${describeRoll(this.state.dice)}`;
      return `To play ${describeRoll(this.state.dice)}`;
    }
    if (this.state.turn === side && this.state.phase === 'roll')
      return seat.kind === 'ai' ? 'About to roll' : 'Your roll';
    return seat.role;
  }

  private padNote(): string {
    if (this.match.length === 1 && this.options.mode === 'match')
      return 'No cube in a one-point game';
    if (!this.options.cube) return 'Cube off';
    if (!this.state.cubeInPlay)
      return isCrawfordGame(this.match) ? 'Crawford game: no cube' : 'No cube this game';
    const cube = this.state.cube;
    if (cube.owner === null)
      return cube.value === 1 ? 'Cube in the middle' : `Cube at ${cube.value}`;
    return `Cube at ${cube.value}, ${this.options.seats[cube.owner].name === 'You' ? 'yours' : `${this.options.seats[cube.owner].name}’s`}`;
  }

  private coachCard(): CoachNote {
    const twoPlayers = this.you === null;
    const title = this.coachOn ? 'Coach' : 'Gamekeeper';
    const askable = this.coachOn && this.waiting?.kind === 'move' && !this.busy;
    if (this.refusal) {
      return {
        title,
        on: this.coachOn,
        state: twoPlayers ? 'Rules' : undefined,
        askable,
        lead: 'Not there.',
        detail: this.refusal,
        facts: [],
      };
    }
    if (this.hint) {
      return {
        title,
        on: true,
        askable: false,
        lead: this.hint.text,
        detail: 'The arrows show each checker’s path. Play it, or your own idea.',
        facts: [],
      };
    }
    const note = this.note ?? { lead: 'Roll to begin.', detail: '', facts: [] };
    if (!this.coachOn) {
      // Without the coach, the gamekeeper reports what happened, without advice or odds.
      return {
        title,
        on: false,
        state: twoPlayers ? 'Rules' : 'Off',
        askable: false,
        lead: note.lead,
        detail: twoPlayers ? note.detail : '',
        facts: [],
      };
    }
    return { title, on: true, askable, lead: note.lead, detail: note.detail, facts: note.facts };
  }

  private actionButtons(): ActionButton[] {
    const waiting = this.waiting?.kind;
    const side = this.state.turn;
    const human = this.options.seats[side].kind === 'human';
    if (waiting === 'move' && this.plan) {
      const plan = this.plan;
      const left = plan.stepsNeeded - plan.steps.length;
      return [
        {
          id: 'undo',
          label: 'Undo',
          key: 'Z',
          reason: plan.steps.length === 0 ? 'Nothing moved yet' : undefined,
        },
        {
          id: 'confirm',
          label: plan.noMove ? 'Pass the dice' : 'Confirm',
          key: 'Enter',
          primary: true,
          reason: plan.complete
            ? undefined
            : `${left} ${left === 1 ? 'die' : 'dice'} still to play`,
        },
      ];
    }
    const roll: ActionButton = {
      id: 'roll',
      label: 'Roll',
      key: 'Space',
      primary: true,
      reason: waiting === 'pre-roll' ? undefined : human ? 'The dice are rolling' : 'Not your turn',
    };
    const double: ActionButton = {
      id: 'double',
      label: 'Double',
      key: 'D',
      reason: this.doubleReason(waiting === 'pre-roll'),
    };
    return [double, roll];
  }

  /** Why the cube cannot be turned now, in the player's words; undefined when it can. */
  private doubleReason(onRoll: boolean): string | undefined {
    if (this.match.length === 1 && this.options.mode === 'match')
      return 'No cube in a one-point game';
    if (!this.options.cube)
      return this.options.mode === 'classic'
        ? 'No cube in this challenge'
        : 'Cube off for this match';
    if (!this.state.cubeInPlay)
      return isCrawfordGame(this.match)
        ? 'No cube in the Crawford game'
        : 'No cube in a one-point game';
    if (!onRoll) return 'Only before your roll';
    const owner = this.state.cube.owner;
    if (owner !== null && owner !== this.state.turn)
      return `${this.options.seats[owner].name} holds the cube`;
    if (this.state.cube.value >= CUBE_CEILING) return 'The cube is at 64, its top';
    return undefined;
  }
}

interface GameTrack {
  behind: [number, number];
  prime: [boolean, boolean];
  closeout: [boolean, boolean];
  barEscape: [boolean, boolean];
  typed: [boolean, boolean];
  byHand: [boolean, boolean];
}

function freshTrack(): GameTrack {
  return {
    behind: [0, 0],
    prime: [false, false],
    closeout: [false, false],
    barEscape: [false, false],
    typed: [false, false],
    byHand: [false, false],
  };
}

function samePlace(a: Position, b: Position): boolean {
  for (let i = 0; i < 26; i++) {
    if (a.sides[0][i] !== b.sides[0][i] || a.sides[1][i] !== b.sides[1][i]) return false;
  }
  return true;
}
