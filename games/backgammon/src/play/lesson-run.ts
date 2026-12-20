import { pipCount, positionKey, type Side } from '../engine/board';
import type { Lesson, LessonStep } from '../engine/lessons/types';
import type { Step } from '../engine/moves';
import { TurnPlan } from '../engine/turn';
import type { ActionButton, Banner, HudState } from '../ui/hud';
import { Hand } from './hand';
import { describeRoll, isTyping } from './helpers';
import type { TableStage } from './stage';

/**
 * A lesson, step by step on the real board: the teacher speaks from the Coach's card, then
 * the step's task waits — look and Continue, play the dice (a wrong play is explained and
 * taken back; "Show me" plays the answer), or pick an answer to a question. The guided game's
 * rival answers each right play with its own scripted roll.
 */

export interface LessonRunOptions {
  readonly lesson: Lesson;
  onDone(): void;
  announce(text: string): void;
}

type Phase = 'look' | 'play' | 'choose' | 'praise' | 'busy' | 'done';

export class LessonRun {
  private index = 0;
  private phase: Phase = 'busy';
  private plan: TurnPlan | null = null;
  private message: { lead: string; detail: string } | null = null;
  private banner: Banner | null = null;
  private stopped = false;
  private readonly hand: Hand;

  constructor(
    private readonly stage: TableStage,
    private readonly options: LessonRunOptions,
  ) {
    this.hand = new Hand({
      stage,
      plan: () => (this.phase === 'play' ? this.plan : null),
      side: () => 0,
      play: (steps, dragged) => void this.move(steps, dragged),
      refuse: (reason) => this.say('Not quite.', reason, true),
      changed: () => this.refresh(),
    });
  }

  private get step(): LessonStep {
    return this.options.lesson.steps[this.index]!;
  }

  start(): void {
    void this.enter(0);
  }

  stop(): void {
    this.stopped = true;
    this.hand.destroy();
  }

  restart(): void {
    void this.enter(0);
  }

  private async enter(index: number): Promise<void> {
    this.index = index;
    const step = this.step;
    this.hand.clear();
    this.banner = null;
    this.message = null;
    this.stage.arrows = [];
    this.stage.targets = [];
    this.stage.selected = null;
    this.stage.clearDice();
    this.stage.setPosition(step.position);
    // The cube sits out of Learn except in the lesson about it.
    this.stage.cube = step.cube ? { ...step.cube, offer: 0 } : null;
    const task = step.task;
    if (task.kind === 'look') {
      this.phase = 'look';
      this.stage.targets = (task.highlight ?? []).map((point) => ({ point, label: '' }));
    } else if (task.kind === 'play') {
      this.phase = 'busy';
      this.refresh();
      await this.stage.throwDice(
        [task.dice[0], task.dice[1]],
        0,
        `lesson:${this.options.lesson.id}:${index}`,
      );
      if (this.stopped || this.index !== index) return;
      this.plan = new TurnPlan(step.position, 0, task.dice);
      this.phase = 'play';
    } else {
      this.phase = 'choose';
      this.banner = this.question();
    }
    this.options.announce(step.say);
    this.refresh();
  }

  private question(): Banner | null {
    const task = this.step.task;
    if (task.kind !== 'choose') return null;
    return {
      title: task.question,
      actions: task.choices.map((choice, i) => ({
        id: `choice-${i}`,
        label: choice,
        key: String(i + 1),
      })),
    };
  }

  action(id: string): void {
    if (this.stopped) return;
    if (id === 'continue' && (this.phase === 'look' || this.phase === 'praise')) void this.next();
    else if (id === 'confirm' && this.phase === 'play') void this.check();
    else if (id === 'undo' && this.phase === 'play') this.undo();
    else if (id === 'show' && this.phase === 'play') void this.showMe();
    else if (id.startsWith('choice-') && this.phase === 'choose') this.choose(Number(id.slice(7)));
  }

  key(event: KeyboardEvent): boolean {
    if (this.stopped || isTyping(event) || event.ctrlKey || event.metaKey || event.altKey)
      return false;
    if (this.phase === 'play' && this.hand.key(event)) return true;
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (key === 'Enter') {
      if (this.phase === 'play') this.action('confirm');
      else this.action('continue');
      return true;
    }
    if (this.phase === 'play' && key === 'z') return this.press('undo');
    if (this.phase === 'play' && key === 's') return this.press('show');
    if (this.phase === 'choose' && /^[1-9]$/.test(key))
      return this.press(`choice-${Number(key) - 1}`);
    return false;
  }

  private press(id: string): boolean {
    this.action(id);
    return true;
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

  private async showMe(): Promise<void> {
    const task = this.step.task;
    const plan = this.plan;
    if (task.kind !== 'play' || !plan) return;
    plan.reset();
    this.stage.setPosition(plan.start);
    this.hand.clear();
    this.phase = 'busy';
    this.say('Watch.', 'Here is one good way to play it.');
    await this.stage.wait(0.3);
    for (const step of task.answer) await this.stage.fly(0, step);
    if (this.stopped) return;
    plan.move(task.answer);
    this.phase = 'play';
    this.say('Your turn to confirm.', 'Press Confirm to go on, or Undo and try it your own way.');
  }

  private async check(): Promise<void> {
    const task = this.step.task;
    const play = this.plan?.play();
    if (task.kind !== 'play' || !play) {
      if (this.plan)
        this.say(
          'Not finished yet.',
          `Play all of your ${describeRoll(this.plan.dice)} first.`,
          true,
        );
      return;
    }
    if (!task.accepts(play.result, play.steps)) {
      this.stage.sound.refuse();
      this.say('Try again.', task.nudge, true);
      this.plan!.reset();
      this.stage.setPosition(this.plan!.start);
      this.hand.clear();
      return;
    }
    this.phase = 'busy';
    this.stage.sound.lessonDone();
    const reply = this.step.rivalReply;
    if (reply) {
      this.say(this.step.praise ?? 'Well played.', 'Now your rival rolls…');
      await this.stage.wait(0.6);
      // The guided game carries on from the book move, whichever good play was chosen.
      this.stage.setPosition(this.bookResult());
      this.stage.clearDice();
      await this.stage.throwDice(
        [reply.dice[0], reply.dice[1]],
        1,
        `lesson:${this.options.lesson.id}:reply:${this.index}`,
      );
      for (const step of reply.steps) await this.stage.fly(1, step);
      if (this.stopped) return;
    }
    this.phase = 'praise';
    this.say(
      this.step.praise ?? 'Well played.',
      reply ? `Your rival rolled ${describeRoll(reply.dice)}.` : '',
    );
  }

  private bookResult() {
    const task = this.step.task;
    if (task.kind !== 'play') return this.step.position;
    const plan = new TurnPlan(this.step.position, 0, task.dice);
    plan.move(task.answer);
    return plan.position;
  }

  private choose(choice: number): void {
    const task = this.step.task;
    if (task.kind !== 'choose') return;
    if (choice !== task.correct) {
      this.stage.sound.refuse();
      this.say('Not quite.', task.nudge, true);
      return;
    }
    this.banner = null;
    this.phase = 'praise';
    this.stage.sound.lessonDone();
    this.say(this.step.praise ?? 'Right.', `The answer: ${task.choices[task.correct]}.`);
  }

  private async next(): Promise<void> {
    if (this.index + 1 < this.options.lesson.steps.length) {
      await this.enter(this.index + 1);
      return;
    }
    this.phase = 'done';
    this.stage.targets = [];
    this.options.onDone();
  }

  private say(lead: string, detail: string, nudge = false): void {
    this.message = { lead, detail };
    if (nudge) this.options.announce(`${lead} ${detail}`);
    this.refresh();
  }

  refresh(): void {
    if (this.stopped) return;
    this.stage.hud.update(this.hudState());
  }

  private hudState(): HudState {
    const lesson = this.options.lesson;
    const step = this.step;
    const position = this.stage.position;
    const task = step.task;
    const instruction =
      task.kind === 'play'
        ? `Your roll: ${describeRoll(task.dice)}. Move, then Confirm.`
        : task.kind === 'choose'
          ? 'Pick an answer on the board.'
          : 'Continue when you are ready.';
    const lead = this.message?.lead ?? step.say;
    const detail = this.message ? this.message.detail : instruction;
    const pips = (side: Side) => pipCount(position.sides[side]);
    return {
      rival: { name: 'Rival', role: 'The teacher’s pupil', pips: pips(1), onTurn: false },
      you: { name: 'You', role: lesson.title, pips: pips(0), onTurn: this.phase === 'play' },
      coach: {
        title: 'Teacher',
        state: `${this.index + 1} of ${lesson.steps.length}`,
        on: true,
        askable: false,
        lead,
        detail,
        facts: [],
      },
      log: [],
      notation: { text: '', hints: [], visible: false },
      actions: this.actionButtons(),
      pad: { title: `Lesson ${lesson.number}`, rows: [], note: lesson.title },
      callout: null,
      banner: this.banner,
    };
  }

  private actionButtons(): ActionButton[] {
    if (
      this.phase === 'play' ||
      (this.phase === 'busy' && this.step.task.kind === 'play' && this.plan)
    ) {
      const plan = this.plan;
      const busy = this.phase === 'busy';
      return [
        { id: 'show', label: 'Show me', key: 'S', reason: busy ? 'Watch the board' : undefined },
        {
          id: 'confirm',
          label: 'Confirm',
          key: 'Enter',
          primary: true,
          reason: busy
            ? 'Watch the board'
            : plan && !plan.complete
              ? 'Play all your dice first'
              : undefined,
        },
      ];
    }
    const waiting = this.phase === 'busy' || this.phase === 'choose';
    return [
      {
        id: 'continue',
        label: this.index + 1 < this.options.lesson.steps.length ? 'Continue' : 'Finish lesson',
        key: 'Enter',
        primary: true,
        reason: waiting
          ? this.phase === 'choose'
            ? 'Answer the question first'
            : 'Watch the board'
          : undefined,
      },
    ];
  }

  /** For tests: whether the shown position is the step's own. */
  onStepPosition(): boolean {
    return positionKey(this.stage.position) === positionKey(this.step.position);
  }
}
