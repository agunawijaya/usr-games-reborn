import { Color, Vector3 } from 'three';
import type { Rng } from '@usr-games/kit';
import { limbPath, type ShapeBuilder } from './builder';
import { FieldNoise } from './noise';

/**
 * A spruce of the high passes: a straight dark trunk and tiers of drooping boughs, each tier a
 * skirt of needles heavy with snow on its upper face. Snowier for higher, colder ground.
 */
export interface PinePaint {
  bark: Color;
  needles: Color;
  needlesDark: Color;
  snow: Color;
  snowShade: Color;
}

const needleNoise = new FieldNoise('pine-needles');

export function growPine(
  bark: ShapeBuilder,
  boughs: ShapeBuilder,
  base: Vector3,
  rng: Rng,
  paint: PinePaint,
  scale = 1,
  snowiness = 1,
): void {
  const height = rng.float(6, 9) * scale;
  const trunk = limbPath(base.clone().setY(base.y - 0.2), new Vector3(rng.float(-0.04, 0.04), 1, rng.float(-0.04, 0.04)), height, 5, rng, 0.03);
  bark.tube(trunk, trunk.map((_, k) => 0.22 * scale * (1 - k / trunk.length) + 0.03), (info, out) =>
    out.copy(paint.bark).multiplyScalar(0.75 + info.groove * -0.3 + Math.max(0, info.outward.y) * 0.3),
  );
  const tiers = rng.int(7, 10);
  for (let tier = 0; tier < tiers; tier++) {
    const t = tier / tiers;
    // No two tiers alike: each a little off-centre, a little larger or smaller than its neighbours.
    const top = base.y + height * (0.18 + t * 0.82) + rng.float(-0.15, 0.15) * scale;
    const radius = ((1 - t) * 2.2 * scale + 0.35 * scale) * rng.float(0.82, 1.15);
    const droop = 0.55 * scale * (1 - t * 0.5);
    const centre = new Vector3(base.x + rng.float(-0.18, 0.18) * scale, top, base.z + rng.float(-0.18, 0.18) * scale);
    // A skirt of boughs: a cone of lumps whose rim hangs down, broken into points round the edge.
    boughs.clump(
      centre.clone().setY(top - droop * 0.5),
      radius,
      0.42,
      rng,
      (info, out) => {
        const up = info.outward.y;
        const p = info.position;
        const tufts = needleNoise.at(p.x * 3 + tier, p.z * 3);
        out.copy(paint.needlesDark).lerp(paint.needles, 0.4 + up * 0.4 + tufts * 0.2);
        // Snow settles on the upper face of every tier, thickest near the trunk.
        const snow = Math.max(0, up - 0.25) * 1.6 * snowiness * (0.7 + tufts * 0.5);
        if (snow > 0.15) out.lerp(new Color().copy(paint.snow).lerp(paint.snowShade, 1 - up), Math.min(1, snow));
      },
      0.12 + t * 0.2,
      1,
    );
  }
  // A cap of snow on the very top.
  boughs.clump(new Vector3(base.x, base.y + height + 0.1, base.z), 0.35 * scale, 1.4, rng, (_info, out) => out.copy(paint.snow), 0.3, 1);
}
