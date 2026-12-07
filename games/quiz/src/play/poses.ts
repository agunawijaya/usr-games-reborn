import type { ArmPose, HostPose } from '../render/host';

/**
 * Ray's repertoire: a pose for each moment of the show, and the blend that carries him from one
 * to the next so he gestures instead of jumping. Angles are in radians at Ray's shoulder and
 * elbow (see render/host.ts); his arms stay left of the board so the board never hides a hand.
 */

export type HostLine = Omit<HostPose, 'x' | 'y' | 'scale'>;

export type Mood =
  'asking' | 'hosting' | 'flipping' | 'cheering' | 'clapping' | 'deadpan' | 'pointing' | 'thinking';

const ASKING: HostLine = {
  expression: 'wry',
  blink: 0,
  glance: 0.7,
  tilt: -0.05,
  right: { upper: 0.16, fore: -1.95, hand: 'cards', reach: 0.6 },
  left: { upper: 0.17, fore: -2.16, hand: 'fist', reach: 0.58 },
  mic: 'left',
  cards: 'right',
  breath: 0,
};

const FLIPPING: HostLine = {
  expression: 'surprised',
  blink: 0,
  glance: 0.8,
  tilt: -0.06,
  right: { upper: 2.5, fore: 2.92, hand: 'point', reach: 0.95 },
  left: { upper: 0.16, fore: -1.95, hand: 'cards', reach: 0.6 },
  mic: null,
  cards: 'left',
  breath: 0,
};

const HOSTING: HostLine = {
  expression: 'warm',
  blink: 0,
  glance: 1,
  tilt: 0.04,
  right: { upper: 0.17, fore: -2.16, hand: 'fist', reach: 0.58 },
  left: { upper: 0.6, fore: 0.82, hand: 'open', twist: -0.2 },
  mic: 'right',
  cards: null,
  breath: 0,
};

const CHEERING: HostLine = {
  expression: 'delighted',
  blink: 0,
  glance: 0.4,
  tilt: -0.08,
  right: { upper: 2.35, fore: 2.75, hand: 'fist', reach: 0.9 },
  left: { upper: 0.17, fore: -2.16, hand: 'fist', reach: 0.58 },
  mic: 'left',
  cards: null,
  breath: 0,
};

const CLAPPING: HostLine = {
  expression: 'delighted',
  blink: 0,
  glance: 0,
  tilt: 0,
  right: { upper: 0.28, fore: -2.35, hand: 'clap', reach: 0.6, twist: 0.5 },
  left: { upper: 0.28, fore: -2.35, hand: 'clap', reach: 0.6, twist: -0.5 },
  mic: null,
  cards: null,
  breath: 0,
};

const DEADPAN: HostLine = { ...ASKING, expression: 'deadpan', glance: -0.4, tilt: 0.06 };

const POINTING: HostLine = {
  expression: 'warm',
  blink: 0,
  glance: 1,
  tilt: 0.02,
  right: { upper: 0.17, fore: -2.16, hand: 'fist', reach: 0.58 },
  left: { upper: 0.85, fore: 1.05, hand: 'point', twist: -0.1, reach: 0.9 },
  mic: 'right',
  cards: null,
  breath: 0,
};

const THINKING: HostLine = {
  ...ASKING,
  expression: 'wry',
  glance: -0.2,
  tilt: 0.09,
  left: { upper: 0.1, fore: -2.6, hand: 'fist', reach: 0.5 },
};

export const POSES: Readonly<Record<Mood, HostLine>> = {
  asking: ASKING,
  hosting: HOSTING,
  flipping: FLIPPING,
  cheering: CHEERING,
  clapping: CLAPPING,
  deadpan: DEADPAN,
  pointing: POINTING,
  thinking: THINKING,
};

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

function blendArm(from: ArmPose, to: ArmPose, t: number): ArmPose {
  return {
    upper: mix(from.upper, to.upper, t),
    fore: mix(from.fore, to.fore, t),
    // A hand changes its grip halfway, while the arm is moving and the eye is on the motion.
    hand: t < 0.5 ? from.hand : to.hand,
    twist: mix(from.twist ?? 0, to.twist ?? 0, t),
    reach: mix(from.reach ?? 1, to.reach ?? 1, t),
  };
}

/** Ray part-way from one pose to another; props and expression change at the midpoint. */
export function blendPose(from: HostLine, to: HostLine, t: number): HostLine {
  const half = t < 0.5 ? from : to;
  return {
    expression: half.expression,
    blink: mix(from.blink, to.blink, t),
    glance: mix(from.glance, to.glance, t),
    tilt: mix(from.tilt, to.tilt, t),
    right: blendArm(from.right, to.right, t),
    left: blendArm(from.left, to.left, t),
    mic: half.mic,
    cards: half.cards,
    breath: to.breath,
  };
}

/** The clap itself: hands meeting and parting, `beat` counting claps. */
export function clapping(beat: number): HostLine {
  const open = (Math.cos(beat * Math.PI * 2) + 1) / 2;
  return {
    ...CLAPPING,
    right: { ...CLAPPING.right, twist: 0.2 + 0.45 * open, fore: -2.35 + 0.18 * open },
    left: { ...CLAPPING.left, twist: -0.2 - 0.45 * open, fore: -2.35 + 0.18 * open },
  };
}
