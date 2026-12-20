import type { BoneName } from './skeleton';

/** Rotation of one bone from its rest pose, as (x, y, z) angles in radians. */
export type Angles = [number, number, number];

/**
 * A full-body pose: bone angles plus a shift of the hips. Bones it leaves out stay at rest.
 * See `buildHumanoidSkeleton` for which way each angle bends a limb.
 */
export interface Pose {
  bones: Partial<Record<BoneName, Angles>>;
  /** Hips moved from their rest place, in metres. */
  shift: Angles;
}

export const restPose = (): Pose => ({ bones: {}, shift: [0, 0, 0] });

const ZERO: Angles = [0, 0, 0];

/** Linear mix of two poses; `t` 0 is `a`, 1 is `b`. Small angles, so Euler mixing is honest. */
export function mixPoses(a: Pose, b: Pose, t: number): Pose {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const bones: Pose['bones'] = {};
  const names = new Set([...Object.keys(a.bones), ...Object.keys(b.bones)]) as Set<BoneName>;
  for (const name of names) {
    const from = a.bones[name] ?? ZERO;
    const to = b.bones[name] ?? ZERO;
    bones[name] = [
      from[0] + (to[0] - from[0]) * t,
      from[1] + (to[1] - from[1]) * t,
      from[2] + (to[2] - from[2]) * t,
    ];
  }
  return {
    bones,
    shift: [
      a.shift[0] + (b.shift[0] - a.shift[0]) * t,
      a.shift[1] + (b.shift[1] - a.shift[1]) * t,
      a.shift[2] + (b.shift[2] - a.shift[2]) * t,
    ],
  };
}

/** Adds `extra` on top of `base` (breathing over a stance, a flinch over a swing). */
export function addPoses(base: Pose, extra: Pose, weight = 1): Pose {
  const bones: Pose['bones'] = { ...base.bones };
  for (const [name, angles] of Object.entries(extra.bones) as [BoneName, Angles][]) {
    const under = bones[name] ?? ZERO;
    bones[name] = [
      under[0] + angles[0] * weight,
      under[1] + angles[1] * weight,
      under[2] + angles[2] * weight,
    ];
  }
  return {
    bones,
    shift: [
      base.shift[0] + extra.shift[0] * weight,
      base.shift[1] + extra.shift[1] * weight,
      base.shift[2] + extra.shift[2] * weight,
    ],
  };
}

const smooth = (t: number) => t * t * (3 - 2 * t);

/** Plays through key poses: `keys` are [time 0–1, pose] in order; eased between keys. */
export function keyed(progress: number, keys: [number, Pose][]): Pose {
  const p = Math.max(0, Math.min(1, progress));
  for (let k = 0; k < keys.length - 1; k++) {
    const [t0, a] = keys[k]!;
    const [t1, b] = keys[k + 1]!;
    if (p <= t1) return mixPoses(a, b, smooth((p - t0) / Math.max(1e-4, t1 - t0)));
  }
  return keys.at(-1)![1];
}

/** Measurements the clips need so a dwarf kneels as low as a dwarf should. */
export interface PoseScale {
  hipHeight: number;
  thigh: number;
  shin: number;
  ankle: number;
}

export function idle(now: number, seed: number): Pose {
  const breath = Math.sin(now * 1.55 + seed);
  const sway = Math.sin(now * 0.37 + seed * 2.1);
  const glance = Math.sin(now * 0.23 + seed * 3.7);
  return {
    bones: {
      hips: [0, sway * 0.03, sway * 0.025],
      spine: [0.02, -sway * 0.02, -sway * 0.02],
      chest: [breath * 0.018, 0, 0],
      neck: [0.03, glance * 0.08, 0],
      head: [-0.02 + breath * 0.01, glance * 0.14, sway * 0.02],
      shoulderL: [0, 0, breath * 0.015],
      shoulderR: [0, 0, -breath * 0.015],
      upperArmL: [-0.04, 0.05, 0.1 + breath * 0.01],
      upperArmR: [-0.04, -0.05, -0.1 - breath * 0.01],
      forearmL: [-0.36, 0, 0],
      forearmR: [-0.36, 0, 0],
      handL: [0, 0, 0.1],
      handR: [0, 0, -0.1],
      thighL: [0, 0, 0.03 + sway * 0.015],
      thighR: [0, 0, -0.03 + sway * 0.015],
      shinL: [0.03, 0, 0],
      shinR: [0.03, 0, 0],
    },
    shift: [sway * 0.018, breath * 0.004, 0],
  };
}

/** One step cycle; `phase` advances 2π per two steps, `stride` 0 (still) to 1 (a brisk walk). */
export function walk(phase: number, stride: number): Pose {
  const s = Math.sin(phase);
  const leg = (offset: number): [Angles, Angles, Angles] => {
    const sp = Math.sin(phase + offset);
    const cp = Math.cos(phase + offset);
    const forward = sp * 0.46 * stride;
    const knee = (0.12 + Math.pow(Math.max(0, cp), 1.4) * 0.95) * stride;
    const foot = -sp * 0.28 * stride + Math.max(0, -sp) * 0.12 * stride;
    return [
      [-forward, 0, 0],
      [knee, 0, 0],
      [foot, 0, 0],
    ];
  };
  const [thighL, shinL, footL] = leg(0);
  const [thighR, shinR, footR] = leg(Math.PI);
  const bob = (Math.cos(phase * 2) * 0.5 + 0.5) * 0.035 * stride;
  return {
    bones: {
      hips: [0, s * 0.14 * stride, -s * 0.04 * stride],
      spine: [0.06 * stride, -s * 0.06 * stride, s * 0.03 * stride],
      chest: [0.02 * stride, -s * 0.12 * stride, 0],
      neck: [-0.03 * stride, s * 0.08 * stride, 0],
      head: [0, s * 0.04 * stride, 0],
      upperArmL: [s * 0.34 * stride, 0, 0.07],
      upperArmR: [-s * 0.34 * stride, 0, -0.07],
      forearmL: [-0.25 - Math.max(0, -s) * 0.3 * stride, 0, 0],
      forearmR: [-0.25 - Math.max(0, s) * 0.3 * stride, 0, 0],
      thighL,
      shinL,
      footL,
      thighR,
      shinR,
      footR,
    },
    shift: [s * 0.022 * stride, bob - 0.02 * stride, 0],
  };
}

/** Weapon up, knees soft, shield or free hand guarding: waiting for the foe to move. */
export function ready(): Pose {
  return {
    bones: {
      hips: [0, 0.32, 0],
      spine: [0.1, -0.12, 0],
      chest: [0.04, -0.14, 0],
      neck: [0, -0.04, 0],
      head: [0.02, -0.02, 0],
      thighL: [-0.42, 0.25, 0.1],
      shinL: [0.55, 0, 0],
      footL: [-0.12, -0.25, 0],
      thighR: [0.12, 0.25, -0.16],
      shinR: [0.45, 0, 0],
      footR: [-0.3, -0.3, 0],
      upperArmR: [-0.55, 0.2, -0.3],
      forearmR: [-1.05, 0, 0],
      handR: [0.25, 0, 0],
      upperArmL: [-0.85, -0.4, 0.38],
      forearmL: [-1.35, 0, 0],
      handL: [0, 0, 0],
    },
    shift: [0, -0.07, 0],
  };
}

/** A two-handed-feeling diagonal blow: wind up over the shoulder, step in, cut through. */
export function strike(progress: number): Pose {
  const base = ready();
  const windUp: Pose = {
    bones: {
      ...base.bones,
      hips: [0, 0.55, 0],
      spine: [-0.08, 0.2, 0.05],
      chest: [-0.05, 0.35, 0.08],
      upperArmR: [-2.55, 0.2, -0.55],
      forearmR: [-1.25, 0, 0],
      handR: [0.3, 0, 0],
      upperArmL: [-0.95, -0.4, 0.45],
      forearmL: [-1.25, 0, 0],
    },
    shift: [0, -0.05, -0.08],
  };
  const impact: Pose = {
    bones: {
      ...base.bones,
      hips: [0, -0.1, 0],
      spine: [0.28, -0.25, -0.05],
      chest: [0.12, -0.45, -0.05],
      head: [-0.1, 0.25, 0],
      thighL: [-0.75, 0.25, 0.1],
      shinL: [0.6, 0, 0],
      footL: [0.1, -0.2, 0],
      thighR: [0.4, 0.25, -0.12],
      shinR: [0.2, 0, 0],
      footR: [-0.1, -0.2, 0],
      upperArmR: [-1.25, 0.4, 0.35],
      forearmR: [-0.2, 0, 0],
      handR: [-0.3, 0, 0],
      upperArmL: [-0.6, -0.4, 0.6],
      forearmL: [-1.1, 0, 0],
    },
    shift: [0, -0.1, 0.22],
  };
  const follow: Pose = {
    bones: {
      ...impact.bones,
      chest: [0.15, -0.6, -0.05],
      upperArmR: [-0.45, 0.5, 0.65],
      forearmR: [-0.35, 0, 0],
      handR: [-0.4, 0, 0],
    },
    shift: [0, -0.1, 0.18],
  };
  return keyed(progress, [
    [0, base],
    [0.34, windUp],
    [0.52, impact],
    [0.7, follow],
    [1, base],
  ]);
}

/** Staff high, free palm thrust forward: a spell gathered and let go. */
export function cast(progress: number): Pose {
  const base = ready();
  const gather: Pose = {
    bones: {
      ...base.bones,
      spine: [-0.08, 0, 0],
      chest: [-0.12, 0.1, 0],
      head: [-0.15, 0, 0],
      upperArmR: [-2.65, 0.1, -0.25],
      forearmR: [-0.35, 0, 0],
      upperArmL: [-1.0, 0, 0.7],
      forearmL: [-1.4, 0, 0],
    },
    shift: [0, -0.02, -0.05],
  };
  const release: Pose = {
    bones: {
      ...base.bones,
      spine: [0.22, -0.1, 0],
      chest: [0.1, -0.15, 0],
      head: [-0.05, 0, 0],
      upperArmR: [-2.1, 0.1, -0.3],
      forearmR: [-0.25, 0, 0],
      upperArmL: [-1.5, -0.2, 0.15],
      forearmL: [-0.15, 0, 0],
      handL: [-0.9, 0, 0],
    },
    shift: [0, -0.1, 0.15],
  };
  return keyed(progress, [
    [0, base],
    [0.4, gather],
    [0.6, release],
    [1, base],
  ]);
}

/** A flinch backwards from a blow, then back to the guard. */
export function hurt(progress: number): Pose {
  const base = ready();
  const recoil: Pose = {
    bones: {
      ...base.bones,
      spine: [-0.3, 0.15, 0.08],
      chest: [-0.2, 0.1, 0],
      head: [-0.35, -0.2, 0.1],
      upperArmL: [-1.25, -0.3, 0.7],
      forearmL: [-1.5, 0, 0],
      upperArmR: [-0.2, 0, -0.7],
      forearmR: [-0.6, 0, 0],
      thighL: [-0.2, 0.25, 0.12],
      thighR: [0.3, 0.25, -0.2],
    },
    shift: [0, -0.04, -0.2],
  };
  return keyed(progress, [
    [0, base],
    [0.18, recoil],
    [1, base],
  ]);
}

/** Where the hands go when kneeling: no two kneeling people hold themselves quite alike. */
const KNEEL_HANDS: Pose['bones'][] = [
  // The left forearm laid along the raised knee, the right fist on the heart.
  {
    upperArmL: [-0.3, 0.1, -0.02],
    forearmL: [-0.95, 0.2, 0],
    handL: [0.35, 0, 0.1],
    upperArmR: [-0.32, 0.25, -0.18],
    forearmR: [-2.05, 0.6, 0],
    handR: [0.15, 0, -0.25],
  },
  // Both hands resting on the raised knee, the right laid over the left.
  {
    upperArmL: [-0.45, 0.1, -0.02],
    forearmL: [-0.72, 0.2, 0],
    handL: [0.3, 0, 0.1],
    upperArmR: [-0.48, -0.25, 0.22],
    forearmR: [-0.7, -0.45, 0],
    handR: [0.3, 0, 0.15],
  },
  // The left forearm on the knee, the right arm loose at the side, its hand open.
  {
    upperArmL: [-0.4, 0.1, -0.02],
    forearmL: [-0.8, 0.2, 0],
    handL: [0.25, 0, 0.1],
    upperArmR: [0.08, -0.05, -0.1],
    forearmR: [-0.32, 0, 0],
    handR: [0.15, 0, -0.1],
  },
];

/**
 * Down on the right knee in homage: the right shin flat on the ground with the toes tucked, the
 * left foot planted ahead with its thigh level, the back nearly upright and the head bowed. The
 * leg angles are solved from the figure's own thigh and shin so a dwarf and an elf both meet the
 * ground. `variant` picks where the hands go; the shoulders turn a little toward the raised knee.
 */
export function kneel(scale: PoseScale, headBow = 0.85, variant = 0): Pose {
  const pick = Math.abs(Math.floor(variant)) % KNEEL_HANDS.length;
  const hands = KNEEL_HANDS[pick]!;
  const twist = (pick % 2 === 0 ? 1 : -1) * 0.07;
  // The kneeling knee carries the hips straight above it; the planted leg's thigh tilts until its
  // foot reaches the same ground: hip height = ankle + shin + thigh × cos(raise).
  const hipAbove = KNEE_ON_GROUND + scale.thigh;
  const reach = (hipAbove - scale.ankle - scale.shin) / scale.thigh;
  const raise = Math.acos(Math.max(-0.3, Math.min(0.6, reach)));
  const drop = scale.hipHeight - hipAbove;
  return {
    bones: {
      hips: [0.02, 0.12, 0.02],
      spine: [0.1, -0.06 + twist, 0.01],
      chest: [0.06, twist, 0],
      shoulderL: [0, 0, -0.05],
      shoulderR: [0, 0, 0.05],
      neck: [headBow * 0.3, twist * 0.5, 0],
      head: [headBow * 0.32, 0, pick === 1 ? 0.05 : -0.04],
      thighL: [-raise, -0.1, 0.06],
      shinL: [raise, 0, 0],
      footL: [0, 0, 0],
      thighR: [0.04, 0.06, -0.04],
      shinR: [1.5, 0, 0],
      footR: [0.05, 0, 0],
      ...hands,
    },
    shift: [0, -drop, -0.04],
  };
}

/** How far above the ground a kneeling knee's joint sits: the kneecap's own thickness. */
const KNEE_ON_GROUND = 0.06;

/** How far the hip joint sits above the surface a figure sits on. */
const SITTING_DEPTH = 0.08;

/**
 * Seated upright on a throne or a stone: hips on the seat, back to the backrest, shins straight
 * down and the feet flat on the floor in front, head level, forearms toward the armrests.
 * `seatHeight` is where the hip joint rests (the seat's surface and the sitter's own depth);
 * `floorHeight` is where the feet stand. The thighs tilt from level by just enough for the
 * figure's own shin and ankle to reach that floor, so a dwarf and an elf both sit on the seat,
 * never in it, and neither stands nor dangles (a little dangle only on a very high seat).
 */
export function seated(
  scale: PoseScale,
  seatHeight: number,
  floorHeight = 0,
  seatFront = Infinity,
): Pose {
  const drop = scale.hipHeight - seatHeight;
  const fall = (seatHeight - floorHeight - scale.ankle - scale.shin) / scale.thigh;
  let tilt = Math.asin(Math.max(-0.35, Math.min(0.6, fall)));
  // A knee still over the seat may sink no further than the sitter's own depth into the cushion,
  // and the lower leg reaches out over the edge, nearly straight, as a short sitter's does on a
  // deep seat: hanging down it would pass through the stone.
  const shortOfEdge = scale.thigh * Math.cos(tilt) < seatFront;
  if (shortOfEdge) tilt = Math.min(tilt, Math.asin(Math.min(1, SITTING_DEPTH / scale.thigh)));
  const thigh = -(Math.PI / 2 - tilt);
  const shin = shortOfEdge ? 0.28 : Math.PI / 2 - tilt;
  return {
    bones: {
      hips: [0, 0, 0],
      spine: [-0.06, 0, 0],
      chest: [-0.02, 0, 0],
      neck: [0.02, 0, 0],
      head: [-0.04, 0, 0],
      thighL: [thigh, 0, 0.1],
      shinL: [shin, 0, -0.05],
      footL: [0, 0, 0],
      thighR: [thigh, 0, -0.1],
      shinR: [shin, 0, 0.05],
      footR: [0, 0, 0],
      // Elbows near the body, forearms laid along the armrests, hands over their ends.
      upperArmL: [-0.12, 0, 0.3],
      forearmL: [-1.35, -0.25, 0],
      handL: [0.3, 0, -0.15],
      upperArmR: [-0.12, 0, -0.3],
      forearmR: [-1.35, 0.25, 0],
      handR: [0.3, 0, 0.15],
    },
    shift: [0, -drop, -0.08],
  };
}
