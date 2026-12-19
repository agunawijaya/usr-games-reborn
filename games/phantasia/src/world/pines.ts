import { Color, Vector3 } from 'three';
import type { Rng } from '@usr-games/kit';
import { limbPath, type ShapeBuilder } from './builder';
import { FieldNoise } from './noise';

/**
 * A spruce of the high passes: a straight dark trunk and tiers of single boughs that leave it
 * level and sag at the tip, heavy with snow on their upper faces. Snowier for higher, colder ground.
 */
export interface PinePaint {
  bark: Color;
  needles: Color;
  needlesDark: Color;
  snow: Color;
  snowShade: Color;
}

const needleNoise = new FieldNoise('pine-needles');

/** Near spruces are built bough by bough; the far woods on a slope keep fewer, simpler boughs. */
export type PineDetail = 'near' | 'far';

export function growPine(
  bark: ShapeBuilder,
  boughs: ShapeBuilder,
  base: Vector3,
  rng: Rng,
  paint: PinePaint,
  scale = 1,
  snowiness = 1,
  detail: PineDetail = 'near',
): void {
  const height = rng.float(6, 9) * scale;
  const trunk = limbPath(
    base.clone().setY(base.y - 0.2),
    new Vector3(rng.float(-0.04, 0.04), 1, rng.float(-0.04, 0.04)),
    height,
    5,
    rng,
    0.03,
  );
  bark.tube(
    trunk,
    trunk.map((_, k) => 0.22 * scale * (1 - k / trunk.length) + 0.03),
    (info, out) =>
      out
        .copy(paint.bark)
        .multiplyScalar(0.75 + info.groove * -0.3 + Math.max(0, info.outward.y) * 0.3),
  );
  const near = detail === 'near';
  const tiers = near ? rng.int(8, 11) : rng.int(6, 8);
  const turn = rng.float(0, Math.PI * 2);
  for (let tier = 0; tier < tiers; tier++) {
    const t = tier / tiers;
    // Tiers climb right up to the leader, so no bare stick of trunk shows at the top.
    const y = base.y + height * (0.16 + t * 0.86) + rng.float(-0.12, 0.12) * scale;
    const reach = ((1 - t) * 2.3 * scale + 0.3 * scale) * rng.float(0.85, 1.12);
    // A dark core of needles against the trunk, so no daylight shows between the boughs.
    boughs.clump(
      new Vector3(base.x, y - reach * 0.22, base.z),
      reach * 0.62,
      0.55,
      rng,
      (info, out) =>
        paintNeedles(
          info.outward.y * 0.6,
          info.position,
          paint,
          snowiness * 0.5,
          tier,
          out,
        ).multiplyScalar(0.85),
      0.1,
      near ? 1 : 0,
    );
    const count = near ? rng.int(6, 8) : 5;
    for (let k = 0; k < count; k++) {
      const angle = turn + tier * 0.7 + (k / count) * Math.PI * 2 + rng.float(-0.25, 0.25);
      growBough(
        boughs,
        new Vector3(base.x, y, base.z),
        angle,
        reach * rng.float(0.85, 1.1),
        scale,
        rng,
        paint,
        snowiness,
        tier,
        near,
      );
    }
  }
  // The leader: a narrow spire of needles, its point dusted white.
  boughs.clump(
    new Vector3(base.x, base.y + height - 0.45 * scale, base.z),
    0.17 * scale,
    3.4,
    rng,
    (info, out) => paintNeedles(info.outward.y * 0.5, info.position, paint, snowiness, 0, out),
    0.3,
    near ? 1 : 0,
  );
}

/**
 * One bough: it leaves the trunk level, then sags toward its tip under the weight of its needles
 * and the snow on them. Two or three masses of needles along it, smaller toward the tip.
 */
function growBough(
  boughs: ShapeBuilder,
  root: Vector3,
  angle: number,
  reach: number,
  scale: number,
  rng: Rng,
  paint: PinePaint,
  snowiness: number,
  tier: number,
  near: boolean,
): void {
  // Many small masses close together read as one long, sagging spray, not a stack of plates.
  const masses = near ? [0.45, 0.66, 0.84, 1.0] : [0.5, 0.85];
  const sag = reach * 0.55;
  for (const along of masses) {
    const r = reach * along;
    const point = new Vector3(
      root.x + Math.cos(angle) * r,
      root.y - sag * Math.pow(along, 2.2),
      root.z + Math.sin(angle) * r,
    );
    const size = reach * (0.27 - along * 0.11) + 0.08 * scale;
    boughs.clump(
      point,
      size,
      0.62,
      rng,
      (info, out) => paintNeedles(info.outward.y, info.position, paint, snowiness, tier, out),
      0.12 + along * 0.25,
      near ? 1 : 0,
    );
  }
}

/** Needles darker underneath and in the crown's shade; snow lies on every upper face. */
function paintNeedles(
  up: number,
  p: Vector3,
  paint: PinePaint,
  snowiness: number,
  tier: number,
  out: Color,
): Color {
  const tufts = needleNoise.at(p.x * 3 + tier, p.z * 3);
  out.copy(paint.needlesDark).lerp(paint.needles, 0.35 + up * 0.45 + tufts * 0.2);
  const snow = Math.max(0, up - 0.3) * 1.8 * snowiness * (0.65 + tufts * 0.6);
  if (snow > 0.12)
    out.lerp(new Color().copy(paint.snow).lerp(paint.snowShade, 1 - up), Math.min(1, snow));
  return out;
}
