import type { Color } from 'three';
import { Vector3 } from 'three';
import type { Rng } from '@usr-games/kit';
import { limbPath, type Painter, type ShapeBuilder } from './builder';

export interface TreePaint {
  barkRidge: Color;
  barkGroove: Color;
  moss: Color;
  /** Leaf colours the canopy mixes from, lit side. */
  leaves: Color[];
  /** The canopy's underside, where light barely reaches. */
  leafShade: Color;
}

/** Bark: pale ridges, dark fissures, moss on the shaded north side near the ground. */
function barkPainter(paint: TreePaint, rng: Rng, mossHeight: number): Painter {
  const variation = rng.float(0.85, 1.12);
  return (info, out) => {
    out.copy(paint.barkRidge).lerp(paint.barkGroove, Math.min(1, info.groove * 1.4));
    out.multiplyScalar(variation);
    const north = Math.max(0, -info.outward.z * 0.8 + info.outward.x * 0.3);
    const low = Math.max(0, 1 - info.position.y / mossHeight);
    const moss = Math.min(1, north * low * 1.6);
    if (moss > 0.05) out.lerp(paint.moss, moss * 0.85);
  };
}

/** Foliage: a mixed leaf colour per clump, lit on top, cool and dark underneath. */
function leafPainter(paint: TreePaint, rng: Rng): Painter {
  const base = rng.pick(paint.leaves).clone();
  const other = rng.pick(paint.leaves);
  return (info, out) => {
    const sky = info.outward.y * 0.5 + 0.5;
    out
      .copy(base)
      .lerp(other, Math.abs(Math.sin(info.position.x * 3.1 + info.position.z * 2.3)) * 0.5);
    out.lerp(paint.leafShade, Math.pow(1 - sky, 1.6) * 0.8);
  };
}

/** Bulging roots: the trunk's foot swells into four or five buttresses. */
function rootFlare(lobes: number, phase: number, strength: number) {
  return (around: number, along: number) => {
    const foot = Math.pow(Math.max(0, 1 - along * 6), 2);
    const lobe = Math.max(0, Math.cos(around * lobes + phase));
    return 1 + foot * (strength + lobe * strength * 1.4);
  };
}

/** A broad old oak: short thick trunk, limbs reaching out, a wide lumpy crown. */
export function growOak(
  bark: ShapeBuilder,
  leaves: ShapeBuilder,
  base: Vector3,
  rng: Rng,
  paint: TreePaint,
  scale = 1,
): void {
  const trunkHeight = rng.float(2.6, 3.4) * scale;
  const trunk = limbPath(
    base.clone().setY(base.y - 0.3),
    new Vector3(0, 1, 0),
    trunkHeight,
    6,
    rng,
    0.08,
  );
  const radius = rng.float(0.42, 0.55) * scale;
  bark.tube(
    trunk,
    trunk.map((_, i) => radius * (1 - (i / trunk.length) * 0.3)),
    barkPainter(paint, rng, 1.6),
    { sides: 14, relief: rootFlare(5, rng.float(0, 6), 0.35) },
  );
  const crown = trunk.at(-1)!;
  const limbs = rng.int(4, 6);
  const crownPoints: Vector3[] = [];
  for (let limb = 0; limb < limbs; limb++) {
    const angle = (limb / limbs) * Math.PI * 2 + rng.float(-0.3, 0.3);
    const direction = new Vector3(Math.cos(angle), rng.float(0.55, 1.0), Math.sin(angle));
    const path = limbPath(crown, direction, rng.float(2.2, 3.4) * scale, 5, rng, 0.2, 0.05);
    bark.tube(
      path,
      path.map((_, i) => radius * 0.55 * (1 - i / (path.length + 1))),
      barkPainter(paint, rng, 1),
      { sides: 8, sway: [0, 0.2] },
    );
    crownPoints.push(path.at(-1)!, path[3]!);
  }
  crownPoints.push(crown.clone().add(new Vector3(0, 2.2 * scale, 0)));
  for (const point of crownPoints) {
    const size = rng.float(1.4, 2.1) * scale;
    const centre = point
      .clone()
      .add(new Vector3(rng.float(-0.4, 0.4), rng.float(0.2, 0.8), rng.float(-0.4, 0.4)));
    const painter = leafPainter(paint, rng);
    leaves.clump(centre, size, 0.72, rng, painter, 0.55, 3);
    leaves.leafCards(centre, size * 1.0, 0.72, 90, 0.28, rng, painter, 0.8);
    // Smaller satellite clumps break the crown's outline into tufts.
    for (let tuft = 0; tuft < 3; tuft++) {
      const offset = new Vector3(rng.float(-1, 1), rng.float(-0.4, 0.5), rng.float(-1, 1))
        .normalize()
        .multiplyScalar(size * 0.85);
      const tuftCentre = centre.clone().add(offset);
      leaves.clump(tuftCentre, size * rng.float(0.4, 0.55), 0.8, rng, painter, 0.7, 2);
      leaves.leafCards(tuftCentre, size * 0.5, 0.8, 24, 0.24, rng, painter, 0.85);
    }
  }
}

/**
 * A tall autumn trunk that climbs out of the frame. Its few low branches carry the leaves the
 * walker sees; the crown itself is far overhead and only felt as light and falling leaves.
 */
export function growTallTree(
  bark: ShapeBuilder,
  leaves: ShapeBuilder,
  base: Vector3,
  rng: Rng,
  paint: TreePaint,
): void {
  const height = rng.float(16, 24);
  const trunk = limbPath(
    base.clone().setY(base.y - 0.4),
    new Vector3(0, 1, 0),
    height,
    12,
    rng,
    0.035,
  );
  const radius = rng.float(0.38, 0.62);
  bark.tube(
    trunk,
    trunk.map((_, i) => radius * (1 - (i / trunk.length) * 0.45)),
    barkPainter(paint, rng, 2.2),
    { sides: 14, relief: rootFlare(rng.int(4, 5), rng.float(0, 6), 0.45) },
  );
  const branches = rng.int(2, 4);
  for (let branch = 0; branch < branches; branch++) {
    const at = trunk[rng.int(5, 10)]!;
    const angle = rng.float(0, Math.PI * 2);
    const direction = new Vector3(Math.cos(angle), rng.float(0.15, 0.5), Math.sin(angle));
    const path = limbPath(at, direction, rng.float(2.5, 4.5), 5, rng, 0.18, 0.06);
    bark.tube(
      path,
      path.map((_, i) => radius * 0.32 * (1 - i / (path.length + 1))),
      barkPainter(paint, rng, 1),
      { sides: 7, sway: [0, 0.25] },
    );
    const painter = leafPainter(paint, rng);
    for (const point of [path.at(-1)!, path[3]!]) {
      const size = rng.float(1.1, 1.8);
      leaves.clump(point, size * 0.75, 0.6, rng, painter, 0.6, 2);
      leaves.leafCards(point, size, 0.6, 70, 0.3, rng, painter, 0.85);
    }
  }
  const top = trunk.at(-1)!;
  const crownPaint = leafPainter(paint, rng);
  for (let k = 0; k < 3; k++) {
    const centre = top
      .clone()
      .add(new Vector3(rng.float(-2, 2), rng.float(-1.5, 1), rng.float(-2, 2)));
    const size = rng.float(2.2, 3.2);
    leaves.clump(centre, size * 0.8, 0.65, rng, crownPaint, 0.4, 2);
    // A crown seen from below is mostly loose leaves against the light, not a solid mass.
    leaves.leafCards(centre, size, 0.65, 120, 0.45, rng, crownPaint, 0.6);
  }
}

/** A bare, twisted tree for the edge of the world: limbs that wander and split, no leaves. */
export function growBareTree(bark: ShapeBuilder, base: Vector3, rng: Rng, paint: TreePaint): void {
  const painter = barkPainter(paint, rng, 1.2);
  const grow = (
    start: Vector3,
    direction: Vector3,
    length: number,
    radius: number,
    depth: number,
  ) => {
    const path = limbPath(start, direction, length, 6, rng, 0.34, 0.03);
    // Twisted wood: the radius pulses, as if the limb had been wrung.
    bark.tube(
      path,
      path.map((_, i) => radius * (1 - i / (path.length + 1.5)) * (1 + Math.sin(i * 1.9) * 0.08)),
      painter,
      {
        sides: depth === 0 ? 12 : 6,
        relief: depth === 0 ? rootFlare(4, rng.float(0, 6), 0.5) : undefined,
        sway: [depth * 0.05, depth * 0.08 + 0.05],
      },
    );
    if (depth >= 3) return;
    const end = path.at(-1)!;
    const heading = end.clone().sub(path.at(-2)!).normalize();
    const forks = depth === 0 ? 3 : rng.int(2, 3);
    for (let fork = 0; fork < forks; fork++) {
      const twist = new Vector3(rng.float(-0.9, 0.9), rng.float(-0.1, 0.4), rng.float(-0.9, 0.9));
      grow(
        end,
        heading.clone().add(twist).normalize(),
        length * rng.float(0.55, 0.75),
        radius * 0.6,
        depth + 1,
      );
    }
  };
  grow(
    base.clone().setY(base.y - 0.3),
    new Vector3(rng.float(-0.2, 0.2), 1, rng.float(-0.2, 0.2)),
    rng.float(2.4, 3.2),
    rng.float(0.25, 0.34),
    0,
  );
}
