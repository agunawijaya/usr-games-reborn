import { Color, Vector3 } from 'three';
import type { HumanoidSkeleton } from '../rig/skeleton';
import { blob, bump, line, ramp, surface, sweep } from '../rig/sculpt';
import {
  blendBinders,
  nearestBones,
  rigid,
  type Painter,
  type PaintInfo,
  type SkinBuilder,
} from '../rig/skin-builder';
import type { FieldNoise } from '../../world/noise';
import type { ClassDesign } from './classes';
import type { AdventurerLook } from './look';
import type { Palette } from './palette';

export interface SculptContext {
  rig: HumanoidSkeleton;
  design: ClassDesign;
  look: AdventurerLook;
  palette: Palette;
  noise: FieldNoise;
}

/** Radius of an ellipse with half-widths `rx` (sideways) and `rz` (front to back) at `angle`. */
export function ellipseRadius(rx: number, rz: number, angle: number): number {
  const s = Math.sin(angle);
  const c = Math.cos(angle);
  return (rx * rz) / Math.sqrt(rz * rz * s * s + rx * rx * c * c);
}

/**
 * Like `ellipseRadius`, but with fuller sides (a superellipse of power `n` above 2), so a wide,
 * shallow section such as the shoulders ends in rounded sides instead of points.
 */
function fullRadius(rx: number, rz: number, angle: number, n: number): number {
  const s = Math.abs(Math.sin(angle));
  const c = Math.abs(Math.cos(angle));
  return 1 / Math.pow(Math.pow(s / rx, n) + Math.pow(c / rz, n), 1 / n);
}

/** Interpolates a table of [t, ...values] rows, smoothly. */
function profile(table: number[][], t: number): number[] {
  for (let k = 0; k < table.length - 1; k++) {
    const a = table[k]!;
    const b = table[k + 1]!;
    if (t <= b[0]!) {
      const local = (t - a[0]!) / (b[0]! - a[0]!);
      const s = local * local * (3 - 2 * local);
      return a.slice(1).map((value, i) => value + (b[i + 1]! - value) * s);
    }
  }
  return table.at(-1)!.slice(1);
}

/** Top of the torso sweep and its bottom, in rest space. */
export function torsoSpan(rig: HumanoidSkeleton): { bottom: number; top: number } {
  return { bottom: rig.rest.hips.head.y - 0.08, top: rig.rest.neck.head.y + 0.03 };
}

/** The torso's half-width and half-depth at a height share `t` (0 hips, 1 neck). */
export function torsoSize(ctx: SculptContext, t: number): [number, number] {
  const p = ctx.rig.proportions;
  const g = p.girth;
  const { chest, belly } = ctx.design.physique;
  const shoulder = p.shoulderWidth / 2 + 0.02 * g;
  const [rx, rz] = profile(
    [
      [0, 0.156 * g, 0.108 * g],
      [0.12, 0.146 * g, (0.104 + belly * 0.03) * g],
      [0.32, (0.126 + belly * 0.012) * g, (0.098 + belly * 0.05) * g],
      [0.55, (0.15 + chest * 0.01) * g, (0.112 + chest * 0.022) * g],
      [0.74, (0.168 + chest * 0.012) * g, (0.122 + chest * 0.03) * g],
      [0.84, shoulder * 0.96, 0.106 * g],
      // The trapezius slopes from the shoulder caps up to the neck: no square top.
      [0.91, shoulder * 0.7, 0.09 * g],
      [0.96, 0.1 * g, 0.07 * g],
      [1, 0.062 * g, 0.058 * g],
    ],
    t,
  );
  return [rx!, rz!];
}

/**
 * The fighter's surcoat: a sleeveless panel front and back in the cloak's colour, edged in the
 * trim, over the grey quilted coat, with a simple device on the chest.
 */
function paintSurcoat(info: PaintInfo, colour: Color, ctx: SculptContext): void {
  const { palette } = ctx;
  const across = Math.abs(Math.sin(info.around * Math.PI * 2));
  if (across > 0.62) return;
  colour.copy(palette.cloak).multiplyScalar(0.78);
  if (across > 0.55) colour.copy(palette.trim).multiplyScalar(0.9);
}

function torsoPainter(ctx: SculptContext): Painter {
  const { palette: pal, design, noise } = ctx;
  const out = new Color();
  return (info, colour) => {
    const t = info.along;
    const side = Math.abs(Math.sin(info.around * Math.PI * 2));
    const y = info.position.y;
    colour.copy(pal.garment);
    switch (design.garment) {
      case 'robe': {
        const band = Math.abs(Math.sin(info.around * Math.PI)) < 0.09 ? 1 : 0;
        if (band) {
          const diamond = Math.abs(Math.sin(y * 70)) > 0.75 ? 0.75 : 1;
          colour.copy(pal.trim).multiplyScalar(diamond);
        }
        if (t > 0.86) colour.lerp(pal.trim, 0.85);
        break;
      }
      case 'tunic': {
        if (ctx.design.id === 'dwarf' && t > 0.18 && t < 0.86) {
          // A shirt of mail: rows of rings catch the light, then fall into shadow.
          const rings =
            Math.sin(y * 260) * Math.sin(info.around * 240 + (Math.floor(y * 83) % 2) * 1.5);
          colour.copy(pal.metal).multiplyScalar(0.72 + rings * 0.18);
        } else {
          const quilt = Math.pow(Math.abs(Math.sin(y * 62 + info.around * 6)), 18);
          colour.multiplyScalar(1 - quilt * 0.35);
        }
        if (ctx.design.id === 'fighter') paintSurcoat(info, colour, ctx);
        if (t > 0.94) colour.copy(pal.leather);
        break;
      }
      case 'jerkin': {
        const seam = Math.abs(Math.sin((y * 9 + info.around * 5) * Math.PI));
        if (seam > 0.985) colour.multiplyScalar(0.6);
        if (ctx.design.id === 'wildcard') {
          const patch = noise.at(Math.floor(info.around * 6) * 3.1, Math.floor(y * 8) * 2.3);
          colour.lerp(patch > 0.5 ? pal.leather : pal.garmentShade, Math.abs(patch - 0.5) * 1.2);
        }
        if (t > 0.88) colour.copy(pal.garmentShade);
        break;
      }
      case 'vest': {
        const open = Math.abs(Math.sin(info.around * Math.PI)) < 0.32;
        if (open || t > 0.9) {
          colour.copy(pal.shirt);
        } else if (Math.abs(Math.sin(info.around * Math.PI)) < 0.36) {
          const button = Math.abs(Math.sin(y * 48)) > 0.93;
          colour.copy(button ? pal.metal : pal.garmentShade);
        }
        break;
      }
    }
    // Shade the sides and the small of the back, and catch the sky across the shoulders.
    out.copy(colour).multiplyScalar(0.78);
    colour.lerp(out, side * 0.6);
    colour.multiplyScalar(0.92 + Math.max(0, info.normal.y) * 0.18);
  };
}

function sculptTorso(builder: SkinBuilder, ctx: SculptContext): void {
  const { bottom, top } = torsoSpan(ctx.rig);
  const path = line(new Vector3(0, bottom, -0.005), new Vector3(0, top, -0.012), 40);
  const g = ctx.rig.proportions.girth;
  const { chest, belly } = ctx.design.physique;
  const robeCollar = ctx.design.garment === 'robe';
  const geometry = sweep(path, {
    sides: 56,
    radius: (t, angle) => {
      const [rx, rz] = torsoSize(ctx, t);
      // Rounded sides where the torso is widest, across the shoulders.
      let r = fullRadius(rx, rz, angle, 2 + bump(t, 0.66, 1.02) * 1.2);
      const front = Math.max(0, Math.cos(angle));
      const back = Math.max(0, -Math.cos(angle));
      const side = Math.abs(Math.sin(angle));
      // Two pectoral masses with a shallow groove between, the shoulder blades behind, a belly
      // low in front for those who carry one, and a waist that narrows at the sides.
      const pecs = Math.pow(Math.abs(Math.sin(angle * 2)), 0.6) * front;
      r += bump(t, 0.56, 0.86) * pecs * (0.014 + chest * 0.008) * g;
      r += bump(t, 0.6, 0.9) * back * Math.abs(Math.sin(angle * 2)) * 0.014 * g;
      r += bump(t, 0.08, 0.5) * Math.pow(front, 2) * belly * 0.03 * g;
      r -= bump(t, 0.2, 0.5) * side * 0.008 * g;
      // A robe's collar stands and rolls softly outwards.
      if (robeCollar) r += Math.pow(ramp(t, 0.88, 1), 2) * 0.035 * g;
      return r;
    },
    capEnd: !robeCollar,
  });
  builder.add(geometry, {
    bind: nearestBones(ctx.rig, ['hips', 'spine', 'chest', 'neck'], 4),
    paint: torsoPainter(ctx),
    weave: 1,
  });
  if (ctx.design.id === 'fighter') sculptDevice(builder, ctx);
}

/** The fighter's device, stitched on the surcoat's breast: a ring round a small boss. */
function sculptDevice(builder: SkinBuilder, ctx: SculptContext): void {
  const { rig, palette } = ctx;
  const { bottom, top } = torsoSpan(rig);
  const y = rig.rest.chest.head.y + 0.06;
  const t = (y - bottom) / (top - bottom);
  const [, rz] = torsoSize(ctx, t);
  const z = rz + (0.014 + ctx.design.physique.chest * 0.008) * rig.proportions.girth + 0.004;
  const ring = Array.from({ length: 33 }, (_, k) => {
    const a = (k / 32) * Math.PI * 2;
    return new Vector3(
      Math.cos(a) * 0.052,
      y + Math.sin(a) * 0.052,
      z - Math.abs(Math.cos(a)) * 0.012,
    );
  });
  builder.add(sweep(ring, { sides: 6, radius: () => 0.009 }), {
    bind: rigid('chest'),
    paint: palette.trim,
  });
  builder.add(blob(new Vector3(0, y, z), new Vector3(0.018, 0.018, 0.01), [8, 6]), {
    bind: rigid('chest'),
    paint: palette.trim,
  });
}

/** Half the opening of a tunic's front slit at the hem, in radians round the body. */
const SKIRT_SLIT_HALF_ANGLE = 0.42;

/** The garment below the belt: tunic tails, a robe to the floor, a jerkin's short skirt. */
function sculptSkirt(builder: SkinBuilder, ctx: SculptContext): void {
  const { design, rig, palette, noise } = ctx;
  const g = rig.proportions.girth;
  const waistY = rig.rest.hips.head.y + 0.02;
  const hemY = design.skirtHem;
  if (hemY >= waistY - 0.05) return;
  const length = waistY - hemY;
  const flare = design.garment === 'robe' ? 0.2 : design.garment === 'vest' ? 0.05 : 0.09;
  const [rx0, rz0] = torsoSize(ctx, 0.08);
  const isRobe = design.garment === 'robe';
  // Tunics and skirts are slit at the front from a third of the way down, as riding tunics are,
  // so each side follows its own thigh and the cloth parts over a raised knee. Robes stay closed.
  const slit = (v: number) => (isRobe ? 0 : Math.max(0, (v - 0.34) / 0.66) * SKIRT_SLIT_HALF_ANGLE);
  const geometry = surface(40, 16, (u, v, out) => {
    const open = slit(v);
    const angle = open + u * (Math.PI * 2 - open * 2);
    const y = waistY - v * length;
    const widen = 1 + v * 0.18;
    const rx = (rx0 + 0.012) * widen + flare * v * v * g;
    const rz = (rz0 + 0.014) * widen + flare * 0.8 * v * v * g;
    const folds =
      1 +
      (Math.sin(angle * 9 + noise.at(u * 6, 3) * 2) * 0.06 + Math.sin(angle * 4 + 1) * 0.03) * v;
    const r = ellipseRadius(rx, rz, angle) * folds;
    out.set(Math.sin(angle) * r, y, Math.cos(angle) * r - 0.005);
  });
  const legSide = (p: Vector3) => ramp(waistY - p.y, 0.05, 0.45);
  const legs = nearestBones(rig, ['thighL', 'thighR'], 2);
  builder.add(geometry, {
    bind: blendBinders(rigid('hips'), legs, (p) => legSide(p) * (isRobe ? 0.45 : 0.75)),
    paint: (info, colour) => {
      colour.copy(design.garment === 'vest' ? palette.shirt : palette.garment);
      if (design.id === 'fighter') paintSurcoat(info, colour, ctx);
      if (isRobe && Math.abs(Math.sin(info.around * Math.PI)) < 0.06) colour.copy(palette.trim);
      const fold = Math.sin(info.around * Math.PI * 2 * 9 + noise.at(info.around * 6, 3) * 2);
      colour.multiplyScalar(0.84 + fold * 0.16 * info.along);
      // A hem band in the trim, a darker edge below it.
      if (!isRobe && info.along > 0.84 && info.along < 0.93) colour.lerp(palette.leather, 0.85);
      if (info.along > 0.93) colour.multiplyScalar(isRobe ? 0.7 : 0.75);
      if (isRobe && info.along > 0.86 && info.along < 0.92) colour.lerp(palette.trim, 0.8);
    },
    weave: 1,
  });
}

/**
 * The arm's radius at `t` (0 shoulder, 0.5 elbow, 1 wrist) and an angle from the front: the
 * deltoid's cap, biceps in front and triceps behind, a narrow elbow, the forearm's swell below
 * it tapering to a slim wrist.
 */
function armRadius(ctx: SculptContext, t: number, angle: number): number {
  const g = ctx.rig.proportions.girth;
  const front = Math.max(0, Math.cos(angle));
  const back = Math.max(0, -Math.cos(angle));
  const outside = Math.max(0, Math.sin(angle - Math.PI)) + Math.max(0, Math.sin(angle));
  if (t < 0.5) {
    const u = t * 2;
    return (
      (0.06 - u * 0.016) * g +
      bump(u, -0.2, 0.4) * outside * 0.022 * g +
      bump(u, 0.25, 0.8) * front * 0.014 * g +
      bump(u, 0.15, 0.75) * back * 0.012 * g -
      bump(u, 0.82, 1.18) * 0.006 * g
    );
  }
  const u = (t - 0.5) * 2;
  return (
    (0.046 - u * 0.014) * g +
    bump(u, 0.02, 0.55) * 0.012 * g +
    bump(u, -0.1, 0.12) * back * 0.006 * g
  );
}

/** A sleeve and arm from shoulder to wrist; bell sleeves flare, rolled ones bare the forearm. */
function sculptArm(builder: SkinBuilder, ctx: SculptContext, side: 'L' | 'R'): void {
  const { rig, design, palette } = ctx;
  const shoulder = rig.rest[`upperArm${side}`].head;
  const elbow = rig.rest[`forearm${side}`].head;
  const wrist = rig.rest[`hand${side}`].head;
  const path = [
    ...line(shoulder.clone().add(new Vector3(0, 0.035, 0)), elbow, 9),
    ...line(elbow, wrist, 9).slice(1),
  ];
  const bell = design.sleeves === 'bell';
  const rolled = design.sleeves === 'rolled';
  const geometry = sweep(path, {
    sides: 18,
    radius: (t, angle) => {
      let r = armRadius(ctx, t, angle);
      const sleeved = !rolled || t < 0.5;
      if (sleeved) {
        // Cloth stands a little proud of the arm and bunches in the crook of the elbow.
        r += 0.007 + bump(t, 0.4, 0.6) * Math.sin(t * 160 + angle * 2) * 0.004;
      }
      if (bell && t > 0.5) r += Math.pow((t - 0.5) * 2, 1.6) * 0.085;
      if (rolled && Math.abs(t - 0.5) < 0.04) r += 0.014;
      return r;
    },
    capStart: true,
    capEnd: true,
  });
  // A rounded cap over the joint, so arm and torso meet in a shoulder, not a corner.
  const g = rig.proportions.girth;
  const out = Math.sign(shoulder.x);
  builder.add(
    blob(
      shoulder.clone().add(new Vector3(-out * 0.012, 0.006, -0.004)),
      new Vector3(0.056, 0.05, 0.055).multiplyScalar(g),
      [20, 14],
    ),
    {
      bind: nearestBones(rig, ['chest', `shoulder${side}`, `upperArm${side}`], 5),
      paint: (info, colour) => {
        colour.copy(design.garment === 'vest' ? palette.shirt : palette.garment);
        colour.multiplyScalar(0.84 + Math.max(0, info.normal.y) * 0.18);
      },
      weave: 1,
    },
  );
  builder.add(geometry, {
    bind: nearestBones(rig, ['chest', `shoulder${side}`, `upperArm${side}`, `forearm${side}`], 5),
    paint: (info, colour) => {
      const t = info.along;
      if (rolled && t > 0.54) colour.copy(palette.skin);
      else if (rolled && t > 0.46) colour.copy(palette.garment).multiplyScalar(0.85);
      else colour.copy(design.garment === 'vest' ? palette.shirt : palette.garment);
      if (!rolled && !bell && t > 0.84) colour.copy(palette.leather);
      if (bell && t > 0.9) colour.copy(palette.trim);
      // The crook of the elbow and the underside sit in shadow.
      colour.multiplyScalar(0.82 + Math.max(0, info.normal.y) * 0.2 - bump(t, 0.42, 0.58) * 0.08);
    },
    weave: (info) => (rolled ? (info.along < 0.5 ? 1 : 0) : info.along < 0.84 || bell ? 1 : 0),
  });
}

/**
 * A hand at rest, loosely curled: a palm, four fingers of two joints each and a thumb, so a
 * grip on a hilt or a staff looks like a grip. Gloved for the fighter and the dwarf.
 */
function sculptHand(builder: SkinBuilder, ctx: SculptContext, side: 'L' | 'R'): void {
  const { rig, palette, design } = ctx;
  const s = (rig.proportions.height / 1.8) * (design.id === 'dwarf' ? 1.3 : 1) * 1.12;
  const wrist = rig.rest[`hand${side}`].head;
  const gloved = design.id === 'fighter' || design.id === 'dwarf';
  const skin = gloved ? palette.leather : palette.skin;
  const knuckle = gloved ? palette.leatherDark : palette.skinShade;
  const inward = side === 'L' ? -1 : 1;
  const bind = rigid(`hand${side}`);
  const at = (x: number, y: number, z: number) =>
    wrist.clone().add(new Vector3(x * s, y * s, z * s));
  builder.add(
    blob(at(0, -0.05, 0.004), new Vector3(0.026 * s, 0.048 * s, 0.042 * s), [14, 10], (d, out) => {
      // Flatter on the palm side, a ridge of knuckles at the far end.
      if (d.x * inward > 0) out.x *= 0.8;
      if (d.y < -0.6) out.z *= 1.06;
    }),
    {
      bind,
      paint: (info, out) => out.copy(skin).multiplyScalar(0.9 + Math.max(0, info.normal.y) * 0.1),
    },
  );
  // Index to little finger, front to back; each curls towards the palm in two joints.
  // Slim enough to read as fingers, not a mitten, at the new-hero screen's distance.
  const fingers: [number, number, number][] = [
    [0.028, 1.12, 0.0108],
    [0.0095, 1.2, 0.0112],
    [-0.009, 1.12, 0.0106],
    [-0.026, 0.94, 0.0096],
  ];
  for (const [z, length, radius] of fingers) {
    const base = at(0.002 * inward, -0.094, z);
    const first = base.clone().add(new Vector3(inward * 0.008 * s, -0.03 * s * length, 0));
    const second = first
      .clone()
      .add(new Vector3(inward * 0.024 * s * length, -0.016 * s * length, 0));
    const tip = second.clone().add(new Vector3(inward * 0.019 * s * length, 0.008 * s, 0));
    builder.add(
      sweep([base, first, second, tip], {
        sides: 7,
        radius: (t) => radius * s * (1 - t * 0.25) * (1 + bump(t, 0.25, 0.42) * 0.12),
        capEnd: true,
      }),
      {
        bind,
        paint: (info, out) =>
          out
            .copy(info.along < 0.18 ? knuckle : skin)
            .multiplyScalar(0.92 + Math.max(0, info.normal.y) * 0.1),
      },
    );
  }
  const thumbBase = at(inward * 0.012, -0.035, 0.03);
  builder.add(
    sweep(
      [
        thumbBase,
        thumbBase.clone().add(new Vector3(inward * 0.012 * s, -0.026 * s, 0.018 * s)),
        thumbBase.clone().add(new Vector3(inward * 0.028 * s, -0.048 * s, 0.016 * s)),
        thumbBase.clone().add(new Vector3(inward * 0.036 * s, -0.064 * s, 0.006 * s)),
      ],
      { sides: 7, radius: (t) => (0.0112 - t * 0.0025) * s, capEnd: true },
    ),
    { bind, paint: skin },
  );
  if (gloved) {
    builder.add(
      sweep(
        line(
          wrist.clone().add(new Vector3(0, 0.05 * s, 0)),
          wrist.clone().add(new Vector3(0, -0.012 * s, 0)),
          2,
        ),
        {
          sides: 14,
          radius: (t) => (0.04 + t * 0.004) * s,
        },
      ),
      { bind: nearestBones(rig, [`forearm${side}`, `hand${side}`], 4), paint: palette.leatherDark },
    );
  }
}

/**
 * The leg's radius at `t` (0 hip, 0.5 knee, 1 ankle) and an angle round it from the front:
 * a full thigh, a kneecap on a narrow knee, the calf swelling behind, a slim ankle.
 */
function legRadius(ctx: SculptContext, t: number, angle: number): number {
  const g = ctx.rig.proportions.girth;
  const front = Math.max(0, Math.cos(angle));
  const back = Math.max(0, -Math.cos(angle));
  const inner = Math.abs(Math.sin(angle));
  if (t < 0.5) {
    const u = t * 2;
    return (
      (0.1 - u * 0.038) * g +
      bump(u, 0, 0.7) * front * 0.012 * g +
      bump(u, 0, 0.5) * inner * 0.006 * g +
      bump(u, 0.82, 1.2) * front * 0.012 * g
    );
  }
  const u = (t - 0.5) * 2;
  return (
    (0.066 - u * 0.02) * g +
    bump(u, -0.2, 0.12) * front * 0.012 * g +
    bump(u, 0.05, 0.62) * back * 0.026 * g
  );
}

/** Trousers from hip to ankle, then the class's footwear. */
function sculptLeg(builder: SkinBuilder, ctx: SculptContext, side: 'L' | 'R'): void {
  const { rig, design, palette } = ctx;
  const hip = rig.rest[`thigh${side}`].head;
  const knee = rig.rest[`shin${side}`].head;
  const ankle = rig.rest[`foot${side}`].head;
  const robe = design.garment === 'robe';
  const path = [
    ...line(hip.clone().add(new Vector3(0, 0.06, 0)), knee, 7),
    ...line(knee, ankle, 7).slice(1),
  ];
  const geometry = sweep(path, {
    sides: 14,
    radius: (t, angle) =>
      (legRadius(ctx, t, angle) +
        0.006 +
        bump(t, 0.42, 0.6) * Math.max(0, -Math.cos(angle)) * Math.sin(t * 140) * 0.004) *
      (robe ? 0.9 : 1),
  });
  builder.add(geometry, {
    bind: nearestBones(rig, ['hips', `thigh${side}`, `shin${side}`], 5),
    paint: (info, colour) => {
      colour.copy(
        design.id === 'halfling'
          ? palette.garmentShade
          : palette.leatherDark.clone().lerp(palette.garment, 0.45),
      );
      if (design.id === 'fighter') colour.copy(palette.garmentShade);
      if (design.id === 'elf') colour.copy(palette.garment).multiplyScalar(0.7);
      colour.multiplyScalar(0.88 + Math.max(0, info.normal.z) * 0.12);
    },
  });
  sculptFoot(builder, ctx, side);
}

function sculptFoot(builder: SkinBuilder, ctx: SculptContext, side: 'L' | 'R'): void {
  const { rig, design, palette, noise } = ctx;
  const scale = rig.proportions.height / 1.8;
  const ankle = rig.rest[`foot${side}`].head;
  const knee = rig.rest[`shin${side}`].head;
  const toe = rig.rest[`foot${side}`].tail;
  const footLength = toe.z - ankle.z + 0.06 * scale;
  const bare = design.feet === 'bare';
  const heavy = design.feet === 'heavy-boots';
  const width = (heavy ? 0.062 : bare ? 0.06 : 0.05) * scale * (design.id === 'dwarf' ? 1.25 : 1);
  const material = bare ? palette.skin : palette.leather;
  const foot = blob(
    new Vector3(ankle.x, 0.045 * scale, ankle.z + footLength * 0.36),
    new Vector3(width, 0.048 * scale * (heavy ? 1.2 : 1), footLength * 0.56),
    [16, 10],
    (direction, out) => {
      // Flat sole; a higher instep at the back.
      if (direction.y < 0) out.y *= 0.35;
      if (direction.z < 0) out.y *= 1.25;
    },
  );
  builder.add(foot, {
    bind: blendBinders(rigid(`foot${side}`), rigid(`shin${side}`), (p) =>
      ramp(p.y, 0.05 * scale, 0.11 * scale),
    ),
    paint: (info, colour) => {
      colour.copy(material);
      if (!bare && info.position.y < 0.018 * scale)
        colour.copy(palette.leatherDark).multiplyScalar(0.7);
      if (bare) {
        // Halfling feet: weathered soles, tufts of hair on top.
        const tuft =
          info.normal.y > 0.55 && noise.at(info.position.x * 90, info.position.z * 90) > 0.55;
        if (tuft) colour.copy(palette.hair);
      }
      colour.multiplyScalar(0.9 + info.normal.y * 0.1);
    },
  });
  if (bare) {
    for (let k = 0; k < 4; k++) {
      const spread = (k - 1.5) * width * 0.48;
      const toeBlob = blob(
        new Vector3(ankle.x + spread, 0.022 * scale, ankle.z + footLength * 0.86),
        new Vector3(width * 0.24, 0.02 * scale, 0.026 * scale),
        [8, 6],
      );
      builder.add(toeBlob, { bind: rigid(`foot${side}`), paint: palette.skin });
    }
    return;
  }
  // The boot shaft, with a turned-down cuff for ordinary boots.
  const reach = heavy ? 0.5 : design.feet === 'soft-boots' ? 0.72 : 0.62;
  const shaftTop = ankle.clone().lerp(knee, reach);
  const legAt = (ts: number) => 1 - ts * reach * 0.5;
  const thickness = (heavy ? 0.02 : 0.011) * scale;
  const shaft = sweep(line(ankle.clone().add(new Vector3(0, -0.02, 0)), shaftTop, 6), {
    sides: 14,
    radius: (ts, angle) => legRadius(ctx, legAt(ts), angle) + thickness + (1 - ts) * 0.006 * scale,
  });
  builder.add(shaft, {
    bind: nearestBones(rig, [`shin${side}`, `foot${side}`], 6),
    paint: (info, colour) => {
      colour.copy(palette.leather).multiplyScalar(0.85 + info.along * 0.2);
      if (info.along > 0.86) colour.copy(palette.leatherDark);
    },
  });
  if (design.feet === 'boots' || heavy) {
    const cuff = sweep(
      line(
        shaftTop.clone().add(new Vector3(0, -0.05 * scale, 0)),
        shaftTop.clone().add(new Vector3(0, 0.012, 0)),
        2,
      ),
      {
        sides: 14,
        radius: (t, angle) =>
          legRadius(ctx, legAt(1), angle) + thickness + (0.012 + t * 0.006) * scale,
      },
    );
    builder.add(cuff, {
      bind: rigid(`shin${side}`),
      paint: palette.leatherDark.clone().lerp(palette.leather, 0.4),
    });
  }
}

/** A belt round the waist, with a pouch on the right hip. */
function sculptBelt(builder: SkinBuilder, ctx: SculptContext): void {
  const { rig, palette } = ctx;
  const y = rig.rest.hips.head.y + 0.035;
  const [rx, rz] = torsoSize(ctx, 0.12);
  const points: Vector3[] = [];
  for (let k = 0; k <= 36; k++) {
    const angle = (k / 36) * Math.PI * 2;
    const r = ellipseRadius(rx + 0.018, rz + 0.02, angle);
    points.push(new Vector3(Math.sin(angle) * r, y - Math.cos(angle) * 0.012, Math.cos(angle) * r));
  }
  const belt = sweep(points, {
    sides: 6,
    radius: (_t, angle) =>
      (Math.abs(Math.cos(angle)) > 0.7 ? 0.016 : 0.028) * rig.proportions.girth,
    front: new Vector3(0, 1, 0),
  });
  builder.add(belt, { bind: rigid('hips'), paint: palette.leatherDark });
  const pouch = blob(
    new Vector3(-rx * 0.82, y - 0.07, rz * 0.55),
    new Vector3(0.045, 0.055, 0.03).multiplyScalar(rig.proportions.girth),
    [10, 8],
    (direction, out) => {
      if (direction.y > 0.4) out.y *= 0.8;
    },
  );
  builder.add(pouch, {
    bind: rigid('hips'),
    paint: (info, colour) =>
      colour.copy(palette.leather).multiplyScalar(info.normal.y > 0.5 ? 0.7 : 0.95),
  });
}

/**
 * The neck: a soft column, a little deeper behind than in front, with the two long muscles from
 * behind the ears to the collarbone just showing. It lies in the jaw's shadow at the top.
 */
function sculptNeck(builder: SkinBuilder, ctx: SculptContext): void {
  const { rig, palette } = ctx;
  const g = rig.proportions.girth;
  const neck = sweep(
    line(
      rig.rest.neck.head.clone().add(new Vector3(0, -0.04, 0)),
      rig.rest.head.head.clone().add(new Vector3(0, 0.05, 0.005)),
      10,
    ),
    {
      sides: 28,
      radius: (t, angle) => {
        const front = Math.max(0, Math.cos(angle));
        const back = Math.max(0, -Math.cos(angle));
        const muscles = Math.pow(Math.abs(Math.sin(angle * 2)), 3) * front * 0.004;
        const flare = Math.pow(1 - t, 3) * 0.012;
        return (0.062 - t * 0.008 + back * 0.006 + muscles + flare) * Math.sqrt(g);
      },
    },
  );
  const cool = palette.skin.clone().multiply(new Color(0.86, 0.9, 0.97));
  builder.add(neck, {
    bind: nearestBones(rig, ['chest', 'neck', 'head'], 4),
    paint: (info: PaintInfo, colour) => {
      const front = Math.max(0, Math.cos(info.around * Math.PI * 2));
      colour.copy(palette.skin).lerp(cool, 0.25);
      colour.lerp(palette.skinShade, 0.15 + ramp(info.along, 0.45, 0.95) * 0.4 * front);
      colour.lerp(palette.skinShade, (1 - info.along) * 0.15);
    },
  });
}

/** Everything under the cloak and below the head. */
export function sculptBody(builder: SkinBuilder, ctx: SculptContext): void {
  sculptTorso(builder, ctx);
  sculptSkirt(builder, ctx);
  sculptNeck(builder, ctx);
  sculptBelt(builder, ctx);
  for (const side of ['L', 'R'] as const) {
    sculptArm(builder, ctx, side);
    sculptHand(builder, ctx, side);
    sculptLeg(builder, ctx, side);
  }
}
