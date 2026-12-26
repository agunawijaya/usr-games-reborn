import * as THREE from 'three';
import {
  glowingEyes,
  eyes,
  GUM,
  NOSE,
  onBone,
  syncHalo,
  TOOTH,
  trotLegs,
} from '../cellar-monsters';
import { contactShadow, part, surface } from '../kit';
import type { Creature } from '../creature';
import { restPose } from '../creature';
import type { FurStyle } from '../fur';
import { chain, legPair, pair, paint } from '../../sculpt/anatomy';
import type { BoneSpec } from '../../sculpt/body';
import { pose, sculpt, type Sculpted } from '../../sculpt/sculpted';
import type { Part, Vec3 } from '../../sculpt/sdf';

/**
 * Four-legged creatures from a description: the jaguar, the stag lion, the unicorn, the thornback
 * bear, the rust nibbler, the wumpus, the chameleon and the dragon's body share this plan and differ
 * in proportion, coat and the bespoke parts each adds. Model space: facing +z, left +x, metres
 * of a tile (a tile is one unit).
 */
export interface QuadSpec {
  id: string;
  /** Shoulder height in tiles. */
  shoulder: number;
  /** Body length, shoulder to hip, as a multiple of the shoulder height. */
  length?: number;
  /** Torso thickness as a multiple of a lean hound's. */
  girth?: number;
  /** Legs splayed to the sides and the belly low (lizards). */
  sprawl?: number;
  /** Ribcage depth (1 a hound; more is a deep-chested cat or horse). */
  depth?: number;
  /** Hip height against the shoulder (below 1 slopes down to the tail). */
  slope?: number;
  legThickness?: number;
  colour: number;
  belly?: number;
  back?: number;
  /** Painted markings, in the unit body's space (see `markings`). */
  spots?: { colour: number; count: number; size: number; seed: number };
  head: {
    size?: number;
    /** Muzzle length: 0.4 a cat or bear, 1 a hound, 1.4 a horse. */
    snout?: number;
    snoutColour?: number;
    ears?: 'pointed' | 'round' | 'long' | 'small' | 'none';
    /** How far the muzzle points down from level (radians). */
    pitch?: number;
    horns?: 'none' | 'single' | 'antlers' | 'curled' | 'short';
    hornColour?: number;
    teeth?: 'fangs' | 'tusks' | 'none';
    beak?: number;
  };
  neck?: { length?: number; up?: number; thickness?: number };
  tail?: { length?: number; thickness?: number; tuft?: number; up?: number };
  /** A hump of muscle at the shoulders (bears, bison-like beasts). */
  hump?: number;
  mane?: number;
  hooves?: boolean;
  coat: 'fur' | 'shaggy' | 'short' | 'scales' | 'hide';
  furColour?: number;
  eyes: { colour: number; size?: number; slit?: boolean };
  roughness?: number;
  /** Bespoke parts in model space, added to the sculpt. */
  parts?: (k: Frame) => Part[];
  /** Rigid extras attached after sculpting (horns, spines, wings). */
  extras?: (s: Sculpted, k: Frame) => void;
  /** Extra motion every frame (wings beating, quills rising). */
  animate?: (s: Sculpted, creature: Creature, time: number, reduced: boolean) => void;
}

/** Key points of the built body, for bespoke parts and extras. */
export interface Frame {
  shoulderY: number;
  chestZ: number;
  hipZ: number;
  backY: number;
  head: Vec3;
  snoutTip: Vec3;
  girth: number;
  tailRoot: Vec3;
  size: number;
}

const FUR: Record<QuadSpec['coat'], Omit<FurStyle, 'colour'> | null> = {
  fur: { tipLift: 1.4, length: 0.022, density: 360, droop: 0.3, comb: [0, 0.1, -0.5] },
  shaggy: { tipLift: 1.3, length: 0.05, density: 220, droop: 0.55, comb: [0, -0.3, -0.4] },
  short: { tipLift: 1.25, length: 0.012, density: 480, droop: 0.15, comb: [0, 0.05, -0.6] },
  scales: null,
  hide: null,
};

function anatomy(spec: QuadSpec): { bones: BoneSpec[]; parts: Part[]; frame: Frame } {
  const h = spec.shoulder;
  const len = h * (spec.length ?? 0.9);
  const G = spec.girth ?? 1;
  const D = spec.depth ?? 1;
  const g = G * h;
  const sprawl = spec.sprawl ?? 0;
  const lift = 1 - sprawl * 0.45;
  const top = h * lift;
  // A deep ribcage hangs from the withers; the hips sit level or lower (`slope`).
  const chestRy = 0.25 * h * D;
  const chestY = top - chestRy * 0.82;
  const chestZ = len * 0.32;
  const hipTop = top * (spec.slope ?? 1);
  const hipY = hipTop - 0.2 * h;
  const hipZ = -len * 0.48;
  const c = spec.colour;
  const belly = spec.belly ?? c;
  const back = spec.back ?? c;
  const hs = (spec.head.size ?? 1) * h * 0.13;
  const neckLen = (spec.neck?.length ?? 1) * h * 0.34;
  const neckUp = spec.neck?.up ?? 0.7;
  const neckT = spec.neck?.thickness ?? 1;
  const neckBase: Vec3 = [0, top - 0.1 * h, chestZ + 0.16 * h];
  const neckMid: Vec3 = [
    0,
    neckBase[1] + Math.sin(neckUp) * neckLen * 0.55,
    neckBase[2] + Math.cos(neckUp) * neckLen * 0.5,
  ];
  const headAt: Vec3 = [
    0,
    neckBase[1] + Math.sin(neckUp) * neckLen,
    neckBase[2] + Math.cos(neckUp) * neckLen + hs * 0.4,
  ];
  const snout = (spec.head.snout ?? 1) * hs * 1.8;
  const pitch = spec.head.pitch ?? 0.25;
  const snoutTip: Vec3 = [
    0,
    headAt[1] - Math.sin(pitch) * (hs * 0.6 + snout),
    headAt[2] + Math.cos(pitch) * (hs * 0.6 + snout),
  ];
  const frame: Frame = {
    shoulderY: chestY,
    chestZ,
    hipZ,
    backY: top,
    head: headAt,
    snoutTip,
    girth: g,
    tailRoot: [0, hipTop - 0.06 * h, hipZ - 0.16 * h],
    size: h,
  };

  const bones: BoneSpec[] = [
    { name: 'pelvis', at: [0, hipY, hipZ] },
    { name: 'chest', parent: 'pelvis', at: [0, chestY, chestZ * 0.3] },
    { name: 'neck', parent: 'chest', at: neckBase },
    { name: 'head', parent: 'neck', at: headAt },
    { name: 'jaw', parent: 'head', at: [0, headAt[1] - hs * 0.4, headAt[2] + hs * 0.45] },
    { name: 'earL', parent: 'head', at: [hs * 0.55, headAt[1] + hs * 0.65, headAt[2] - hs * 0.15] },
    {
      name: 'earR',
      parent: 'head',
      at: [-hs * 0.55, headAt[1] + hs * 0.65, headAt[2] - hs * 0.15],
    },
  ];
  const muzzleBase: Vec3 = [0, headAt[1] - hs * 0.12, headAt[2] + hs * 0.45];
  const parts: Part[] = [
    // Ribcage, brisket and a waist tucked up under the loins.
    {
      shape: {
        kind: 'ellipsoid',
        c: [0, chestY, chestZ],
        r: [0.17 * g, chestRy, 0.3 * len + 0.05 * h],
      },
      bone: 'chest',
      colour: c,
    },
    {
      shape: {
        kind: 'ellipsoid',
        c: [0, chestY - chestRy * 0.35, chestZ + 0.14 * h],
        r: [0.13 * g, 0.16 * h * D, 0.15 * h],
      },
      bone: 'chest',
      colour: c,
      blend: 0.06 * h,
    },
    {
      shape: {
        kind: 'cone',
        a: [0, chestY + chestRy * 0.15, chestZ - 0.1 * h],
        b: [0, hipY + 0.02 * h, hipZ + 0.08 * h],
        ra: 0.17 * g,
        rb: 0.12 * g,
      },
      bone: 'pelvis',
      colour: c,
      blend: 0.08 * h,
    },
    {
      shape: { kind: 'ellipsoid', c: [0, hipY, hipZ], r: [0.16 * g, 0.19 * h * D, 0.21 * h] },
      bone: 'pelvis',
      colour: c,
      blend: 0.07 * h,
    },
    // Shoulder blades and hip bones under the coat: the frame of a living animal.
    ...pair(
      (side) =>
        ({
          shape: {
            kind: 'ellipsoid',
            c: [side * 0.1 * g, top - 0.1 * h, chestZ + 0.05 * h],
            r: [0.05 * h, 0.13 * h, 0.1 * h],
            turn: [0.35, 0, side * 0.15],
          },
          bone: 'chest',
          colour: c,
          blend: 0.05 * h,
        }) as Part,
    ),
    ...pair(
      (side) =>
        ({
          shape: {
            kind: 'ellipsoid',
            c: [side * 0.09 * g, hipTop - 0.05 * h, hipZ + 0.02 * h],
            r: [0.05 * h, 0.07 * h, 0.1 * h],
          },
          bone: 'pelvis',
          colour: c,
          blend: 0.05 * h,
        }) as Part,
    ),
    // An S-curved neck in two masses.
    {
      shape: { kind: 'cone', a: neckBase, b: neckMid, ra: 0.15 * g * neckT, rb: 0.11 * h * neckT },
      bone: 'neck',
      colour: c,
      blend: 0.1 * h,
    },
    {
      shape: {
        kind: 'cone',
        a: neckMid,
        b: [0, headAt[1] - hs * 0.2, headAt[2] - hs * 0.3],
        ra: 0.11 * h * neckT,
        rb: hs * 0.62,
      },
      bone: 'neck',
      colour: c,
      blend: 0.05 * h,
    },
    // The skull: cranium, brow, cheeks, then the muzzle and a jaw that can open.
    {
      shape: { kind: 'ellipsoid', c: headAt, r: [hs * 0.82, hs * 0.76, hs * 0.92] },
      bone: 'head',
      colour: c,
      blend: hs * 0.3,
    },
    {
      shape: {
        kind: 'ellipsoid',
        c: [0, headAt[1] + hs * 0.32, headAt[2] + hs * 0.42],
        r: [hs * 0.72, hs * 0.22, hs * 0.3],
      },
      bone: 'head',
      colour: c,
      blend: hs * 0.15,
    },
    ...pair(
      (side) =>
        ({
          shape: {
            kind: 'ellipsoid',
            c: [side * hs * 0.55, headAt[1] - hs * 0.28, headAt[2] + hs * 0.2],
            r: [hs * 0.34, hs * 0.36, hs * 0.44],
          },
          bone: 'head',
          colour: c,
          blend: hs * 0.2,
        }) as Part,
    ),
    {
      shape: { kind: 'cone', a: muzzleBase, b: snoutTip, ra: hs * 0.56, rb: hs * 0.28 },
      bone: 'head',
      colour: spec.head.snoutColour ?? c,
      blend: hs * 0.22,
    },
    {
      shape: {
        kind: 'cone',
        a: [0, headAt[1] - hs * 0.5, headAt[2] + hs * 0.35],
        b: [0, snoutTip[1] - hs * 0.28, snoutTip[2] - hs * 0.12],
        ra: hs * 0.38,
        rb: hs * 0.18,
      },
      bone: 'jaw',
      colour: spec.head.snoutColour ?? belly,
      blend: hs * 0.05,
    },
    paint(
      [0, chestY - chestRy * 0.75, chestZ * 0.3],
      [0.13 * g, 0.08 * h, 0.55 * len],
      belly,
      0.06 * h,
    ),
    paint(
      [0, top + 0.02 * h, (chestZ + hipZ) / 2],
      [0.12 * g, 0.07 * h, 0.6 * len],
      back,
      0.08 * h,
    ),
    paint(
      [0, headAt[1] - hs * 0.55, headAt[2] + hs * 0.6],
      [hs * 0.5, hs * 0.25, hs * 1.3],
      belly,
      hs * 0.2,
    ),
  ];

  // Legs reach from under the shoulder blade and the hip bone to the ground; a sprawl turns them
  // out to the side like a lizard's.
  const out = 1 + sprawl * 2.6;
  const thick = spec.legThickness ?? 1;
  const legR = 0.07 * h * thick;
  // Paws scale with the animal, not with the leg's thickness, so heavy legs do not end in balls.
  const pawScale = 0.07 * h * Math.sqrt(thick);
  const paw: Vec3 = spec.hooves
    ? [pawScale * 0.85, pawScale * 0.8, pawScale * 1.0]
    : [pawScale, pawScale * 0.55, pawScale * 1.35];
  const fx = 0.11 * g;
  const front = legPair({
    name: 'arm',
    parent: 'chest',
    top: [fx, chestY + 0.02 * h, chestZ + 0.08 * h],
    middle: [fx * out, chestY * 0.5, chestZ + 0.09 * h],
    low: [fx * out, chestY * 0.18, chestZ + 0.11 * h],
    paw: [fx * out, paw[1], chestZ + 0.12 * h + paw[2] * 0.3],
    radii: [legR * 1.5, legR * 1.0, legR * 0.78, legR * 0.82],
    pawSize: paw,
    colour: c,
    muscle: {
      centre: [fx * 1.05, chestY - 0.02 * h, chestZ + 0.06 * h],
      r: [0.07 * h * thick, 0.16 * h, 0.12 * h],
    },
  });
  const hind = legPair({
    name: 'leg',
    parent: 'pelvis',
    top: [fx, hipY, hipZ],
    middle: [fx * out, hipY * 0.55, hipZ + 0.12 * h],
    low: [fx * out, hipY * 0.24, hipZ - 0.06 * h],
    paw: [fx * out, paw[1], hipZ - 0.02 * h + paw[2] * 0.3],
    radii: [legR * 1.7, legR * 1.1, legR * 0.78, legR * 0.82],
    pawSize: paw,
    colour: c,
    muscle: {
      centre: [fx * 1.05, hipY - 0.03 * h, hipZ + 0.01 * h],
      r: [0.08 * h * thick, 0.2 * h, 0.16 * h],
    },
  });
  bones.push(...front.bones, ...hind.bones);
  parts.push(...front.parts, ...hind.parts);

  const ears = spec.head.ears ?? 'pointed';
  if (ears !== 'none') {
    const earLen = { pointed: 0.6, round: 0.32, long: 0.95, small: 0.22 }[ears] * hs * 1.7;
    parts.push(
      ...pair((side, suffix) => ({
        shape: {
          kind: 'ellipsoid',
          c: [side * hs * 0.62, headAt[1] + hs * 0.62 + earLen * 0.4, headAt[2] - hs * 0.15],
          r: [hs * (ears === 'round' ? 0.3 : 0.24), earLen * 0.55, hs * 0.08],
          turn: [ears === 'long' ? -0.9 : -0.15, side * 0.35, side * -0.25],
        },
        bone: `ear${suffix}`,
        colour: c,
        blend: hs * 0.12,
      })),
    );
  }
  if (spec.hump)
    parts.push({
      shape: {
        kind: 'ellipsoid',
        c: [0, top + 0.02 * h, chestZ + 0.02 * h],
        r: [0.14 * g, 0.12 * h * spec.hump, 0.24 * h],
      },
      bone: 'chest',
      colour: back,
      blend: 0.1 * h,
    });
  if (spec.mane)
    parts.push({
      shape: {
        kind: 'cone',
        a: [0, neckBase[1] + 0.12 * h, neckBase[2] - 0.04 * h],
        b: [0, headAt[1] + hs * 0.5, headAt[2] - hs * 0.5],
        ra: 0.09 * h * spec.mane,
        rb: hs * 0.3 * spec.mane,
      },
      bone: 'neck',
      colour: back,
      blend: 0.05 * h,
    });
  const tailLen = (spec.tail?.length ?? 1) * len * 0.8;
  if (tailLen > 0.001) {
    const up = spec.tail?.up ?? -0.5;
    const tt = (spec.tail?.thickness ?? 1) * 0.05 * h;
    const points: Vec3[] = [0, 1, 2, 3, 4].map((i) => {
      const t = i / 4;
      return [
        0,
        frame.tailRoot[1] + Math.sin(up) * tailLen * t - t * t * tailLen * 0.2,
        frame.tailRoot[2] - Math.cos(up) * tailLen * t,
      ];
    });
    const tail = chain('tail', 'pelvis', points, (t) => tt * (1.5 - t), c);
    bones.push(...tail.bones);
    parts.push(...tail.parts);
    if (spec.tail?.tuft)
      parts.push({
        shape: {
          kind: 'ellipsoid',
          c: points[4]!,
          r: [tt * 1.7 * spec.tail.tuft, tt * 1.7 * spec.tail.tuft, tt * 3.2 * spec.tail.tuft],
        },
        bone: 'tail4',
        colour: back,
        blend: tt,
      });
  }
  if (spec.spots) parts.push(...markings(spec, frame));
  if (spec.parts) parts.push(...spec.parts(frame));
  return { bones, parts, frame };
}

/** Rosettes and blotches scattered over the back and flanks, seeded so every jaguar matches. */
function markings(spec: QuadSpec, k: Frame): Part[] {
  const spots = spec.spots!;
  let seed = spots.seed;
  const next = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const parts: Part[] = [];
  for (let i = 0; i < spots.count; i += 1) {
    const z = k.hipZ * 1.1 + next() * (k.chestZ - k.hipZ) * 1.3;
    const around = (next() - 0.5) * 2.4;
    const r = spots.size * k.size * (0.6 + next() * 0.6);
    parts.push(
      paint(
        [Math.sin(around) * k.girth * 0.2, k.shoulderY + Math.cos(around) * k.girth * 0.2, z],
        [r, r, r * 1.3],
        spots.colour,
        r * 0.3,
      ),
    );
  }
  return parts;
}

export function buildQuadruped(spec: QuadSpec): Creature {
  const { bones, parts, frame } = anatomy(spec);
  const fur = FUR[spec.coat];
  const extent = Math.max(spec.shoulder * 1.6, spec.shoulder * (spec.length ?? 0.9) * 2.2);
  const s = sculpt({
    id: spec.id,
    bones,
    parts,
    cell: extent / 120,
    detail: { scale: (extent / 120) * 7, bump: 0.012, mottle: 0.06 },
    roughness: spec.roughness ?? (spec.coat === 'scales' ? 0.5 : 0.9),
    skinSoftness: spec.shoulder * 0.05,
    ...(fur
      ? {
          fur: {
            colour: spec.furColour ?? 0xffffff,
            ...fur,
            length: fur.length * Math.max(0.6, spec.shoulder / 0.45),
          },
        }
      : {}),
  });
  s.root.add(contactShadow(frame.girth * 0.32, spec.shoulder * (spec.length ?? 0.9) * 0.7));
  const head = frame.head;
  const hs = (spec.head.size ?? 1) * spec.shoulder * 0.13;
  const shine = glowingEyes(spec.eyes.colour);
  eyes(
    s,
    [hs * 0.52, head[1] + hs * 0.16, head[2] + hs * 0.62],
    hs * 0.24 * (spec.eyes.size ?? 1),
    {
      iris: new THREE.Color(spec.eyes.colour).multiplyScalar(0.35).getHex(),
      shine,
      turn: 0.4,
      slit: spec.eyes.slit ?? false,
      squint: 0.7,
    },
  );
  if (!spec.head.beak)
    s.bones.head!.add(
      part(
        new THREE.SphereGeometry(hs * 0.16, 12, 8),
        NOSE,
        onBone(s, 'head', 0, frame.snoutTip[1] + hs * 0.08, frame.snoutTip[2]),
      ),
    );
  addTeeth(s, spec, frame, hs);
  addHorns(s, spec, frame, hs);
  spec.extras?.(s, frame);

  const creature: Creature = {
    root: s.root,
    rim: s.rim,
    pose: restPose(),
    eyeshine: shine,
    update: () => undefined,
  };
  const pelvisRest = s.bones.pelvis!.position.y;
  const tailBones = ['tail1', 'tail2', 'tail3', 'tail4'].filter((b) => s.bones[b]);
  let phase = 0;
  creature.update = (time, dt, reduced) => {
    const p = creature.pose;
    phase += dt * (9 / Math.max(0.6, spec.shoulder / 0.45)) * p.walk;
    trotLegs(s, phase, p.walk);
    const crouch = p.alert;
    s.bones.pelvis!.position.y =
      pelvisRest -
      crouch * spec.shoulder * 0.12 +
      (reduced ? 0 : Math.sin(time * 1.6) * spec.shoulder * 0.006);
    pose(s, 'chest', crouch * 0.12 - p.hurt * 0.15);
    pose(s, 'neck', crouch * 0.35 + p.sniff * 0.5 - p.attack * 0.2);
    pose(
      s,
      'head',
      -crouch * 0.4 - p.attack * 0.25 + p.hurt * 0.3,
      reduced ? 0 : Math.sin(time * 0.7) * 0.06,
    );
    pose(s, 'jaw', p.attack * 0.6 + crouch * 0.12);
    pose(s, 'earL', -crouch * 0.3 + p.hurt * 0.3);
    pose(s, 'earR', -crouch * 0.3 + p.hurt * 0.3);
    tailBones.forEach((bone, i) =>
      pose(
        s,
        bone,
        -crouch * 0.12,
        reduced ? 0 : Math.sin(time * 1.8 - i * 0.6) * 0.08 * (1 + p.alert),
        0,
      ),
    );
    spec.animate?.(s, creature, time, reduced);
    syncHalo(shine);
  };
  return creature;
}

function addTeeth(s: Sculpted, spec: QuadSpec, k: Frame, hs: number): void {
  const kind = spec.head.teeth ?? 'fangs';
  if (kind === 'none') return;
  const tip = k.snoutTip;
  for (const side of [1, -1]) {
    if (kind === 'fangs') {
      s.bones.head!.add(
        part(
          new THREE.ConeGeometry(hs * 0.06, hs * 0.32, 6).rotateX(Math.PI),
          TOOTH,
          onBone(s, 'head', side * hs * 0.16, tip[1] - hs * 0.24, tip[2] - hs * 0.22),
        ),
      );
      s.bones.jaw!.add(
        part(
          new THREE.ConeGeometry(hs * 0.05, hs * 0.24, 6),
          TOOTH,
          onBone(s, 'jaw', side * hs * 0.13, tip[1] - hs * 0.4, tip[2] - hs * 0.3),
        ),
      );
    } else {
      const tusk = new THREE.TorusGeometry(hs * 0.32, hs * 0.05, 6, 12, Math.PI * 0.6);
      const t = part(
        tusk,
        TOOTH,
        onBone(s, 'jaw', side * hs * 0.26, tip[1] - hs * 0.4, tip[2] - hs * 0.45),
      );
      t.rotation.set(0, side * Math.PI * 0.5, -Math.PI * 0.2);
      s.bones.jaw!.add(t);
    }
  }
  s.bones.jaw!.add(
    part(
      new THREE.BoxGeometry(hs * 0.3, hs * 0.04, hs * 0.5),
      GUM,
      onBone(s, 'jaw', 0, tip[1] - hs * 0.33, tip[2] - hs * 0.45),
    ),
  );
}

function addHorns(s: Sculpted, spec: QuadSpec, k: Frame, hs: number): void {
  const kind = spec.head.horns ?? 'none';
  if (kind === 'none') return;
  const horn = surface({ colour: spec.head.hornColour ?? 0xd8ccb0, roughness: 0.45 });
  const top: Vec3 = [0, k.head[1] + hs * 0.65, k.head[2] + hs * 0.25];
  if (kind === 'single') {
    // A long spiralled horn, ridged so it catches light along its twist.
    const spiral = new THREE.Group();
    for (let i = 0; i < 9; i += 1) {
      const ring = part(new THREE.TorusGeometry(hs * (0.13 - i * 0.012), hs * 0.035, 6, 12), horn, [
        0,
        i * hs * 0.17,
        0,
      ]);
      ring.rotation.set(Math.PI / 2 + 0.25, 0, i * 0.7);
      spiral.add(ring);
    }
    spiral.add(part(new THREE.ConeGeometry(hs * 0.12, hs * 1.6, 10), horn, [0, hs * 0.8, 0]));
    spiral.position.set(...onBone(s, 'head', ...top));
    spiral.rotation.x = 0.7;
    s.bones.head!.add(spiral);
    return;
  }
  for (const side of [1, -1]) {
    const g = new THREE.Group();
    g.position.set(...onBone(s, 'head', side * hs * 0.45, top[1], top[2] - hs * 0.2));
    if (kind === 'antlers') {
      const beam = (len: number, r: number) =>
        part(new THREE.CylinderGeometry(r * 0.6, r, len, 6).translate(0, len / 2, 0), horn);
      const main = beam(hs * 1.6, hs * 0.07);
      main.rotation.set(-0.5, 0, side * -0.5);
      g.add(main);
      for (let i = 1; i <= 3; i += 1) {
        const tine = beam(hs * (0.7 - i * 0.1), hs * 0.04);
        tine.position.set(side * hs * 0.25 * i, hs * 0.45 * i, -hs * 0.2 * i);
        tine.rotation.set(0.4, 0, side * -0.2);
        g.add(tine);
      }
    } else if (kind === 'curled') {
      const curl = part(new THREE.TorusGeometry(hs * 0.36, hs * 0.11, 8, 18, Math.PI * 1.5), horn);
      curl.rotation.set(0, (side * Math.PI) / 2, 0);
      curl.position.set(side * hs * 0.2, 0, -hs * 0.15);
      g.add(curl);
    } else {
      const stub = part(
        new THREE.ConeGeometry(hs * 0.12, hs * 0.6, 8).translate(0, hs * 0.3, 0),
        horn,
      );
      stub.rotation.set(-0.3, 0, side * -0.5);
      g.add(stub);
    }
    s.bones.head!.add(g);
  }
}
