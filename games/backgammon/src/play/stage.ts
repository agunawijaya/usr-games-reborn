import { BAR, OFF, other, type Position, type Side } from '../engine/board';
import { applyStep, type Step } from '../engine/moves';
import { restingPose, simulateThrow, type Throw, throwDuration } from '../render/dice';
import { checkerSpot, diceArea, type Point2 } from '../render/layout';
import type { Look } from '../render/look';
import {
  type Arrow,
  type CubeView,
  emptyScene,
  type Mover,
  type Scene,
  TableView,
  type TargetMark,
} from '../render/scene';
import { Hud } from '../ui/hud';
import type { TableSound } from './sound';

/**
 * The live table: the renderer, the panels and a clock, and everything that moves on the board.
 * Runs tell it what is true (the position, the cube, the selection) and ask it to animate
 * (throw dice, fly a checker, light the board for home); it builds a fresh `Scene` every frame.
 * The clock stops while the Hall's pause menu is open, so nothing moves behind it, and reduced
 * motion turns every flight into a cut.
 */

interface Flight {
  readonly side: Side;
  readonly from: Point2;
  readonly to: Point2;
  readonly start: number;
  readonly duration: number;
  /** Where the flying checker will land, kept out of its stack until it does. */
  readonly landing: { side: Side; point: number };
  readonly arc: number;
  readonly trail: boolean;
}

interface DiceShown {
  readonly roll: Throw;
  readonly side: Side;
  readonly start: number;
  used: boolean[];
}

export interface StageOptions {
  look(): Look;
  reducedMotion(): boolean;
  sound: TableSound;
  onAction(id: string): void;
}

const CELEBRATION = { wave: 1.5, cascade: 0.9, wobble: 2.2 };

export class TableStage {
  readonly root: HTMLElement;
  readonly view: TableView;
  readonly sheet: HTMLElement;
  readonly hud: Hud;
  position: Position;
  cube: CubeView | null = { value: 1, owner: null, offer: 0 };
  selected: { side: Side; point: number } | null = null;
  targets: TargetMark[] = [];
  arrows: Arrow[] = [];
  cursor: number | null = null;
  /** A checker in the player's hand, following the pointer. */
  held: { side: Side; point: number; at: Point2 } | null = null;
  private dice: DiceShown | null = null;
  private flights: Flight[] = [];
  private waveStart: number | null = null;
  private wobbleStart: number | null = null;
  private cascadeStart: number | null = null;
  private clockTime = 0;
  private lastFrame: number | null = null;
  private paused = false;
  private destroyed = false;
  private frame = 0;
  private readonly waiters: { until: number; resolve: () => void }[] = [];

  constructor(
    root: HTMLElement,
    position: Position,
    private readonly options: StageOptions,
  ) {
    this.root = root;
    this.position = position;
    this.view = new TableView(root);
    this.sheet = document.createElement('div');
    this.sheet.className = 'hw-sheet';
    root.append(this.sheet);
    this.hud = new Hud(this.sheet, (id) => options.onAction(id));
    this.place();
    this.frame = requestAnimationFrame(this.tick);
  }

  get canvas(): HTMLCanvasElement {
    return this.view.canvas;
  }

  get look(): Look {
    return this.options.look();
  }

  get sound(): TableSound {
    return this.options.sound;
  }

  get reducedMotion(): boolean {
    return this.options.reducedMotion();
  }

  /** Seconds on the table's clock, which stands still during a pause. */
  get now(): number {
    return this.clockTime;
  }

  /** Lines the panels up with the board after a resize. */
  place(): void {
    this.view.invalidate();
    const sheet = this.view.sheet;
    this.sheet.style.transform = `translate(${sheet.x}px, ${sheet.y}px) scale(${sheet.scale})`;
  }

  pause(): void {
    this.paused = true;
  }

  resume(): void {
    this.paused = false;
    this.lastFrame = null;
  }

  destroy(): void {
    this.destroyed = true;
    cancelAnimationFrame(this.frame);
    for (const waiter of this.waiters.splice(0)) waiter.resolve();
    this.view.canvas.remove();
    this.sheet.remove();
  }

  /** Waits `seconds` of table time: a pause holds it, a destroyed table lets it go at once. */
  wait(seconds: number): Promise<void> {
    if (this.destroyed || seconds <= 0) return Promise.resolve();
    return new Promise((resolve) =>
      this.waiters.push({ until: this.clockTime + seconds, resolve }),
    );
  }

  setPosition(position: Position): void {
    this.position = position;
  }

  clearDice(): void {
    this.dice = null;
  }

  setDiceUsed(used: boolean[]): void {
    if (this.dice) this.dice.used = used;
  }

  /** The dice tumble out from the thrower's edge and settle on their half of the board. */
  async throwDice(values: [number, number], side: Side, seed: string): Promise<void> {
    const layout = this.view.layout;
    const area = diceArea(layout, side);
    const size = layout.unit * 0.7;
    if (this.reducedMotion) {
      this.dice = {
        roll: restingThrow(area, size, values),
        side,
        start: this.now,
        used: [false, false],
      };
      this.options.sound.diceKnock(0.6);
      return;
    }
    const roll = simulateThrow(values, area, size, side === 0 ? 'bottom' : 'top', seed);
    this.dice = { roll, side, start: this.now, used: [false, false] };
    for (const impact of roll.impacts) {
      void this.wait(impact.time).then(() => this.options.sound.diceKnock(impact.strength));
    }
    await this.wait(throwDuration(roll));
  }

  /** One checker moves by one step; a hit sends the rival's blot to the bar on the way in. */
  async fly(side: Side, step: Step, quick = false): Promise<void> {
    const layout = this.view.layout;
    const before = this.position;
    const after = applyStep(before, side, step);
    const fromCount = before.sides[side][step.from]!;
    const toCount = after.sides[side][step.to]!;
    const from = checkerSpot(layout, side, step.from, fromCount - 1, fromCount);
    const to = checkerSpot(layout, side, step.to, toCount - 1, toCount);
    this.position = after;
    if (this.reducedMotion) {
      this.landSound(step);
      return;
    }
    const distance = Math.hypot(to.x - from.x, to.y - from.y);
    const duration = (quick ? 0.18 : 0.26) + Math.min(0.3, distance / (layout.unit * 40));
    const flight: Flight = {
      side,
      from,
      to,
      start: this.now,
      duration,
      landing: { side, point: step.to },
      arc: Math.min(layout.unit * 2.2, Math.max(layout.unit * 0.5, distance * 0.22)),
      trail: step.to === OFF,
    };
    this.flights.push(flight);
    if (step.hit) this.flyHitBlot(side, step, duration);
    await this.wait(duration);
    this.flights = this.flights.filter((f) => f !== flight);
    this.landSound(step);
  }

  /** The blot waits on its point until the hitter is nearly there, then hops to the bar. */
  private flyHitBlot(hitter: Side, step: Step, hitterDuration: number): void {
    const layout = this.view.layout;
    const rival = other(hitter);
    const point = 25 - step.to;
    const from = checkerSpot(layout, rival, point, 0, 1);
    const barCount = this.position.sides[rival][BAR]!;
    const to = checkerSpot(layout, rival, BAR, barCount - 1, barCount);
    this.flights.push({
      side: rival,
      from,
      to,
      start: this.now + hitterDuration * 0.8,
      duration: 0.34,
      landing: { side: rival, point: BAR },
      arc: layout.unit * 1.2,
      trail: false,
    });
    const flight = this.flights.at(-1)!;
    void this.wait(hitterDuration * 0.8 + 0.34).then(() => {
      this.flights = this.flights.filter((f) => f !== flight);
    });
  }

  private landSound(step: Step): void {
    if (step.to === OFF) this.options.sound.tray();
    else this.options.sound.checker(step.hit);
  }

  /**
   * Home: the last checker is in, the board lights from the far point to home, the tray's
   * newest checkers settle, and a gammon sets the loser's stacks shivering.
   */
  async celebrate(gammon: boolean): Promise<void> {
    this.waveStart = this.now;
    this.cascadeStart = this.now;
    this.wobbleStart = gammon ? this.now + 0.5 : null;
    this.options.sound.cascade(gammon);
    await this.wait(this.reducedMotion ? 1.2 : CELEBRATION.wave + 0.4);
  }

  clearCelebration(): void {
    this.waveStart = null;
    this.cascadeStart = null;
    this.wobbleStart = null;
  }

  private readonly tick = (time: number): void => {
    if (this.destroyed) return;
    if (!this.paused) {
      const step = this.lastFrame === null ? 0 : Math.min(0.1, (time - this.lastFrame) / 1000);
      this.clockTime += step;
      this.lastFrame = time;
      this.releaseWaiters();
      this.view.render(this.scene());
    }
    this.frame = requestAnimationFrame(this.tick);
  };

  private releaseWaiters(): void {
    for (let i = this.waiters.length - 1; i >= 0; i--) {
      if (this.waiters[i]!.until <= this.clockTime) this.waiters.splice(i, 1)[0]!.resolve();
    }
  }

  /** Everything on the table right now, as the renderer wants it. */
  scene(): Scene {
    const now = this.now;
    const lifted: { side: Side; point: number; count: number }[] = [];
    const movers: Mover[] = [];
    for (const flight of this.flights) {
      lifted.push({ ...flight.landing, count: 1 });
      movers.push(flightMover(flight, now));
    }
    if (this.held) {
      lifted.push({ side: this.held.side, point: this.held.point, count: 1 });
      movers.push({ side: this.held.side, x: this.held.at.x, y: this.held.at.y, lift: 1 });
    }
    const reduced = this.reducedMotion;
    return {
      ...emptyScene(this.look, this.position),
      time: now,
      lifted,
      movers,
      selected: this.selected,
      targets: this.targets,
      arrows: this.arrows,
      cursor: this.cursor,
      cube: this.cube,
      dice: this.dice
        ? {
            roll: this.dice.roll,
            side: this.dice.side,
            time: reduced ? 99 : now - this.dice.start,
            used: this.dice.used,
          }
        : null,
      wave:
        this.waveStart === null
          ? null
          : clamp01((now - this.waveStart) / CELEBRATION.wave, reduced),
      cascade:
        this.cascadeStart === null || reduced
          ? 0
          : 1 - clamp01((now - this.cascadeStart) / CELEBRATION.cascade, false),
      wobble: this.wobbleAmount(now),
      reducedMotion: reduced,
    };
  }

  private wobbleAmount(now: number): number {
    if (this.wobbleStart === null || now < this.wobbleStart) return 0;
    if (this.reducedMotion) return 1;
    const t = (now - this.wobbleStart) / CELEBRATION.wobble;
    return t >= 1 ? 0 : 1 - t * t;
  }
}

function clamp01(value: number, jumpToEnd: boolean): number {
  if (jumpToEnd) return 1;
  return Math.max(0, Math.min(1, value));
}

/** A checker in the air: eased along an arc, lifted most at the top, trailing when it goes home. */
function flightMover(flight: Flight, now: number): Mover {
  const at = (time: number): Point2 => {
    const raw = Math.max(0, Math.min(1, (time - flight.start) / flight.duration));
    const t = raw < 0.5 ? 2 * raw * raw : 1 - (-2 * raw + 2) ** 2 / 2;
    return {
      x: flight.from.x + (flight.to.x - flight.from.x) * t,
      y: flight.from.y + (flight.to.y - flight.from.y) * t - Math.sin(Math.PI * t) * flight.arc,
    };
  };
  const progress = Math.max(0, Math.min(1, (now - flight.start) / flight.duration));
  const here = at(now);
  return {
    side: flight.side,
    x: here.x,
    y: here.y,
    lift: Math.sin(Math.PI * progress) * 0.8,
    trail:
      flight.trail && progress > 0.05
        ? [0.16, 0.12, 0.08, 0.04].map((lag) => at(now - lag * flight.duration * 2))
        : undefined,
  };
}

function restingThrow(
  area: { x: number; y: number; w: number; h: number },
  size: number,
  values: [number, number],
): Throw {
  const first = restingPose(area.x + area.w * 0.36, area.y + area.h * 0.42, size, values[0], 0.32);
  const second = restingPose(area.x + area.w * 0.6, area.y + area.h * 0.6, size, values[1], -0.5);
  return {
    frames: [[first.frame], [second.frame]],
    impacts: [],
    labelTurn: [first.labelTurn, second.labelTurn],
    values,
    size,
  };
}
