import { Group, type Object3D, type Vector3 } from 'three';

/**
 * The pop-up mechanism. Every piece of a room hangs on a hinge at the page: lying flat it is
 * folded away (and hidden, so the blank page keeps its surprise), and when the room opens it swings
 * up with an ease-out and a small settle, like card springing up when a spread is opened.
 */

/** Lying back on the page, top away from the reader: where standing pieces start. */
export const FLAT_BACK = -Math.PI / 2;
/** Folded over onto the page in front: where ground flaps start. */
export const FOLDED_OVER = -Math.PI * 0.97;
/** Pressed up flat against the roof: where hanging pieces such as dripstones start. */
export const FLAT_UP = Math.PI / 2;

export interface HingeOptions {
  /** Where the hinge meets the page, in room coordinates. */
  at: Vector3;
  /** Turn about the vertical, so side walls and angled trees face into the room. */
  yaw?: number;
  /** Angle when folded away (radians about the hinge line). */
  from?: number;
  /** Angle when standing: 0 is upright, negative leans back. */
  to?: number;
  /** Seconds after the room starts opening. */
  delay: number;
  /** Seconds to swing up. Big pieces swing slower than small ones. */
  duration?: number;
  /** Which sentence of the room's text this piece belongs to; it appears as the piece rises. */
  line?: number;
}

const DEFAULT_SWING = 0.46;
const FOLD_AWAY = 0.26;

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/** Ease-out with a small overshoot, then a fading wobble: card settles, it does not stop dead. */
export function springUp(u: number): number {
  if (u <= 0) return 0;
  if (u >= 1) return 1;
  const c1 = 1.25;
  const c3 = c1 + 1;
  const back = 1 + c3 * (u - 1) ** 3 + c1 * (u - 1) ** 2;
  return back + 0.035 * Math.sin(u * Math.PI * 4) * (1 - u) * u;
}

export const easeInOut = (u: number) => (u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2);
export const easeOut = (u: number) => 1 - (1 - u) ** 3;
export const easeIn = (u: number) => u * u * u;

/** Anything that rises when a room opens and folds away when the reader leaves. */
export interface PopPiece {
  readonly delay: number;
  readonly line: number | undefined;
  /** Seconds after the room starts opening when this piece stands still. */
  readonly finish: number;
  rise(t: number): void;
  fold(t: number, order: number, total: number): void;
}

/** How far a piece has folded away, `t` seconds after the reader left: 0 standing, 1 gone. */
export function foldAmount(t: number, order: number, total: number): number {
  const start = (1 - order / Math.max(1, total)) * 0.12;
  return easeIn(clamp01((t - start) / FOLD_AWAY));
}

export class Hinge implements PopPiece {
  /** Placed at the page; carries the yaw. */
  readonly base = new Group();
  /** Swings about its X axis. Content is built so its hinge edge lies on this group's origin. */
  readonly leaf = new Group();
  readonly delay: number;
  readonly duration: number;
  readonly line: number | undefined;
  private readonly from: number;
  private readonly to: number;

  constructor(content: Object3D, options: HingeOptions) {
    this.base.position.copy(options.at);
    this.base.rotation.y = options.yaw ?? 0;
    this.base.add(this.leaf);
    this.leaf.add(content);
    this.from = options.from ?? FLAT_BACK;
    this.to = options.to ?? 0;
    this.delay = options.delay;
    this.duration = options.duration ?? DEFAULT_SWING;
    this.line = options.line;
    this.pose(0);
  }

  /** 0 folded away, 1 standing; values past 1 come from the settle overshoot. */
  pose(amount: number): void {
    this.leaf.rotation.x = this.from + (this.to - this.from) * amount;
    // A piece is only seen once it starts to lift; flat on the page it would spoil the surprise.
    this.base.visible = amount > 0.001;
  }

  /** The opening, `t` seconds after the room started. */
  rise(t: number): void {
    this.pose(springUp(clamp01((t - this.delay) / this.duration)));
  }

  /** Folding away when the reader leaves: quick, and in reverse order of rising. */
  fold(t: number, order: number, total: number): void {
    this.pose(1 - foldAmount(t, order, total));
  }

  /** Seconds this piece needs to finish rising. */
  get finish(): number {
    return this.delay + this.duration;
  }
}

/** All the pieces of one room, opened and closed together. */
export class PopUp {
  readonly hinges: PopPiece[] = [];

  add<T extends PopPiece>(piece: T): T {
    this.hinges.push(piece);
    return piece;
  }

  rise(t: number): void {
    for (const hinge of this.hinges) hinge.rise(t);
  }

  fold(t: number): void {
    this.hinges.forEach((hinge, i) => hinge.fold(t, i, this.hinges.length));
  }

  /** When every piece stands still. */
  get openingLength(): number {
    return this.hinges.reduce((latest, hinge) => Math.max(latest, hinge.finish), 0);
  }

  static readonly foldLength = FOLD_AWAY + 0.12;

  /** The moment each text line should appear: when its first piece starts to lift. */
  lineTimes(lineCount: number): number[] {
    const times = Array.from({ length: lineCount }, () => Infinity);
    for (const hinge of this.hinges) {
      if (hinge.line === undefined) continue;
      times[hinge.line] = Math.min(times[hinge.line] ?? Infinity, hinge.delay);
    }
    // A line with no piece of its own follows the line before it.
    for (let i = 0; i < times.length; i++) {
      if (!Number.isFinite(times[i])) times[i] = i === 0 ? 0 : times[i - 1]! + 0.2;
    }
    return times;
  }
}
