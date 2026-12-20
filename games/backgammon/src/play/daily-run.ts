import { pipCount, type Position, positionKey } from '../engine/board';
import { unbroken } from '../engine/coach';
import type { DailyVerdict } from '../engine/daily';
import { applySteps, type Step } from '../engine/moves';
import { formatCompact } from '../engine/notation';
import { TurnPlan } from '../engine/turn';
import type { ActionButton, Banner, HudState } from '../ui/hud';
import type { CoachClient } from './coach-client';
import { Hand } from './hand';
import { arrowsFor, describeRoll, isTyping } from './helpers';
import type { TableStage } from './stage';
import { fromWire, type WirePuzzle } from './wire';

/**
 * The Daily Position: today's problem set out on the board, the player's one move, then the
 * answer — the best play drawn as arrows, with how much better it did when played out. The
 * coach stays quiet until the move is made. The puzzle is worked out in the Coach's worker.
 */

export interface DailyRunOptions {
  readonly seed: string;
  readonly number: number;
  onSolved(verdict: DailyVerdict, chosen: string, best: string): void;
  announce(text: string): void;
}

type Phase = 'loading' | 'play' | 'busy' | 'answered';

export class DailyRun {
  private phase: Phase = 'loading';
  private puzzle: WirePuzzle | null = null;
  private origin: Position | null = null;
  private plan: TurnPlan | null = null;
  private verdict: DailyVerdict | null = null;
  private message: { lead: string; detail: string } | null = null;
  private stopped = false;
  private readonly hand: Hand;
  private readonly started = performance.now();

  constructor(
    private readonly stage: TableStage,
    private readonly coach: CoachClient,
    private readonly options: DailyRunOptions,
  ) {
    this.hand = new Hand({
      stage,
      plan: () => (this.phase === 'play' ? this.plan : null),
      side: () => 0,
      play: (steps, dragged) => void this.move(steps, dragged),
      refuse: (reason) => this.say('Not there.', reason),
      changed: () => this.refresh(),
    });
  }

  get seconds(): number {
    return Math.round((performance.now() - this.started) / 1000);
  }

  start(): void {
    this.stage.cube = null;
    this.say(
      'Setting out today’s position…',
      'The coach is checking there is one clear best move.',
    );
    void this.coach.daily(this.options.seed).then((puzzle) => this.ready(puzzle));
  }

  stop(): void {
    this.stopped = true;
    this.coach.cancel();
    this.hand.destroy();
  }

  private async ready(puzzle: WirePuzzle): Promise<void> {
    if (this.stopped) return;
    this.puzzle = puzzle;
    this.origin = fromWire(puzzle.position);
    this.stage.setPosition(this.origin);
    this.phase = 'busy';
    this.say(
      `Daily Position #${this.options.number}`,
      `You to play ${describeRoll(puzzle.dice)}. Find the best move.`,
    );
    await this.stage.throwDice([puzzle.dice[0], puzzle.dice[1]], 0, `${this.options.seed}:dice`);
    if (this.stopped) return;
    this.plan = new TurnPlan(this.origin, 0, puzzle.dice);
    this.phase = 'play';
    this.options.announce(`Daily Position. You to play ${describeRoll(puzzle.dice)}.`);
    this.refresh();
  }

  action(id: string): void {
    if (id === 'confirm' && this.phase === 'play') this.confirm();
    else if (id === 'undo' && this.phase === 'play') this.undo();
  }

  key(event: KeyboardEvent): boolean {
    if (this.stopped || isTyping(event) || event.ctrlKey || event.metaKey || event.altKey)
      return false;
    if (this.phase === 'play' && this.hand.key(event)) return true;
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (key === 'Enter' && this.phase === 'play') {
      this.confirm();
      return true;
    }
    if (key === 'z' && this.phase === 'play') {
      this.undo();
      return true;
    }
    return false;
  }

  private async move(steps: readonly Step[], dragged: boolean): Promise<void> {
    const plan = this.plan;
    if (!plan || this.phase !== 'play') return;
    this.phase = 'busy';
    plan.move(steps);
    if (dragged) this.stage.setPosition(plan.position);
    else for (const step of steps) await this.stage.fly(0, step, true);
    this.stage.setPosition(plan.position);
    if (this.stopped) return;
    this.phase = 'play';
    this.message = null;
    this.hand.paint();
    this.refresh();
  }

  private undo(): void {
    if (!this.plan?.undo()) return;
    this.hand.clear();
    this.stage.setPosition(this.plan.position);
    this.refresh();
  }

  private confirm(): void {
    const plan = this.plan;
    const puzzle = this.puzzle;
    const start = this.origin;
    const play = plan?.play();
    if (!plan || !puzzle || !start || !play) return;
    this.phase = 'answered';
    this.hand.clear();
    const ranked = puzzle.ranked.map((entry) => ({
      ...entry,
      key: positionKey(applySteps(start, 0, entry.steps)),
    }));
    const mine = ranked.findIndex((entry) => entry.key === positionKey(play.result));
    const best = ranked[0]!;
    const gap = mine >= 0 ? best.equity - ranked[mine]!.equity : Infinity;
    const verdict: DailyVerdict = mine === 0 ? 'best' : gap <= 0.04 ? 'close' : 'miss';
    this.verdict = verdict;
    const bestText = unbroken(formatCompact(best.steps));
    const chosenText = unbroken(formatCompact(play.steps));
    this.stage.arrows = arrowsFor(this.stage.view.layout, start, 0, best.steps);
    // Show the board as the answer leaves it, so the arrows end where the checkers stand.
    this.stage.setPosition(applySteps(start, 0, best.steps));
    const per100 = Math.max(1, Math.round((gap === Infinity ? 0.2 : gap) * 100));
    if (verdict === 'best') {
      this.stage.sound.lessonDone();
      this.say(
        'You found the best move!',
        `${bestText}. Played out ${216} times, it beat every other choice.`,
      );
    } else if (verdict === 'close') {
      this.say(
        'A close second.',
        `You played ${chosenText}; the best is ${bestText}, about ${per100} points better in a hundred games.`,
      );
    } else {
      this.say(
        `The best move is ${bestText}.`,
        `You played ${chosenText}. Played out, the best move scores about ${per100} more points in a hundred games.`,
      );
    }
    this.options.onSolved(verdict, chosenText, bestText);
  }

  private say(lead: string, detail: string): void {
    this.message = { lead, detail };
    this.options.announce(`${lead} ${detail}`);
    this.refresh();
  }

  refresh(): void {
    if (this.stopped) return;
    this.stage.hud.update(this.hudState());
  }

  private hudState(): HudState {
    const position = this.stage.position;
    const dice = this.puzzle?.dice;
    return {
      rival: {
        name: 'Rival',
        role: 'Waiting for your move',
        pips: pipCount(position.sides[1]),
        onTurn: false,
      },
      you: {
        name: 'You',
        role: dice ? `To play ${describeRoll(dice)}` : 'Daily Position',
        pips: pipCount(position.sides[0]),
        onTurn: this.phase === 'play',
      },
      coach: {
        title: 'Daily Position',
        state: `#${this.options.number}`,
        on: true,
        askable: false,
        lead: this.message?.lead ?? '',
        detail: this.message?.detail ?? '',
        facts:
          this.verdict === 'best'
            ? [{ text: 'Best move', tone: 'good' }]
            : this.verdict
              ? [{ text: this.verdict === 'close' ? 'Close' : 'Something new', tone: 'plain' }]
              : [],
      },
      log: [],
      notation: { text: '', hints: [], visible: false },
      actions: this.actionButtons(),
      pad: { title: `Daily #${this.options.number}`, rows: [], note: 'No coach today' },
      callout: null,
      banner: null as Banner | null,
    };
  }

  private actionButtons(): ActionButton[] {
    if (this.phase === 'answered') return [];
    const plan = this.plan;
    return [
      {
        id: 'undo',
        label: 'Undo',
        key: 'Z',
        reason: !plan || plan.steps.length === 0 ? 'Nothing moved yet' : undefined,
      },
      {
        id: 'confirm',
        label: 'Confirm',
        key: 'Enter',
        primary: true,
        reason: !plan
          ? 'Setting out the board'
          : plan.complete
            ? undefined
            : 'Play all your dice first',
      },
    ];
  }
}
