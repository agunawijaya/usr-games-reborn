import {
  Color,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  SkinnedMesh,
  Sprite,
  Vector3,
} from 'three';
import { onDetailLayer } from '../../stage/layers';
import { FieldNoise } from '../../world/noise';
import { paintedFigure } from '../painted';
import { MeshBuilder } from '../rig/mesh-builder';
import { addPoses, hurt, idle, mixPoses, strike, walk, type Pose } from '../rig/poses';
import { blob, bump, line, ramp, surface, sweep } from '../rig/sculpt';
import {
  buildHumanoidSkeleton,
  HUMANOID_BONES,
  type HumanoidSkeleton,
  type Proportions,
} from '../rig/skeleton';
import { nearestBones, rigid, SkinBuilder, type Painter } from '../rig/skin-builder';
import { creatureSkin, socketEye, type CreatureAction } from './kit';

/**
 * The folk of the wild: every two-legged creature of the bestiary, from a pixie to a titan,
 * sculpted on the same skeleton as the heroes but with a body of its own: hunched or tall, warty,
 * barked, stony or made of mist, with its own head, ears, hair, clothes and tools. Nothing here is
 * a hero in disguise; a species is a set of choices below, and the sculpting follows from them.
 */

export type FolkBuild = 'slight' | 'wiry' | 'stocky' | 'hulking' | 'tall';
export type FolkHide = 'smooth' | 'warty' | 'bark' | 'stone' | 'ash' | 'mist' | 'fur' | 'leaf';
export type FolkHead = 'goblin' | 'brute' | 'fae' | 'hooded' | 'beast' | 'round' | 'many-eyed';
export type FolkGait = 'walk' | 'scurry' | 'lumber' | 'float' | 'hop';

export interface FolkLook {
  /** Height to the crown of the head, in metres, before a ring makes it larger. */
  height: number;
  build: FolkBuild;
  /** 0 stands straight, 1 stoops like a bent old root. */
  hunch: number;
  gait: FolkGait;
  skin: number;
  /** The colour in folds, cracks and shade. */
  skinDark: number;
  hide: FolkHide;
  head: FolkHead;
  ears: 'none' | 'pointed' | 'long' | 'bat' | 'leaf';
  nose: 'button' | 'long' | 'hooked' | 'snout' | 'none';
  mouth: 'grin' | 'tusks' | 'beak' | 'none';
  eyes: { count: 1 | 2 | 3 | 12; colour: number; glow: number; size?: number };
  hair?: {
    kind: 'shaggy' | 'wild' | 'bun' | 'mane' | 'moss' | 'flames';
    colour: number;
    beard?: boolean;
  };
  horns?: 'curled' | 'antlers' | 'nubs' | 'twigs';
  wear?: {
    kind: 'tunic' | 'rags' | 'robe' | 'leaf-cloak' | 'apron' | 'loincloth' | 'armour' | 'chains';
    colour: number;
    trim?: number;
  };
  cap?: { kind: 'pointed' | 'red-cap' | 'hood' | 'crown' | 'wide-hat'; colour: number };
  carry?: 'pick' | 'hammer' | 'staff' | 'lantern' | 'sack' | 'club' | 'chain';
  hands: 'fingers' | 'claws';
  feet: 'bare' | 'boots' | 'hooves' | 'roots';
  tail?: 'thin' | 'tufted';
  wings?: 'insect' | 'bat';
  /** A soft light of its own: sprites, will-o'-the-wisp folk, fire brutes. */
  glow?: number;
  /** Water folk end in a fish's tail instead of legs, and drift upright above the ground. */
  lower?: 'legs' | 'fishtail';
}

const RATIOS: Record<FolkBuild, Omit<Proportions, 'height' | 'cloakHem'>> = {
  slight: {
    legShare: 0.4,
    shoulderWidth: 0.27,
    hipWidth: 0.15,
    headSize: 0.11,
    girth: 1.08,
    armShare: 0.38,
  },
  wiry: {
    legShare: 0.46,
    shoulderWidth: 0.24,
    hipWidth: 0.12,
    headSize: 0.085,
    girth: 0.95,
    armShare: 0.4,
  },
  stocky: {
    legShare: 0.38,
    shoulderWidth: 0.3,
    hipWidth: 0.16,
    headSize: 0.09,
    girth: 1.3,
    armShare: 0.36,
  },
  hulking: {
    legShare: 0.42,
    shoulderWidth: 0.33,
    hipWidth: 0.16,
    headSize: 0.062,
    girth: 1.5,
    armShare: 0.43,
  },
  tall: {
    legShare: 0.53,
    shoulderWidth: 0.22,
    hipWidth: 0.11,
    headSize: 0.066,
    girth: 0.8,
    armShare: 0.37,
  },
};

function proportionsOf(look: FolkLook): Proportions {
  const r = RATIOS[look.build];
  const h = look.height;
  return {
    height: h,
    legShare: r.legShare,
    shoulderWidth: r.shoulderWidth * h,
    hipWidth: r.hipWidth * h,
    headSize: r.headSize * h,
    girth: r.girth,
    armShare: r.armShare * (look.hunch > 0.5 ? 1.12 : 1),
    cloakHem: 0,
  };
}

const grain = new FieldNoise('folk-hide');
const hex = (value: number) => new Color(value);

/** Each hide its own: warts and blotches, bark plates, stone facets, ash with ember cracks, fur. */
function hidePainter(look: FolkLook, scale: number): Painter {
  const base = hex(look.skin);
  const dark = hex(look.skinDark);
  const ember = hex(0xff8a3a);
  return (info, out) => {
    const p = info.position;
    const s = 1 / scale;
    const up = Math.max(0, info.normal.y);
    out.copy(base);
    switch (look.hide) {
      case 'warty': {
        const wart = grain.at(p.x * 22 * s, p.y * 22 * s + p.z * 9 * s);
        out.lerp(
          dark,
          Math.max(0, wart - 0.62) * 2.2 + grain.fbm(p.x * 4 * s, p.y * 4 * s, 2) * 0.25,
        );
        break;
      }
      case 'bark': {
        const plates = grain.at(p.x * 10 * s + p.z * 3 * s, p.y * 14 * s);
        out.lerp(dark, Math.max(0, 0.2 - Math.abs(plates - 0.5)) * 4);
        break;
      }
      case 'stone': {
        const facet = grain.at(p.x * 6 * s + 3, p.y * 6 * s + p.z * 6 * s);
        out.lerp(dark, facet * 0.45).multiplyScalar(0.9 + up * 0.2);
        break;
      }
      case 'ash': {
        const crack = grain.at(p.x * 12 * s, p.y * 12 * s + p.z * 7 * s);
        out.lerp(dark, 0.4);
        if (Math.abs(crack - 0.5) < 0.05) out.lerp(ember, 0.85);
        break;
      }
      case 'fur': {
        const strand = Math.pow(
          Math.abs(Math.sin(p.y * 90 * s + grain.at(p.x * 8 * s, p.z * 8 * s) * 6)),
          4,
        );
        out.lerp(dark, strand * 0.35 + (1 - up) * 0.15);
        break;
      }
      case 'leaf': {
        const leaf = grain.at(p.x * 16 * s + 7, p.y * 16 * s - p.z * 5 * s);
        out.lerp(dark, leaf > 0.55 ? 0.45 : 0.05);
        break;
      }
      case 'mist':
        // No blending (the figure layer keeps its alpha for faces): mist is pale, and thins
        // towards the ground into the colour of fog.
        out
          .lerp(dark, (1 - up) * 0.3)
          .lerp(new Color(0xdfe6ee), ramp(look.height * 0.45 - p.y, 0, look.height * 0.4) * 0.7);
        break;
      default:
        out.lerp(dark, grain.fbm(p.x * 5 * s, p.y * 5 * s, 2) * 0.3);
    }
    // Shade gathers in the underside, as a painter lays it.
    out.multiplyScalar(0.82 + up * 0.22);
  };
}

/** A superellipse radius: fuller sides than an ellipse, so shoulders end round, not in points. */
function fullRadius(rx: number, rz: number, angle: number, n: number): number {
  const sn = Math.abs(Math.sin(angle));
  const cs = Math.abs(Math.cos(angle));
  return 1 / Math.pow(Math.pow(sn / rx, n) + Math.pow(cs / rz, n), 1 / n);
}

/** Interpolates rows of [t, ...values], smoothly. */
function profile(table: number[][], t: number): number[] {
  for (let k = 0; k < table.length - 1; k++) {
    const a = table[k]!;
    const b = table[k + 1]!;
    if (t <= b[0]!) {
      const f = ramp(t, a[0]!, b[0]!);
      return a.slice(1).map((value, i) => value + (b[i + 1]! - value) * f);
    }
  }
  return table.at(-1)!.slice(1);
}

/** A part of the body sculpted with its own binder and paint. */
interface Sculpt {
  builder: SkinBuilder;
  rig: HumanoidSkeleton;
  look: FolkLook;
  p: Proportions;
  hide: Painter;
}

/** Where the torso starts and ends, and how wide and deep it is at a share `t` of the way up. */
function torsoSpan(rig: HumanoidSkeleton, p: Proportions): { bottom: number; top: number } {
  return {
    bottom: rig.rest.hips.head.y - p.height * 0.045,
    top: rig.rest.neck.head.y + p.height * 0.015,
  };
}

function torsoSize(look: FolkLook, p: Proportions, t: number): [number, number] {
  const h = p.height;
  const g = p.girth;
  const belly = look.build === 'stocky' ? 0.6 : look.build === 'hulking' ? 1 : 0;
  const shoulder = p.shoulderWidth / 2 + 0.012 * h * g;
  const [rx, rz] = profile(
    [
      [0, 0.087 * h * g, 0.06 * h * g],
      [0.15, 0.081 * h * g, (0.058 + belly * 0.03) * h * g],
      [0.35, (0.07 + belly * 0.022) * h * g, (0.055 + belly * 0.04) * h * g],
      [0.58, 0.084 * h * g, 0.064 * h * g],
      [0.76, 0.094 * h * g, 0.068 * h * g],
      [0.86, shoulder * 0.96, 0.06 * h * g],
      [0.93, shoulder * 0.68, 0.05 * h * g],
      [1, 0.036 * h * g, 0.033 * h * g],
    ],
    t,
  );
  return [rx!, rz!];
}

function torso({ builder, rig, look, p, hide }: Sculpt): void {
  const { bottom, top } = torsoSpan(rig, p);
  const g = p.girth;
  const h = p.height;
  const path = line(new Vector3(0, bottom, 0), new Vector3(0, top, -0.005 * h), 32);
  builder.add(
    sweep(path, {
      sides: 40,
      capStart: true,
      capEnd: true,
      radius: (t, angle) => {
        const [rx, rz] = torsoSize(look, p, t);
        let r = fullRadius(rx, rz, angle, 2 + bump(t, 0.66, 1.02) * 1.2);
        const front = Math.max(0, Math.cos(angle));
        const back = Math.max(0, -Math.cos(angle));
        // Chest masses in front, shoulder blades behind, and the hunched folk's hump between them.
        r +=
          bump(t, 0.56, 0.88) *
          Math.pow(Math.abs(Math.sin(angle * 2)), 0.6) *
          front *
          0.008 *
          h *
          g;
        r += bump(t, 0.6, 0.92) * back * (0.008 + look.hunch * 0.03) * h * g;
        r -= bump(t, 0.25, 0.5) * Math.abs(Math.sin(angle)) * 0.005 * h * g;
        return r;
      },
    }),
    { bind: nearestBones(rig, ['hips', 'spine', 'chest', 'neck'], 4), paint: hide },
  );
  // The neck: thick and short on brutes, slender on the fae.
  const neckBase = rig.rest.neck.head;
  const neckTop = rig.rest.head.head;
  const neckWidth =
    p.headSize * (look.build === 'hulking' ? 0.85 : look.head === 'fae' ? 0.42 : 0.55);
  builder.add(
    sweep(
      line(
        neckBase.clone().setY(neckBase.y - 0.01 * h),
        neckTop.clone().setY(neckTop.y + p.headSize * 0.3),
        6,
      ),
      {
        sides: 14,
        radius: (t) => neckWidth * (1.15 - t * 0.2),
      },
    ),
    { bind: nearestBones(rig, ['chest', 'neck', 'head'], 4), paint: hide },
  );
}

function arms(sculpt: Sculpt): void {
  const { p, look, builder, rig, hide } = sculpt;
  const h = p.height;
  const thick = h * 0.026 * p.girth * (look.build === 'hulking' ? 1.3 : 1);
  for (const side of ['L', 'R'] as const) {
    const shoulder = rig.rest[`upperArm${side}`].head;
    const elbow = rig.rest[`forearm${side}`].head;
    const wrist = rig.rest[`hand${side}`].head;
    const path = [...line(shoulder, elbow, 8), ...line(elbow, wrist, 8).slice(1)];
    // Deltoid at the shoulder, the upper arm's swell, a narrow elbow, a forearm that tapers to
    // the wrist; hulking folk carry great forearms, as a lifetime of hauling stones leaves.
    const forearm = look.build === 'hulking' ? 1.35 : 1;
    builder.add(
      sweep(path, {
        sides: 16,
        capStart: true,
        capEnd: true,
        radius: (t) =>
          thick *
          (t < 0.5
            ? 1.25 +
              bump(t, 0, 0.18) * 0.35 +
              bump(t, 0.12, 0.42) * 0.12 -
              ramp(t, 0.38, 0.5) * 0.35
            : (0.95 + bump(t, 0.5, 0.82) * 0.25 * forearm) *
              (1 - ramp(t, 0.82, 1) * 0.3) *
              forearm),
      }),
      {
        bind: nearestBones(
          rig,
          [`shoulder${side}`, `upperArm${side}`, `forearm${side}`, `hand${side}`],
          5,
        ),
        paint: hide,
      },
    );
    hand(sculpt, side);
  }
}

/** A hand: a mitt of a palm with three or four fingers, or hooked claws. */
function hand({ builder, rig, look, p, hide }: Sculpt, side: 'L' | 'R'): void {
  const wrist = rig.rest[`hand${side}`];
  const size = p.height * 0.045 * Math.max(1, p.girth * 0.85);
  const down = wrist.tail.clone().sub(wrist.head).normalize();
  const palm = wrist.head.clone().addScaledVector(down, size * 0.8);
  builder.add(blob(palm, new Vector3(size * 0.75, size, size * 0.55), [10, 8]), {
    bind: rigid(`hand${side}`),
    paint: hide,
  });
  const fingers = look.hands === 'claws' ? 3 : 4;
  const sideways = new Vector3(side === 'L' ? 1 : -1, 0, 0);
  for (let k = 0; k < fingers; k++) {
    const spread = (k / (fingers - 1) - 0.5) * size * 1.1;
    const start = palm
      .clone()
      .addScaledVector(down, size * 0.7)
      .add(new Vector3(0, 0, spread));
    const length = size * (look.hands === 'claws' ? 1.5 : 1.0);
    const tip = start
      .clone()
      .addScaledVector(down, length)
      .add(new Vector3(0, 0, spread * 0.3))
      .addScaledVector(sideways, look.hands === 'claws' ? -length * 0.35 : 0);
    builder.add(
      sweep(line(start, tip, 3), {
        sides: 6,
        capEnd: true,
        radius: (t) => size * (look.hands === 'claws' ? 0.2 * (1 - t * 0.9) : 0.17 * (1 - t * 0.3)),
      }),
      {
        bind: rigid(`hand${side}`),
        paint: look.hands === 'claws' ? (_info, out) => out.set(0x2a211b) : hide,
      },
    );
  }
}

/** A fish's tail from the hips: scaled, tapering, curling a little forward, ending in two lobes. */
function fishTail({ builder, rig, look, p }: Sculpt): void {
  const h = p.height;
  const hips = rig.rest.hips.head;
  const scales = hex(look.skinDark);
  const sheen = hex(look.skin).lerp(new Color(0x9fe0d8), 0.35);
  const path: Vector3[] = [];
  for (let k = 0; k <= 14; k++) {
    const t = k / 14;
    path.push(
      new Vector3(
        0,
        hips.y - t * hips.y * 0.92,
        Math.sin(t * Math.PI * 0.9) * h * 0.06 - t * t * h * 0.12,
      ),
    );
  }
  const paint: Painter = (info, out) => {
    // Overlapping scales in rows, a sheen down the front.
    const row = Math.sin(info.along * 90 + Math.floor(info.around * 16) * 1.7);
    out.copy(scales).lerp(sheen, Math.max(0, row) * 0.5 + Math.max(0, info.normal.z) * 0.3);
  };
  builder.add(
    sweep(path, {
      sides: 16,
      capEnd: true,
      radius: (t) => h * 0.085 * p.girth * (1 - t * 0.78) * (1 + bump(t, 0, 0.25) * 0.15),
    }),
    {
      bind: nearestBones(rig, ['hips', 'thighL', 'thighR', 'shinL', 'shinR'], 3),
      paint,
      sway: (info) => info.along * 0.35,
    },
  );
  const end = path.at(-1)!;
  for (const side of [-1, 1]) {
    builder.add(
      surface(
        6,
        4,
        (u, v, out) => {
          const spread = u * h * 0.16;
          out.set(
            end.x + side * spread,
            end.y - u * h * 0.02 + v * h * 0.03 * (1 - u),
            end.z - u * h * 0.08 - v * h * 0.06 * Math.sin(u * Math.PI),
          );
        },
        side < 0,
      ),
      {
        bind: nearestBones(rig, ['shinL', 'shinR', 'footL', 'footR'], 3),
        paint: (info, out) => out.copy(sheen).lerp(scales, info.along * 0.6),
        sway: () => 0.5,
      },
    );
  }
}

function legs(sculpt: Sculpt): void {
  const { builder, rig, look, p, hide } = sculpt;
  if (look.lower === 'fishtail') return fishTail(sculpt);
  const thick = p.height * 0.034 * p.girth;
  for (const side of ['L', 'R'] as const) {
    if (look.gait === 'float') {
      // Spirits trail away below the waist into a wisp instead of legs.
      const hip = rig.rest[`thigh${side}`].head;
      builder.add(
        sweep(
          line(
            hip,
            hip
              .clone()
              .setY(p.height * 0.08)
              .setX(hip.x * 0.4),
            6,
          ),
          {
            sides: 10,
            capEnd: true,
            radius: (t) => thick * 1.3 * (1 - t * 0.85),
          },
        ),
        { bind: nearestBones(rig, ['hips', `thigh${side}`, `shin${side}`], 3), paint: hide },
      );
      continue;
    }
    const hip = rig.rest[`thigh${side}`].head;
    const knee = rig.rest[`shin${side}`].head;
    const ankle = rig.rest[`foot${side}`].head;
    const path = [
      ...line(hip.clone().setY(hip.y + thick * 0.4), knee, 8),
      ...line(knee, ankle, 8).slice(1),
    ];
    builder.add(
      sweep(path, {
        sides: 16,
        capStart: true,
        capEnd: true,
        // Thigh, a knobbled knee, the calf's swell behind, a slim ankle.
        radius: (t, angle) =>
          thick *
          (t < 0.5
            ? 1.3 - t * 0.7 + bump(t, 0.38, 0.56) * 0.12
            : 0.85 +
              bump(t, 0.55, 0.85) * 0.22 * Math.max(0.3, -Math.cos(angle)) -
              ramp(t, 0.85, 1) * 0.3) *
          (look.feet === 'hooves' && t > 0.5 ? 0.8 : 1),
      }),
      {
        bind: nearestBones(rig, ['hips', `thigh${side}`, `shin${side}`, `foot${side}`], 5),
        paint: hide,
      },
    );
    foot(sculpt, side);
  }
}

function foot({ builder, rig, look, p, hide }: Sculpt, side: 'L' | 'R'): void {
  const ankle = rig.rest[`foot${side}`].head;
  const size = p.height * 0.05 * Math.max(0.9, p.girth * 0.8);
  const forward = new Vector3(0, 0, 1);
  if (look.feet === 'hooves') {
    builder.add(
      blob(
        ankle.clone().setY(size * 0.45),
        new Vector3(size * 0.5, size * 0.55, size * 0.6),
        [10, 6],
      ),
      {
        bind: rigid(`foot${side}`),
        paint: (_info, out) => out.set(0x2b231c),
      },
    );
    return;
  }
  if (look.feet === 'roots') {
    for (let k = 0; k < 4; k++) {
      const angle = (k / 4) * Math.PI * 2 + 0.4;
      const root = ankle.clone().setY(size * 0.2);
      builder.add(
        sweep(
          line(
            root,
            root
              .clone()
              .add(
                new Vector3(
                  Math.sin(angle) * size * 1.6,
                  -size * 0.2,
                  Math.cos(angle) * size * 1.6,
                ),
              ),
            4,
          ),
          {
            sides: 6,
            capEnd: true,
            radius: (t) => size * 0.28 * (1 - t * 0.8),
          },
        ),
        { bind: rigid(`foot${side}`), paint: hide },
      );
    }
    return;
  }
  const paint: Painter = look.feet === 'boots' ? (_info, out) => out.set(0x3d2b1f) : hide;
  builder.add(
    blob(
      ankle
        .clone()
        .setY(size * 0.35)
        .addScaledVector(forward, size * 0.55),
      new Vector3(size * 0.55, size * 0.4, size * 1.15),
      [12, 8],
    ),
    { bind: rigid(`foot${side}`), paint },
  );
}

/** Where the head's centre sits and how large it is. */
function headFrame(rig: HumanoidSkeleton, p: Proportions): { centre: Vector3; size: number } {
  const centre = rig.rest.head.head.clone();
  centre.y += p.headSize * 0.72;
  return { centre, size: p.headSize };
}

function head(sculpt: Sculpt, extras: Group): void {
  const { builder, rig, look, p, hide } = sculpt;
  const { centre, size } = headFrame(rig, p);
  const shapes: Record<FolkHead, Vector3> = {
    goblin: new Vector3(1.05, 0.92, 1.0),
    brute: new Vector3(1.12, 0.95, 1.0),
    fae: new Vector3(0.82, 1.02, 0.9),
    hooded: new Vector3(0.9, 0.95, 0.95),
    beast: new Vector3(0.9, 0.9, 1.05),
    round: new Vector3(1.0, 0.98, 0.98),
    'many-eyed': new Vector3(1.1, 1.0, 1.05),
  };
  const shape = shapes[look.head];
  // The skull, with the jaw pushed forward for brutes and beasts.
  builder.add(
    blob(centre, shape.clone().multiplyScalar(size), [18, 14], (direction, out) => {
      if (direction.y < -0.2 && direction.z > 0) {
        const jaw = look.head === 'brute' ? 0.32 : look.head === 'beast' ? 0.2 : 0.06;
        out.z += size * jaw * -direction.y * direction.z;
        out.x *= look.head === 'brute' ? 1.12 : 1;
      }
      if (look.head === 'fae' && direction.y < 0) out.multiplyScalar(1 - -direction.y * 0.18);
    }),
    {
      bind: rigid('head'),
      paint: look.head === 'hooded' ? (_info, out) => out.set(0x0c0b10) : hide,
    },
  );
  const front = centre.clone().add(new Vector3(0, 0, size * shape.z * 0.92));
  brow(sculpt, centre, size, shape);
  nose(sculpt, front, size);
  mouth(sculpt, front, size);
  ears(sculpt, centre, size, shape);
  eyes(look, centre, size, shape, extras);
  if (look.hair) hair(sculpt, centre, size, shape);
  if (look.horns) horns(sculpt, centre, size);
  if (look.head === 'hooded' || look.cap?.kind === 'hood') hood(sculpt, centre, size);
  else if (look.cap) cap(sculpt, centre, size);
}

/** A shelf of brow over the eyes: heavy on brutes, a soft line on the fae. */
function brow({ builder, look }: Sculpt, centre: Vector3, size: number, shape: Vector3): void {
  const heavy = look.head === 'brute' ? 0.22 : look.head === 'fae' ? 0.08 : 0.14;
  const y = centre.y + size * 0.28;
  const z = centre.z + size * shape.z * 0.84;
  builder.add(
    sweep(
      line(
        new Vector3(centre.x - size * 0.62, y, z - size * 0.1),
        new Vector3(centre.x + size * 0.62, y, z - size * 0.1),
        8,
        new Vector3(0, size * 0.04, size * 0.14),
      ),
      {
        sides: 8,
        capStart: true,
        capEnd: true,
        radius: (t) => size * heavy * (0.6 + Math.sin(t * Math.PI) * 0.4),
      },
    ),
    { bind: rigid('head'), paint: hidePainterFor(look, 'shade') },
  );
}

/** The hide painted one shade darker, for brows and other things in their own shadow. */
function hidePainterFor(look: FolkLook, tone: 'shade' | 'plain'): Painter {
  const colour = tone === 'shade' ? hex(look.skin).lerp(hex(look.skinDark), 0.45) : hex(look.skin);
  return (info, out) => out.copy(colour).multiplyScalar(0.85 + Math.max(0, info.normal.y) * 0.2);
}

function nose({ builder, look }: Sculpt, front: Vector3, size: number): void {
  const at = front.clone().add(new Vector3(0, -size * 0.08, 0));
  const paint = hidePainterFor(look, 'plain');
  const bind = rigid('head');
  switch (look.nose) {
    case 'button':
      builder.add(blob(at, new Vector3(size * 0.16, size * 0.14, size * 0.16), [8, 6]), {
        bind,
        paint,
      });
      break;
    case 'long':
    case 'hooked': {
      const tip = at
        .clone()
        .add(new Vector3(0, look.nose === 'hooked' ? -size * 0.32 : -size * 0.12, size * 0.62));
      builder.add(
        sweep(line(at, tip, 5, new Vector3(0, look.nose === 'hooked' ? size * 0.14 : 0, 0)), {
          sides: 8,
          capEnd: true,
          radius: (t) => size * 0.15 * (1 - t * 0.55),
        }),
        { bind, paint },
      );
      break;
    }
    case 'snout':
      builder.add(
        blob(
          at.clone().add(new Vector3(0, -size * 0.1, size * 0.28)),
          new Vector3(size * 0.38, size * 0.3, size * 0.45),
          [12, 8],
        ),
        { bind, paint },
      );
      builder.add(
        blob(
          at.clone().add(new Vector3(0, -size * 0.06, size * 0.7)),
          new Vector3(size * 0.2, size * 0.15, size * 0.08),
          [8, 6],
        ),
        {
          bind,
          paint: (_info, out) => out.set(0x2b211c),
        },
      );
      break;
    default:
  }
}

function mouth({ builder, look }: Sculpt, front: Vector3, size: number): void {
  const bind = rigid('head');
  const at = front.clone().add(new Vector3(0, -size * 0.42, -size * 0.04));
  if (look.mouth === 'grin' || look.mouth === 'tusks') {
    // A wide dark mouth line, curving up at the corners: a grin, never a snarl.
    builder.add(
      sweep(
        line(
          at.clone().add(new Vector3(-size * 0.42, size * 0.08, -size * 0.1)),
          at.clone().add(new Vector3(size * 0.42, size * 0.08, -size * 0.1)),
          8,
          new Vector3(0, -size * 0.1, size * 0.08),
        ),
        {
          sides: 6,
          radius: () => size * 0.045,
        },
      ),
      { bind, paint: (_info, out) => out.set(0x2a1712) },
    );
  }
  if (look.mouth === 'tusks') {
    for (const side of [-1, 1]) {
      const root = at.clone().add(new Vector3(side * size * 0.3, 0, 0));
      builder.add(
        sweep(
          line(
            root,
            root.clone().add(new Vector3(side * size * 0.06, size * 0.42, size * 0.12)),
            4,
            new Vector3(side * size * 0.05, 0, size * 0.05),
          ),
          {
            sides: 6,
            capEnd: true,
            radius: (t) => size * 0.09 * (1 - t * 0.85),
          },
        ),
        { bind, paint: (_info, out) => out.set(0xece1c4) },
      );
    }
  }
  if (look.mouth === 'beak') {
    builder.add(
      sweep(
        line(
          at.clone().add(new Vector3(0, size * 0.18, -size * 0.06)),
          at.clone().add(new Vector3(0, -size * 0.12, size * 0.6)),
          6,
          new Vector3(0, size * 0.1, 0),
        ),
        {
          sides: 8,
          capEnd: true,
          radius: (t, angle) =>
            size * 0.26 * (1 - t * 0.92) * (Math.abs(Math.sin(angle)) > 0.7 ? 0.7 : 1),
        },
      ),
      { bind, paint: (_info, out) => out.set(0x3b2f22) },
    );
  }
}

function ears({ builder, look }: Sculpt, centre: Vector3, size: number, shape: Vector3): void {
  if (look.ears === 'none' || look.head === 'hooded') return;
  const spec = {
    pointed: { reach: 0.65, rise: 0.25, width: 0.32 },
    long: { reach: 1.35, rise: 0.4, width: 0.36 },
    bat: { reach: 0.9, rise: 0.75, width: 0.6 },
    leaf: { reach: 0.95, rise: 0.15, width: 0.45 },
  }[look.ears];
  const inner = hex(look.skin).lerp(new Color(0xd88a7a), 0.25);
  for (const side of [-1, 1]) {
    const root = centre
      .clone()
      .add(new Vector3(side * size * shape.x * 0.92, size * 0.05, -size * 0.05));
    builder.add(
      surface(
        10,
        6,
        (u, v, out) => {
          // A pointed leaf of an ear, swept out and back, cupped in the middle.
          const along = u;
          const half =
            Math.sin(Math.min(1, along * 1.2) * Math.PI) * spec.width * size * (1 - along * 0.7);
          const across = (v - 0.5) * 2 * half;
          out.set(
            root.x + side * along * spec.reach * size,
            root.y + along * spec.rise * size + across,
            root.z -
              along * size * 0.25 +
              Math.abs(across) * 0.3 -
              (1 - Math.abs(v - 0.5) * 2) * size * 0.06,
          );
        },
        side < 0,
      ),
      {
        bind: rigid('head'),
        paint: (info, out) => {
          out
            .copy(look.ears === 'leaf' ? hex(0x5f8a35) : hex(look.skin))
            .lerp(inner, (1 - Math.abs(info.around - 0.5) * 2) * 0.5);
        },
      },
    );
  }
}

function eyes(look: FolkLook, centre: Vector3, size: number, shape: Vector3, extras: Group): void {
  const iris = hex(look.eyes.colour);
  const radius = size * 0.16 * (look.eyes.size ?? 1) * (look.head === 'fae' ? 1.25 : 1);
  const y = centre.y + size * 0.1;
  const z = centre.z + size * shape.z * 0.78;
  const forward = new Vector3(0, 0, 1);
  const spots: Vector3[] = [];
  if (look.eyes.count === 1) spots.push(new Vector3(centre.x, y + size * 0.05, z + size * 0.05));
  else if (look.eyes.count === 3)
    spots.push(
      new Vector3(centre.x - size * 0.34, y, z),
      new Vector3(centre.x + size * 0.34, y, z),
      new Vector3(centre.x, y + size * 0.42, z - size * 0.08),
    );
  else if (look.eyes.count === 12) {
    for (let k = 0; k < 12; k++) {
      const angle = (k / 12) * Math.PI * 2;
      spots.push(
        centre
          .clone()
          .add(
            new Vector3(
              Math.sin(angle) * size * 0.95,
              Math.cos(angle * 2) * size * 0.35 + size * 0.1,
              Math.cos(angle) * size * 0.9,
            ),
          ),
      );
    }
  } else
    spots.push(
      new Vector3(centre.x - size * 0.34, y, z),
      new Vector3(centre.x + size * 0.34, y, z),
    );
  for (const spot of spots) {
    const facing = look.eyes.count === 12 ? spot.clone().sub(centre).normalize() : forward;
    extras.add(
      socketEye(spot, look.eyes.count === 1 ? radius * 1.7 : radius, iris, facing, look.eyes.glow),
    );
  }
}

function hair({ builder, look }: Sculpt, centre: Vector3, size: number, shape: Vector3): void {
  const spec = look.hair!;
  const colour = hex(spec.colour);
  const dark = colour.clone().multiplyScalar(0.55);
  const bind = rigid('head');
  const paint: Painter = (info, out) => {
    const strand = Math.pow(
      Math.abs(Math.sin(((info.position.x + info.position.z) / size) * 40)),
      3,
    );
    out.copy(colour).lerp(dark, strand * 0.4 + Math.max(0, -info.normal.y) * 0.4);
  };
  if (spec.kind === 'flames') {
    for (let k = 0; k < 9; k++) {
      const angle = (k / 9) * Math.PI * 2;
      const root = centre
        .clone()
        .add(new Vector3(Math.sin(angle) * size * 0.7, size * 0.6, Math.cos(angle) * size * 0.6));
      builder.add(
        sweep(
          line(
            root,
            root
              .clone()
              .add(
                new Vector3(
                  Math.sin(angle) * size * 0.2,
                  size * (0.7 + (k % 3) * 0.25),
                  -size * 0.25,
                ),
              ),
            4,
          ),
          {
            sides: 6,
            capEnd: true,
            radius: (t) => size * 0.2 * (1 - t),
          },
        ),
        { bind, paint: (info, out) => out.set(0xff7a2a).lerp(new Color(0xffd36a), info.along) },
      );
    }
    return;
  }
  // A cap of hair over the skull, then locks by kind.
  builder.add(
    blob(
      centre.clone().add(new Vector3(0, size * 0.12, -size * 0.06)),
      shape.clone().multiplyScalar(size * 1.06),
      [16, 10],
      (direction, out) => {
        // Only the crown and the back: the face stays clear.
        if (direction.z > 0.35 && direction.y < 0.55) out.multiplyScalar(0.92);
      },
    ),
    { bind, paint },
  );
  const locks =
    spec.kind === 'wild'
      ? 14
      : spec.kind === 'shaggy' || spec.kind === 'moss'
        ? 12
        : spec.kind === 'mane'
          ? 16
          : 0;
  for (let k = 0; k < locks; k++) {
    const angle = Math.PI * 0.45 + (k / locks) * Math.PI * 1.1;
    const root = centre
      .clone()
      .add(new Vector3(Math.cos(angle) * size * 0.85, size * 0.35, -Math.sin(angle) * size * 0.75));
    const fall =
      spec.kind === 'wild'
        ? new Vector3(Math.cos(angle) * size * 0.8, size * 0.6, -Math.sin(angle) * size * 0.5)
        : new Vector3(
            Math.cos(angle) * size * 0.25,
            -size * (spec.kind === 'mane' ? 2.2 : 1.3),
            -Math.sin(angle) * size * 0.3,
          );
    builder.add(
      sweep(line(root, root.clone().add(fall), 4, new Vector3(0, 0, -size * 0.12)), {
        sides: 6,
        capEnd: true,
        radius: (t) => size * (spec.kind === 'moss' ? 0.22 : 0.16) * (1 - t * 0.75),
      }),
      {
        bind,
        paint:
          spec.kind === 'moss'
            ? (info, out) => out.set(0x5d7a2e).lerp(new Color(0x8fa63e), Math.max(0, info.normal.y))
            : paint,
      },
    );
  }
  if (spec.kind === 'bun') {
    builder.add(
      blob(
        centre.clone().add(new Vector3(0, size * 0.95, -size * 0.35)),
        new Vector3(size * 0.38, size * 0.32, size * 0.38),
        [10, 8],
      ),
      { bind, paint },
    );
  }
  if (spec.beard) {
    const chin = centre.clone().add(new Vector3(0, -size * 0.6, size * shape.z * 0.62));
    builder.add(
      sweep(line(chin, chin.clone().add(new Vector3(0, -size * 1.1, size * 0.15)), 6), {
        sides: 12,
        capEnd: true,
        radius: (t, a) => size * 0.5 * (1 - t * 0.7) * (Math.cos(a) > -0.2 ? 1 : 0.4),
      }),
      { bind, paint },
    );
  }
}

function horns({ builder, look }: Sculpt, centre: Vector3, size: number): void {
  const bind = rigid('head');
  const paint: Painter = (info, out) =>
    out.set(0xd8c9a4).lerp(new Color(0x5a4a38), info.along * 0.7);
  for (const side of [-1, 1]) {
    const root = centre.clone().add(new Vector3(side * size * 0.5, size * 0.6, -size * 0.1));
    const kind = look.horns!;
    if (kind === 'antlers' || kind === 'twigs') {
      const tip = root.clone().add(new Vector3(side * size * 0.9, size * 1.4, -size * 0.2));
      builder.add(
        sweep(line(root, tip, 5, new Vector3(side * size * 0.2, 0, 0)), {
          sides: 6,
          capEnd: true,
          radius: (t) => size * 0.1 * (1 - t * 0.7),
        }),
        {
          bind,
          paint: kind === 'twigs' ? (_info, out) => out.set(0x5a4532) : paint,
        },
      );
      for (let k = 1; k <= 2; k++) {
        const fork = root.clone().lerp(tip, k * 0.33);
        builder.add(
          sweep(
            line(
              fork,
              fork.clone().add(new Vector3(side * size * 0.15, size * 0.5, size * 0.25)),
              3,
            ),
            { sides: 5, capEnd: true, radius: (t) => size * 0.06 * (1 - t * 0.8) },
          ),
          {
            bind,
            paint: kind === 'twigs' ? (_info, out) => out.set(0x5a4532) : paint,
          },
        );
      }
      continue;
    }
    const curl = kind === 'curled';
    const path: Vector3[] = [];
    for (let k = 0; k <= 8; k++) {
      const t = k / 8;
      const angle = t * (curl ? Math.PI * 1.3 : 0.6);
      path.push(
        root
          .clone()
          .add(
            new Vector3(
              side * Math.sin(angle) * size * (curl ? 0.6 : 0.2),
              Math.sin(angle * 0.9 + 0.3) *
                size *
                (curl ? 0.6 : 0.45) *
                (kind === 'nubs' ? 0.5 : 1),
              -(1 - Math.cos(angle)) * size * 0.45,
            ),
          ),
      );
    }
    builder.add(
      sweep(path, {
        sides: 8,
        capEnd: true,
        radius: (t) => size * (kind === 'nubs' ? 0.16 : 0.18) * (1 - t * 0.8),
      }),
      { bind, paint },
    );
  }
}

/**
 * A deep hood open at the face: a shell over the back and crown of the head, a fold across the
 * brow, and a rolled rim round the opening. Inside is only shadow and whatever eyes shine there.
 */
function hood({ builder, look }: Sculpt, centre: Vector3, size: number): void {
  const colour = hex(look.cap?.colour ?? look.wear?.colour ?? look.skinDark);
  const bind = rigid('head');
  const r = size * 1.3;
  const middle = centre.clone().add(new Vector3(0, size * 0.12, -size * 0.1));
  const paint: Painter = (info, out) => {
    // Lit on the crown, deep in shadow on the inside of the opening.
    const inward = info.normal.clone().dot(info.position.clone().sub(middle).normalize()) < 0;
    out.copy(colour).multiplyScalar(inward ? 0.22 : 0.78 + Math.max(0, info.normal.y) * 0.25);
  };
  // The shell: everything but a face-shaped opening in front; a little peak drawn out behind.
  const opening = 0.62;
  builder.add(
    surface(26, 14, (u, v, out) => {
      const azimuth = opening + u * (Math.PI * 2 - opening * 2);
      const polar = 0.08 + v * Math.PI * 0.8;
      const peak = Math.max(0, -Math.cos(azimuth)) * Math.max(0, Math.cos(polar)) * size * 0.45;
      out.set(
        middle.x + Math.sin(polar) * Math.sin(azimuth) * r,
        middle.y + Math.cos(polar) * r * 1.05 + peak * 0.6,
        middle.z + Math.sin(polar) * Math.cos(azimuth) * r - peak,
      );
    }),
    { bind, paint, sway: (info) => info.along * 0.15 },
  );
  // The fold over the brow closes the top of the opening, so the face sits in a deep cowl.
  builder.add(
    surface(12, 4, (u, v, out) => {
      const azimuth = -opening + u * opening * 2;
      const polar = 0.08 + v * 0.42;
      out.set(
        middle.x + Math.sin(polar) * Math.sin(azimuth) * r * 1.02,
        middle.y + Math.cos(polar) * r * 1.07,
        middle.z + Math.sin(polar) * Math.cos(azimuth) * r * 1.02,
      );
    }),
    { bind, paint },
  );
  // The rim: a soft roll of cloth framing the dark.
  const rim: Vector3[] = [];
  for (let k = 0; k <= 20; k++) {
    // Round the opening from under one cheek, over the brow, to under the other.
    const angle = -Math.PI * 0.55 + (k / 20) * Math.PI * 1.1;
    rim.push(
      middle
        .clone()
        .add(
          new Vector3(
            Math.sin(angle) * Math.sin(opening) * r * 1.02,
            Math.cos(angle) * r * 0.62 - size * 0.05,
            Math.cos(opening) * r * 0.98,
          ),
        ),
    );
  }
  builder.add(sweep(rim, { sides: 8, capStart: true, capEnd: true, radius: () => size * 0.13 }), {
    bind,
    paint: (info, out) => out.copy(colour).multiplyScalar(0.7 + Math.max(0, info.normal.y) * 0.3),
  });
}

function cap({ builder, look }: Sculpt, centre: Vector3, size: number): void {
  const spec = look.cap!;
  const colour = hex(spec.colour);
  const bind = rigid('head');
  const paint: Painter = (info, out) =>
    out.copy(colour).multiplyScalar(0.8 + Math.max(0, info.normal.y) * 0.25);
  const brim = centre.clone().add(new Vector3(0, size * 0.62, -size * 0.04));
  switch (spec.kind) {
    case 'pointed':
    case 'red-cap': {
      const tall = spec.kind === 'pointed' ? 2.2 : 1.2;
      builder.add(
        sweep(
          line(
            brim,
            brim
              .clone()
              .add(new Vector3(0, size * tall, -size * (spec.kind === 'pointed' ? 0.7 : 0.3))),
            8,
            new Vector3(0, 0, -size * 0.2),
          ),
          {
            sides: 14,
            capEnd: true,
            capStart: true,
            radius: (t) => size * 0.95 * (1 - t) ** (spec.kind === 'pointed' ? 1.1 : 0.7),
          },
        ),
        { bind, paint },
      );
      break;
    }
    case 'wide-hat':
      builder.add(blob(brim, new Vector3(size * 1.8, size * 0.1, size * 1.8), [20, 6]), {
        bind,
        paint,
      });
      builder.add(
        sweep(line(brim, brim.clone().add(new Vector3(0, size * 1.1, -size * 0.1)), 4), {
          sides: 14,
          capEnd: true,
          radius: (t) => size * 0.85 * (1 - t * 0.35),
        }),
        { bind, paint },
      );
      break;
    case 'crown': {
      const gold = new Color(0xc9a23a);
      builder.add(
        surface(24, 2, (u, v, out) => {
          const angle = u * Math.PI * 2;
          const spike = Math.abs(Math.sin(angle * 3.5)) * size * 0.5;
          out.set(
            brim.x + Math.sin(angle) * size * 0.95,
            brim.y - size * 0.1 + v * (size * 0.35 + spike),
            brim.z + Math.cos(angle) * size * 0.95,
          );
        }),
        {
          bind,
          paint: (info, out) =>
            out.copy(gold).multiplyScalar(0.75 + Math.max(0, info.normal.y) * 0.4),
        },
      );
      break;
    }
    default:
  }
}

/**
 * Clothes cut to the body: a bodice that follows the torso's own shape, a leather belt with its
 * buckle, and a skirt that falls from the waist and flares: knee length for a tunic, to the ankles
 * for a robe, torn and patched for rags, a band and flaps for a loincloth.
 */
function wear(sculpt: Sculpt): void {
  const { builder, rig, look, p } = sculpt;
  const spec = look.wear;
  if (!spec) return;
  if (spec.kind === 'chains') return chains(sculpt);
  if (spec.kind === 'leaf-cloak') return leafCloak(sculpt);
  const h = p.height;
  const colour = hex(spec.colour);
  const trim = spec.trim ? hex(spec.trim) : colour.clone().multiplyScalar(0.72);
  const torn = spec.kind === 'rags';
  const cloth: Painter = (info, out) => {
    out.copy(colour);
    if (torn && grain.at(info.around * 7 + 3, info.along * 5) > 0.72)
      out.lerp(colour.clone().offsetHSL(0.04, -0.1, -0.12), 0.8);
    out.multiplyScalar(0.84 + Math.max(0, info.normal.y) * 0.16);
  };
  const { bottom, top } = torsoSpan(rig, p);
  const waist = 0.26;
  const bind = nearestBones(rig, ['hips', 'spine', 'chest', 'neck'], 4);
  if (spec.kind !== 'loincloth') {
    // The bodice: the torso's shape a little proud of the skin, from the waist to the collar.
    const from = spec.kind === 'apron' ? 0.35 : waist;
    const to = spec.kind === 'apron' ? 0.82 : 0.95;
    builder.add(
      sweep(
        line(
          new Vector3(0, bottom + (top - bottom) * from, 0),
          new Vector3(0, bottom + (top - bottom) * to, -0.005 * h),
          16,
        ),
        {
          sides: 36,
          radius: (t, angle) => {
            const [rx, rz] = torsoSize(look, p, from + (to - from) * t);
            const front = spec.kind === 'apron' ? (Math.cos(angle) > 0.2 ? 1 : 0) : 1;
            return (
              (fullRadius(rx, rz, angle, 2.3) + 0.008 * h) *
              (spec.kind === 'apron' ? 0.97 + front * 0.06 : 1)
            );
          },
        },
      ),
      { bind, paint: spec.kind === 'apron' ? hex(0xd8cdb0) : cloth, weave: 0.8 },
    );
  }
  // The skirt, from the waist down.
  const hips = rig.rest.hips.head;
  const hem =
    spec.kind === 'robe'
      ? h * 0.04
      : spec.kind === 'loincloth'
        ? hips.y - h * 0.13
        : hips.y - h * 0.19;
  const waistY = bottom + (top - bottom) * waist;
  const [wx, wz] = torsoSize(look, p, waist);
  builder.add(
    surface(32, 10, (u, v, out) => {
      const angle = u * Math.PI * 2;
      const floats = look.gait === 'float';
      // A floating spirit's robe narrows into torn wisps instead of reaching the ground.
      const flare = floats
        ? 1 + Math.sin(v * Math.PI) * 0.35 - v * 0.55
        : 1 + v * (spec.kind === 'robe' ? 0.7 : 0.4);
      const flap = spec.kind === 'loincloth' ? (Math.abs(Math.cos(angle)) > 0.55 ? 1 : 0.15) : 1;
      const ragged = torn || spec.kind === 'loincloth' || look.gait === 'float';
      const tear =
        ragged && v > 0.75
          ? (grain.at(u * 21, 3) - 0.5) * h * (look.gait === 'float' ? 0.22 : 0.06)
          : 0;
      const y = waistY + (hem - waistY) * v * (spec.kind === 'loincloth' ? flap : 1) + tear * v;
      // Folds: the skirt ripples gently round its hem.
      const fold = 1 + Math.sin(angle * 9) * 0.04 * v;
      out.set(
        Math.sin(angle) * (fullRadius(wx, wz, angle, 2.2) + 0.01 * h) * flare * fold,
        y,
        Math.cos(angle) * (fullRadius(wx, wz, angle, 2.2) + 0.01 * h) * flare * fold,
      );
    }),
    {
      bind: nearestBones(rig, ['hips', 'spine', 'thighL', 'thighR', 'shinL', 'shinR'], 3),
      paint: (info, out) => {
        cloth(info, out);
        if (info.along > 0.9 && !torn) out.lerp(trim, 0.85);
      },
      weave: 0.8,
      sway: (info) => info.along * 0.5,
    },
  );
  if (spec.kind === 'robe' || spec.kind === 'loincloth') return;
  // A leather belt and its buckle.
  const beltY = bottom + (top - bottom) * (waist + 0.02);
  builder.add(
    sweep(line(new Vector3(0, beltY - 0.012 * h, 0), new Vector3(0, beltY + 0.012 * h, 0), 1), {
      sides: 36,
      radius: (_t, angle) => fullRadius(wx, wz, angle, 2.3) + 0.014 * h,
    }),
    {
      bind,
      paint: (info, out) =>
        out.set(0x4a3222).multiplyScalar(0.8 + Math.max(0, info.normal.y) * 0.3),
    },
  );
  builder.add(
    blob(
      new Vector3(0, beltY, wz + 0.016 * h),
      new Vector3(0.016 * h, 0.014 * h, 0.006 * h),
      [8, 6],
    ),
    {
      bind,
      paint: (_info, out) => out.set(0xb8913a),
    },
  );
  if (spec.kind === 'armour') {
    // Rough plates strapped over the chest: hammered and dented, as a giant's armour would be.
    const chestY = bottom + (top - bottom) * 0.7;
    const [cx, cz] = torsoSize(look, p, 0.7);
    for (const side of [-1, 1]) {
      builder.add(
        blob(
          new Vector3(side * cx * 0.45, chestY, cz * 0.85),
          new Vector3(cx * 0.52, (top - bottom) * 0.2, cz * 0.35),
          [12, 8],
        ),
        {
          bind: rigid('chest'),
          paint: (info, out) =>
            out.set(0x8a8a84).multiplyScalar(0.65 + Math.max(0, info.normal.y) * 0.45),
        },
      );
    }
  }
}

/** Leaves all over: a leaf-coated folk is clothed in its own foliage, not painted green. */
function leafCoat({ builder, rig, look, p }: Sculpt): void {
  const leaf = [new Color(0x4f7d2a), new Color(0x6a922f), new Color(0x8a7a34), new Color(0x3f6b2a)];
  const { bottom, top } = torsoSpan(rig, p);
  const size = p.height * 0.05;
  const place = (at: Vector3, outward: Vector3, bind: string[], k: number) => {
    const across = new Vector3(-outward.z, 0, outward.x).normalize();
    builder.add(
      surface(4, 5, (u, v, point) => {
        // A pointed oval hanging from its stalk, cupped along the midrib.
        const width = Math.pow(Math.sin(v * Math.PI), 0.8) * size * 0.34;
        const across01 = (u - 0.5) * 2;
        point
          .copy(at)
          .addScaledVector(across, across01 * width)
          .add(new Vector3(0, -v * size, 0))
          .addScaledVector(outward, v * size * 0.18 + (1 - across01 * across01) * size * 0.05);
      }),
      {
        bind: nearestBones(rig, bind, 4),
        // The midrib a shade darker, the leaf lighter towards its tip.
        paint: (info, out) =>
          out
            .copy(leaf[k % leaf.length]!)
            .multiplyScalar(
              (0.74 + info.along * 0.26) * (Math.abs(info.around - 0.5) < 0.12 ? 0.75 : 1),
            ),
        sway: () => 0.3,
      },
    );
  };
  let k = 0;
  for (let row = 0; row < 9; row++) {
    const t = 0.05 + row * 0.11;
    const [rx, rz] = torsoSize(look, p, t);
    for (let n = 0; n < 12; n++, k++) {
      const angle = (n / 12) * Math.PI * 2 + row * 0.26;
      const r = fullRadius(rx, rz, angle, 2.2) + 0.006 * p.height;
      const at = new Vector3(Math.sin(angle) * r, bottom + (top - bottom) * t, Math.cos(angle) * r);
      place(at, new Vector3(Math.sin(angle), 0, Math.cos(angle)), ['hips', 'spine', 'chest'], k);
    }
  }
  for (const side of ['L', 'R'] as const) {
    for (const [a, b, bones] of [
      [`upperArm${side}`, `hand${side}`, [`upperArm${side}`, `forearm${side}`]],
      [`thigh${side}`, `foot${side}`, [`thigh${side}`, `shin${side}`]],
    ] as const) {
      const from = rig.rest[a].head;
      const to = rig.rest[b].head;
      for (let n = 0; n < 10; n++, k++) {
        const angle = n * 2.4;
        const at = from
          .clone()
          .lerp(to, n / 10)
          .add(
            new Vector3(Math.sin(angle) * p.height * 0.03, 0, Math.cos(angle) * p.height * 0.03),
          );
        place(at, new Vector3(Math.sin(angle), 0, Math.cos(angle)), [...bones], k);
      }
    }
  }
}

function leafCloak({ builder, rig, p }: Sculpt): void {
  const chest = rig.rest.chest.tail;
  const hips = rig.rest.hips.head;
  const leaf = [new Color(0x4f7d2a), new Color(0x6a922f), new Color(0x8a7a34), new Color(0x3f6b2a)];
  for (let k = 0; k < 60; k++) {
    const angle = (k * 2.39996) % (Math.PI * 2);
    const t = (k % 10) / 10;
    const y = chest.y - (chest.y - hips.y + p.height * 0.25) * t;
    const r = p.shoulderWidth * (0.55 + t * 0.25);
    const at = new Vector3(Math.sin(angle) * r, y, Math.cos(angle) * r * 0.7);
    const out = at.clone().setY(0).normalize();
    const size = p.height * 0.07;
    builder.add(
      surface(3, 2, (u, v, point) => {
        const along = (u - 0.5) * size * 0.6;
        point
          .copy(at)
          .add(new Vector3(-out.z * along, -v * size, out.x * along))
          .addScaledVector(out, Math.sin(u * Math.PI) * size * 0.08);
      }),
      {
        bind: nearestBones(rig, ['spine', 'chest', 'hips'], 3),
        paint: (info, colour) =>
          colour.copy(leaf[k % leaf.length]!).multiplyScalar(0.8 + info.along * 0.2),
        sway: () => 0.5,
      },
    );
  }
}

function chains({ builder, rig, p }: Sculpt): void {
  const chest = rig.rest.chest.head;
  const iron = new Color(0x5b5b58);
  // A loop of heavy links slung across the chest, another round each wrist.
  const loops: [Vector3, number, string][] = [
    [chest, p.shoulderWidth * 0.62, 'chest'],
    [rig.rest.handL.head, p.height * 0.04, 'handL'],
    [rig.rest.handR.head, p.height * 0.04, 'handR'],
  ];
  for (const [centre, radius, bone] of loops) {
    const links = bone === 'chest' ? 18 : 7;
    for (let k = 0; k < links; k++) {
      const angle = (k / links) * Math.PI * 2;
      const at = centre
        .clone()
        .add(
          new Vector3(
            Math.sin(angle) * radius,
            Math.cos(angle) * radius * 0.25 * (bone === 'chest' ? 1 : 0),
            Math.cos(angle) * radius * (bone === 'chest' ? 0.6 : 1),
          ),
        );
      builder.add(
        surface(8, 4, (u, v, point) => {
          const a = u * Math.PI * 2;
          const b = v * Math.PI * 2;
          const ring = p.height * 0.018;
          const tube = p.height * 0.006;
          point.set(
            at.x + (ring + tube * Math.cos(b)) * Math.cos(a) * (k % 2 ? 1 : 0.3),
            at.y + (ring + tube * Math.cos(b)) * Math.sin(a),
            at.z +
              tube * Math.sin(b) +
              (ring + tube * Math.cos(b)) * Math.cos(a) * (k % 2 ? 0.3 : 1),
          );
        }),
        {
          bind: rigid(bone),
          paint: (info, out) =>
            out.copy(iron).multiplyScalar(0.7 + Math.max(0, info.normal.y) * 0.5),
        },
      );
    }
  }
}

function tail({ builder, rig, look, p, hide }: Sculpt): void {
  if (!look.tail) return;
  const root = rig.rest.hips.head.clone().add(new Vector3(0, -p.height * 0.02, -p.height * 0.07));
  const tip = root.clone().add(new Vector3(p.height * 0.05, -p.height * 0.2, -p.height * 0.28));
  builder.add(
    sweep(line(root, tip, 8, new Vector3(0, p.height * 0.1, 0)), {
      sides: 8,
      capEnd: true,
      radius: (t) => p.height * 0.018 * (1 - t * 0.6),
    }),
    {
      bind: rigid('hips'),
      paint: hide,
      sway: (info) => info.along * 0.6,
    },
  );
  if (look.tail === 'tufted')
    builder.add(blob(tip, new Vector3(p.height * 0.04, p.height * 0.06, p.height * 0.04), [8, 6]), {
      bind: rigid('hips'),
      paint: hex(look.hair?.colour ?? look.skinDark),
    });
}

/** Wings on their own group, so they can beat without a bone of their own. */
function wings(look: FolkLook, p: Proportions): Group | null {
  if (!look.wings) return null;
  const group = new Group();
  const insect = look.wings === 'insect';
  const membrane = insect ? new Color(0xdfeef0) : hex(look.skinDark);
  for (const side of [-1, 1]) {
    const pair = new Group();
    pair.name = side < 0 ? 'wingR' : 'wingL';
    for (let layer = 0; layer < (insect ? 2 : 1); layer++) {
      const span = p.height * (insect ? 0.55 - layer * 0.15 : 0.7);
      const builder = new MeshBuilder();
      builder.add(
        surface(12, 4, (u, v, out) => {
          const reach = u * span;
          const chord = Math.sin(Math.min(1, u * 1.1) * Math.PI) * span * (insect ? 0.32 : 0.45);
          const scallop = insect ? 0 : Math.max(0, Math.sin(u * Math.PI * 4)) * chord * 0.25 * v;
          out.set(
            side * reach,
            (layer ? -0.25 : 0.12) * span + u * span * 0.25 - v * chord + scallop,
            -v * chord * 0.2,
          );
        }),
        (info, out) => {
          out.copy(membrane);
          const vein =
            Math.abs(Math.sin(info.around * Math.PI * 6)) < 0.08 ||
            Math.abs(Math.sin(info.along * Math.PI * 3)) < 0.06;
          if (vein) out.multiplyScalar(insect ? 0.65 : 0.6);
        },
      );
      const material = insect
        ? new MeshBasicMaterial({
            vertexColors: true,
            transparent: true,
            opacity: 0.55,
            side: DoubleSide,
            depthWrite: false,
          })
        : paintedFigure(new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }));
      pair.add(new Mesh(builder.build(), material));
    }
    pair.position.set(side * p.shoulderWidth * 0.12, 0, -p.height * 0.05);
    group.add(pair);
  }
  return group;
}

/** Things held: a miner's pick, a cobbler's hammer, a staff, a lantern, a sack, a club, a chain. */
function carried(look: FolkLook, p: Proportions): Group | null {
  if (!look.carry) return null;
  const builder = new MeshBuilder();
  const wood = new Color(0x6b4a2e);
  const iron = new Color(0x6d6c68);
  const h = p.height;
  const shaft = (length: number, radius: number) =>
    sweep(line(new Vector3(0, -length * 0.15, 0), new Vector3(0, -length, 0), 4), {
      sides: 8,
      capStart: true,
      capEnd: true,
      radius: () => radius,
    });
  switch (look.carry) {
    case 'pick':
      builder.add(shaft(h * 0.45, h * 0.012), wood);
      builder.add(
        sweep(
          line(
            new Vector3(-h * 0.14, -h * 0.44, 0),
            new Vector3(h * 0.14, -h * 0.44, 0),
            6,
            new Vector3(0, h * 0.04, 0),
          ),
          {
            sides: 6,
            capStart: true,
            capEnd: true,
            radius: (t) => h * 0.016 * (1 - Math.abs(t - 0.5) * 1.4),
          },
        ),
        iron,
      );
      break;
    case 'hammer':
      builder.add(shaft(h * 0.28, h * 0.01), wood);
      builder.add(
        blob(new Vector3(0, -h * 0.27, 0), new Vector3(h * 0.05, h * 0.03, h * 0.03), [8, 6]),
        iron,
      );
      break;
    case 'staff':
      builder.add(
        sweep(
          line(
            new Vector3(0, h * 0.35, 0),
            new Vector3(0, -h * 0.55, 0),
            6,
            new Vector3(h * 0.02, 0, 0),
          ),
          { sides: 7, capStart: true, capEnd: true, radius: (t) => h * 0.013 * (1.2 - t * 0.4) },
        ),
        wood,
      );
      builder.add(
        blob(new Vector3(0, h * 0.38, 0), new Vector3(h * 0.035, h * 0.045, h * 0.035), [8, 6]),
        new Color(0xc8e0ff),
      );
      break;
    case 'lantern':
      builder.add(
        sweep(line(new Vector3(0, -h * 0.05, 0), new Vector3(0, -h * 0.12, 0), 2), {
          sides: 6,
          radius: () => h * 0.004,
        }),
        iron,
      );
      builder.add(
        blob(new Vector3(0, -h * 0.17, 0), new Vector3(h * 0.04, h * 0.055, h * 0.04), [8, 6]),
        new Color(0xffd27a),
      );
      break;
    case 'sack':
      builder.add(
        blob(
          new Vector3(0, -h * 0.12, -h * 0.03),
          new Vector3(h * 0.09, h * 0.11, h * 0.08),
          [10, 8],
        ),
        new Color(0xa08a5e),
      );
      break;
    case 'club':
      builder.add(
        sweep(line(new Vector3(0, -h * 0.05, 0), new Vector3(0, -h * 0.5, h * 0.04), 6), {
          sides: 9,
          capStart: true,
          capEnd: true,
          radius: (t) => h * (0.018 + t * t * 0.04),
        }),
        wood,
      );
      break;
    case 'chain':
      for (let k = 0; k < 8; k++)
        builder.add(
          blob(
            new Vector3(0, -h * (0.05 + k * 0.045), Math.sin(k) * h * 0.01),
            new Vector3(h * 0.014, h * 0.024, h * 0.006 + (k % 2) * h * 0.008),
            [6, 6],
          ),
          iron,
        );
      break;
  }
  const mesh = new Mesh(
    builder.build(),
    paintedFigure(new MeshLambertMaterial({ vertexColors: true })),
  );
  const group = new Group();
  group.add(mesh);
  if (look.carry === 'lantern' || look.carry === 'staff') group.name = 'light';
  return group;
}

/**
 * One two-legged creature, built from its look. Moves on the shared pose library with its own
 * hunch and gait; strikes, flinches and backs off as the fight director asks.
 */
export class Folk {
  readonly root = new Group();
  readonly position = new Vector3();
  facing = 0;
  speed = 0;
  readonly height: number;
  private readonly rig: HumanoidSkeleton;
  private readonly wings: Group | null;
  private action: { kind: CreatureAction; started: number; duration: number } | null = null;
  private walkPhase = 0;
  private readonly seed: number;
  private readonly halos: Sprite[] = [];

  constructor(
    readonly look: FolkLook,
    seed = 0,
  ) {
    this.seed = seed;
    const p = proportionsOf(look);
    this.height = p.height;
    this.rig = buildHumanoidSkeleton(p);
    const builder = new SkinBuilder(this.rig);
    const sculpt: Sculpt = {
      builder,
      rig: this.rig,
      look,
      p,
      hide: hidePainter(look, p.height / 1.7),
    };
    const extras = new Group();
    torso(sculpt);
    arms(sculpt);
    legs(sculpt);
    head(sculpt, extras);
    wear(sculpt);
    if (look.hide === 'leaf') leafCoat(sculpt);
    tail(sculpt);
    const body = new SkinnedMesh(builder.build(), creatureSkin());
    body.bind(this.rig.skeleton);
    body.castShadow = true;
    body.frustumCulled = false;
    // Eyes ride the head bone; they were placed in rest space, so take the bone's rest offset off.
    extras.position.copy(this.rig.rest.head.head).negate();
    this.rig.bones.head.add(extras);
    this.wings = wings(look, p);
    if (this.wings) {
      // High on the back, between the shoulder blades.
      const chest = this.rig.rest.chest;
      this.wings.position.set(0, (chest.tail.y - chest.head.y) * 0.75, -p.height * 0.06);
      this.rig.bones.chest.add(this.wings);
    }
    const tool = carried(look, p);
    if (tool) {
      tool.position.set(0, -p.height * 0.04, 0);
      this.rig.bones.handR.add(tool);
    }
    this.root.add(this.rig.root, body);
    this.root.traverse((child) => {
      if (child instanceof Sprite && child.name === 'halo') this.halos.push(child);
    });
    this.setNight(false);
    onDetailLayer(this.root);
  }

  placeAt(x: number, y: number, z: number, facing: number): void {
    this.position.set(x, y, z);
    this.facing = facing;
  }

  act(kind: CreatureAction, now: number): void {
    this.action = {
      kind,
      started: now,
      duration: kind === 'attack' ? 0.9 : kind === 'hurt' ? 0.55 : 1.4,
    };
  }

  setNight(night: boolean): void {
    for (const halo of this.halos) halo.visible = night;
  }

  update(now: number, delta: number): void {
    this.root.position.copy(this.position);
    this.root.rotation.y = this.facing;
    const look = this.look;
    let pose = idle(now, this.seed);
    const stride = Math.min(1, this.speed / (1.2 * Math.max(0.5, this.height / 1.7)));
    this.walkPhase +=
      (delta * this.speed * (look.gait === 'scurry' ? 6 : 3.4)) / Math.max(0.4, this.height * 0.5);
    if (stride > 0.02 && look.gait !== 'float')
      pose = mixPoses(pose, walk(this.walkPhase, stride), Math.min(1, stride * 2.2));
    pose = addPoses(pose, this.bearing(now));
    if (this.action) {
      const progress = (now - this.action.started) / this.action.duration;
      if (progress >= 1) this.action = null;
      else {
        const clip =
          this.action.kind === 'attack'
            ? strike(progress)
            : this.action.kind === 'hurt'
              ? hurt(progress)
              : this.cower(progress);
        pose = mixPoses(pose, clip, Math.min(1, progress * 8, (1 - progress) * 8));
      }
    }
    this.apply(pose, now);
    if (this.wings) {
      const beat =
        Math.sin(now * (look.wings === 'insect' ? 40 : 9)) * (look.wings === 'insect' ? 0.35 : 0.6);
      this.wings.children.forEach(
        (wing, k) => (wing.rotation.y = (k === 0 ? 1 : -1) * (0.5 + beat)),
      );
    }
  }

  /** Each folk carries itself its own way: a stoop, a hop, a drift. */
  private bearing(now: number): Pose {
    const look = this.look;
    const stoop = look.hunch * 0.55;
    const pose: Pose = {
      bones: {
        spine: [stoop * 0.5, 0, 0],
        chest: [stoop * 0.6, 0, 0],
        neck: [-stoop * 0.7, 0, 0],
        head: [-stoop * 0.35, 0, 0],
      },
      shift: [0, -look.hunch * this.height * 0.04, 0],
    };
    if (look.gait === 'float')
      pose.shift[1] += this.height * 0.08 + Math.sin(now * 1.6 + this.seed) * this.height * 0.03;
    if (look.gait === 'hop')
      pose.shift[1] +=
        Math.abs(Math.sin(this.walkPhase * 0.5)) * this.height * 0.05 * Math.min(1, this.speed);
    // Broad bodies hold their arms clear of a belly; small folk hold theirs out a little, alert.
    const spread = { hulking: 0.2, stocky: 0.24, slight: 0.12, wiry: 0.05, tall: 0.03 }[look.build];
    pose.bones.upperArmL = [0, 0, -spread];
    pose.bones.upperArmR = [0, 0, spread];
    return pose;
  }

  /** Backing off: arms up before the face, weight on the back foot. */
  private cower(progress: number): Pose {
    const crouch = Math.sin(Math.min(1, progress * 2) * Math.PI * 0.5);
    return {
      bones: {
        spine: [0.25 * crouch, 0, 0],
        upperArmL: [-1.1 * crouch, 0, -0.3 * crouch],
        upperArmR: [-1.1 * crouch, 0, 0.3 * crouch],
        forearmL: [-1.2 * crouch, 0, 0],
        forearmR: [-1.2 * crouch, 0, 0],
        thighL: [-0.4 * crouch, 0, 0],
        shinL: [0.6 * crouch, 0, 0],
      },
      shift: [0, -this.height * 0.06 * crouch, -this.height * 0.05 * crouch],
    };
  }

  private apply(pose: Pose, _now: number): void {
    const bones = this.rig.bones;
    for (const name of HUMANOID_BONES) {
      if (name.startsWith('cloak')) continue;
      const angles = pose.bones[name];
      if (angles) bones[name].rotation.set(angles[0], angles[1], angles[2]);
      else bones[name].rotation.set(0, 0, 0);
    }
    const rest = this.rig.rest.hips.head;
    bones.hips.position.set(rest.x + pose.shift[0], rest.y + pose.shift[1], rest.z + pose.shift[2]);
  }
}
