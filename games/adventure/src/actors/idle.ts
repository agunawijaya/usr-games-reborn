import { Group, Vector3, type Object3D } from 'three';
import type { Rng } from '@usr-games/kit';
import type { CueName } from '../audio/cues';
import { cut, ellipse, FOLIO } from '../paper/cut';
import { easeIn, easeOut } from '../paper/hinge';
import type { PaperStock } from '../paper/materials';
import type { PaperColour } from '../paper/palette';

/**
 * The breath of life: small loops a puppet plays while it stands on the page. Every move is a
 * paper move, a part swinging on its pin and holding there, never a stretch; and every loop keeps
 * its own seeded, irregular timing, so no two creatures (or two parts of one) move in step.
 *
 * A puppet hands its loops to `giveIdle`; the book finds them on the page and runs them each frame
 * (`book/idles.ts`). With reduced motion it calls `rest` instead, and everything stands still.
 */

/** What a loop is told every frame. */
export interface IdleClock {
  /** The book's clock, in seconds. */
  readonly now: number;
  /** Seconds since the reader arrived in this room. */
  readonly since: number;
  /** Plays a sound, so a creature's voice can keep time with its moves. */
  cue(name: CueName): void;
}

export interface Idle {
  run(clock: IdleClock): void;
  /** Back to the standing pose, for reduced motion and for the dead. */
  rest(): void;
}

const IDLE_KEY = 'idle';

/** Gives a puppet its loops; later calls add to the ones it has. */
export function giveIdle(root: Object3D, ...loops: Idle[]): void {
  const had = idleOf(root);
  const all = had ? [had, ...loops] : loops;
  root.userData[IDLE_KEY] = {
    run: (clock: IdleClock) => all.forEach((loop) => loop.run(clock)),
    rest: () => all.forEach((loop) => loop.rest()),
  } satisfies Idle;
}

/** Takes a puppet's loops away, as the dragon's when it is slain. */
export function stillForever(root: Object3D): void {
  idleOf(root)?.rest();
  delete root.userData[IDLE_KEY];
}

/** Stills every puppet inside `object`, for good. */
export function stillAll(object: Object3D): void {
  object.traverse((child) => {
    if (idleOf(child)) stillForever(child);
  });
}

export function idleOf(object: Object3D): Idle | undefined {
  return object.userData[IDLE_KEY] as Idle | undefined;
}

/**
 * An occasional move: it starts at irregular moments, `every` seconds apart (a range), and lasts
 * `length`. The moments are a function of the clock alone, so a held clock in a capture always
 * shows the same pose.
 */
export class Beat {
  private start: number;

  constructor(
    private readonly rng: Rng,
    private readonly every: readonly [number, number],
    readonly length: number,
    /** When the first move may come, so loops do not all begin together. */
    first: readonly [number, number] = [0, every[1]],
  ) {
    this.start = rng.float(first[0], first[1]);
  }

  /** How far through the current move, 0 to 1, or -1 between moves. */
  at(now: number): number {
    // A clock that went back (a new journey on the same stage) starts the rhythm again.
    if (this.start - now > this.every[1] + this.length) this.start = now + this.gap();
    while (now >= this.start + this.length) this.start += this.length + this.gap();
    return now >= this.start ? (now - this.start) / this.length : -1;
  }

  private gap(): number {
    return this.rng.float(this.every[0], this.every[1]);
  }
}

/**
 * Out, hold, and back: the shape of every hinged move. The part snaps out over the first `rise`
 * of the move, holds, and settles back over the last `rise`.
 */
export function outAndBack(u: number, rise = 0.25): number {
  if (u < 0 || u > 1) return 0;
  if (u < rise) return easeOut(u / rise);
  if (u > 1 - rise) return 1 - easeIn((u - (1 - rise)) / rise);
  return 1;
}

/** The same, turned into a single quick tap: out and straight back, `taps` times over the move. */
export function taps(u: number, count: number): number {
  if (u < 0 || u > 1) return 0;
  const k = (u * count) % 1;
  return k < 0.4 ? easeOut(k / 0.4) : 1 - easeIn((k - 0.4) / 0.6);
}

/**
 * Re-parents everything a puppet holds into one inner group, so the puppet can hop or shift its
 * weight while the root stays where the room put it.
 */
export function innerBody(root: Group, pivot = new Vector3()): Group {
  const body = new Group();
  body.position.copy(pivot);
  for (const child of [...root.children]) {
    child.position.sub(pivot);
    body.add(child);
  }
  root.add(body);
  return body;
}

/**
 * An eyelid: a card of the face's own paper hinged along the top of the eye. Open, it stands out
 * edge-on from the face and is hidden; closing, it swings down over the eye like a visor.
 */
export interface Lid {
  group: Group;
  /** 0 open, 1 shut. */
  set(shut: number): void;
}

export function lid(
  stock: PaperStock,
  colour: PaperColour,
  eye: { x: number; y: number; rx: number; ry: number },
  z: number,
): Lid {
  const group = new Group();
  group.position.set(eye.x, eye.y + eye.ry * 1.1, z);
  group.add(
    cut(stock, colour, ellipse(0, -eye.ry * 1.1, eye.rx * 1.25, eye.ry * 1.25, 14), {
      thickness: FOLIO,
      shadows: false,
    }),
  );
  const set = (shut: number) => {
    group.visible = shut > 0.04;
    group.rotation.x = -(Math.PI / 2) * (1 - shut);
  };
  set(0);
  return { group, set };
}

/** Blinking, now and then, sometimes twice. */
export function blinking(rng: Rng, lids: readonly Lid[], every: [number, number] = [2.5, 6]): Idle {
  const beat = new Beat(rng, every, 0.32);
  const double = rng.chance(0.5);
  return {
    run({ now }) {
      const u = beat.at(now);
      const shut = double ? taps(u, 2) : taps(u, 1);
      lids.forEach((one) => one.set(shut));
    },
    rest: () => lids.forEach((one) => one.set(0)),
  };
}

/** A part that swings on its pin to `by` (radians about `axis`) now and then, and back. */
export function swinging(
  rng: Rng,
  part: Object3D,
  axis: 'x' | 'y' | 'z',
  by: number | (() => number),
  every: [number, number],
  length: number,
  shape: (u: number) => number = outAndBack,
): Idle {
  const rest = part.rotation[axis];
  const beat = new Beat(rng, every, length);
  let amount = typeof by === 'number' ? by : by();
  let last = -1;
  return {
    run({ now }) {
      const u = beat.at(now);
      // A fresh move may go the other way: a glance left, then right.
      if (u >= 0 && last < 0 && typeof by === 'function') amount = by();
      last = u;
      part.rotation[axis] = rest + amount * shape(u);
    },
    rest: () => {
      part.rotation[axis] = rest;
    },
  };
}

/**
 * Glancing aside: the eyes (a card of their own) slide one way, hold, and come back; a head, if
 * given, turns a little on its neck the same way.
 */
export function glancing(
  rng: Rng,
  eyes: Object3D,
  reach: number,
  head?: Object3D,
  every: [number, number] = [2, 5],
): Idle {
  const beat = new Beat(rng, every, 1.6);
  const eyesRest = eyes.position.x;
  const headRest = head?.rotation.y ?? 0;
  let side = 1;
  let last = -1;
  return {
    run({ now }) {
      const u = beat.at(now);
      if (u >= 0 && last < 0) side = rng.chance(0.6) ? -side : side;
      last = u;
      const look = outAndBack(u, 0.15);
      eyes.position.x = eyesRest + side * reach * look;
      if (head) head.rotation.y = headRest + side * 0.22 * look;
    },
    rest() {
      eyes.position.x = eyesRest;
      if (head) head.rotation.y = headRest;
    },
  };
}

/** A slow rhythm that never stops, such as breathing: 0 to 1 and back, `period` seconds long. */
export function breathing(rng: Rng, period: number, apply: (amount: number) => void): Idle {
  const phase = rng.float(0, period);
  return {
    run({ now }) {
      const u = (((now + phase) % period) + period) % period;
      // In through the first two fifths, a pause, then out: a sleeping creature's breath.
      const k = u / period;
      apply(k < 0.4 ? easeOut(k / 0.4) : k < 0.5 ? 1 : 1 - easeIn((k - 0.5) / 0.5));
    },
    rest: () => apply(0),
  };
}
