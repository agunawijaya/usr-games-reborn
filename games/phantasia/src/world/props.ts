import type { Color } from 'three';
import { Mesh, MeshLambertMaterial, Vector3 } from 'three';
import type { Rng } from '@usr-games/kit';
import type { Painter, ShapeBuilder } from './builder';
import { FieldNoise } from './noise';

export interface StonePaint {
  stone: Color;
  stoneDark: Color;
  lichen: Color;
  moss: Color;
}

const lichenField = new FieldNoise('lichen');

/** Stone: facets vary in tone, pale lichen in blotches, moss where rain sits on top. */
export function stonePainter(paint: StonePaint, mossOnTop: number): Painter {
  return (info, out) => {
    const p = info.position;
    const facet = lichenField.at(p.x * 3.1 + 11, p.z * 3.1 + p.y * 2.7);
    out.copy(paint.stone).lerp(paint.stoneDark, facet * 0.6 + Math.max(0, -info.outward.y) * 0.3);
    const blotch = lichenField.fbm(p.x * 1.7 + p.y * 1.3, p.z * 1.7 - p.y, 3);
    if (blotch > 0.6) out.lerp(paint.lichen, Math.min(1, (blotch - 0.6) * 4) * 0.7);
    const top = Math.max(0, info.outward.y);
    if (mossOnTop > 0 && top > 0.55)
      out.lerp(paint.moss, Math.min(1, (top - 0.55) * 3) * mossOnTop);
  };
}

/** A scattered boulder, half sunk into the ground. */
export function addBoulder(
  builder: ShapeBuilder,
  at: Vector3,
  size: number,
  rng: Rng,
  paint: StonePaint,
  mossOnTop = 0.6,
): void {
  const shape = new Vector3(
    size * rng.float(0.9, 1.4),
    size * rng.float(0.5, 0.8),
    size * rng.float(0.8, 1.2),
  );
  builder.stone(
    at.clone().setY(at.y + shape.y * 0.25),
    shape,
    `boulder-${rng.next()}`,
    stonePainter(paint, mossOnTop),
  );
}

/** Squares a sphere into a block with softened corners: dressed stone, then weathered. */
function blockShaper(roundness: number) {
  return (outward: Vector3, point: Vector3) => {
    const largest = Math.max(Math.abs(outward.x), Math.abs(outward.y), Math.abs(outward.z));
    const squareness = 1 / largest;
    const blend = 1 - roundness;
    point.multiplyScalar(1 + (squareness - 1) * blend);
  };
}

/** A tall standing stone, leaning a little, the way old ones do. */
export function addStandingStone(
  builder: ShapeBuilder,
  at: Vector3,
  height: number,
  rng: Rng,
  paint: StonePaint,
): void {
  const lean = rng.float(-0.14, 0.14);
  const tilt = rng.float(-0.08, 0.08);
  const slant = rng.float(-0.9, 0.9);
  // Drawn once per stone: a value drawn per vertex would tear the shared corners apart.
  const narrowing = rng.float(0.2, 0.45);
  const chips = new FieldNoise(`chips-${rng.next()}`);
  builder.stone(
    at.clone().setY(at.y + height * 0.42),
    new Vector3(rng.float(0.4, 0.75), height * 0.5, rng.float(0.28, 0.45)),
    `standing-${rng.next()}`,
    stonePainter(paint, 0.15),
    (outward, point) => {
      blockShaper(0.55)(outward, point);
      // Narrower towards a broken, slanting top, as old stones weather unevenly.
      const top = Math.max(0, outward.y);
      const taper = 1 - top * narrowing;
      point.x *= taper;
      point.z *= taper;
      point.y -=
        top *
        top *
        (outward.x * slant + chips.at(outward.x * 4 + 2, outward.z * 4) * 0.35) *
        height *
        0.25;
      point.x += point.y * lean;
      point.z += point.y * tilt;
    },
  );
}

/** A finished set of stones as one mesh with faceted shading. */
export function stoneMesh(builder: ShapeBuilder): Mesh {
  const mesh = new Mesh(
    builder.build(),
    new MeshLambertMaterial({ vertexColors: true, flatShading: true }),
  );
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}
