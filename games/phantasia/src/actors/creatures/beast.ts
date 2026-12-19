import { Color, Group, Mesh, MeshLambertMaterial, DoubleSide, Vector3 } from 'three';
import { FieldNoise } from '../../world/noise';
import { paintedFigure } from '../painted';
import { MeshBuilder } from '../rig/mesh-builder';
import { blob, bump, line, ramp, surface, sweep } from '../rig/sculpt';
import { nearestBones, rigid, SkinBuilder, type Painter } from '../rig/skin-builder';
import { Creature, CreatureRig, socketEye, type BonePlan, type CreatureAction } from './kit';

/**
 * Every four-legged creature: hounds and great cats, horses and bulls, a bear with an owl's face,
 * a crocodile on splayed legs, a stone gargoyle, a turtle carrying an island, and the three-headed.
 * One skeleton plan and one sculptor, shaped by the choices in a `BeastLook`.
 */

export type BeastHead = 'canine' | 'feline' | 'equine' | 'bovine' | 'owl' | 'reptile' | 'gargoyle';

export interface BeastLook {
  /** Height at the shoulder, in metres. */
  shoulder: number;
  /** Length of the body against the shoulder height: a hound 1.1, a horse 1.3, a crocodile 2.4. */
  length: number;
  build: 'lithe' | 'sturdy' | 'heavy' | 'low';
  /** Neck length against the shoulder height. */
  neck: number;
  head: BeastHead;
  ears: 'pointed' | 'round' | 'floppy' | 'tufted' | 'none';
  horns?: 'single' | 'bull' | 'curled';
  tail: 'long' | 'bushy' | 'short' | 'tufted' | 'lizard' | 'serpent' | 'none';
  hide: 'fur' | 'shaggy' | 'sleek' | 'scales' | 'stone' | 'striped' | 'feathered';
  colour: number;
  colourDark: number;
  belly?: number;
  /** Stripes, spots or a feathered face: the second colour of the hide. */
  marking?: number;
  mane?: number;
  feet: 'paws' | 'hooves' | 'claws';
  eyes: { colour: number; glow: number };
  heads?: 1 | 3;
  wings?: 'stone' | 'bat';
  /** A turtle's shell, grown over with moss and small trees. */
  shell?: boolean;
  /** A ridge of spikes or plates along the back. */
  ridge?: boolean;
  gait: 'trot' | 'prowl' | 'gallop' | 'waddle';
}

const v = (x: number, y: number, z: number) => new Vector3(x, y, z);
const hex = (value: number) => new Color(value);
const grain = new FieldNoise('beast-hide');

interface Frame {
  s: number;
  /** Body length, rump to the front of the chest. */
  body: number;
  rump: number;
  chestFront: number;
  /** Half the distance between the left and right legs. */
  legWidth: number;
  frontZ: number;
  backZ: number;
  /** The base of the skull, where the neck ends. */
  neckTip: Vector3;
  heads: number;
  low: boolean;
  hooved: boolean;
}

function frameOf(look: BeastLook): Frame {
  const s = look.shoulder;
  const body = s * look.length;
  const low = look.build === 'low';
  const widthShare = low ? 0.3 : look.build === 'heavy' ? 0.17 : look.build === 'sturdy' ? 0.14 : 0.11;
  const neckRise = low ? 0.05 : look.head === 'equine' ? 0.34 : look.neck * 0.7;
  return {
    s,
    body,
    rump: -body * 0.5,
    chestFront: body * 0.5,
    legWidth: s * widthShare,
    frontZ: body * 0.32,
    backZ: -body * 0.34,
    neckTip: v(0, s * (low ? 0.6 : 0.92 + neckRise), body * 0.5 + s * (low ? 0.12 : (look.head === 'equine' ? 0.5 : look.neck * 0.45) + 0.06)),
    heads: look.heads ?? 1,
    low,
    hooved: look.feet === 'hooves',
  };
}

/**
 * The skeleton: pelvis and chest along the back, a neck and head (or three), a two-part tail,
 * front legs of three parts and hind legs of four, the knee forward and the hock behind, as a
 * hound's or a horse's are.
 */
function plan(look: BeastLook): BonePlan[] {
  const f = frameOf(look);
  const { s } = f;
  const backY = s * (f.low ? 0.55 : 0.9);
  const bones: BonePlan[] = [
    { name: 'pelvis', parent: null, head: v(0, backY, f.rump * 0.75), tail: v(0, backY, 0) },
    { name: 'chest', parent: 'pelvis', head: v(0, backY, 0), tail: v(0, backY * 1.04, f.chestFront * 0.8) },
  ];
  for (let k = 0; k < f.heads; k++) {
    const spread = f.heads === 1 ? 0 : (k - 1) * s * 0.3;
    const tip = f.neckTip.clone().add(v(spread, 0, -Math.abs(spread) * 0.35));
    bones.push(
      { name: `neck${k}`, parent: 'chest', head: v(spread * 0.3, backY * 0.98, f.chestFront * 0.82), tail: tip },
      { name: `head${k}`, parent: `neck${k}`, head: tip, tail: tip.clone().add(v(0, -s * 0.08, s * 0.35)) },
    );
  }
  bones.push(
    { name: 'tail', parent: 'pelvis', head: v(0, backY * 1.02, f.rump), tail: v(0, backY * 0.8, f.rump - s * 0.3) },
    { name: 'tailTip', parent: 'tail', head: v(0, backY * 0.8, f.rump - s * 0.3), tail: v(0, backY * 0.5, f.rump - s * 0.55) },
  );
  const splay = f.low ? 2.2 : 1;
  for (const [side, suffix] of [[1, 'L'], [-1, 'R']] as const) {
    const x = side * f.legWidth;
    // Front: shoulder high inside the body, elbow below the chest, wrist, then the toes.
    const shoulder = v(x * 0.8, s * (f.low ? 0.5 : 0.78), f.frontZ);
    const elbow = v(x * splay, s * (f.low ? 0.32 : 0.5), f.frontZ - s * 0.04);
    const wrist = v(x * splay, s * (f.hooved ? 0.2 : 0.12), f.frontZ - s * 0.02);
    const toe = v(x * splay, 0, f.frontZ + s * (f.hooved ? 0.02 : 0.08));
    bones.push(
      { name: `upperF${suffix}`, parent: 'chest', head: shoulder, tail: elbow },
      { name: `lowerF${suffix}`, parent: `upperF${suffix}`, head: elbow, tail: wrist },
      { name: `footF${suffix}`, parent: `lowerF${suffix}`, head: wrist, tail: toe },
    );
    // Hind: hip, the knee thrown forward, the hock behind and high, then the toes.
    const hip = v(x * 0.85, s * (f.low ? 0.5 : 0.8), f.backZ);
    const knee = v(x * splay, s * (f.low ? 0.32 : 0.52), f.backZ + s * (f.low ? 0 : 0.12));
    const hock = v(x * splay, s * (f.low ? 0.15 : 0.28), f.backZ - s * (f.low ? 0 : 0.1));
    const toeB = v(x * splay, 0, f.backZ - s * (f.hooved ? 0.04 : -0.04));
    bones.push(
      { name: `upperB${suffix}`, parent: 'pelvis', head: hip, tail: knee },
      { name: `lowerB${suffix}`, parent: `upperB${suffix}`, head: knee, tail: hock },
      { name: `footB${suffix}`, parent: `lowerB${suffix}`, head: hock, tail: toeB },
    );
  }
  return bones;
}

/** The hide by kind: fur with strands, a shaggy coat, sleek, scales, stone, stripes, feathers. */
function hidePainter(look: BeastLook): Painter {
  const base = hex(look.colour);
  const dark = hex(look.colourDark);
  const belly = hex(look.belly ?? look.colour).lerp(base, look.belly ? 0 : 1);
  const mark = hex(look.marking ?? look.colourDark);
  const s = 1 / look.shoulder;
  return (info, out) => {
    const p = info.position;
    const down = Math.max(0, -info.normal.y);
    out.copy(base).lerp(belly, Math.pow(down, 1.5) * (look.belly ? 0.9 : 0));
    switch (look.hide) {
      case 'fur':
      case 'shaggy': {
        const strand = Math.pow(
          Math.abs(Math.sin(p.y * 70 * s + p.z * 30 * s + grain.at(p.x * 9 * s, p.z * 9 * s) * 6)),
          4,
        );
        out.lerp(
          dark,
          strand * (look.hide === 'shaggy' ? 0.5 : 0.25) +
            grain.fbm(p.x * 3 * s, p.z * 3 * s, 2) * 0.2,
        );
        break;
      }
      case 'striped': {
        // Upright bands that fork and narrow, broken by the hide's own noise, as a tiger's are.
        const stripe = Math.sin(p.z * 26 * s + grain.at(p.y * 6 * s, p.z * 3 * s) * 4 + p.y * 2 * s);
        if (stripe > 0.62 && down < 0.6) out.lerp(mark, 0.85);
        break;
      }
      case 'scales': {
        const cellX = Math.sin(p.z * 60 * s + Math.floor(p.y * 30 * s) * 1.6);
        const cellY = Math.sin(p.y * 60 * s);
        out.lerp(
          dark,
          Math.max(0, -cellX * cellY) * 0.5 +
            (look.marking ? grain.at(p.x * 4 * s, p.z * 4 * s) * 0.3 : 0),
        );
        break;
      }
      case 'stone': {
        const facet = grain.at(p.x * 5 * s + 3, p.y * 5 * s + p.z * 5 * s);
        out.lerp(dark, facet * 0.5);
        if (grain.at(p.x * 2 * s, p.z * 2 * s + p.y) > 0.72 && info.normal.y > 0.3)
          out.lerp(new Color(0x6f8a3a), 0.6);
        break;
      }
      case 'feathered': {
        const barb = Math.pow(Math.abs(Math.sin(p.y * 50 * s + Math.sin(p.x * 30 * s) * 2)), 6);
        out.lerp(mark, barb * 0.5);
        break;
      }
      default:
        out.lerp(dark, grain.fbm(p.x * 4 * s, p.y * 4 * s, 2) * 0.25);
    }
    out.multiplyScalar(0.82 + Math.max(0, info.normal.y) * 0.22);
  };
}

/**
 * The body seen from the side and from above, rump (t = 0) to the front of the chest (t = 1):
 * the back line, the under line and the half width, as shares of the shoulder height. A hound's
 * chest is deep and its belly tucked; a bear is a barrel; a crocodile lies flat.
 */
const PROFILES: Record<BeastLook['build'], number[][]> = {
  lithe: [[0, 0.88, 0.66, 0.1], [0.14, 0.95, 0.6, 0.13], [0.42, 0.91, 0.64, 0.11], [0.72, 0.98, 0.44, 0.15], [0.92, 1.0, 0.46, 0.14], [1, 0.94, 0.58, 0.09]],
  sturdy: [[0, 0.88, 0.6, 0.13], [0.15, 0.96, 0.52, 0.17], [0.45, 0.94, 0.52, 0.16], [0.72, 1.0, 0.4, 0.19], [0.92, 1.0, 0.42, 0.17], [1, 0.94, 0.56, 0.11]],
  heavy: [[0, 0.9, 0.52, 0.17], [0.15, 1.02, 0.42, 0.23], [0.45, 1.04, 0.38, 0.25], [0.72, 1.08, 0.36, 0.25], [0.92, 1.05, 0.4, 0.22], [1, 0.96, 0.52, 0.14]],
  low: [[0, 0.62, 0.42, 0.08], [0.18, 0.7, 0.3, 0.2], [0.5, 0.72, 0.28, 0.24], [0.8, 0.7, 0.3, 0.2], [1, 0.64, 0.4, 0.12]],
};

function profileAt(look: BeastLook, t: number): { top: number; bottom: number; half: number } {
  const table = PROFILES[look.build];
  const s = look.shoulder;
  for (let k = 0; k < table.length - 1; k++) {
    const a = table[k]!;
    const b = table[k + 1]!;
    if (t <= b[0]!) {
      const e = ramp(t, a[0]!, b[0]!);
      const mix = (i: number) => (a[i]! + (b[i]! - a[i]!) * e) * s;
      return { top: mix(1), bottom: mix(2), half: mix(3) };
    }
  }
  const last = table.at(-1)!;
  return { top: last[1]! * s, bottom: last[2]! * s, half: last[3]! * s };
}

function sculptBody(builder: SkinBuilder, rig: CreatureRig, look: BeastLook, paint: Painter): void {
  const f = frameOf(look);
  const steps = 26;
  // The sweep follows the body's middle line, so its height and depth come out as drawn.
  const path: Vector3[] = [];
  for (let k = 0; k <= steps; k++) {
    const t = k / steps;
    const { top, bottom } = profileAt(look, t);
    path.push(v(0, (top + bottom) / 2, f.rump + (f.chestFront - f.rump) * t));
  }
  builder.add(
    sweep(path, {
      sides: 28,
      front: v(0, 1, 0),
      capStart: true,
      capEnd: true,
      radius: (t, angle) => {
        const { top, bottom, half } = profileAt(look, t);
        const vertical = (top - bottom) / 2;
        // Flatter across the back, rounder below: a body, not a tube.
        const up = Math.cos(angle) > 0 ? 1 : 0.92;
        const r = (half * vertical) / Math.sqrt((vertical * Math.sin(angle)) ** 2 + (half * Math.cos(angle)) ** 2);
        return r * up * (1 + (grain.at(t * 20, angle * 3) - 0.5) * 0.03);
      },
    }),
    { bind: nearestBones(rig, ['pelvis', 'chest', 'neck0', 'tail'], 4), paint },
  );
}

function sculptLegs(builder: SkinBuilder, rig: CreatureRig, look: BeastLook, paint: Painter): void {
  const s = look.shoulder;
  const heavy = look.build === 'heavy' ? 1.35 : look.build === 'sturdy' ? 1.15 : look.build === 'low' ? 1.2 : 1;
  const hoof: Painter = (_info, out) => out.set(0x2a221c);
  for (const end of ['F', 'B'] as const) {
    for (const side of ['L', 'R'] as const) {
      const part = `${end}${side}`;
      const upper = rig.rest[`upper${part}`]!;
      const lower = rig.rest[`lower${part}`]!;
      const foot = rig.rest[`foot${part}`]!;
      const path = [...line(upper.head, upper.tail, 5), ...line(lower.head, lower.tail, 5).slice(1), ...line(foot.head, foot.tail, 3).slice(1)];
      // The thigh or the shoulder heavy with muscle, the shank lean, the ankle slim.
      const top = s * (end === 'B' ? 0.1 : 0.085) * heavy;
      builder.add(
        sweep(path, {
          sides: 12,
          capStart: true,
          radius: (t) => {
            if (t < 0.42) return top * (1 - t * 1.1) + s * 0.035 * heavy * ramp(t, 0, 0.42);
            if (t < 0.8) return s * 0.034 * heavy * (1 - (t - 0.42) * 0.6) + bump(t, 0.38, 0.5) * s * 0.012;
            return s * 0.027 * heavy;
          },
        }),
        { bind: nearestBones(rig, [`upper${part}`, `lower${part}`, `foot${part}`], 6), paint },
      );
      const toe = foot.tail;
      if (look.feet === 'hooves') {
        builder.add(sweep(line(toe.clone().setY(s * 0.07), toe.clone().setY(0), 2), { sides: 10, capEnd: true, radius: (t) => s * 0.032 * heavy * (1 + t * 0.25) }), { bind: rigid(`foot${part}`), paint: hoof });
        continue;
      }
      builder.add(blob(toe.clone().setY(s * 0.035).add(v(0, 0, s * 0.01)), v(s * 0.045 * heavy, s * 0.03, s * 0.06 * heavy), [10, 8]), { bind: rigid(`foot${part}`), paint });
      for (let k = 0; k < 4; k++) {
        const x = (k / 3 - 0.5) * s * 0.06 * heavy;
        const root = toe.clone().add(v(x, s * 0.02, s * 0.045 * heavy));
        builder.add(sweep(line(root, root.clone().add(v(x * 0.2, -s * 0.02, s * (look.feet === 'claws' ? 0.05 : 0.02))), 2), { sides: 5, capEnd: true, radius: (t) => s * 0.012 * (1 - t * 0.8) }), {
          bind: rigid(`foot${part}`),
          paint: (_info, out) => out.set(look.feet === 'claws' ? 0x221a15 : 0x3a2e26),
        });
      }
    }
  }
}

function sculptNeck(
  builder: SkinBuilder,
  rig: CreatureRig,
  look: BeastLook,
  paint: Painter,
  k: number,
): void {
  const neck = rig.rest[`neck${k}`]!;
  const s = look.shoulder;
  const base = s * (look.build === 'heavy' ? 0.2 : look.head === 'equine' ? 0.19 : 0.13);
  builder.add(
    sweep(line(neck.head, neck.tail, 8, v(0, s * 0.06, 0)), {
      sides: 16,
      radius: (t) => base * (1 - t * 0.35),
    }),
    { bind: nearestBones(rig, ['chest', `neck${k}`, `head${k}`], 4), paint },
  );
  if (look.mane !== undefined) {
    const mane = hex(look.mane);
    // Long locks along the crest of the neck, falling to one side as a horse's mane falls.
    for (let n = 0; n < 16; n++) {
      const at = neck.head.clone().lerp(neck.tail, 0.05 + (n / 16) * 0.95).add(v(0, base * 0.85, -base * 0.15));
      const fall = v(s * 0.05 + (n % 3) * s * 0.012, -s * (0.16 + (n % 2) * 0.05), -s * 0.05);
      builder.add(
        sweep(line(at, at.clone().add(fall), 4, v(s * 0.03, s * 0.02, 0)), {
          sides: 6,
          capEnd: true,
          radius: (t) => s * 0.03 * (1 - t * 0.75),
        }),
        {
          bind: nearestBones(rig, [`neck${k}`, 'chest'], 3),
          paint: (info, out) => out.copy(mane).multiplyScalar(0.75 + Math.max(0, info.normal.y) * 0.35),
          sway: (info) => info.along * 0.5,
        },
      );
    }
  }
}

/** A head by kind: skull, muzzle and jaw, nose, ears, horns, and eyes set under a brow. */
function sculptHead(
  builder: SkinBuilder,
  rig: CreatureRig,
  look: BeastLook,
  paint: Painter,
  k: number,
  extras: Group,
): void {
  const head = rig.rest[`head${k}`]!;
  const s = look.shoulder;
  const bind = rigid(`head${k}`);
  const size =
    s *
    (look.build === 'heavy' ? 0.2 : look.build === 'low' ? 0.13 : 0.16) *
    (look.heads === 3 ? 0.8 : 1);
  const skull = head.head.clone().add(v(0, size * 0.2, size * 0.2));
  const muzzle: Record<BeastHead, { reach: number; width: number; drop: number }> = {
    canine: { reach: 1.3, width: 0.42, drop: 0.25 },
    feline: { reach: 0.7, width: 0.55, drop: 0.2 },
    equine: { reach: 1.9, width: 0.45, drop: 0.55 },
    bovine: { reach: 1.1, width: 0.65, drop: 0.45 },
    owl: { reach: 0.35, width: 0.5, drop: 0.1 },
    reptile: { reach: 2.6, width: 0.45, drop: 0.05 },
    gargoyle: { reach: 0.9, width: 0.55, drop: 0.2 },
  };
  const m = muzzle[look.head];
  builder.add(
    blob(skull, v(size * (look.head === 'owl' ? 1.25 : 0.95), size * 0.85, size), [18, 12]),
    { bind, paint },
  );
  const tip = skull.clone().add(v(0, -size * m.drop, size * (0.6 + m.reach)));
  builder.add(
    sweep(line(skull.clone().add(v(0, -size * 0.1, size * 0.4)), tip, 8), {
      sides: 14,
      capEnd: true,
      front: v(0, 1, 0),
      radius: (t, angle) => {
        const w = size * m.width * (1 - t * 0.35);
        const h = size * m.width * (look.head === 'reptile' ? 0.45 : 0.75) * (1 - t * 0.3);
        return (w * h) / Math.sqrt((h * Math.sin(angle)) ** 2 + (w * Math.cos(angle)) ** 2);
      },
    }),
    { bind, paint },
  );
  if (look.head === 'owl') {
    // A facial disc of pale feathers round each eye, and a hooked beak.
    for (const side of [-1, 1])
      builder.add(
        blob(
          skull.clone().add(v(side * size * 0.42, size * 0.1, size * 0.78)),
          v(size * 0.45, size * 0.5, size * 0.12),
          [12, 8],
        ),
        {
          bind,
          paint: (_info, out) => out.set(look.marking ?? 0xe8dcc0),
        },
      );
    builder.add(
      sweep(
        line(
          skull.clone().add(v(0, -size * 0.05, size * 0.9)),
          skull.clone().add(v(0, -size * 0.45, size * 1.15)),
          4,
          v(0, size * 0.1, size * 0.1),
        ),
        { sides: 8, capEnd: true, radius: (t) => size * 0.16 * (1 - t * 0.85) },
      ),
      {
        bind,
        paint: (_info, out) => out.set(0x3b3226),
      },
    );
  } else {
    // The nose pad at the end of the muzzle.
    builder.add(
      blob(
        tip.clone().add(v(0, size * m.width * 0.25, 0)),
        v(size * m.width * 0.5, size * m.width * 0.3, size * 0.12),
        [10, 8],
      ),
      {
        bind,
        paint: (_info, out) =>
          out.set(look.head === 'reptile' || look.head === 'gargoyle' ? look.colourDark : 0x2a2220),
      },
    );
    // The mouth line, and teeth for those that show them.
    builder.add(
      sweep(
        line(
          skull
            .clone()
            .add(v(-size * m.width * 0.9, -size * m.drop * 0.6 - size * 0.25, size * 0.6)),
          tip.clone().add(v(0, -size * m.width * 0.25, -size * 0.05)),
          6,
          v(size * m.width * 0.6, 0, 0),
        ),
        { sides: 5, radius: () => size * 0.03 },
      ),
      {
        bind,
        paint: (_info, out) => out.set(0x231814),
      },
    );
    builder.add(
      sweep(
        line(
          skull
            .clone()
            .add(v(size * m.width * 0.9, -size * m.drop * 0.6 - size * 0.25, size * 0.6)),
          tip.clone().add(v(0, -size * m.width * 0.25, -size * 0.05)),
          6,
          v(-size * m.width * 0.6, 0, 0),
        ),
        { sides: 5, radius: () => size * 0.03 },
      ),
      {
        bind,
        paint: (_info, out) => out.set(0x231814),
      },
    );
  }
  sculptEars(builder, look, skull, size, bind);
  if (look.horns) sculptHorns(builder, look, skull, size, bind);
  const brow = skull.clone().add(v(0, size * 0.38, size * 0.62));
  builder.add(
    sweep(
      line(
        brow.clone().add(v(-size * 0.7, 0, -size * 0.15)),
        brow.clone().add(v(size * 0.7, 0, -size * 0.15)),
        8,
        v(0, size * 0.05, size * 0.15),
      ),
      {
        sides: 8,
        capStart: true,
        capEnd: true,
        radius: (t) => size * 0.13 * (0.6 + Math.sin(t * Math.PI) * 0.4),
      },
    ),
    { bind, paint },
  );
  const eyeY = size * (look.head === 'owl' ? 0.12 : 0.2);
  const eyeX = size * (look.head === 'equine' || look.head === 'bovine' ? 0.62 : 0.42);
  for (const side of [-1, 1]) {
    const facing = v(
      side * (look.head === 'equine' || look.head === 'bovine' ? 0.6 : 0.2),
      0,
      1,
    ).normalize();
    extras.add(
      socketEye(
        skull.clone().add(v(side * eyeX, eyeY, size * (look.head === 'owl' ? 0.86 : 0.7))),
        size * (look.head === 'owl' ? 0.2 : 0.13),
        hex(look.eyes.colour),
        facing,
        look.eyes.glow,
      ),
    );
  }
}

function sculptEars(
  builder: SkinBuilder,
  look: BeastLook,
  skull: Vector3,
  size: number,
  bind: ReturnType<typeof rigid>,
): void {
  if (look.ears === 'none') return;
  const spec = {
    pointed: [0.9, 0.35, 0.2],
    round: [0.45, 0.4, 0],
    floppy: [0.9, 0.35, -0.9],
    tufted: [1.0, 0.3, 0.1],
  }[look.ears];
  const [reach, width, droop] = spec as [number, number, number];
  for (const side of [-1, 1]) {
    const root = skull.clone().add(v(side * size * 0.5, size * 0.62, -size * 0.1));
    builder.add(
      surface(
        6,
        5,
        (u, w, out) => {
          const half = Math.sin(Math.min(1, u * 1.15) * Math.PI) * width * size * (1 - u * 0.6);
          const across = (w - 0.5) * 2 * half;
          out.set(
            root.x + side * (u * size * 0.25 + across * 0.3),
            root.y + u * reach * size * (1 + droop * u) - Math.abs(droop) * u * u * size * 0.6,
            root.z - u * size * 0.15 + across,
          );
        },
        side < 0,
      ),
      {
        bind,
        paint: (info, out) =>
          out
            .set(look.colour)
            .lerp(new Color(0xc88a78), (1 - Math.abs(info.around - 0.5) * 2) * 0.35),
      },
    );
    if (look.ears === 'tufted')
      builder.add(
        sweep(
          line(
            root.clone().add(v(side * size * 0.1, reach * size, 0)),
            root.clone().add(v(side * size * 0.14, reach * size * 1.4, 0)),
            2,
          ),
          { sides: 5, capEnd: true, radius: (t) => size * 0.05 * (1 - t) },
        ),
        { bind, paint: hex(look.colourDark) },
      );
  }
}

function sculptHorns(
  builder: SkinBuilder,
  look: BeastLook,
  skull: Vector3,
  size: number,
  bind: ReturnType<typeof rigid>,
): void {
  const ivory: Painter = (info, out) =>
    out.set(0xe8dcc0).lerp(new Color(0x6e5e48), (1 - info.along) * 0.5);
  if (look.horns === 'single') {
    const root = skull.clone().add(v(0, size * 0.65, size * 0.55));
    const path: Vector3[] = [];
    for (let k = 0; k <= 10; k++)
      path.push(
        root.clone().add(v(Math.sin(k * 1.9) * size * 0.02, k * size * 0.14, k * size * 0.08)),
      );
    // A spiralled horn: the ridge winds round it.
    builder.add(
      sweep(path, {
        sides: 10,
        capEnd: true,
        radius: (t, angle) =>
          size * 0.13 * (1 - t * 0.9) * (1 + Math.sin(angle * 2 + t * 18) * 0.08),
      }),
      { bind, paint: (_info, out) => out.set(0xf2e8cf) },
    );
    return;
  }
  for (const side of [-1, 1]) {
    const root = skull.clone().add(v(side * size * 0.55, size * 0.6, 0));
    const path: Vector3[] = [];
    for (let k = 0; k <= 10; k++) {
      const t = k / 10;
      const angle = t * (look.horns === 'curled' ? Math.PI * 1.4 : Math.PI * 0.55);
      path.push(
        root
          .clone()
          .add(
            v(
              side * (Math.sin(angle * 0.6 + 0.3) * size * (look.horns === 'curled' ? 0.55 : 0.9)),
              Math.sin(angle) * size * 0.5,
              -(1 - Math.cos(angle)) * size * 0.35 + (look.horns === 'bull' ? t * size * 0.3 : 0),
            ),
          ),
      );
    }
    builder.add(
      sweep(path, { sides: 9, capEnd: true, radius: (t) => size * 0.16 * (1 - t * 0.85) }),
      { bind, paint: ivory },
    );
  }
}

function sculptTail(builder: SkinBuilder, rig: CreatureRig, look: BeastLook, paint: Painter): void {
  if (look.tail === 'none') return;
  const s = look.shoulder;
  const a = rig.rest.tail!;
  const b = rig.rest.tailTip!;
  const thick =
    { long: 0.04, bushy: 0.07, short: 0.05, tufted: 0.03, lizard: 0.12, serpent: 0.07 }[look.tail] *
    s;
  const length = look.tail === 'short' ? 0.4 : look.tail === 'lizard' ? 1.6 : 1;
  const end = a.head.clone().lerp(b.tail, length);
  builder.add(
    sweep(line(a.head, end, 12, v(0, -s * 0.1, 0)), {
      sides: 10,
      capEnd: true,
      radius: (t) =>
        thick * (look.tail === 'bushy' ? 0.8 + Math.sin(t * Math.PI) * 0.8 : 1 - t * 0.85),
    }),
    {
      bind: nearestBones(rig, ['pelvis', 'tail', 'tailTip'], 4),
      paint: look.tail === 'serpent' ? (_i, out) => out.set(0x4a6a3a) : paint,
      sway: (info) => info.along * 0.4,
    },
  );
  if (look.tail === 'tufted')
    builder.add(blob(end, v(s * 0.05, s * 0.09, s * 0.05), [8, 6]), {
      bind: rigid('tailTip'),
      paint: hex(look.mane ?? look.colourDark),
    });
}

/** A turtle's shell grown over with moss, grass tufts and two small trees: an island that walks. */
function sculptShell(builder: SkinBuilder, rig: CreatureRig, look: BeastLook): void {
  const f = frameOf(look);
  const centre = v(0, profileAt(look, 0.5).top, 0);
  const radius = v(f.s * 0.55 * look.length * 0.5, f.s * 0.42, f.s * look.length * 0.55);
  builder.add(
    blob(centre, radius, [28, 14], (direction, out) => {
      if (direction.y < -0.15) out.y = centre.y - radius.y * 0.15 - centre.y + out.y * 0.1;
    }),
    {
      bind: nearestBones(rig, ['pelvis', 'chest'], 3),
      paint: (info, out) => {
        const plates = grain.at(info.position.x * 3, info.position.z * 3);
        out.set(0x6a5a40).lerp(new Color(0x3a3024), Math.max(0, 0.2 - Math.abs(plates - 0.5)) * 4);
        if (info.normal.y > 0.45)
          out.lerp(new Color(0x5f7f32), Math.min(1, (info.normal.y - 0.45) * 2.5));
      },
    },
  );
}

/** Wings folded half open: a stone gargoyle's carved feathers or a bat-skin membrane. */
function wingsGroup(look: BeastLook): Group | null {
  if (!look.wings) return null;
  const group = new Group();
  const f = frameOf(look);
  const builder = new MeshBuilder();
  for (const side of [-1, 1]) {
    builder.add(
      surface(10, 4, (u, w, out) => {
        const span = f.s * 0.9;
        out.set(
          side * (f.legWidth + u * span),
          f.s * 1.0 +
            u * f.s * 0.35 -
            w * f.s * 0.45 * Math.sin(Math.min(1, u * 1.2) * Math.PI),
          f.frontZ * 0.4 - w * f.s * 0.25 - u * f.s * 0.15,
        );
      }),
      (info, out) => {
        out.set(look.wings === 'stone' ? look.colour : look.colourDark);
        if (Math.abs(Math.sin(info.around * Math.PI * 5)) < 0.1) out.multiplyScalar(0.6);
      },
    );
  }
  group.add(
    new Mesh(
      builder.build(),
      paintedFigure(new MeshLambertMaterial({ vertexColors: true, side: DoubleSide })),
    ),
  );
  return group;
}

/**
 * A four-legged creature. Walks on diagonal pairs, breathes and looks about at rest, lunges with
 * its head down to attack, flinches when hurt and backs away, head low, when it gives up.
 */
export class Beast extends Creature {
  private walkPhase = 0;
  private readonly heads: number;

  constructor(
    readonly look: BeastLook,
    readonly seed = 0,
  ) {
    super(new CreatureRig(plan(look)));
    const rig = this.rig;
    const paint = hidePainter(look);
    const builder = new SkinBuilder(rig);
    this.heads = look.heads ?? 1;
    sculptBody(builder, rig, look, paint);
    sculptLegs(builder, rig, look, paint);
    sculptTail(builder, rig, look, paint);
    if (look.shell) sculptShell(builder, rig, look);
    if (look.ridge) this.sculptRidge(builder, paint);
    const extras: Group[] = [];
    for (let k = 0; k < this.heads; k++) {
      sculptNeck(builder, rig, look, paint, k);
      const eyes = new Group();
      sculptHead(builder, rig, look, paint, k, eyes);
      extras.push(eyes);
    }
    this.finish(builder.build());
    extras.forEach((eyes, k) => {
      eyes.position.copy(rig.rest[`head${k}`]!.head).negate();
      rig.bones[`head${k}`]!.add(eyes);
    });
    const wings = wingsGroup(look);
    if (wings) {
      wings.position.copy(rig.rest.chest!.head).negate();
      rig.bones.chest!.add(wings);
    }
  }

  private sculptRidge(builder: SkinBuilder, paint: Painter): void {
    const f = frameOf(this.look);
    for (let k = 0; k < 9; k++) {
      const t = k / 8;
      const z = f.rump + (f.chestFront - f.rump) * t;
      const { top } = profileAt(this.look, t);
      const root = v(0, top * 0.98, z);
      builder.add(
        sweep(
          line(
            root,
            root.clone().add(v(0, f.s * 0.12 * (0.6 + Math.sin(t * Math.PI) * 0.6), -f.s * 0.04)),
            2,
          ),
          { sides: 5, capEnd: true, radius: (u) => f.s * 0.035 * (1 - u * 0.9) },
        ),
        {
          bind: nearestBones(this.rig, ['pelvis', 'chest'], 3),
          paint,
        },
      );
    }
  }

  get height(): number {
    return frameOf(this.look).neckTip.y + this.look.shoulder * 0.2;
  }

  protected animate(
    now: number,
    delta: number,
    action: CreatureAction | null,
    progress: number,
  ): void {
    const bones = this.rig.bones;
    const look = this.look;
    const stride = Math.min(1, this.speed / (look.shoulder * 1.6));
    const rate = look.gait === 'gallop' ? 7 : look.gait === 'waddle' ? 3.5 : 5;
    this.walkPhase += (delta * rate * Math.max(0.15, stride) * 1.0) / Math.max(0.4, look.shoulder);
    const swing = (offset: number) =>
      Math.sin(this.walkPhase + offset) * 0.5 * stride * (look.build === 'low' ? 0.6 : 1);
    // Diagonal pairs move together: front left with back right.
    const legs: [string, number][] = [
      ['FL', 0],
      ['BR', 0],
      ['FR', Math.PI],
      ['BL', Math.PI],
    ];
    for (const [part, offset] of legs) {
      bones[`upper${part}`]!.rotation.x = swing(offset);
      bones[`lower${part}`]!.rotation.x =
        Math.max(0, -Math.sin(this.walkPhase + offset)) *
        0.6 *
        stride *
        (part.startsWith('F') ? -1 : 1);
    }
    const breathe = Math.sin(now * 1.7 + this.seed) * 0.02;
    bones.chest!.rotation.x = breathe;
    bones.tail!.rotation.y = Math.sin(now * 1.3 + this.seed) * 0.3;
    bones.tail!.rotation.x = -0.15 + Math.sin(now * 0.9) * 0.05;
    for (let k = 0; k < this.heads; k++) {
      const neck = bones[`neck${k}`]!;
      const head = bones[`head${k}`]!;
      // Each head of a many-headed beast looks about on its own.
      neck.rotation.y = Math.sin(now * 0.4 + k * 2.1 + this.seed) * 0.25;
      head.rotation.x = Math.sin(now * 0.6 + k) * 0.06;
      if (action === 'attack') {
        const lunge = bump(progress, 0, 0.7);
        neck.rotation.x = 0.55 * lunge;
        head.rotation.x = -0.35 * lunge;
      } else if (action === 'hurt') {
        neck.rotation.x = -0.4 * bump(progress, 0, 1);
      } else if (action === 'retreat') {
        neck.rotation.x = 0.45 * Math.min(1, progress * 2);
      }
    }
    if (action === 'attack')
      this.rig.root.position.z = this.look.shoulder * 0.25 * bump(progress, 0, 0.6);
    else if (action === 'hurt')
      this.rig.root.position.z = -this.look.shoulder * 0.12 * bump(progress, 0, 1);
    else this.rig.root.position.z = 0;
    this.rig.root.position.y = Math.abs(Math.sin(this.walkPhase)) * 0.04 * look.shoulder * stride;
  }
}
