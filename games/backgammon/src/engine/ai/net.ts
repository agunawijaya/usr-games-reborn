import { BAR, OFF, other, type Position, type Side } from '../board';
import { winKind } from '../game';

/**
 * A small neural network that judges a position for the side about to roll: its chance to
 * win, to win a gammon and to lose one. It is ours, trained from nothing by playing itself
 * (`scripts/train.ts`, temporal-difference learning as in the early 1990s self-taught
 * backgammon programs), and its weights live in `weights.json`. The Champion and the Coach
 * read positions through it.
 */

export const INPUTS = 196;
export const OUTPUTS = 3;

export interface Net {
  readonly hidden: number;
  /** Input-to-hidden weights, row per input: `w1[input * hidden + h]`. */
  readonly w1: Float32Array;
  readonly b1: Float32Array;
  /** Hidden-to-output weights, row per output: `w2[output * hidden + h]`. */
  readonly w2: Float32Array;
  readonly b2: Float32Array;
}

/** Chances for the side on roll. */
export interface Outlook {
  readonly win: number;
  readonly winGammon: number;
  readonly loseGammon: number;
}

/** The match-free value of an outlook: +1 a win, +2 a gammon, the same below zero for losses. */
export function equityOf(outlook: Outlook): number {
  return 2 * outlook.win - 1 + outlook.winGammon - outlook.loseGammon;
}

/** The same chances seen by the other side. */
export function flip(outlook: Outlook): Outlook {
  return { win: 1 - outlook.win, winGammon: outlook.loseGammon, loseGammon: outlook.winGammon };
}

/**
 * Sparse inputs for the side on roll: for each side (roller first), four units per point
 * (one checker, two, three, and half of any beyond three), then the bar and the tray.
 */
export function encode(
  position: Position,
  side: Side,
  indices: Int32Array,
  values: Float32Array,
): number {
  let count = 0;
  const put = (index: number, value: number) => {
    indices[count] = index;
    values[count] = value;
    count++;
  };
  const seats: readonly Side[] = [side, other(side)];
  for (let s = 0; s < 2; s++) {
    const points = position.sides[seats[s]!];
    const base = s * 98;
    for (let point = 1; point <= 24; point++) {
      const men = points[point]!;
      if (men === 0) continue;
      const at = base + (point - 1) * 4;
      put(at, 1);
      if (men >= 2) put(at + 1, 1);
      if (men >= 3) put(at + 2, 1);
      if (men > 3) put(at + 3, (men - 3) / 2);
    }
    if (points[BAR]! > 0) put(base + 96, points[BAR]! / 2);
    if (points[OFF]! > 0) put(base + 97, points[OFF]! / 15);
  }
  return count;
}

const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));

/** Scratch space for one evaluation at a time; the network itself is never written. */
export class Evaluator {
  private readonly indices = new Int32Array(64);
  private readonly values = new Float32Array(64);
  readonly hiddenOut: Float32Array;
  readonly outputs = new Float32Array(OUTPUTS);
  activeCount = 0;

  constructor(readonly net: Net) {
    this.hiddenOut = new Float32Array(net.hidden);
  }

  /** The outlook for `side`, about to roll. Finished games are scored exactly. */
  outlook(position: Position, side: Side): Outlook {
    const finished = finishedOutlook(position, side);
    if (finished) return finished;
    this.forward(position, side);
    return { win: this.outputs[0]!, winGammon: this.outputs[1]!, loseGammon: this.outputs[2]! };
  }

  forward(position: Position, side: Side): void {
    const { net, hiddenOut, outputs, indices, values } = this;
    const hidden = net.hidden;
    this.activeCount = encode(position, side, indices, values);
    hiddenOut.set(net.b1);
    for (let k = 0; k < this.activeCount; k++) {
      const row = indices[k]! * hidden;
      const value = values[k]!;
      for (let h = 0; h < hidden; h++) hiddenOut[h]! += net.w1[row + h]! * value;
    }
    for (let h = 0; h < hidden; h++) hiddenOut[h] = sigmoid(hiddenOut[h]!);
    for (let o = 0; o < OUTPUTS; o++) {
      let sum = net.b2[o]!;
      const row = o * hidden;
      for (let h = 0; h < hidden; h++) sum += net.w2[row + h]! * hiddenOut[h]!;
      outputs[o] = sigmoid(sum);
    }
  }

  /** The inputs of the last `forward`, for training. */
  activeInputs(): { indices: Int32Array; values: Float32Array; count: number } {
    return { indices: this.indices, values: this.values, count: this.activeCount };
  }
}

/** A position where someone has borne off all fifteen, scored for `side` on roll. */
export function finishedOutlook(position: Position, side: Side): Outlook | null {
  for (const winner of [side, other(side)] as const) {
    if (position.sides[winner][OFF] !== 15) continue;
    const gammon = winKind(position, winner) !== 'single';
    return winner === side
      ? { win: 1, winGammon: gammon ? 1 : 0, loseGammon: 0 }
      : { win: 0, winGammon: 0, loseGammon: gammon ? 1 : 0 };
  }
  return null;
}

export interface StoredNet {
  hidden: number;
  w1: string;
  b1: string;
  w2: string;
  b2: string;
}

function toBase64(array: Float32Array): string {
  const bytes = new Uint8Array(array.buffer, array.byteOffset, array.byteLength);
  let text = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(text);
}

function fromBase64(text: string): Float32Array {
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Float32Array(bytes.buffer);
}

export function storeNet(net: Net): StoredNet {
  return {
    hidden: net.hidden,
    w1: toBase64(net.w1),
    b1: toBase64(net.b1),
    w2: toBase64(net.w2),
    b2: toBase64(net.b2),
  };
}

export function loadNet(stored: StoredNet): Net {
  return {
    hidden: stored.hidden,
    w1: fromBase64(stored.w1),
    b1: fromBase64(stored.b1),
    w2: fromBase64(stored.w2),
    b2: fromBase64(stored.b2),
  };
}
