import type { Color} from 'three';
import { Vector3 } from 'three';
import type { Rng } from '@usr-games/kit';
import type { ShapeBuilder } from './builder';
import { FieldNoise } from './noise';
import { stonePainter, type StonePaint } from './props';
import { growOak, type TreePaint } from './trees';

/**
 * The edges of a meadow: dry-stone walls and hawthorn hedges, the way fields in old country are
 * bounded. They stand just beyond where the hero walks, so they frame the scene without ever
 * being in the way, with a gap wherever a path goes through.
 */

export interface Boundary {
  kind: 'wall' | 'hedge';
  /** The line it follows on the ground. */
  points: [number, number][];
  /** Stretches left open, as distances along the line. */
  gaps: [number, number][];
}

type Height = (x: number, z: number) => number;

/** Walks a polyline at a steady step, handing out each spot, the heading there and the distance. */
function walkLine(
  points: [number, number][],
  step: (rng: Rng) => number,
  rng: Rng,
  visit: (x: number, z: number, heading: number, along: number) => void,
): void {
  let along = 0;
  for (let k = 0; k < points.length - 1; k++) {
    const [ax, az] = points[k]!;
    const [bx, bz] = points[k + 1]!;
    const length = Math.hypot(bx - ax, bz - az);
    const heading = Math.atan2(bx - ax, bz - az);
    let t = 0;
    while (t < length) {
      const size = step(rng);
      const middle = Math.min(length, t + size / 2);
      visit(
        ax + ((bx - ax) * middle) / length,
        az + ((bz - az) * middle) / length,
        heading,
        along + middle,
      );
      t += size;
    }
    along += length;
  }
}

const inGap = (gaps: [number, number][], along: number) =>
  gaps.some(([from, to]) => along > from && along < to);

/** Turns a stone's local point to lie along the wall's heading. */
function alongHeading(heading: number) {
  const c = Math.cos(heading);
  const s = Math.sin(heading);
  return (_outward: Vector3, point: Vector3) => {
    const x = point.x;
    const z = point.z;
    point.x = x * c + z * s;
    point.z = -x * s + z * c;
  };
}

/**
 * A dry-stone wall: four courses of flat field stones, narrowing as it rises, topped with a row of
 * stones set on edge, and a tall gatepost at each side of a gap.
 */
export function buildWall(
  stones: ShapeBuilder,
  boundary: Boundary,
  height: Height,
  rng: Rng,
  paint: StonePaint,
): void {
  const painter = stonePainter(paint, 0.45);
  const courses = 4;
  const courseHeight = 0.2;
  for (let course = 0; course < courses; course++) {
    const depth = 0.6 - course * 0.05;
    walkLine(
      boundary.points,
      () => rng.float(0.32, 0.55),
      rng,
      (x, z, heading, along) => {
        if (inGap(boundary.gaps, along)) return;
        // Each course is set over the joints of the one below, by a stone's half.
        const shift = course % 2 === 0 ? 0 : 0.12;
        const px = x + Math.sin(heading) * shift;
        const pz = z + Math.cos(heading) * shift;
        stones.stone(
          new Vector3(px, height(px, pz) + courseHeight * (course + 0.5), pz),
          new Vector3(depth * 0.5, courseHeight * rng.float(0.5, 0.62), rng.float(0.16, 0.26)),
          `wall-${rng.next()}`,
          painter,
          alongHeading(heading),
          0,
        );
      },
    );
  }
  // Coping: stones stood on edge along the top, leaning a little each their own way.
  walkLine(
    boundary.points,
    () => rng.float(0.14, 0.2),
    rng,
    (x, z, heading, along) => {
      if (inGap(boundary.gaps, along)) return;
      const lean = rng.float(-0.12, 0.12);
      const turn = alongHeading(heading);
      stones.stone(
        new Vector3(x, height(x, z) + courseHeight * courses + 0.1, z),
        new Vector3(0.21, rng.float(0.12, 0.16), 0.055),
        `coping-${rng.next()}`,
        painter,
        (outward, point) => {
          point.z += point.y * lean;
          turn(outward, point);
        },
        0,
      );
    },
  );
  for (const [from, to] of boundary.gaps) {
    for (const along of [from, to]) {
      const [x, z] = pointAt(boundary.points, along);
      stones.stone(
        new Vector3(x, height(x, z) + 0.62, z),
        new Vector3(0.2, 0.68, 0.2),
        `gatepost-${along}`,
        stonePainter(paint, 0.3),
        undefined,
        1,
      );
    }
  }
}

function pointAt(points: [number, number][], distance: number): [number, number] {
  let left = distance;
  for (let k = 0; k < points.length - 1; k++) {
    const [ax, az] = points[k]!;
    const [bx, bz] = points[k + 1]!;
    const length = Math.hypot(bx - ax, bz - az);
    if (left <= length) return [ax + ((bx - ax) * left) / length, az + ((bz - az) * left) / length];
    left -= length;
  }
  return points[points.length - 1]!;
}

export interface HedgePaint {
  leaves: Color[];
  shade: Color;
  blossom: Color;
  tree: TreePaint;
}

const leafBlotch = new FieldNoise('hedge-leaves');

/**
 * A hawthorn hedge: a dense double row of leafy masses with leaves breaking its outline, a froth
 * of white blossom here and there, and now and then an oak let grow up out of it.
 */
export function buildHedge(
  bark: ShapeBuilder,
  leaves: ShapeBuilder,
  boundary: Boundary,
  height: Height,
  rng: Rng,
  paint: HedgePaint,
): void {
  const tone = (info: { position: Vector3; outward: Vector3 }, out: Color) => {
    const p = info.position;
    const pick = Math.floor(leafBlotch.at(p.x * 0.4, p.z * 0.4) * paint.leaves.length * 0.999);
    const up = info.outward.y * 0.5 + 0.5;
    out.copy(paint.shade).lerp(paint.leaves[pick]!, 0.3 + up * 0.8);
  };
  walkLine(
    boundary.points,
    () => rng.float(0.9, 1.7),
    rng,
    (x, z, heading, along) => {
      if (inGap(boundary.gaps, along)) return;
      const ground = height(x, z);
      const sideways = rng.float(-0.4, 0.4);
      const cx = x + Math.cos(heading) * sideways;
      const cz = z - Math.sin(heading) * sideways;
      // No two stretches alike: a hedge is many shrubs grown together, some taller than the rest.
      const body = rng.float(0.7, 1.15) * (rng.chance(0.15) ? 1.4 : 1);
      const low = new Vector3(cx, ground + 0.65 * body, cz);
      const high = new Vector3(
        cx + rng.float(-0.45, 0.45),
        ground + rng.float(1.15, 1.9) * body,
        cz + rng.float(-0.3, 0.3),
      );
      leaves.clump(low, rng.float(0.85, 1.05) * body, 0.75, rng, tone, 0.15, 1);
      leaves.clump(high, rng.float(0.5, 0.85) * body, 0.72, rng, tone, 0.35, 1);
      // Big leaf sprays break the outline, so it reads as foliage, not as a row of balls.
      leaves.leafCards(high, 0.8 * body, 0.8, 22, 0.24, rng, tone, 0.4);
      leaves.leafCards(low, 0.95 * body, 0.75, 12, 0.22, rng, tone, 0.25);
      // May blossom: a few white sprays on the sunny top of the hedge.
      if (rng.chance(0.4))
        leaves.leafCards(
          high,
          0.78 * body,
          0.8,
          8,
          0.11,
          rng,
          (_info, out) => out.copy(paint.blossom),
          0.4,
        );
      if (rng.chance(0.045))
        growOak(bark, leaves, new Vector3(cx, ground, cz), rng, paint.tree, 0.62);
    },
  );
}
