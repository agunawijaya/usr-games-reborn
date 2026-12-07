import { createRng, type Rng } from '@usr-games/kit';
import {
  canHold,
  type DiceEvent,
  type DiceGameState,
  type DiceSource,
  hold,
  roll,
} from '../engine/dice/game';
import { leadingOpponentScore, shouldHold, winChance } from '../engine/dice/optimal';
import {
  type Character,
  type ComputerPlayer,
  createComputerPlayer,
  viewFor,
} from '../engine/dice/players';
import { bustOdds } from '../engine/dice/rules';
import type { Seat } from '../app/saves';
import { CHARACTER_NAMES, VARIANT_NAMES } from '../app/menus';
import type { AnimalMood } from '../render/characters/animals';
import { type DieFrame, poseAt, simulateThrow, type Throw, throwDuration } from '../render/dice';
import {
  DIE_SIZE,
  type DiceSeatView,
  type DiceView,
  drawDice,
  type SeatLook,
  seatPlaces,
  TROUGH_FLOOR,
} from '../render/scenes';
import { h } from '../ui/dom';
import { isTyping, type RunHost } from './host';

/**
 * A game of Pig at the feed trough. You are Pip; a friend at the same keyboard plays Truffle;
 * the farm animals take their turns with their own judgement and a little thinking time. Every
 * roll is a real tumble of wooden dice into the trough; the result counts when they land. A 1
 * sends a piglet slipping into the mud; a win brings down the straw confetti.
 */

export interface DiceRunResult {
  state: DiceGameState;
  /** The most you banked in one turn. */
  bestTurn: number;
}

export interface DiceOptions {
  seats: readonly Seat[];
  state: DiceGameState;
  seed: string;
  source: DiceSource;
  coach: boolean;
  daily: boolean;
  onStep(state: DiceGameState): void;
  onEnd(result: DiceRunResult): void;
}

/** What each animal says at the trough, in our words. */
const SAYINGS: Record<Character, { roll: string; hold: string; bust: string; win: string }> = {
  hen: {
    roll: 'Just one more… carefully.',
    hold: 'That will do nicely, thank you.',
    bust: 'Oh, my feathers!',
    win: 'Cluck cluck hooray!',
  },
  goat: {
    roll: 'Again! Again!',
    hold: 'Fine, fine, I will keep it.',
    bust: 'Baa! Worth it.',
    win: 'Told you. More rolls, more wins!',
  },
  cow: {
    roll: 'Steady does it.',
    hold: 'Twenty is plenty.',
    bust: 'Mooo. Oh well.',
    win: 'Slow and steady, my dears.',
  },
  fox: {
    roll: 'The numbers say roll.',
    hold: 'A clever moment to stop.',
    bust: 'I meant to do that.',
    win: 'All according to plan.',
  },
};

type Phase =
  | { kind: 'deciding'; at: number }
  | { kind: 'rolling'; flight: Throw; startedAt: number; dice: number[]; nextImpact: number }
  | { kind: 'after-roll'; until: number }
  | { kind: 'bust'; until: number }
  | { kind: 'held'; until: number }
  | { kind: 'won'; at: number }
  | { kind: 'over' };

export class DiceRun {
  private state: DiceGameState;
  private phase: Phase = { kind: 'deciding', at: 0 };
  private readonly gameRng: Rng;
  private readonly players: (ComputerPlayer | null)[];
  private readonly looks: SeatLook[];
  private readonly places: DiceSeatView['place'][];
  private readonly moods: AnimalMood[];
  private resting: { frame: DieFrame; labelTurn: DieFrame['q'] }[] = [];
  private slip: DiceView['slip'] = null;
  private win: DiceView['win'] = null;
  private saying = '';
  private bestTurn = 0;
  private rollCount = 0;
  private readonly rigged: number[][] = [];
  private readonly stops: (() => void)[] = [];
  private readonly chip = h('div', { class: 'ok-panel ok-chip', 'data-testid': 'ok-chip' });
  private readonly coach = h('section', {
    class: 'ok-panel ok-coach',
    'data-testid': 'ok-coach',
    'aria-live': 'polite',
  });
  private readonly bar = h('div', { class: 'ok-panel ok-turn', 'data-testid': 'ok-turn' });
  private readonly scores = h('table', { class: 'ok-sr', 'data-testid': 'ok-scores' });
  private readonly rollButton = h(
    'button',
    {
      type: 'button',
      class: 'ok-button ok-button--go',
      'data-testid': 'ok-roll',
      'aria-keyshortcuts': 'Space R',
    },
    'Roll',
    h('kbd', { class: 'ok-key' }, 'Space'),
  );
  private readonly holdButton = h(
    'button',
    { type: 'button', class: 'ok-button', 'data-testid': 'ok-hold', 'aria-keyshortcuts': 'H' },
    'Hold',
    h('kbd', { class: 'ok-key' }, 'H'),
  );
  private readonly turnInfo = h('div', { class: 'ok-turn__info' });

  constructor(
    private readonly host: RunHost,
    private readonly options: DiceOptions,
  ) {
    this.state = options.state;
    this.gameRng = createRng(`pig-game:${options.seed}`);
    this.players = options.seats.map((seat, i) =>
      seat.kind === 'animal' && seat.character
        ? createComputerPlayer(seat.character, this.gameRng, i)
        : null,
    );
    this.looks = options.seats.map((seat) =>
      seat.kind === 'animal' && seat.character
        ? { kind: 'animal', name: seat.character }
        : { kind: 'piglet', name: seat.kind === 'you' ? 'pip' : 'truffle' },
    );
    this.places = seatPlaces(this.looks);
    this.moods = options.seats.map(() => 'calm');
    this.rollButton.addEventListener('click', () => this.humanRoll());
    this.holdButton.addEventListener('click', () => this.humanHold());
    this.bar.append(this.turnInfo, this.holdButton, this.rollButton);
  }

  start(): void {
    const { stage } = this.host;
    stage.sheet.append(this.chip, this.coach, this.bar, this.scores);
    stage.set({
      bales: true,
      draw: (ctx, look, time, still) => drawDice(ctx, look, time, still, this.view()),
    });
    this.stops.push(stage.onTick((time) => this.tick(time)));
    const keys = (event: KeyboardEvent) => this.onKey(event);
    this.host.root.addEventListener('keydown', keys);
    this.stops.push(() => this.host.root.removeEventListener('keydown', keys));
    this.renderChip();
    this.beginTurn();
  }

  stop(): void {
    for (const stop of this.stops) stop();
    this.stops.length = 0;
    for (const panel of [this.chip, this.coach, this.bar, this.scores]) panel.remove();
  }

  // —— for the browser tests ——

  snapshot(): DiceGameState {
    return this.state;
  }

  /** Decides the next dice thrown (for the browser tests: a bust, a win). */
  rigNext(dice: number[]): void {
    this.rigged.push(dice);
  }

  isYourTurn(): boolean {
    return this.humanTurn() && this.phase.kind === 'deciding';
  }

  // —— turns ——

  private seatName(seat: number): string {
    const s = this.options.seats[seat]!;
    if (s.kind === 'you') return 'You';
    if (s.kind === 'human') return 'Truffle';
    return CHARACTER_NAMES[s.character!];
  }

  private humanTurn(): boolean {
    return this.players[this.state.currentPlayer] === null;
  }

  private beginTurn(): void {
    const seat = this.state.currentPlayer;
    this.phase = {
      kind: 'deciding',
      at: this.host.stage.time + (this.humanTurn() ? 0 : this.thinkTime()),
    };
    this.slip = null;
    this.saying = '';
    this.refreshMoods();
    this.render();
    const who = this.seatName(seat);
    this.host.announce(
      this.humanTurn()
        ? `${who === 'You' ? 'Your' : `${who}’s`} turn. Score ${this.state.scores[seat]}. Space to roll.`
        : `${who}’s turn.`,
    );
    if (this.humanTurn()) this.rollButton.focus({ preventScroll: true });
  }

  /** Animals pause before choosing: the hen dithers, the goat barely stops, the fox ponders. */
  private thinkTime(): number {
    const seat = this.options.seats[this.state.currentPlayer]!;
    const base = { hen: 1.0, goat: 0.45, cow: 0.75, fox: 0.9 }[seat.character ?? 'cow'];
    return (base + this.gameRng.float(0, 0.35)) / (this.host.reducedMotion() ? 1.5 : 1);
  }

  private humanRoll(): void {
    if (!this.humanTurn() || this.phase.kind !== 'deciding') return;
    this.throwDice();
  }

  private humanHold(): void {
    if (!this.humanTurn() || this.phase.kind !== 'deciding' || !canHold(this.state)) return;
    this.bank();
  }

  private throwDice(): void {
    const dice = this.rigged.shift() ?? this.options.source.next(this.state.variant);
    const seat = this.state.currentPlayer;
    const from = this.places[seat]!.x > 960 ? 'right' : 'left';
    this.rollCount += 1;
    const flight = simulateThrow(
      dice,
      TROUGH_FLOOR,
      DIE_SIZE,
      from,
      `${this.options.seed}:${this.rollCount}`,
    );
    this.phase = { kind: 'rolling', flight, startedAt: this.host.stage.time, dice, nextImpact: 0 };
    const animal = this.options.seats[seat]!.character;
    if (animal && this.players[seat]) this.saying = SAYINGS[animal].roll;
    this.render();
  }

  private landed(dice: number[]): void {
    const flight = this.phase.kind === 'rolling' ? this.phase.flight : null;
    if (flight) {
      const end = throwDuration(flight) + 1;
      this.resting = flight.values.map((_, d) => ({
        frame: poseAt(flight, d, end),
        labelTurn: flight.labelTurn[d]!,
      }));
    }
    const step = roll(this.state, dice);
    this.state = step.state;
    this.options.onStep(this.state);
    this.handle(step.events);
  }

  private bank(): void {
    const seat = this.state.currentPlayer;
    const step = hold(this.state);
    this.state = step.state;
    this.options.onStep(this.state);
    const animal = this.options.seats[seat]!.character;
    if (animal && this.players[seat]) this.saying = SAYINGS[animal].hold;
    this.handle(step.events);
  }

  private handle(events: readonly DiceEvent[]): void {
    const time = this.host.stage.time;
    for (const event of events) {
      const who = this.seatName(event.player);
      if (event.type === 'rolled') {
        const double25 = event.points === 25 && event.dice.length === 2 && event.dice[0] === 1;
        this.host.announce(
          `${who} rolled ${event.dice.join(' and ')}${double25 ? ': double ones, 25!' : ''}. Turn total ${event.turnTotal}.`,
        );
        this.phase = { kind: 'after-roll', until: time + (this.humanTurn() ? 0.15 : 0.55) };
      } else if (event.type === 'busted' || event.type === 'lostEverything') {
        this.bust(event.player);
        this.host.announce(
          event.type === 'lostEverything'
            ? `Double ones! ${who} lost the turn and the whole score.`
            : `A one! ${who} lost ${event.lostTurnTotal} points.`,
        );
        this.phase = { kind: 'bust', until: time + (this.host.reducedMotion() ? 1.2 : 1.9) };
      } else if (event.type === 'held') {
        if (this.options.seats[event.player]!.kind === 'you')
          this.bestTurn = Math.max(this.bestTurn, event.banked);
        this.host.sound.call(this.options.seats[event.player]!.character ?? 'hen');
        if (this.options.seats[event.player]!.kind !== 'animal') this.host.sound.oink(1.3);
        this.host.announce(`${who} banked ${event.banked}: ${event.score} in all.`);
        this.phase = { kind: 'held', until: time + 1.1 };
      } else if (event.type === 'won') {
        if (this.options.seats[event.player]!.kind === 'you')
          this.bestTurn = Math.max(this.bestTurn, this.state.turns.at(-1)?.banked ?? 0);
        this.win = { seat: event.player, at: time };
        const animal = this.options.seats[event.player]!.character;
        if (animal && this.players[event.player]) this.saying = SAYINGS[animal].win;
        this.host.sound.chorus();
        this.host.announce(`${who === 'You' ? 'You win' : `${who} wins`} with ${event.score}!`);
        this.phase = { kind: 'won', at: time };
      }
    }
    this.render();
  }

  private bust(seat: number): void {
    const look = this.looks[seat]!;
    if (look.kind === 'piglet') {
      this.slip = { seat, at: this.host.stage.time };
      this.host.sound.splash();
    } else {
      this.moods[seat] = 'worried';
      this.host.sound.call(look.name);
      this.saying = SAYINGS[look.name].bust;
    }
  }

  private refreshMoods(): void {
    const leader = this.state.scores.indexOf(Math.max(...this.state.scores));
    this.options.seats.forEach((_, i) => {
      if (this.looks[i]!.kind !== 'animal') return;
      this.moods[i] =
        i === this.state.currentPlayer
          ? 'excited'
          : i === leader && this.state.scores[i]! > 0
            ? 'smug'
            : 'calm';
    });
  }

  private tick(time: number): void {
    const phase = this.phase;
    if (phase.kind === 'deciding') {
      if (this.humanTurn() || time < phase.at) return;
      const player = this.players[this.state.currentPlayer]!;
      const choice = canHold(this.state) ? player.decide(viewFor(this.state)) : 'roll';
      if (choice === 'roll') this.throwDice();
      else this.bank();
    } else if (phase.kind === 'rolling') {
      const age = time - phase.startedAt;
      const impacts = phase.flight.impacts;
      while (phase.nextImpact < impacts.length && impacts[phase.nextImpact]!.time <= age) {
        this.host.sound.clatter(impacts[phase.nextImpact]!.strength);
        phase.nextImpact += 1;
      }
      const duration = this.host.reducedMotion()
        ? Math.min(0.5, throwDuration(phase.flight))
        : throwDuration(phase.flight);
      if (age >= duration) this.landed(phase.dice);
    } else if (phase.kind === 'after-roll' && time >= phase.until) {
      this.phase = { kind: 'deciding', at: time + (this.humanTurn() ? 0 : this.thinkTime() * 0.7) };
      this.render();
      if (this.humanTurn()) this.rollButton.focus({ preventScroll: true });
    } else if ((phase.kind === 'bust' || phase.kind === 'held') && time >= phase.until) {
      this.beginTurn();
    } else if (phase.kind === 'won' && time - phase.at >= 3.2) {
      this.phase = { kind: 'over' };
      this.options.onEnd({ state: this.state, bestTurn: this.bestTurn });
    }
  }

  private onKey(event: KeyboardEvent): void {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || isTyping(event))
      return;
    const key = event.key.toLowerCase();
    if (key === ' ' || key === 'r') {
      event.preventDefault();
      this.humanRoll();
    } else if (key === 'h') {
      event.preventDefault();
      this.humanHold();
    } else if (
      key === 'enter' &&
      this.phase.kind === 'won' &&
      this.host.stage.time - this.phase.at > 1
    ) {
      event.preventDefault();
      this.phase = { kind: 'over' };
      this.options.onEnd({ state: this.state, bestTurn: this.bestTurn });
    }
  }

  // —— the scene ——

  private view(): DiceView {
    const phase = this.phase;
    return {
      seats: this.looks.map((who, i) => ({ who, mood: this.moods[i]!, place: this.places[i]! })),
      current: this.state.currentPlayer,
      board: {
        title: `${VARIANT_NAMES[this.state.variant]} to ${this.state.target}`,
        rows: this.options.seats.map((_, i) => ({
          name: this.seatName(i),
          score: this.state.scores[i]!,
          current: i === this.state.currentPlayer,
        })),
      },
      roll: phase.kind === 'rolling' ? { flight: phase.flight, startedAt: phase.startedAt } : null,
      resting: this.resting,
      slip: this.slip,
      win: this.win,
    };
  }

  // —— panels ——

  private renderChip(): void {
    const dice = this.state.variant === 'standard' ? 'one die' : 'two dice';
    this.chip.replaceChildren(
      h('span', { class: 'ok-chip__badge', 'aria-hidden': 'true' }, '🎲'),
      h(
        'div',
        {},
        h(
          'p',
          { class: 'ok-chip__title' },
          this.options.daily ? 'Daily Dice' : VARIANT_NAMES[this.state.variant],
        ),
        h('p', { class: 'ok-chip__sub' }, `First to ${this.state.target} · ${dice}`),
      ),
    );
  }

  private render(): void {
    const seat = this.state.currentPlayer;
    const human = this.humanTurn();
    const deciding = this.phase.kind === 'deciding';
    const who = this.seatName(seat);
    const rolls = this.state.turnRolls.map((r) => r.join('+')).join(' · ');
    this.turnInfo.replaceChildren(
      h(
        'p',
        { class: 'ok-turn__total' },
        this.state.winner !== null
          ? `${this.seatName(this.state.winner) === 'You' ? 'You win' : `${this.seatName(this.state.winner)} wins`}!`
          : human
            ? who === 'You'
              ? 'Your turn'
              : 'Truffle’s turn'
            : `${who}’s turn`,
        h(
          'strong',
          { 'data-testid': 'ok-turn-total' },
          String(
            this.state.winner !== null
              ? this.state.scores[this.state.winner]
              : this.state.turnTotal,
          ),
        ),
      ),
      h('p', { class: 'ok-turn__total ok-turn__rolls' }, 'Rolls', h('strong', {}, rolls || '—')),
      ...(this.saying ? [h('p', { class: 'ok-turn__saying' }, `“${this.saying}”`)] : []),
    );
    const canAct = human && deciding && this.state.winner === null;
    this.rollButton.disabled = !canAct;
    this.holdButton.disabled = !canAct || !canHold(this.state);
    this.rollButton.hidden = !human || this.state.winner !== null;
    this.holdButton.hidden = !human || this.state.winner !== null;
    this.renderCoach();
    this.scores.replaceChildren(
      h('caption', {}, 'Scores'),
      ...this.options.seats.map((_, i) =>
        h('tr', {}, h('th', {}, this.seatName(i)), h('td', {}, String(this.state.scores[i]))),
      ),
    );
  }

  private renderCoach(): void {
    const show =
      this.options.coach && !this.options.daily && this.humanTurn() && this.state.winner === null;
    this.coach.hidden = !show;
    if (!show) return;
    const seat = this.state.currentPlayer;
    const odds = bustOdds(this.state.variant);
    const mine = this.state.scores[seat]!;
    const rival = leadingOpponentScore(this.state.scores, seat);
    const total = this.state.turnTotal;
    const hint =
      total === 0
        ? `Your chances from here, playing perfectly: ${Math.round(winChance(this.state.variant, this.state.target, mine, rival) * 100)}%. Every turn starts with a roll.`
        : shouldHold(this.state.variant, this.state.target, mine, rival, total)
          ? mine + total >= this.state.target
            ? `Hold! ${total} takes you to ${mine + total}: that wins.`
            : `At ${total} the numbers say hold.${rival > mine ? ' Even behind, banking is worth it here.' : ''}`
          : `At ${total} the numbers still say roll.${rival >= this.state.target - 20 ? ` ${this.leaderName(seat)} is close to home, so push on.` : ''}`;
    const fraction = `${odds.loseTurn.numerator} in ${odds.loseTurn.denominator}`;
    this.coach.replaceChildren(
      h('h2', {}, 'Coach'),
      h(
        'p',
        { class: 'ok-coach__odds' },
        fraction,
        h(
          'span',
          {},
          odds.loseEverything.numerator > 0
            ? 'chance the next roll ends your turn (1 in 36 loses everything)'
            : 'chance the next roll ends your turn',
        ),
      ),
      h('p', { class: 'ok-coach__hint' }, hint),
    );
  }

  private leaderName(me: number): string {
    let best = -1;
    let seat = 0;
    this.state.scores.forEach((score, i) => {
      if (i !== me && score > best) {
        best = score;
        seat = i;
      }
    });
    return this.seatName(seat);
  }
}
