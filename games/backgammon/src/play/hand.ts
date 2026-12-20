import { BAR, OFF, type Side } from '../engine/board';
import { type Step, stepFor } from '../engine/moves';
import { explainBlockedStep } from '../engine/notation';
import type { Destination, TurnPlan } from '../engine/turn';
import { hitTest, type Point2 } from '../render/layout';
import type { TargetMark } from '../render/scene';
import type { TableStage } from './stage';

/**
 * A human's hand on the table: pick a checker up by clicking, dragging or with the keyboard
 * cursor, see every legal place it may go lit with the die that takes it there, and put it
 * down. Anything the rules refuse is explained in plain words (the gamekeeper's job), never
 * just ignored.
 *
 * Keyboard: the arrows walk a cursor over the points, Enter picks up or puts down, B picks up
 * from the bar, O bears off, and a digit plays the checker in hand by that die.
 */

export interface HandHost {
  readonly stage: TableStage;
  /** The turn being played, or null when this hand may not move. */
  plan(): TurnPlan | null;
  side(): Side;
  /** Plays a move; `dragged` when the checker is already where it lands. */
  play(steps: readonly Step[], dragged: boolean): void;
  refuse(reason: string): void;
  /** The selection or cursor changed: the panels may want to say so. */
  changed(): void;
}

const DRAG_START = 6;

export class Hand {
  private selected: number | null = null;
  private press: { point: number; at: Point2; dragging: boolean } | null = null;
  private readonly stops: (() => void)[] = [];

  constructor(private readonly host: HandHost) {
    const canvas = host.stage.canvas;
    const on = <K extends keyof HTMLElementEventMap>(
      target: HTMLElement | Window,
      type: K,
      listener: (event: HTMLElementEventMap[K]) => void,
    ) => {
      target.addEventListener(type, listener as EventListener);
      this.stops.push(() => target.removeEventListener(type, listener as EventListener));
    };
    on(canvas, 'pointerdown', (event) => this.down(event));
    on(window, 'pointermove', (event) => this.move(event));
    on(window, 'pointerup', (event) => this.up(event));
    on(canvas, 'dblclick', (event) => this.doubleClick(event));
  }

  destroy(): void {
    for (const stop of this.stops) stop();
    this.clear();
  }

  /** Drops whatever is in hand, without moving it. */
  clear(): void {
    this.selected = null;
    this.press = null;
    this.host.stage.held = null;
    this.paint();
  }

  /** The checker in hand, as the mover's own point. */
  get inHand(): number | null {
    return this.selected;
  }

  /** Lights the targets for the current turn (or nothing when it is not this hand's turn). */
  paint(): void {
    const stage = this.host.stage;
    const plan = this.host.plan();
    const side = this.host.side();
    if (!plan || this.selected === null) {
      stage.selected = null;
      stage.targets = [];
    } else {
      stage.selected = { side, point: this.selected };
      stage.targets = plan.destinations(this.selected).map((d) => targetMark(side, d));
    }
    this.host.changed();
  }

  // —— pointer ——

  private local(event: PointerEvent | MouseEvent): Point2 {
    const rect = this.host.stage.canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  /** The mover's own point under the pointer: a point, the bar (25) or the tray (0). */
  private ownPointAt(at: Point2): number | null {
    const hit = hitTest(this.host.stage.view.layout, at);
    if (!hit) return null;
    if (hit.kind === 'bar') return BAR;
    if (hit.kind === 'tray') return OFF;
    return this.host.side() === 0 ? hit.point : 25 - hit.point;
  }

  private down(event: PointerEvent): void {
    if (event.button !== 0) return;
    const plan = this.host.plan();
    if (!plan) return;
    const at = this.local(event);
    const point = this.ownPointAt(at);
    if (point === null) return this.clear();
    if (this.selected !== null && this.tryPutDown(point, false)) return;
    const mine = plan.position.sides[this.host.side()];
    if (point !== OFF && mine[point]! > 0) {
      if (point === this.selected) return this.clear();
      if (!this.pickUp(point)) return;
      this.press = { point, at, dragging: false };
      this.host.stage.canvas.setPointerCapture?.(event.pointerId);
      return;
    }
    if (this.selected !== null) this.refuseTarget(this.selected, point);
  }

  private move(event: PointerEvent): void {
    const press = this.press;
    if (!press) return;
    const at = this.local(event);
    if (!press.dragging && Math.hypot(at.x - press.at.x, at.y - press.at.y) < DRAG_START) return;
    press.dragging = true;
    this.host.stage.held = { side: this.host.side(), point: press.point, at };
  }

  private up(event: PointerEvent): void {
    const press = this.press;
    this.press = null;
    if (!press?.dragging) return;
    this.host.stage.held = null;
    const point = this.ownPointAt(this.local(event));
    if (point === null || point === press.point) return this.paint();
    if (!this.tryPutDown(point, true)) {
      // Dropped wrong: put it down, so pressing it again starts a fresh drag instead of
      // counting as a click on the checker in hand (which would only put it down then).
      this.selected = null;
      this.refuseTarget(press.point, point);
    }
  }

  /** A double click sends a checker on by its biggest single die, when it has one. */
  private doubleClick(event: MouseEvent): void {
    const plan = this.host.plan();
    if (!plan) return;
    const point = this.ownPointAt(this.local(event));
    if (point === null || point === OFF) return;
    const single = plan.destinations(point).filter((d) => d.steps.length === 1);
    if (single.length === 0) return;
    const best = single.reduce((a, b) => (b.steps[0]!.die > a.steps[0]!.die ? b : a));
    this.selected = null;
    this.host.play(best.steps, false);
  }

  private pickUp(point: number): boolean {
    const plan = this.host.plan()!;
    if (!plan.movableFrom().includes(point)) {
      this.selected = null;
      this.paint();
      this.host.refuse(whyStuck(plan, this.host.side(), point));
      return false;
    }
    this.selected = point;
    this.host.stage.sound.pickUp();
    this.paint();
    return true;
  }

  /** Puts the checker in hand on `point` if that is one of its lit targets. */
  private tryPutDown(point: number, dragged: boolean): boolean {
    const plan = this.host.plan();
    if (!plan || this.selected === null) return false;
    const destination = plan.destinations(this.selected).find((d) => d.to === point);
    if (!destination) return false;
    this.selected = null;
    this.host.play(destination.steps, dragged);
    return true;
  }

  private refuseTarget(from: number, to: number): void {
    const plan = this.host.plan();
    if (!plan) return;
    this.host.refuse(whyNotThere(plan, this.host.side(), from, to));
    this.paint();
  }

  // —— keyboard ——

  /** Handles a key for this hand; returns true when it was used. */
  key(event: KeyboardEvent): boolean {
    const plan = this.host.plan();
    if (!plan) return false;
    const stage = this.host.stage;
    const side = this.host.side();
    if (event.key.startsWith('Arrow')) {
      stage.cursor = walkCursor(stage.cursor ?? firstCursor(plan, side), event.key);
      this.host.changed();
      return true;
    }
    // Once the turn is complete there is nothing left to pick up: Enter belongs to Confirm,
    // even while the cursor still rests on a point that has checkers.
    if (event.key === 'Enter' && stage.cursor !== null && !plan.complete) {
      const own = side === 0 ? stage.cursor : 25 - stage.cursor;
      if (this.selected !== null && this.tryPutDown(own, false)) return true;
      if (own === this.selected) {
        this.clear();
        return true;
      }
      if (plan.position.sides[side][own]! > 0) {
        this.pickUp(own);
        return true;
      }
      return false;
    }
    if (event.key === 'b' || event.key === 'B') {
      if (plan.position.sides[side][BAR]! > 0) this.pickUp(BAR);
      return true;
    }
    if ((event.key === 'o' || event.key === 'O') && this.selected !== null) {
      if (!this.tryPutDown(OFF, false)) this.refuseTarget(this.selected, OFF);
      return true;
    }
    if (/^[1-6]$/.test(event.key) && this.selected !== null) {
      const die = Number(event.key);
      const single = plan
        .destinations(this.selected)
        .find((d) => d.steps.length === 1 && d.steps[0]!.die === die);
      if (single) {
        this.selected = null;
        this.host.play(single.steps, false);
      } else {
        this.host.refuse(whyNotDie(plan, side, this.selected, die));
      }
      return true;
    }
    return false;
  }
}

function targetMark(side: Side, destination: Destination): TargetMark {
  return {
    point: destination.to === OFF ? 0 : side === 0 ? destination.to : 25 - destination.to,
    label: destination.label,
    hits: destination.hits,
  };
}

/** Where the cursor starts: on the first point a checker may move from. */
function firstCursor(plan: TurnPlan, side: Side): number {
  const from =
    plan.movableFrom().find((point) => point >= 1 && point <= 24) ?? (side === 0 ? 6 : 19);
  return side === 0 ? from : 25 - from;
}

/**
 * The cursor walks the points as they lie on screen: the bottom row runs 12 … 1 from left to
 * right, the top row 13 … 24; up and down cross to the point opposite.
 */
function walkCursor(point: number, key: string): number {
  const bottom = point <= 12;
  if (key === 'ArrowUp' || key === 'ArrowDown') {
    if ((key === 'ArrowUp') === bottom) return 25 - point;
    return point;
  }
  const rightward = key === 'ArrowRight';
  if (bottom) return rightward ? Math.max(1, point - 1) : Math.min(12, point + 1);
  return rightward ? Math.min(24, point + 1) : Math.max(13, point - 1);
}

function describeDice(dice: readonly number[]): string {
  if (dice.length === 0) return 'no dice';
  if (dice.length === 1) return `a ${dice[0]}`;
  if (new Set(dice).size === 1) return `${dice.length} × ${dice[0]}`;
  return `${dice.slice(0, -1).join(', ')} and ${dice.at(-1)}`;
}

/** Why a checker that the player tried to pick up cannot move. */
export function whyStuck(plan: TurnPlan, side: Side, point: number): string {
  const position = plan.position;
  if (point !== BAR && position.sides[side][BAR]! > 0) {
    return 'A checker on the bar must come back in before any other may move.';
  }
  if (plan.diceLeft.length === 0 || plan.steps.length >= plan.stepsNeeded) {
    return 'Your dice are used: Confirm to end the turn, or Undo to change it.';
  }
  for (const die of new Set(plan.diceLeft)) {
    if (stepFor(position, side, point, die)) {
      return 'Moving that checker would leave a die you must play stranded; try another checker first.';
    }
  }
  const die = plan.diceLeft[0]!;
  return `That checker has nowhere to go with ${describeDice(plan.diceLeft)}: ${explainBlockedStep(position, side, point, die)}`;
}

/** Why a checker cannot be put down on the point the player chose. */
export function whyNotThere(plan: TurnPlan, side: Side, from: number, to: number): string {
  const position = plan.position;
  if (to !== OFF && to >= from) return 'Checkers only travel toward home, never back.';
  const distance = from - to;
  const left = plan.diceLeft;
  if (to === OFF) {
    const offDie = left.find((die) => stepFor(position, side, from, die));
    if (!offDie) return explainBlockedStep(position, side, from, Math.max(...left));
    return 'Bearing that checker off now would leave a die you must play stranded.';
  }
  if (!left.includes(distance) && !sumsTo(left, distance)) {
    return `No die gives ${distance}: you have ${describeDice(left)} to play.`;
  }
  if (left.includes(distance) && !stepFor(position, side, from, distance)) {
    return explainBlockedStep(position, side, from, distance);
  }
  return `There is no clear way to hop ${distance} with ${describeDice(left)}: move it one die at a time.`;
}

function whyNotDie(plan: TurnPlan, side: Side, from: number, die: number): string {
  if (!plan.diceLeft.includes(die))
    return `You have no ${die} to play: ${describeDice(plan.diceLeft)}.`;
  if (!stepFor(plan.position, side, from, die))
    return explainBlockedStep(plan.position, side, from, die);
  return 'That would leave a die you must play stranded; try another checker or die.';
}

function sumsTo(dice: readonly number[], distance: number): boolean {
  if (dice.length < 2) return false;
  if (new Set(dice).size === 1)
    return distance % dice[0]! === 0 && distance / dice[0]! <= dice.length;
  return dice[0]! + dice[1]! === distance;
}
