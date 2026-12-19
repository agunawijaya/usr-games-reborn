import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Mesh,
  MeshLambertMaterial,
  Vector3,
} from 'three';
import type { Rng } from '@usr-games/kit';
import { FieldNoise } from './noise';
import type { StonePaint } from './props';

export interface PavingPlan {
  /** Radius of the round centre stone. */
  centre: number;
  /** Outer radius of each ring of slabs, from the inside out. */
  rings: number[];
  /** Roughly how long a slab is along its ring. */
  slabLength: number;
  height: (x: number, z: number) => number;
}

const lichen = new FieldNoise('paving-lichen');

/**
 * A floor of cut stone laid in rings: each slab a flat-topped prism with chamfered corners,
 * set a little proud of the earth, joints left open for moss. Corners are shared between
 * neighbours and jittered, so the courses wander as old paving does.
 */
export function layPaving(plan: PavingPlan, paint: StonePaint, rng: Rng): Mesh {
  const positions: number[] = [];
  const colours: number[] = [];
  const colour = new Color();
  const push = (p: Vector3, c: Color) => {
    positions.push(p.x, p.y, p.z);
    colours.push(c.r, c.g, c.b);
  };

  const slab = (outline: Vector3[], tone: number, wear: number) => {
    const centre = outline
      .reduce((sum, p) => sum.add(p), new Vector3())
      .divideScalar(outline.length);
    // Pull the edge in to open the joint, and lift the top a little above the ground.
    const top = outline.map((p) => p.clone().lerp(centre, 0.07));
    const lift = 0.035 + rng.float(0, 0.018);
    for (const p of top) p.y = plan.height(p.x, p.z) + lift - rng.float(0, 0.008);
    const topCentre = centre.clone();
    topCentre.y = plan.height(centre.x, centre.z) + lift;
    const shade = (p: Vector3, out: Color) => {
      out.copy(paint.stone).lerp(paint.stoneDark, tone);
      const blotch = lichen.fbm(p.x * 2.3, p.z * 2.3, 3);
      if (blotch > 0.62) out.lerp(paint.lichen, Math.min(1, (blotch - 0.62) * 3) * 0.5);
      return out;
    };
    for (let k = 0; k < top.length; k++) {
      const a = top[k]!;
      const b = top[(k + 1) % top.length]!;
      // The top: a fan from the centre, the rim a shade darker where feet have worn it.
      push(topCentre, shade(topCentre, colour).multiplyScalar(1.04));
      push(b, shade(b, colour).multiplyScalar(0.9 - wear * 0.1));
      push(a, shade(a, colour).multiplyScalar(0.9 - wear * 0.1));
      // The side, down into the earth.
      const aLow = a.clone().setY(a.y - lift - 0.04);
      const bLow = b.clone().setY(b.y - lift - 0.04);
      const side = shade(a, colour).multiplyScalar(0.62);
      push(a, side);
      push(b, side);
      push(bLow, side);
      push(a, side);
      push(bLow, side);
      push(aLow, side);
    }
  };

  const ringCorners = (radius: number, count: number, phase: number) => {
    const corners: Vector3[] = [];
    for (let k = 0; k < count; k++) {
      const angle = phase + (k / count) * Math.PI * 2 + rng.float(-0.2, 0.2) / count;
      const r = radius + rng.float(-0.06, 0.06);
      corners.push(new Vector3(Math.cos(angle) * r, 0, Math.sin(angle) * r));
    }
    return corners;
  };

  const centreOutline = ringCorners(plan.centre, 14, 0);
  slab(centreOutline, 0.15, 0.2);
  let inner = centreOutline;
  let innerRadius = plan.centre;
  plan.rings.forEach((outerRadius, ring) => {
    const count = Math.max(
      6,
      Math.round((Math.PI * 2 * (innerRadius + outerRadius) * 0.5) / plan.slabLength),
    );
    const outer = ringCorners(outerRadius, count, ring * 0.7);
    const innerFor = (angle: number) => {
      // The nearest inner corner keeps the joint lines meeting, not floating.
      let best = inner[0]!;
      let bestGap = Infinity;
      for (const corner of inner) {
        const gap = Math.abs(
          Math.atan2(
            Math.sin(Math.atan2(corner.z, corner.x) - angle),
            Math.cos(Math.atan2(corner.z, corner.x) - angle),
          ),
        );
        if (gap < bestGap) {
          bestGap = gap;
          best = corner;
        }
      }
      return best;
    };
    for (let k = 0; k < count; k++) {
      const a = outer[k]!;
      const b = outer[(k + 1) % count]!;
      const angleA = Math.atan2(a.z, a.x);
      const angleB = Math.atan2(b.z, b.x);
      const ia = innerFor(angleA);
      const ib = innerFor(angleB);
      const along = ia === ib ? [ia] : [ia, ib];
      slab([a, b, ...along.reverse()], rng.float(0, 0.55), rng.float(0, 1));
    }
    inner = outer;
    innerRadius = outerRadius;
  });

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colours, 3));
  geometry.computeVertexNormals();
  const mesh = new Mesh(
    geometry,
    new MeshLambertMaterial({ vertexColors: true, flatShading: true, side: DoubleSide }),
  );
  mesh.receiveShadow = true;
  return mesh;
}
