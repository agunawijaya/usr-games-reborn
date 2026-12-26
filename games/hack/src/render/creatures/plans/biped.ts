import * as THREE from 'three';
import { eyes, glowingEyes, NOSE, onBone, syncHalo, TOOTH, YELLOW_TOOTH } from '../cellar-monsters';
import { contactShadow, part, surface } from '../kit';
import type { Creature } from '../creature';
import { restPose } from '../creature';
import type { FurStyle } from '../fur';
import { chain, pair, paint } from '../../sculpt/anatomy';
import type { BoneSpec } from '../../sculpt/body';
import { pose, sculpt, type Sculpted } from '../../sculpt/sculpted';
import type { Part, Vec3 } from '../../sculpt/sdf';
import { leatherWing } from './wing';

/**
 * Creatures that stand on two legs: goblins and orcs, trolls and giants, fairies and imps, the
 * minotaur, the wraith. Proportions are grown-up, not the hero's (a big head is the hero's mark);
 * the head type, the build and one prop or garment make each read at gameplay distance.
 */
export type HeadKind =
  | 'goblin'
  | 'dog'
  | 'pig'
  | 'human'
  | 'crow'
  | 'bull'
  | 'brute'
  | 'beetle'
  | 'demon'
  | 'imp'
  | 'hood'
  | 'bird'
  | 'ape';

export interface BipedSpec {
  id: string;
  /** Height to the top of the head, in tiles. */
  height: number;
  /** Shoulder width and torso mass, 1 an ordinary build. */
  bulk?: number;
  /** Arm length and thickness, 1 ordinary; trolls and apes reach low. */
  arms?: number;
  armThickness?: number;
  legs?: number;
  /** Forward stoop at the shoulders (radians at rest). */
  hunch?: number;
  /** Head size against an ordinary head. */
  headSize?: number;
  head: HeadKind;
  skin: number;
  /** Second colour on the head (snout, beak, mask). */
  face?: number;
  /** Clothing painted and shaped onto the body. */
  clothes?: {
    shirt?: number;
    belt?: number;
    trousers?: number;
    loincloth?: number;
    robe?: number;
    hood?: number;
    cape?: number;
    apron?: number;
    longSleeves?: boolean;
  };
  ears?: 'pointed' | 'big' | 'round' | 'none';
  horns?: 'curl' | 'short' | 'long' | 'bull' | 'none';
  hornColour?: number;
  beard?: number;
  hair?: number;
  /** How the hair sits: a full head of it, a bald crown with grey sides, or a wild mane. */
  hairStyle?: 'full' | 'balding' | 'wild';
  tail?: { length: number; thickness?: number };
  wings?: 'bat' | 'insect' | 'none';
  wingColour?: number;
  /** Two heads side by side (the giant). */
  twoHeads?: boolean;
  /** Hovers with no feet on the floor (wraiths, ghosts, fairies). */
  float?: number;
  feet?: 'boots' | 'bare' | 'hooves' | 'talons' | 'none';
  hands?: 'hands' | 'claws' | 'big';
  prop?: 'club' | 'spear' | 'staff' | 'sack' | 'pick' | 'axe' | 'none';
  eyes: { colour: number; size?: number; glow?: boolean };
  coat?: Omit<FurStyle, 'colour'> & { colour?: number };
  roughness?: number;
  parts?: (k: BodyFrame) => Part[];
  extras?: (s: Sculpted, k: BodyFrame) => void;
  animate?: (s: Sculpted, creature: Creature, time: number, reduced: boolean) => void;
}

export interface BodyFrame {
  height: number;
  hipY: number;
  chestY: number;
  shoulderY: number;
  neckY: number;
  head: Vec3;
  headR: number;
  shoulderX: number;
  float: number;
}

const shade = (hex: number, k: number) => new THREE.Color(hex).multiplyScalar(k).getHex();

/** Bones that walk; the arm swing counters the stride. */
function walkCycle(s: Sculpted, phase: number, walk: number, floating: boolean): void {
  const stride = Math.sin(phase) * walk;
  if (!floating) {
    pose(s, 'hipL', stride * 0.55);
    pose(s, 'hipR', -stride * 0.55);
    pose(s, 'kneeL', Math.max(0, -Math.sin(phase + 0.5)) * 0.9 * walk);
    pose(s, 'kneeR', Math.max(0, Math.sin(phase + 0.5)) * 0.9 * walk);
  }
  pose(s, 'shoulderL', -stride * 0.4, 0, 0);
  pose(s, 'shoulderR', stride * 0.4, 0, 0);
}

function anatomy(spec: BipedSpec): { bones: BoneSpec[]; parts: Part[]; frame: BodyFrame } {
  const H = spec.height;
  const bulk = spec.bulk ?? 1;
  const float = (spec.float ?? 0) * H;
  const legLen = H * 0.46 * (spec.legs ?? 1);
  const hipY = legLen + float;
  const chestY = hipY + H * 0.2;
  const shoulderY = hipY + H * 0.3;
  const neckY = shoulderY + H * 0.04;
  // A touch larger than life: at gameplay distance the head is where a creature is read.
  const headR = H * 0.092 * (spec.headSize ?? 1);
  const hunch = spec.hunch ?? 0;
  const head: Vec3 = [0, neckY + headR * 0.9, Math.sin(hunch) * H * 0.12 + headR * 0.2];
  const shoulderX = H * 0.12 * bulk;
  const frame: BodyFrame = {
    height: H,
    hipY,
    chestY,
    shoulderY,
    neckY,
    head,
    headR,
    shoulderX,
    float,
  };
  const c = spec.skin;
  const cl = spec.clothes ?? {};
  const torso = cl.shirt ?? cl.robe ?? c;
  const legsColour = cl.trousers ?? cl.robe ?? c;
  const bones: BoneSpec[] = [
    { name: 'hips', at: [0, hipY, 0] },
    { name: 'spine', parent: 'hips', at: [0, hipY + H * 0.08, 0] },
    { name: 'chest', parent: 'spine', at: [0, chestY, Math.sin(hunch) * H * 0.04] },
    { name: 'neck', parent: 'chest', at: [0, neckY, Math.sin(hunch) * H * 0.09] },
    { name: 'head', parent: 'neck', at: head },
    { name: 'jaw', parent: 'head', at: [0, head[1] - headR * 0.5, head[2] + headR * 0.35] },
  ];
  const armLen = H * 0.36 * (spec.arms ?? 1);
  const armT = (spec.armThickness ?? 1) * bulk;
  const lean = Math.sin(hunch) * H;
  const parts: Part[] = [
    // Pelvis and a belly that carries the build; a waist that is narrower than the chest.
    {
      shape: {
        kind: 'ellipsoid',
        c: [0, hipY + H * 0.02, 0],
        r: [H * 0.095 * bulk, H * 0.07, H * 0.065 * bulk],
      },
      bone: 'hips',
      colour: legsColour,
    },
    {
      shape: {
        kind: 'ellipsoid',
        c: [0, hipY + H * 0.1, H * 0.012 * bulk],
        r: [H * 0.082 * bulk, H * 0.085, H * 0.07 * bulk],
      },
      bone: 'spine',
      colour: torso,
      blend: H * 0.035,
    },
    // Ribcage, with the chest muscles in front and the broad back behind.
    {
      shape: {
        kind: 'ellipsoid',
        c: [0, chestY, lean * 0.04 + H * 0.005],
        r: [H * 0.11 * bulk, H * 0.105, H * 0.075 * bulk],
      },
      bone: 'chest',
      colour: torso,
      blend: H * 0.035,
    },
    ...pair(
      (side) =>
        ({
          shape: {
            kind: 'ellipsoid',
            c: [side * H * 0.05 * bulk, chestY + H * 0.035, lean * 0.04 + H * 0.05 * bulk],
            r: [H * 0.055 * bulk, H * 0.045, H * 0.03 * bulk],
            turn: [0, 0, side * 0.2],
          },
          bone: 'chest',
          colour: torso,
          blend: H * 0.025,
        }) as Part,
    ),
    ...pair(
      (side) =>
        ({
          shape: {
            kind: 'ellipsoid',
            c: [side * H * 0.07 * bulk, chestY - H * 0.01, lean * 0.04 - H * 0.04 * bulk],
            r: [H * 0.05 * bulk, H * 0.085, H * 0.035 * bulk],
            turn: [0, 0, side * -0.25],
          },
          bone: 'chest',
          colour: torso,
          blend: H * 0.03,
        }) as Part,
    ),
    // The trapezius slopes from the neck down onto the shoulders.
    ...pair(
      (side) =>
        ({
          shape: {
            kind: 'cone',
            a: [0, shoulderY + H * 0.02, lean * 0.06 - H * 0.01],
            b: [side * shoulderX * 0.85, shoulderY - H * 0.005, lean * 0.05],
            ra: H * 0.04 * Math.sqrt(bulk),
            rb: H * 0.03 * armT,
          },
          bone: 'chest',
          colour: torso,
          blend: H * 0.025,
        }) as Part,
    ),
    {
      shape: {
        kind: 'cone',
        a: [0, shoulderY - H * 0.02, lean * 0.05],
        b: [0, head[1] - headR * 0.6, head[2] - headR * 0.3],
        ra: H * 0.042 * Math.sqrt(bulk),
        rb: headR * 0.42,
      },
      bone: 'neck',
      colour: c,
      blend: H * 0.025,
    },
  ];
  if (cl.shirt !== undefined)
    parts.push(
      paint(
        [0, shoulderY + H * 0.005, lean * 0.05 + H * 0.02],
        [H * 0.06, H * 0.02, H * 0.06],
        shade(cl.shirt, 0.7),
        H * 0.004,
      ),
    );
  const hands = spec.hands ?? 'hands';
  for (const [side, suffix] of [
    [1, 'L'],
    [-1, 'R'],
  ] as const) {
    const sh: Vec3 = [side * shoulderX, shoulderY - H * 0.02, lean * 0.05];
    const el: Vec3 = [side * (shoulderX + H * 0.025), sh[1] - armLen * 0.48, sh[2] + H * 0.015];
    const wr: Vec3 = [side * (shoulderX + H * 0.035), sh[1] - armLen * 0.92, sh[2] + H * 0.05];
    bones.push(
      { name: `shoulder${suffix}`, parent: 'chest', at: sh },
      { name: `elbow${suffix}`, parent: `shoulder${suffix}`, at: el },
      { name: `hand${suffix}`, parent: `elbow${suffix}`, at: wr },
    );
    const sleeve = cl.shirt ?? cl.robe ?? c;
    const forearm = cl.robe ?? (cl.longSleeves ? cl.shirt : undefined) ?? c;
    const handR = H * 0.028 * armT * (hands === 'big' ? 1.55 : 1);
    const lerp = (a: Vec3, b: Vec3, t: number): Vec3 => [
      a[0] + (b[0] - a[0]) * t,
      a[1] + (b[1] - a[1]) * t,
      a[2] + (b[2] - a[2]) * t,
    ];
    parts.push(
      // Deltoid cap, upper arm with the biceps swelling in front, forearm full near the elbow.
      {
        shape: {
          kind: 'ellipsoid',
          c: [sh[0] + side * H * 0.008, sh[1] - H * 0.01, sh[2]],
          r: [H * 0.04 * armT, H * 0.045 * armT, H * 0.042 * armT],
        },
        bone: `shoulder${suffix}`,
        colour: sleeve,
        blend: H * 0.02,
      },
      {
        shape: { kind: 'cone', a: sh, b: el, ra: H * 0.034 * armT, rb: H * 0.026 * armT },
        bone: `shoulder${suffix}`,
        colour: sleeve,
        blend: H * 0.015,
      },
      {
        shape: {
          kind: 'ellipsoid',
          c: lerp(sh, [el[0], el[1], el[2] + H * 0.024 * armT], 0.55),
          r: [H * 0.027 * armT, H * 0.05 * armT, H * 0.028 * armT],
        },
        bone: `shoulder${suffix}`,
        colour: sleeve,
        blend: H * 0.014,
      },
      {
        shape: { kind: 'cone', a: el, b: wr, ra: H * 0.028 * armT, rb: H * 0.019 * armT },
        bone: `elbow${suffix}`,
        colour: forearm,
        blend: H * 0.012,
      },
      {
        shape: {
          kind: 'ellipsoid',
          c: lerp(el, wr, 0.3),
          r: [H * 0.028 * armT, H * 0.05 * armT, H * 0.027 * armT],
        },
        bone: `elbow${suffix}`,
        colour: forearm,
        blend: H * 0.012,
      },
      // The hand: a palm and fingers (or claws), turned in towards the body.
      {
        shape: {
          kind: 'ellipsoid',
          c: [wr[0], wr[1] - handR * 0.9, wr[2] + handR * 0.15],
          r: [handR * 0.55, handR, handR * 0.85],
        },
        bone: `hand${suffix}`,
        colour: c,
        blend: H * 0.008,
      },
      ...[-1, -0.33, 0.33, 1].map((f): Part => ({
        shape: {
          kind: 'cone',
          a: [wr[0], wr[1] - handR * 1.6, wr[2] + handR * (0.15 + f * 0.55)],
          b: [
            wr[0] - side * handR * 0.15,
            wr[1] - handR * (hands === 'claws' ? 2.7 : 2.4),
            wr[2] + handR * (0.25 + f * 0.62),
          ],
          ra: handR * 0.24,
          rb: handR * (hands === 'claws' ? 0.06 : 0.17),
        },
        bone: `hand${suffix}`,
        colour: hands === 'claws' ? shade(c, 0.45) : c,
        blend: handR * 0.2,
      })),
      {
        shape: {
          kind: 'cone',
          a: [wr[0] - side * handR * 0.3, wr[1] - handR * 0.6, wr[2] + handR * 0.7],
          b: [wr[0] - side * handR * 0.6, wr[1] - handR * 1.4, wr[2] + handR * 1.1],
          ra: handR * 0.25,
          rb: handR * 0.17,
        },
        bone: `hand${suffix}`,
        colour: c,
        blend: handR * 0.2,
      },
    );
    if (cl.shirt !== undefined)
      parts.push({
        shape: {
          kind: 'frustum',
          a: lerp(sh, el, 0.75),
          b: lerp(sh, el, 0.95),
          ra: H * 0.03 * armT,
          rb: H * 0.031 * armT,
          round: H * 0.004,
        },
        bone: `shoulder${suffix}`,
        colour: shade(cl.shirt, 0.8),
        blend: H * 0.003,
      });
    // A robe's sleeve opens into a bell over the forearm, with a darker hem at the cuff.
    if (cl.robe !== undefined)
      parts.push(
        {
          shape: {
            kind: 'frustum',
            a: lerp(el, wr, 0.05),
            b: lerp(el, wr, 0.85),
            ra: H * 0.032 * armT,
            rb: H * 0.05 * armT,
            round: H * 0.006,
          },
          bone: `elbow${suffix}`,
          colour: cl.robe,
          blend: H * 0.01,
        },
        {
          shape: {
            kind: 'frustum',
            a: lerp(el, wr, 0.8),
            b: lerp(el, wr, 0.88),
            ra: H * 0.05 * armT,
            rb: H * 0.052 * armT,
            round: H * 0.004,
          },
          bone: `elbow${suffix}`,
          colour: shade(cl.robe, 0.62),
          blend: H * 0.003,
        },
      );
    // Legs: thigh with the quad swelling, knee, calf, and the foot by kind.
    const hp: Vec3 = [side * H * 0.052 * bulk, hipY - H * 0.01, 0];
    const kn: Vec3 = [side * H * 0.056 * bulk, hipY - legLen * 0.5, H * 0.015];
    const an: Vec3 = [side * H * 0.058 * bulk, float + H * 0.045, -H * 0.005];
    bones.push(
      { name: `hip${suffix}`, parent: 'hips', at: hp },
      { name: `knee${suffix}`, parent: `hip${suffix}`, at: kn },
      { name: `ankle${suffix}`, parent: `knee${suffix}`, at: an },
    );
    const feet = spec.feet ?? 'boots';
    if (spec.float === undefined || spec.float < 0.05) {
      const shin = feet === 'boots' ? 0x2a1c12 : c;
      parts.push(
        {
          shape: { kind: 'cone', a: hp, b: kn, ra: H * 0.05 * bulk, rb: H * 0.034 * bulk },
          bone: `hip${suffix}`,
          colour: legsColour,
          blend: H * 0.03,
        },
        {
          shape: {
            kind: 'ellipsoid',
            c: [hp[0], hipY - legLen * 0.22, H * 0.022 * bulk],
            r: [H * 0.04 * bulk, H * 0.08, H * 0.038 * bulk],
          },
          bone: `hip${suffix}`,
          colour: legsColour,
          blend: H * 0.02,
        },
        {
          shape: { kind: 'cone', a: kn, b: an, ra: H * 0.033 * bulk, rb: H * 0.024 * bulk },
          bone: `knee${suffix}`,
          colour: feet === 'boots' ? legsColour : c,
          blend: H * 0.012,
        },
        {
          shape: {
            kind: 'ellipsoid',
            c: [kn[0], kn[1] - legLen * 0.15, -H * 0.012 * bulk],
            r: [H * 0.03 * bulk, H * 0.065, H * 0.03 * bulk],
          },
          bone: `knee${suffix}`,
          colour: feet === 'boots' ? legsColour : c,
          blend: H * 0.014,
        },
      );
      if (feet === 'boots')
        parts.push({
          shape: {
            kind: 'frustum',
            a: [an[0], an[1] + legLen * 0.32, an[2]],
            b: [an[0], H * 0.02, an[2] + H * 0.005],
            ra: H * 0.03 * bulk,
            rb: H * 0.032 * bulk,
            round: H * 0.006,
          },
          bone: `knee${suffix}`,
          colour: shin,
          blend: H * 0.004,
        });
      if (feet !== 'none') {
        const toe = feet === 'hooves' ? 0.035 : feet === 'talons' ? 0.075 : 0.062;
        parts.push({
          shape: {
            kind: 'ellipsoid',
            c: [an[0], H * 0.024, an[2] + H * toe * 0.55],
            r: [H * 0.03 * bulk, H * 0.022, H * toe],
          },
          bone: `ankle${suffix}`,
          colour: feet === 'boots' ? shin : feet === 'hooves' ? 0x2a2420 : c,
          blend: H * 0.012,
        });
        if (feet === 'talons')
          parts.push(
            ...[-1, 0, 1].map((t): Part => ({
              shape: {
                kind: 'cone',
                a: [an[0] + t * H * 0.018, H * 0.02, an[2] + H * 0.08],
                b: [an[0] + t * H * 0.03, H * 0.006, an[2] + H * 0.13],
                ra: H * 0.009,
                rb: H * 0.002,
              },
              bone: `ankle${suffix}`,
              colour: 0x1a1612,
              blend: H * 0.004,
            })),
          );
      }
    }
  }
  parts.push(...headParts(spec, frame));
  // Garments with volume: a loincloth, a robe or apron hanging from the waist.
  if (cl.loincloth !== undefined)
    parts.push({
      shape: {
        kind: 'frustum',
        a: [0, hipY + H * 0.04, 0],
        b: [0, hipY - H * 0.12, H * 0.01],
        ra: H * 0.1 * bulk,
        rb: H * 0.11 * bulk,
        round: H * 0.01,
      },
      bone: 'hips',
      colour: cl.loincloth,
      blend: H * 0.005,
    });
  if (cl.robe !== undefined) parts.push(...robeParts(cl.robe, frame, bulk, cl.belt === undefined));
  if (cl.apron !== undefined) parts.push(...apronParts(cl.apron, frame, bulk));
  if (cl.belt !== undefined)
    parts.push(
      paint(
        [0, hipY + H * 0.06, 0],
        [H * 0.12 * bulk, H * 0.015, H * 0.1 * bulk],
        cl.belt,
        H * 0.004,
      ),
    );
  const cape = cl.cape;
  if (cape !== undefined) {
    // The cape hangs behind only, in flutes from the shoulders that spread towards the hem, so the
    // body stays visible in front; a darker lining shows at the edges.
    for (let i = 0; i < 5; i += 1) {
      const u = i / 4 - 0.5;
      parts.push({
        shape: {
          kind: 'cone',
          a: [u * shoulderX * 1.9, shoulderY + H * 0.005, -H * 0.05 * bulk],
          b: [u * H * 0.36 * bulk, float + H * 0.05, -H * 0.13 * bulk - Math.abs(u) * H * 0.02],
          ra: H * 0.022,
          rb: H * 0.05,
        },
        bone: 'chest',
        colour: cape,
        blend: H * 0.025,
      });
    }
    parts.push(
      ...pair(
        (sd) =>
          ({
            shape: {
              kind: 'cone',
              a: [sd * shoulderX * 1.0, shoulderY, -H * 0.03],
              b: [sd * H * 0.19 * bulk, float + H * 0.05, -H * 0.1 * bulk],
              ra: H * 0.014,
              rb: H * 0.03,
            },
            bone: 'chest',
            colour: shade(cape, 0.45),
            blend: H * 0.012,
          }) as Part,
      ),
    );
  }
  if (spec.tail) {
    const t = spec.tail;
    const points: Vec3[] = [0, 1, 2, 3].map((i) => [
      0,
      hipY - H * 0.02 - i * H * 0.05 * t.length,
      -H * 0.07 - i * H * 0.09 * t.length,
    ]);
    const tail = chain(
      'tail',
      'hips',
      points,
      (u) => H * 0.025 * (t.thickness ?? 1) * (1.3 - u),
      c,
    );
    bones.push(...tail.bones);
    parts.push(...tail.parts);
  }
  if (spec.parts) parts.push(...spec.parts(frame));
  return { bones, parts, frame };
}

type At = (x: number, y: number, z: number) => Vec3;

/**
 * A human face built the way a sculptor blocks one in: brow ridge, a nose with a bridge, tip and
 * wings, lips with a parted line between them, a jaw, and ears. Proportions favour readability
 * at gameplay distance: the nose and brow a little bold, the mouth a little wide.
 */
function humanFace(c: number, at: At, r: number): Part[] {
  const lip = shade(c, 0.78);
  return [
    {
      shape: { kind: 'ellipsoid', c: at(0, 0, 0), r: [r * 0.88, r, r * 0.95] },
      bone: 'head',
      colour: c,
      blend: r * 0.3,
    },
    {
      shape: { kind: 'ellipsoid', c: at(0, 0.3, 0.68), r: [r * 0.62, r * 0.14, r * 0.2] },
      bone: 'head',
      colour: c,
      blend: r * 0.12,
    },
    {
      shape: { kind: 'ellipsoid', c: at(0, -0.45, 0.4), r: [r * 0.62, r * 0.46, r * 0.55] },
      bone: 'jaw',
      colour: c,
      blend: r * 0.3,
    },
    {
      shape: {
        kind: 'cone',
        a: at(0, 0.18, 0.86),
        b: at(0, -0.18, 1.1),
        ra: r * 0.085,
        rb: r * 0.13,
      },
      bone: 'head',
      colour: c,
      blend: r * 0.08,
    },
    ...pair(
      (sd) =>
        ({
          shape: {
            kind: 'ellipsoid',
            c: at(sd * 0.11, -0.2, 0.98),
            r: [r * 0.08, r * 0.07, r * 0.07],
          },
          bone: 'head',
          colour: c,
          blend: r * 0.05,
        }) as Part,
    ),
    {
      shape: { kind: 'ellipsoid', c: at(0, -0.41, 0.9), r: [r * 0.25, r * 0.06, r * 0.08] },
      bone: 'head',
      colour: lip,
      blend: r * 0.05,
    },
    {
      shape: { kind: 'ellipsoid', c: at(0, -0.53, 0.87), r: [r * 0.2, r * 0.065, r * 0.08] },
      bone: 'jaw',
      colour: lip,
      blend: r * 0.05,
    },
    {
      shape: { kind: 'ellipsoid', c: at(0, -0.47, 0.97), r: [r * 0.22, r * 0.016, r * 0.07] },
      bone: 'jaw',
      colour: 0x000000,
      carve: true,
    } as Part,
    ...pair(
      (sd) =>
        ({
          shape: {
            kind: 'ellipsoid',
            c: at(sd * 0.9, 0.02, 0.02),
            r: [r * 0.1, r * 0.22, r * 0.15],
            turn: [0, sd * 0.3, 0],
          },
          bone: 'head',
          colour: c,
          blend: r * 0.06,
        }) as Part,
    ),
  ];
}

/** Hair as masses: crown, back, sides and a fringe of locks, or a bald crown ringed in grey. */
function hairParts(colour: number, style: 'full' | 'balding' | 'wild', at: At, r: number): Part[] {
  const parts: Part[] = [
    {
      shape: { kind: 'ellipsoid', c: at(0, -0.08, -0.52), r: [r * 0.86, r * 0.72, r * 0.52] },
      bone: 'head',
      colour,
      blend: r * 0.12,
    },
    ...pair(
      (sd) =>
        ({
          shape: {
            kind: 'ellipsoid',
            c: at(sd * 0.8, 0.05, -0.08),
            r: [r * 0.22, r * 0.46, r * 0.42],
          },
          bone: 'head',
          colour,
          blend: r * 0.1,
        }) as Part,
    ),
  ];
  if (style === 'balding') return parts;
  const puff = style === 'wild' ? 1.18 : 1;
  parts.push({
    shape: {
      kind: 'ellipsoid',
      c: at(0, 0.4, -0.2),
      r: [r * 0.97 * puff, r * 0.78 * puff, r * 0.95 * puff],
    },
    bone: 'head',
    colour,
    blend: r * 0.08,
  });
  for (const x of [-0.42, -0.14, 0.14, 0.42])
    parts.push({
      shape: {
        kind: 'ellipsoid',
        c: at(x, 0.66, 0.58),
        r: [r * 0.2, r * 0.13, r * 0.17],
        turn: [0.5, 0, x * 0.6],
      },
      bone: 'head',
      colour,
      blend: r * 0.06,
    });
  return parts;
}

/** A beard that wraps the jaw and leaves the mouth clear, with a moustache over the lip. */
function beardParts(colour: number, at: At, r: number): Part[] {
  return [
    {
      shape: { kind: 'ellipsoid', c: at(0, -0.74, 0.4), r: [r * 0.66, r * 0.44, r * 0.46] },
      bone: 'jaw',
      colour,
      blend: r * 0.12,
    },
    {
      shape: {
        kind: 'cone',
        a: at(0, -0.86, 0.55),
        b: at(0, -1.42, 0.5),
        ra: r * 0.36,
        rb: r * 0.1,
      },
      bone: 'jaw',
      colour,
      blend: r * 0.15,
    },
    ...pair(
      (sd) =>
        ({
          shape: {
            kind: 'ellipsoid',
            c: at(sd * 0.72, -0.3, 0.16),
            r: [r * 0.16, r * 0.4, r * 0.25],
          },
          bone: 'head',
          colour,
          blend: r * 0.1,
        }) as Part,
    ),
    ...pair(
      (sd) =>
        ({
          shape: {
            kind: 'ellipsoid',
            c: at(sd * 0.17, -0.33, 0.96),
            r: [r * 0.2, r * 0.07, r * 0.09],
            turn: [0, 0, sd * 0.32],
          },
          bone: 'head',
          colour,
          blend: r * 0.04,
        }) as Part,
    ),
  ];
}

/**
 * A robe with weight: it hangs from the waist and flares to the hem, broken by deep folds, with
 * a darker hem band, a V collar at the chest, and a sash where no belt is worn.
 */
function robeParts(colour: number, k: BodyFrame, bulk: number, sash: boolean): Part[] {
  const H = k.height;
  const top = H * 0.11 * bulk;
  const hem = H * 0.17 * bulk;
  const foot = k.float + H * 0.02;
  const parts: Part[] = [
    {
      shape: {
        kind: 'frustum',
        a: [0, k.hipY + H * 0.1, 0],
        b: [0, foot, H * 0.01],
        ra: top,
        rb: hem,
        round: H * 0.015,
      },
      bone: 'hips',
      colour,
      blend: H * 0.02,
    },
  ];
  for (let i = 0; i < 9; i += 1) {
    const a = (i / 9) * Math.PI * 2 + 0.2;
    parts.push({
      shape: {
        kind: 'cone',
        a: [Math.sin(a) * top * 0.86, k.hipY, Math.cos(a) * top * 0.86],
        b: [Math.sin(a) * hem * 0.98, foot + H * 0.01, Math.cos(a) * hem * 0.98 + H * 0.01],
        ra: H * 0.008,
        rb: H * 0.026,
      },
      bone: 'hips',
      colour,
      blend: H * 0.022,
    });
  }
  parts.push({
    shape: {
      kind: 'frustum',
      a: [0, foot + H * 0.05, H * 0.01],
      b: [0, foot - H * 0.005, H * 0.01],
      ra: hem * 1.03,
      rb: hem * 1.08,
      round: H * 0.006,
    },
    bone: 'hips',
    colour: shade(colour, 0.6),
    blend: H * 0.004,
  });
  for (const side of [1, -1])
    parts.push(
      paint(
        [side * H * 0.03, k.chestY + H * 0.05, H * 0.07 * bulk],
        [H * 0.012, H * 0.06, H * 0.05],
        shade(colour, 0.55),
        H * 0.004,
        [0, 0, side * 0.5],
      ),
    );
  if (sash)
    parts.push({
      shape: {
        kind: 'frustum',
        a: [0, k.hipY + H * 0.085, 0],
        b: [0, k.hipY + H * 0.06, 0],
        ra: top * 1.02,
        rb: top * 1.03,
        round: H * 0.006,
      },
      bone: 'hips',
      colour: shade(colour, 0.5),
      blend: H * 0.004,
    });
  return parts;
}

/** A work apron: a bib on the chest on a neck strap, a skirt curved over the belly, ties and a pocket. */
function apronParts(colour: number, k: BodyFrame, bulk: number): Part[] {
  const H = k.height;
  const strap = shade(colour, 0.8);
  return [
    {
      shape: {
        kind: 'ellipsoid',
        c: [0, k.hipY - H * 0.05, H * 0.07 * bulk],
        r: [H * 0.1 * bulk, H * 0.17, H * 0.03 * bulk],
      },
      bone: 'hips',
      colour,
      blend: H * 0.006,
    },
    {
      shape: {
        kind: 'box',
        c: [0, k.chestY - H * 0.005, H * 0.088 * bulk],
        h: [H * 0.06 * bulk, H * 0.065, H * 0.006],
        round: H * 0.004,
        turn: [-0.15, 0, 0],
      },
      bone: 'chest',
      colour,
      blend: H * 0.006,
    },
    ...pair(
      (sd) =>
        ({
          shape: {
            kind: 'cone',
            a: [sd * H * 0.05 * bulk, k.chestY + H * 0.06, H * 0.085 * bulk],
            b: [sd * H * 0.03, k.neckY + H * 0.01, -H * 0.01],
            ra: H * 0.006,
            rb: H * 0.006,
          },
          bone: 'chest',
          colour: strap,
          blend: H * 0.004,
        }) as Part,
    ),
    {
      shape: {
        kind: 'frustum',
        a: [0, k.hipY + H * 0.075, 0],
        b: [0, k.hipY + H * 0.06, 0],
        ra: H * 0.085 * bulk,
        rb: H * 0.086 * bulk,
        round: H * 0.004,
      },
      bone: 'hips',
      colour: strap,
      blend: H * 0.004,
    },
    paint(
      [H * 0.035 * bulk, k.hipY - H * 0.07, H * 0.1 * bulk],
      [H * 0.035, H * 0.03, H * 0.03],
      shade(colour, 0.78),
      H * 0.003,
    ),
  ];
}

/** The head's volumes by kind: what each face is made of. */
function headParts(spec: BipedSpec, k: BodyFrame): Part[] {
  const r = k.headR;
  const [hx, hy, hz] = k.head;
  const c = spec.skin;
  const face = spec.face ?? c;
  const at = (x: number, y: number, z: number): Vec3 => [hx + x * r, hy + y * r, hz + z * r];
  const skull = (rx: number, ry: number, rz: number): Part => ({
    shape: { kind: 'ellipsoid', c: at(0, 0, 0), r: [r * rx, r * ry, r * rz] },
    bone: 'head',
    colour: c,
    blend: r * 0.3,
  });
  const muzzle = (len: number, rad: number, colour = face, drop = 0.25): Part => ({
    shape: {
      kind: 'cone',
      a: at(0, -0.15, 0.5),
      b: at(0, -drop, 0.5 + len),
      ra: r * rad,
      rb: r * rad * 0.65,
    },
    bone: 'head',
    colour,
    blend: r * 0.2,
  });
  const jaw = (len: number, rad: number, colour = face): Part => ({
    shape: {
      kind: 'cone',
      a: at(0, -0.55, 0.35),
      b: at(0, -0.62, 0.35 + len),
      ra: r * rad,
      rb: r * rad * 0.6,
    },
    bone: 'jaw',
    colour,
    blend: r * 0.05,
  });
  const brow = (w: number): Part => ({
    shape: { kind: 'ellipsoid', c: at(0, 0.28, 0.62), r: [r * w, r * 0.18, r * 0.26] },
    bone: 'head',
    colour: c,
    blend: r * 0.12,
  });
  const parts: Part[] = [];
  const heads = spec.twoHeads ? [-0.9, 0.9] : [0];
  for (const offset of heads) {
    const shift = (p: Part): Part => {
      const move = (v: Vec3): Vec3 => [v[0] + offset * r, v[1], v[2]];
      const sh = p.shape;
      const shape =
        sh.kind === 'ellipsoid'
          ? { ...sh, c: move(sh.c) }
          : sh.kind === 'box'
            ? { ...sh, c: move(sh.c) }
            : { ...sh, a: move(sh.a), b: move(sh.b) };
      return { ...p, shape } as Part;
    };
    const set: Part[] = [];
    switch (spec.head) {
      case 'goblin':
        set.push(skull(1, 0.95, 1), brow(0.8), muzzle(0.45, 0.38, face, 0.35), jaw(0.5, 0.42));
        break;
      case 'dog':
        set.push(skull(0.95, 0.9, 0.95), brow(0.7), muzzle(0.9, 0.42, face, 0.2), jaw(0.85, 0.3));
        break;
      case 'pig':
        set.push(skull(1.05, 1, 1), brow(0.95), muzzle(0.35, 0.42, face, 0.15), jaw(0.55, 0.5), {
          shape: { kind: 'ellipsoid', c: at(0, -0.15, 0.95), r: [r * 0.32, r * 0.24, r * 0.12] },
          bone: 'head',
          colour: face,
          blend: r * 0.06,
        });
        break;
      case 'human':
        set.push(...humanFace(c, at, r));
        break;
      case 'crow':
        set.push(skull(0.95, 0.95, 1), {
          shape: {
            kind: 'cone',
            a: at(0, 0, 0.55),
            b: at(0, -0.35, 1.7),
            ra: r * 0.36,
            rb: r * 0.04,
          },
          bone: 'head',
          colour: face,
          blend: r * 0.05,
        });
        break;
      case 'bull':
        set.push(
          skull(1.1, 1, 1.05),
          brow(1),
          muzzle(0.75, 0.62, face, 0.45),
          jaw(0.6, 0.5),
          ...pair(
            (s) =>
              ({
                shape: {
                  kind: 'ellipsoid',
                  c: at(s * 1.05, 0.15, -0.1),
                  r: [r * 0.38, r * 0.14, r * 0.22],
                  turn: [0, 0, s * -0.4],
                },
                bone: 'head',
                colour: c,
                blend: r * 0.05,
              }) as Part,
          ),
        );
        break;
      case 'brute':
        set.push(
          skull(1, 0.9, 0.95),
          brow(1),
          {
            shape: {
              kind: 'cone',
              a: at(0, 0.05, 0.7),
              b: at(0, -0.4, 1.35),
              ra: r * 0.22,
              rb: r * 0.16,
            },
            bone: 'head',
            colour: face,
            blend: r * 0.1,
          },
          jaw(0.55, 0.55),
        );
        break;
      case 'ape':
        set.push(
          skull(1.05, 1, 1),
          brow(1.05),
          muzzle(0.45, 0.62, face, 0.35),
          jaw(0.5, 0.55, face),
        );
        break;
      case 'beetle':
        set.push(skull(1.1, 0.85, 1.05), {
          shape: { kind: 'ellipsoid', c: at(0, 0.3, 0.2), r: [r * 1.15, r * 0.45, r * 0.95] },
          bone: 'head',
          colour: face,
          blend: r * 0.1,
        });
        break;
      case 'demon':
        set.push(skull(0.95, 1, 1), brow(0.95), muzzle(0.4, 0.42, face, 0.3), jaw(0.45, 0.45));
        break;
      case 'imp':
        set.push(skull(1.05, 1, 1), brow(0.75), muzzle(0.3, 0.32, face, 0.3), jaw(0.38, 0.36));
        break;
      case 'bird':
        set.push(
          skull(0.85, 0.9, 1),
          {
            shape: {
              kind: 'cone',
              a: at(0, -0.05, 0.6),
              b: at(0, -0.3, 1.35),
              ra: r * 0.3,
              rb: r * 0.05,
            },
            bone: 'head',
            colour: face,
            blend: r * 0.05,
          },
          {
            shape: { kind: 'ellipsoid', c: at(0, 0.95, 0.15), r: [r * 0.12, r * 0.4, r * 0.55] },
            bone: 'head',
            colour: 0xc8302a,
            blend: r * 0.1,
          },
        );
        break;
      case 'hood':
        break;
    }
    // Faces get structure: cheekbones, a chin, and eye sockets carved deep so that glowing eyes
    // sit in shadow (beaks, beetles and hoods have their own).
    if (!['crow', 'bird', 'beetle', 'hood'].includes(spec.head)) {
      set.push(
        ...pair(
          (sd) =>
            ({
              shape: {
                kind: 'ellipsoid',
                c: at(sd * 0.52, -0.12, 0.58),
                r: [r * 0.3, r * 0.22, r * 0.28],
              },
              bone: 'head',
              colour: c,
              blend: r * 0.15,
            }) as Part,
        ),
        {
          shape: { kind: 'ellipsoid', c: at(0, -0.78, 0.62), r: [r * 0.3, r * 0.22, r * 0.25] },
          bone: 'jaw',
          colour: face,
          blend: r * 0.2,
        },
        ...pair(
          (sd) =>
            ({
              shape: {
                kind: 'ellipsoid',
                c: at(sd * 0.36, 0.1, 0.86),
                r: [r * 0.22, r * 0.17, r * 0.2],
              },
              bone: 'head',
              colour: 0x000000,
              carve: true,
            }) as Part,
        ),
      );
    }
    // Ears.
    const ears = spec.ears ?? 'none';
    if (ears !== 'none') {
      const size = { pointed: 0.75, big: 1.25, round: 0.42 }[ears];
      set.push(
        ...pair(
          (s) =>
            ({
              shape: {
                kind: 'ellipsoid',
                c: at(s * (0.95 + size * 0.35), 0.15 + size * 0.15, -0.1),
                r: [
                  r * 0.42 * size,
                  r * (ears === 'round' ? 0.35 : 0.16) * size + r * 0.1,
                  r * 0.07,
                ],
                turn: [0, s * 0.2, s * (ears === 'round' ? 0 : -0.35)],
              },
              bone: 'head',
              colour: c,
              blend: r * 0.1,
            }) as Part,
        ),
      );
    }
    if (spec.beard !== undefined) set.push(...beardParts(spec.beard, at, r));
    if (spec.hair !== undefined) set.push(...hairParts(spec.hair, spec.hairStyle ?? 'full', at, r));
    parts.push(...set.map(shift));
  }
  if (spec.clothes?.hood !== undefined)
    parts.push(
      {
        shape: { kind: 'ellipsoid', c: at(0, 0.18, -0.12), r: [r * 1.35, r * 1.4, r * 1.4] },
        bone: 'head',
        colour: spec.clothes.hood,
        blend: r * 0.2,
      },
      {
        shape: { kind: 'ellipsoid', c: at(0, -0.05, 1.05), r: [r * 0.95, r * 1.05, r * 0.5] },
        bone: 'head',
        colour: 0x050404,
        carve: true,
      } as Part,
    );
  return parts;
}

export function buildBiped(spec: BipedSpec): Creature {
  const { bones, parts, frame } = anatomy(spec);
  const extent = spec.height * 1.15 * (spec.twoHeads ? 1.3 : 1);
  const s = sculpt({
    id: spec.id,
    bones,
    parts,
    cell: extent / 130,
    detail: { scale: (extent / 130) * 7, bump: 0.012, mottle: 0.06 },
    roughness: spec.roughness ?? 0.82,
    skinSoftness: spec.height * 0.03,
    ...(spec.coat ? { fur: { colour: spec.coat.colour ?? 0xffffff, ...spec.coat } } : {}),
  });
  s.root.add(contactShadow(spec.height * 0.16 * (spec.bulk ?? 1), spec.height * 0.12));
  const r = frame.headR;
  const [, hy, hz] = frame.head;
  const shine = glowingEyes(spec.eyes.colour);
  const eyeSize = r * 0.2 * (spec.eyes.size ?? 1);
  const eyeAt = (): [number, number, number] => {
    switch (spec.head) {
      case 'hood':
        return [r * 0.32, hy - r * 0.05, hz + r * 0.6];
      case 'beetle':
        return [r * 0.55, hy + r * 0.05, hz + r * 0.85];
      case 'crow':
      case 'bird':
        return [r * 0.62, hy + r * 0.15, hz + r * 0.55];
      default:
        return [r * 0.36, hy + r * 0.12, hz + r * 0.8];
    }
  };
  // One pair of eyes per head; each pair hangs on its own holder on the head bone.
  for (const offset of spec.twoHeads ? [-0.9 * r, 0.9 * r] : [0]) {
    const holder = new THREE.Group();
    s.bones.head!.add(holder);
    if (spec.head === 'hood') {
      // Deep in a hood there are no eyeballs to see, only two narrow points of light.
      const [ex, ey, ez] = eyeAt();
      for (const side of [1, -1]) {
        const glint = new THREE.Mesh(new THREE.SphereGeometry(eyeSize * 0.55, 12, 8), shine);
        glint.scale.set(1.5, 0.45, 0.6);
        glint.position.set(side * ex * 0.8 + offset, ey, ez);
        glint.rotation.z = side * -0.18;
        holder.add(glint);
      }
      continue;
    }
    eyes(
      { ...s, bones: { ...s.bones, head: holder as unknown as THREE.Bone } } as Sculpted,
      eyeAt(),
      eyeSize,
      {
        iris: new THREE.Color(spec.eyes.colour).multiplyScalar(0.4).getHex(),
        shine,
        turn: spec.head === 'crow' || spec.head === 'bird' ? 0.9 : 0.25,
        squint: 0.8,
      },
    );
    for (const eye of holder.children) eye.position.x += offset;
  }
  addHeadExtras(s, spec, frame);
  addProp(s, spec, frame);
  if (spec.wings && spec.wings !== 'none') {
    const membrane = surface({
      colour: spec.wingColour ?? 0x2a1c1c,
      roughness: 0.7,
      side: THREE.DoubleSide,
      ...(spec.wings === 'insect'
        ? {
            transparent: true,
            opacity: 0.45,
            emissive: spec.wingColour ?? 0xd8f0ff,
            emissiveIntensity: 0.35,
          }
        : {}),
    });
    const boneMat = surface({
      colour: spec.wings === 'insect' ? 0xb8d8e8 : 0x1c1414,
      roughness: 0.5,
    });
    for (const side of [1, -1] as const) {
      const wing = leatherWing(
        spec.height * (spec.wings === 'insect' ? 0.42 : 0.5),
        side,
        membrane,
        boneMat,
        spec.wings === 'insect' ? 2 : 4,
      );
      wing.name = side > 0 ? 'wingL' : 'wingR';
      wing.position.set(
        ...onBone(
          s,
          'chest',
          side * frame.shoulderX * 0.4,
          frame.shoulderY - spec.height * 0.02,
          -spec.height * 0.07,
        ),
      );
      wing.rotation.set(0.3, side * -0.6, side * 0.3);
      s.bones.chest!.add(wing);
    }
  }
  spec.extras?.(s, frame);

  const creature: Creature = {
    root: s.root,
    rim: s.rim,
    pose: restPose(),
    eyeshine: shine,
    update: () => undefined,
  };
  const hipsRest = s.bones.hips!.position.y;
  const floating = (spec.float ?? 0) > 0.05 || spec.wings === 'insect';
  let phase = 0;
  creature.update = (time, dt, reduced) => {
    const p = creature.pose;
    phase += dt * 7 * p.walk;
    walkCycle(s, phase, p.walk, floating);
    const bob = floating && !reduced ? Math.sin(time * 2.2) * spec.height * 0.03 : 0;
    const crouch = p.alert * 0.6;
    s.bones.hips!.position.y =
      hipsRest -
      crouch * spec.height * 0.04 +
      bob +
      (reduced ? 0 : Math.sin(time * 1.8) * spec.height * 0.004);
    pose(s, 'spine', (spec.hunch ?? 0) * 0.5 + crouch * 0.12 - p.hurt * 0.2);
    pose(s, 'chest', crouch * 0.1 - p.hurt * 0.1);
    pose(s, 'head', -crouch * 0.2 + p.hurt * 0.25, reduced ? 0 : Math.sin(time * 0.6) * 0.1);
    pose(s, 'jaw', p.attack * 0.4 + crouch * 0.05);
    // Attack: the weapon arm (right) rises and comes down; claws rake with both.
    const strike = p.attack;
    pose(s, 'shoulderR', -strike * 1.8 + crouch * -0.3, 0, -strike * 0.3);
    pose(s, 'elbowR', -strike * 0.6 - crouch * 0.4);
    pose(s, 'shoulderL', (spec.hands === 'claws' ? -strike * 1.2 : 0) - crouch * 0.3, 0, 0);
    pose(s, 'elbowL', -crouch * 0.5);
    if (floating && !reduced) {
      for (const [name, side] of [
        ['wingL', 1],
        ['wingR', -1],
      ] as const) {
        const w = s.bones.chest!.getObjectByName(name);
        if (w)
          w.rotation.y = side * (-0.6 + Math.sin(time * (spec.wings === 'insect' ? 40 : 8)) * 0.5);
      }
    }
    spec.animate?.(s, creature, time, reduced);
    syncHalo(shine);
  };
  return creature;
}

function addHeadExtras(s: Sculpted, spec: BipedSpec, k: BodyFrame): void {
  const r = k.headR;
  const [hx, hy, hz] = k.head;
  const head = s.bones.head!;
  const horns = spec.horns ?? 'none';
  if (horns !== 'none') {
    const horn = surface({ colour: spec.hornColour ?? 0x2a2420, roughness: 0.45 });
    for (const offset of spec.twoHeads ? [-0.9, 0.9] : [0]) {
      for (const side of [1, -1]) {
        const len = { curl: 0.9, short: 0.55, long: 1.3, bull: 1.4 }[horns] * r;
        const g = part(
          new THREE.ConeGeometry(r * (horns === 'bull' ? 0.2 : 0.14), len, 8).translate(
            0,
            len / 2,
            0,
          ),
          horn,
          onBone(s, 'head', hx + offset * r + side * r * 0.55, hy + r * 0.7, hz + r * 0.1),
        );
        g.rotation.set(horns === 'curl' ? -0.8 : -0.2, 0, side * (horns === 'bull' ? -1.3 : -0.45));
        head.add(g);
      }
    }
  }
  // Teeth and tusks where the head has a mouth that shows them.
  const showTeeth = ['pig', 'demon', 'imp', 'dog', 'brute', 'goblin'].includes(spec.head);
  if (showTeeth) {
    const tooth = spec.head === 'pig' || spec.head === 'brute' ? YELLOW_TOOTH : TOOTH;
    for (const side of [1, -1]) {
      const tusk = part(
        new THREE.ConeGeometry(
          r * (spec.head === 'pig' ? 0.09 : 0.05),
          r * (spec.head === 'pig' ? 0.45 : 0.22),
          6,
        ),
        tooth,
        onBone(s, 'jaw', hx + side * r * 0.3, hy - r * 0.48, hz + r * 0.8),
      );
      s.bones.jaw!.add(tusk);
    }
  }
  if (['dog', 'pig', 'bull', 'ape'].includes(spec.head))
    head.add(
      part(
        new THREE.SphereGeometry(r * 0.14, 10, 8),
        NOSE,
        onBone(
          s,
          'head',
          hx,
          hy - r * 0.25,
          hz + r * (spec.head === 'dog' ? 1.42 : spec.head === 'bull' ? 1.27 : 0.95),
        ),
      ),
    );
}

function addProp(s: Sculpted, spec: BipedSpec, k: BodyFrame): void {
  const prop = spec.prop ?? 'none';
  if (prop === 'none') return;
  const H = spec.height;
  const wood = surface({ colour: 0x5a3e26, roughness: 0.8 });
  const iron = surface({ colour: 0x7a7e84, roughness: 0.4, metalness: 0.8 });
  const g = new THREE.Group();
  if (prop === 'club') {
    g.add(
      part(new THREE.CylinderGeometry(H * 0.04, H * 0.018, H * 0.45, 8), wood, [0, -H * 0.15, 0]),
    );
    for (let i = 0; i < 4; i += 1)
      g.add(
        part(new THREE.SphereGeometry(H * 0.03, 6, 4), wood, [
          Math.cos(i * 1.7) * H * 0.03,
          -H * 0.34,
          Math.sin(i * 1.7) * H * 0.03,
        ]),
      );
  } else if (prop === 'spear' || prop === 'staff') {
    g.add(part(new THREE.CylinderGeometry(H * 0.012, H * 0.012, H * 0.9, 6), wood, [0, 0, 0]));
    if (prop === 'spear')
      g.add(part(new THREE.ConeGeometry(H * 0.025, H * 0.1, 6), iron, [0, H * 0.5, 0]));
    else
      g.add(
        part(
          new THREE.SphereGeometry(H * 0.035, 10, 8),
          surface({ colour: 0x9a7aff, emissive: 0x6a4aff, emissiveIntensity: 1.4, roughness: 0.2 }),
          [0, H * 0.47, 0],
        ),
      );
  } else if (prop === 'axe') {
    g.add(
      part(new THREE.CylinderGeometry(H * 0.014, H * 0.014, H * 0.55, 6), wood, [0, -H * 0.1, 0]),
    );
    g.add(
      part(new THREE.BoxGeometry(H * 0.012, H * 0.12, H * 0.14), iron, [0, -H * 0.33, H * 0.06]),
    );
  } else if (prop === 'pick') {
    g.add(
      part(new THREE.CylinderGeometry(H * 0.012, H * 0.012, H * 0.45, 6), wood, [0, -H * 0.1, 0]),
    );
    const head = part(new THREE.ConeGeometry(H * 0.02, H * 0.22, 6), iron, [0, -H * 0.32, 0]);
    head.rotation.x = Math.PI / 2;
    g.add(head);
  } else if (prop === 'sack') {
    g.add(
      part(
        new THREE.SphereGeometry(H * 0.09, 12, 10),
        surface({ colour: 0x7a6a4a, roughness: 0.95 }),
        [0, -H * 0.1, 0],
      ),
    );
  }
  g.position.set(...onBone(s, 'handR', -k.shoulderX - H * 0.04, k.shoulderY - H * 0.36, H * 0.07));
  s.bones.handR!.add(g);
}
