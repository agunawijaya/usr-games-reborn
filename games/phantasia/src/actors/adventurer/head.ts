import { Color, Vector3 } from 'three';
import { MeshBuilder } from '../rig/mesh-builder';
import { blob, bump, line, ramp, surface, sweep } from '../rig/sculpt';
import { blendBinders, rigid, type Painter, type SkinBuilder } from '../rig/skin-builder';
import type { SculptContext } from './body';
import type { ClassId } from './classes';
import type { FaceShape, HairStyle } from './look';

/** The bones of a face and the way it rests, as offsets from an average one. */
export interface FaceBuild {
  width: number;
  jaw: number;
  chin: number;
  cheek: number;
  brow: number;
  noseLength: number;
  noseWidth: number;
  noseTip: number;
  eyeSize: number;
  /** Raises the outer corners of the eyes. */
  eyeTilt: number;
  /** How far the upper lids come down: 0 wide awake, 1 closed. */
  lids: number;
  /** Lower lids pushed up by the cheeks: a smile in the eyes, or a narrow, steady look. */
  squint: number;
  lips: number;
  mouthWidth: number;
  smile: number;
  /** One corner of the mouth higher than the other. */
  wry: number;
  /** Lips parted at rest. */
  open: number;
  /** Lips pressed thin. */
  press: number;
  browThickness: number;
  /** Inner ends of the brows drawn down: concentration, weather. */
  furrow: number;
  /** One brow higher than the other. */
  browLift: number;
  /** Both brows set high. */
  browsUp: number;
  browArch: number;
  weathered: number;
  rosy: number;
}

const BASE: FaceBuild = {
  width: 1,
  jaw: 0.25,
  chin: 0.06,
  cheek: 0.03,
  brow: 0.05,
  noseLength: 1,
  noseWidth: 1,
  noseTip: 1,
  eyeSize: 1,
  eyeTilt: 0,
  lids: 0.3,
  squint: 0.14,
  lips: 1,
  mouthWidth: 1,
  smile: 0.05,
  wry: 0,
  open: 0,
  press: 0,
  browThickness: 1,
  furrow: 0.1,
  browLift: 0,
  browsUp: 0,
  browArch: 0.05,
  weathered: 0,
  rosy: 0.3,
};

/** Each class's face and the way it carries it. */
const CLASS_FACES: Record<ClassId, Partial<FaceBuild>> = {
  // A steady gaze: level brows drawn a little down, a firm mouth.
  fighter: {
    jaw: 0.12,
    chin: 0.08,
    brow: 0.07,
    browThickness: 1.2,
    browArch: 0.02,
    furrow: 0.22,
    lids: 0.32,
    squint: 0.22,
    smile: 0,
    press: 0.3,
  },
  // A knowing look: heavy lids, one brow up, the hint of a smile at one corner.
  mage: {
    jaw: 0.3,
    cheek: 0.04,
    lids: 0.5,
    squint: 0.16,
    smile: 0.14,
    wry: 0.3,
    browLift: 0.32,
    browThickness: 0.85,
    browArch: 0.06,
    furrow: 0,
    noseLength: 1.05,
  },
  // Calm, narrow eyes under high, smooth brows.
  elf: {
    jaw: 0.42,
    chin: 0.07,
    cheek: 0.06,
    brow: 0.03,
    noseLength: 1.0,
    noseWidth: 0.82,
    noseTip: 0.85,
    eyeTilt: 0.35,
    lids: 0.34,
    squint: 0.36,
    lips: 0.85,
    smile: 0.16,
    browThickness: 0.75,
    browsUp: 0.3,
    browArch: 0.06,
    furrow: -0.22,
    rosy: 0.15,
  },
  // A heavy brow over bright, wide-set eyes creased by a grin the beard hides: under the helm's
  // rim and beside its nose guard the eyes must stay large and open, or they read as dots.
  dwarf: {
    width: 1.08,
    jaw: 0.04,
    brow: 0.08,
    noseLength: 1.25,
    noseWidth: 1.35,
    noseTip: 1.45,
    eyeSize: 1.24,
    lids: 0.1,
    squint: 0.12,
    smile: 0.6,
    browThickness: 1.55,
    browArch: 0.03,
    furrow: 0.45,
    weathered: 1,
    rosy: 0.65,
  },
  // Round eyes and an open smile.
  halfling: {
    width: 1.06,
    jaw: 0.14,
    chin: 0.03,
    cheek: 0.07,
    noseLength: 0.8,
    noseTip: 1.15,
    eyeSize: 1.15,
    lids: 0.2,
    squint: 0.45,
    lips: 1.05,
    mouthWidth: 1.08,
    smile: 0.85,
    open: 0.35,
    browThickness: 0.95,
    browsUp: 0.3,
    browArch: 0.07,
    furrow: -0.25,
    rosy: 0.75,
  },
  // A crooked smile and one brow cocked.
  wildcard: {
    jaw: 0.2,
    cheek: 0.04,
    smile: 0.2,
    wry: 0.85,
    browLift: 0.6,
    lids: 0.3,
    squint: 0.2,
    weathered: 0.3,
  },
};

const SHAPES: Record<FaceShape, Partial<FaceBuild>> = {
  oval: {},
  round: { width: 1.04, jaw: -0.08, cheek: 0.02 },
  square: { width: 1.03, jaw: -0.14, chin: 0.01 },
  heart: { jaw: 0.12, chin: 0.02 },
};

export function faceFor(ctx: SculptContext): FaceBuild {
  const build = { ...BASE, ...CLASS_FACES[ctx.design.id] };
  for (const [key, value] of Object.entries(SHAPES[ctx.look.face]) as [keyof FaceBuild, number][]) {
    build[key] += key === 'width' ? value - 1 : value;
  }
  return build;
}

/** The head's centre in rest space and its half-height. */
export function headFrame(ctx: SculptContext): { centre: Vector3; size: number } {
  const size = ctx.rig.proportions.headSize;
  return { centre: ctx.rig.rest.head.head.clone().add(new Vector3(0, size * 0.72, 0)), size };
}

/**
 * Hair colour along a lock: darker at the root and lighter towards the tip, a grain of strand
 * lines running its length, the crown catching the sky. `tint` and `streak` make each lock a
 * little different from its neighbours, as real hair is.
 */
function hairPainter(
  ctx: SculptContext,
  centre: Vector3,
  size: number,
  tint = 1,
  streak = 0,
): Painter {
  const { palette } = ctx;
  return (info, colour) => {
    const grain = Math.sin(info.around * Math.PI * 10 + info.along * 4) * 0.05;
    colour.copy(palette.hair).multiplyScalar((0.7 + info.along * 0.16 + grain) * tint);
    colour.lerp(palette.hairLight, streak * (0.4 + info.along * 0.6));
    const crown = ramp(info.position.y - centre.y, 0.2 * size, 1.05 * size);
    colour.lerp(palette.hairLight, crown * 0.5 * Math.max(0, info.normal.y));
  };
}

/** How low the hair comes at each angle round the head, as a polar angle from the crown. */
export function hairline(azimuth: number, style: HairStyle): number {
  const front = Math.max(0, Math.cos(azimuth));
  const back = Math.max(0, -Math.cos(azimuth));
  // A short crop leaves the brow open; longer styles come down over it.
  const brow = style === 'short' ? 0.92 : 1.05;
  return brow * front + 1.55 * (1 - front - back) + 2.1 * back;
}

/** A three-strand plait from `top` to `bottom`. */
function plait(top: Vector3, bottom: Vector3, radius: number) {
  const builder = new MeshBuilder();
  for (let strand = 0; strand < 3; strand++) {
    const points = Array.from({ length: 25 }, (_, k) => {
      const t = k / 24;
      const phase = t * Math.PI * 9 + (strand * Math.PI * 2) / 3;
      return top
        .clone()
        .lerp(bottom, t)
        .add(new Vector3(Math.cos(phase) * radius * 0.55, 0, Math.sin(phase) * radius * 0.33));
    });
    builder.add(
      sweep(points, { sides: 6, radius: (t) => radius * 0.55 * (1 - t * 0.35), capEnd: true }),
      new Color(1, 1, 1),
    );
  }
  return builder.build();
}

/** A lock's look: how wide, how flat, how light, and whether the sun has streaked it. */
interface LockLook {
  width: number;
  flatness: number;
  tint: number;
  streak: number;
}

function lockLook(ctx: SculptContext, k: number, under: boolean, size: number): LockLook {
  const { noise } = ctx;
  const streakChance = noise.at(k * 3.1, 11);
  return {
    width: size * (under ? 0.15 + noise.at(k * 1.7, 3) * 0.07 : 0.07 + noise.at(k * 1.7, 3) * 0.1),
    flatness: 0.34 + noise.at(k * 2.3, 9) * 0.24,
    tint: (under ? 0.8 : 0.94) + (noise.at(k * 0.7, 13) - 0.5) * 0.24,
    streak: under ? 0 : Math.max(0, streakChance - 0.72) * 1.2,
  };
}

/** A lens-shaped lock section: `width` across the scalp, `flatness` of that outwards. */
function lockRadius(look: LockLook, taper: (t: number) => number) {
  return (t: number, angle: number) => {
    const across = look.width;
    const out = look.width * look.flatness;
    const r =
      (across * out) / Math.sqrt((out * Math.sin(angle)) ** 2 + (across * Math.cos(angle)) ** 2);
    return r * taper(t);
  };
}

/**
 * Hair as locks in two layers that overlap: broad, darker locks close to the scalp, then
 * narrower ones over them, each a different width, thickness and shade. A base under all of
 * them keeps the scalp from showing through. Curls coil; braids are plaited.
 */
function sculptHair(builder: SkinBuilder, ctx: SculptContext): void {
  if (ctx.design.headgear === 'helm') return;
  const style: HairStyle = ctx.look.hairStyle;
  const { centre, size } = headFrame(ctx);
  const { noise, palette } = ctx;
  const width = faceFor(ctx).width;
  const at = (azimuth: number, polar: number, r: number) =>
    new Vector3(
      Math.sin(polar) * Math.sin(azimuth) * r * 0.86 * width,
      Math.cos(polar) * r,
      Math.sin(polar) * Math.cos(azimuth) * r * 0.95,
    ).add(centre);
  const base = surface(48, 18, (u, v, out) => {
    const azimuth = (u - 0.5) * Math.PI * 2;
    const fringe =
      style === 'short' || style === 'shaved'
        ? 0
        : Math.pow(Math.max(0, Math.cos(azimuth)), 2) * 0.07;
    out.copy(
      at(
        azimuth,
        v * (hairline(azimuth, style) * 0.98 + fringe),
        size * (style === 'shaved' ? 1.012 : 1.035 + v * fringe * 0.3),
      ),
    );
  });
  builder.add(base, {
    bind: rigid('head'),
    paint:
      style === 'shaved'
        ? palette.skin.clone().lerp(palette.hair, 0.45)
        : hairPainter(ctx, centre, size, 0.62),
  });
  if (style === 'shaved') return;

  const falls = style === 'long' || style === 'braids';
  const bindFall = blendBinders(rigid('head'), rigid('chest'), (p) =>
    ramp(centre.y - p.y, size * 0.7, size * 1.8),
  );
  if (style === 'curly') {
    sculptCurls(builder, ctx, at);
    return;
  }
  const count = 124;
  const underCount = 44;
  // Short hair parts on the left and sweeps away from the parting; the brow stays open.
  const parting = 0.42;
  for (let k = 0; k < count; k++) {
    const under = k < underCount;
    const azimuth = (((k * 2.39996) % (Math.PI * 2)) - Math.PI) * 0.98;
    const startPolar = 0.06 + ((k * 0.618034) % 1) * (under ? 0.35 : 0.6);
    const front = Math.cos(azimuth) > 0.55;
    const end = hairline(azimuth, style);
    const short = style === 'short';
    const reach = end + (short ? 0.05 : 0.12) + (noise.at(k * 0.31, 17) - 0.5) * 0.08;
    const drift = short ? (azimuth > parting ? 0.45 : -0.55) * (front ? 1 : 0.35) : 0;
    const look = lockLook(ctx, k, under, size);
    if (front && !short) look.width *= 1.45;
    if (falls && !front) look.width *= 1.5;
    const height = under ? 0.035 : 0.05 + noise.at(k * 0.53, 19) * 0.03;
    const points: Vector3[] = [];
    for (let step = 0; step <= 11; step++) {
      const t = step / 11;
      const polar = startPolar + (reach - startPolar) * t;
      const swirl = (noise.at(k * 0.9, t * 3) - 0.5) * 0.1 + drift * t;
      const lift = Math.sin(t * Math.PI) * (under ? 0.03 : 0.055) + height;
      points.push(at(azimuth + swirl, polar, size * (1.0 + lift)));
    }
    if (falls && !front) {
      // Long hair keeps falling past the nape, over the shoulders and down the back.
      const last = points.at(-1)!;
      const outward = last.clone().sub(centre).setY(0).normalize();
      const length = 0.85 + noise.at(k * 1.1, 23) * 0.3;
      for (let step = 1; step <= 5; step++) {
        points.push(
          last
            .clone()
            .addScaledVector(outward, step * 0.012)
            .add(new Vector3(0, -step * size * 0.32 * length, -step * 0.008)),
        );
      }
    }
    const outward = points[3]!.clone().sub(centre).normalize();
    builder.add(
      sweep(points, {
        sides: 8,
        front: outward,
        radius: lockRadius(
          look,
          (t) =>
            Math.pow(1 - t * 0.85, 0.7) *
            (0.55 + Math.sin(Math.min(1, t * 3) * Math.PI * 0.5) * 0.45),
        ),
        capEnd: true,
      }),
      {
        bind: falls ? bindFall : rigid('head'),
        paint: hairPainter(ctx, centre, size, look.tint, look.streak),
      },
    );
  }
  const paint = hairPainter(ctx, centre, size);
  if (style === 'tied') {
    const knot = centre.clone().add(new Vector3(0, 0.05 * size, -1.04 * size));
    builder.add(blob(knot, new Vector3(0.17, 0.15, 0.13).multiplyScalar(size), [16, 12]), {
      bind: rigid('head'),
      paint,
    });
    for (let k = 0; k < 7; k++) {
      const spread = (k - 3) * 0.022 * size;
      const look = lockLook(ctx, k + 200, k % 2 === 0, size * 0.55);
      const tail = [
        knot.clone(),
        knot.clone().add(new Vector3(spread, -0.4 * size, -0.22 * size)),
        knot.clone().add(new Vector3(spread * 1.5, -1.1 * size, -0.22 * size)),
        knot
          .clone()
          .add(new Vector3(spread * 2, (-1.5 - noise.at(k, 29) * 0.3) * size, -0.12 * size)),
      ];
      builder.add(
        sweep(tail, { sides: 8, radius: lockRadius(look, (t) => 1 - t * 0.8), capEnd: true }),
        { bind: bindFall, paint: hairPainter(ctx, centre, size, look.tint, look.streak) },
      );
    }
    builder.add(
      sweep(
        line(
          knot.clone().add(new Vector3(0, -0.12 * size, -0.05 * size)),
          knot.clone().add(new Vector3(0, -0.2 * size, -0.07 * size)),
          2,
        ),
        { sides: 10, radius: () => size * 0.095 },
      ),
      { bind: rigid('head'), paint: palette.trim },
    );
  }
  if (style === 'braids') {
    for (const side of [1, -1]) {
      builder.add(
        plait(
          centre.clone().add(new Vector3(side * 0.78 * size, -0.25 * size, -0.2 * size)),
          centre.clone().add(new Vector3(side * 1.0 * size, -2.6 * size, 0.35 * size)),
          size * 0.11,
        ),
        { bind: bindFall, paint },
      );
    }
  }
}

/** Curly hair: coils of different sizes packed in two layers, each turning one and a half times. */
function sculptCurls(
  builder: SkinBuilder,
  ctx: SculptContext,
  at: (azimuth: number, polar: number, r: number) => Vector3,
): void {
  const { centre, size } = headFrame(ctx);
  const { noise } = ctx;
  const count = 104;
  for (let k = 0; k < count; k++) {
    const under = k < 36;
    const azimuth = (((k * 2.39996) % (Math.PI * 2)) - Math.PI) * 0.98;
    const share = under ? (k + 0.5) / 36 : (k - 35.5) / (count - 36);
    const polar = Math.sqrt(share) * hairline(azimuth, 'curly') * 0.97;
    const middle = at(azimuth, polar, size * (under ? 1.04 : 1.09 + noise.at(k, 31) * 0.03));
    // Each ringlet lies along the scalp, falling roughly downwards, coiling round its own axis.
    const normal = middle.clone().sub(centre).normalize();
    const east = new Vector3(0, 1, 0).cross(normal).normalize();
    if (east.lengthSq() < 0.1) east.set(1, 0, 0);
    const down = normal.clone().cross(east).normalize().negate();
    const lean = (noise.at(k * 1.3, 7) - 0.5) * 1.6;
    const axis = down.clone().multiplyScalar(Math.cos(lean)).addScaledVector(east, Math.sin(lean));
    const across = normal.clone().cross(axis).normalize();
    const turn = noise.at(k * 2.1, 5) * Math.PI * 2;
    const coilSize = size * (under ? 0.075 : 0.045 + noise.at(k * 0.7, 37) * 0.035);
    const length = size * (under ? 0.2 : 0.12 + noise.at(k * 1.1, 39) * 0.12);
    const thickness = size * (0.036 + noise.at(k * 1.9, 41) * 0.026);
    const coil = Array.from({ length: 16 }, (_, step) => {
      const t = step / 15;
      const theta = turn + t * Math.PI * 4;
      const r = coilSize * (1 - t * 0.3);
      return middle
        .clone()
        .addScaledVector(axis, (t - 0.3) * length)
        .addScaledVector(across, Math.cos(theta) * r)
        .addScaledVector(normal, (Math.sin(theta) + 1) * r * 0.8);
    });
    const tint = (under ? 0.78 : 0.92) + (noise.at(k * 0.9, 43) - 0.5) * 0.26;
    builder.add(
      sweep(coil, {
        sides: 8,
        radius: (t) => thickness * (1 - t * 0.4),
        capStart: true,
        capEnd: true,
      }),
      {
        bind: rigid('head'),
        paint: hairPainter(
          ctx,
          centre,
          size,
          tint,
          under ? 0 : Math.max(0, noise.at(k, 47) - 0.75),
        ),
      },
    );
  }
}

/**
 * A dwarf's beard: a full mass from cheeks and jaw to the chest, covered in overlapping locks of
 * different widths, lengths and shades; a moustache of several locks; two braids bound in metal.
 */
function sculptBeard(builder: SkinBuilder, ctx: SculptContext): void {
  if (!ctx.design.beard) return;
  const { centre, size } = headFrame(ctx);
  const { rig, noise, palette } = ctx;
  const chestY = rig.rest.chest.head.y + 0.04;
  const bind = blendBinders(rigid('head'), rigid('chest'), (p) =>
    ramp(centre.y - p.y, size * 0.7, size * 2.2),
  );
  const width = faceFor(ctx).width;
  builder.add(
    surface(32, 14, (u, v, out) => {
      const azimuth = (u - 0.5) * 3.2;
      const top = centre.y - size * (0.12 + 0.36 * Math.cos(azimuth * 0.55));
      const y = top - v * (top - chestY);
      const spread = size * (0.86 + v * 0.3) * (1 - v * v * 0.5) * width;
      out.set(
        Math.sin(azimuth) * spread + centre.x,
        y,
        Math.cos(azimuth) * size * (0.84 + v * 0.5) + centre.z - v * v * size * 0.18,
      );
    }),
    { bind, paint: hairPainter(ctx, centre, size, 0.8) },
  );
  const clumps = 11;
  for (let c = 0; c < clumps; c++) {
    const clumpAzimuth = ((c + 0.5) / clumps - 0.5) * 2.9;
    const centreness = 1 - Math.abs(clumpAzimuth) / 1.5;
    const clumpLength = 0.72 + centreness * 0.28 + (noise.at(c * 3.3, 57) - 0.5) * 0.18;
    for (let k = 0; k < 6; k++) {
      const id = c * 6 + k;
      const under = k < 2;
      const azimuth = clumpAzimuth + (k / 5 - 0.5) * 0.3 + (noise.at(id, 59) - 0.5) * 0.08;
      const top =
        centre.y -
        size * (0.15 + 0.36 * Math.cos(azimuth * 0.55)) -
        (under ? 0 : noise.at(id, 51) * 0.1 * size);
      const length = (top - chestY) * clumpLength * (0.85 + noise.at(id, 2) * 0.2);
      const lift = under ? 0.02 : 0.05 + noise.at(id * 1.3, 53) * 0.04;
      const points = Array.from({ length: 10 }, (_, step) => {
        const t = step / 9;
        // Locks gather towards their clump's middle as they fall.
        const gathered = azimuth + (clumpAzimuth - azimuth) * t * t * 0.85;
        const wave = Math.sin(t * Math.PI * 2.2 + c * 1.7) * 0.04;
        const spread = size * (0.9 + lift + t * 0.32) * (1 - t * t * 0.45) * width;
        return new Vector3(
          Math.sin(gathered + wave) * spread + centre.x,
          top - t * length,
          Math.cos(gathered) * size * (0.9 + lift + t * 0.52) + centre.z - t * t * size * 0.16,
        );
      });
      const look = lockLook(ctx, id + 300, under, size * 1.3);
      look.flatness = Math.min(0.75, look.flatness + 0.18);
      builder.add(
        sweep(points, {
          sides: 8,
          front: new Vector3(Math.sin(azimuth), 0, Math.cos(azimuth)),
          radius: lockRadius(look, (t) => Math.pow(1 - t, 0.8) * 0.9 + 0.1),
          capEnd: true,
        }),
        { bind, paint: hairPainter(ctx, centre, size, look.tint, look.streak) },
      );
    }
  }
  for (const side of [1, -1]) {
    // The moustache: three locks a side sweeping out from under the nose and down over the mouth.
    for (let k = 0; k < 3; k++) {
      const drop = k * 0.05;
      const tip = centre
        .clone()
        .add(
          new Vector3(
            side * (0.48 + k * 0.05) * size,
            (-0.6 - drop) * size,
            (0.8 - k * 0.03) * size,
          ),
        );
      builder.add(
        sweep(
          [
            centre
              .clone()
              .add(
                new Vector3(
                  side * 0.04 * size,
                  (-0.4 - drop * 0.4) * size,
                  (1.02 - k * 0.01) * size,
                ),
              ),
            centre
              .clone()
              .add(
                new Vector3(
                  side * 0.28 * size,
                  (-0.42 - drop * 0.6) * size,
                  (0.98 - k * 0.01) * size,
                ),
              ),
            tip,
          ],
          {
            sides: 8,
            radius: (t) => size * (0.065 - k * 0.01 + bump(t, 0, 0.8) * 0.035) * (1 - t * 0.6),
            capStart: true,
            capEnd: true,
          },
        ),
        {
          bind: rigid('head'),
          paint: hairPainter(ctx, centre, size, 0.92 + k * 0.06, k === 0 ? 0.12 : 0),
        },
      );
    }
    const start = new Vector3(centre.x + side * size * 0.3, chestY + 0.03, centre.z + size * 1.08);
    const end = start.clone().add(new Vector3(side * 0.02, -size * 1.4, size * 0.06));
    builder.add(plait(start, end, size * 0.12), {
      bind: rigid('chest'),
      paint: hairPainter(ctx, centre, size),
    });
    builder.add(
      sweep(line(start.clone().lerp(end, 0.66), start.clone().lerp(end, 0.74), 2), {
        sides: 12,
        radius: () => size * 0.15,
      }),
      { bind: rigid('chest'), paint: palette.metal },
    );
  }
}

/** Hair and beard go into the body's skin; the face itself is built by `Face`. */
export function sculptHairAndBeard(builder: SkinBuilder, ctx: SculptContext): void {
  sculptHair(builder, ctx);
  sculptBeard(builder, ctx);
}
