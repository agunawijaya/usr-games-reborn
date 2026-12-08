import type { Color } from 'three';
import {
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshLambertMaterial,
  Vector3,
} from 'three';
import type { Rng } from '@usr-games/kit';
import { ShapeBuilder, type Painter } from './builder';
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

/** The compass rose cut into the waymarker: an eight-point star inside a ring, as dark grooves. */
function compassRose(radius: number, groove: Color, face: Color): BufferGeometry {
  const positions: number[] = [];
  const colours: number[] = [];
  const push = (x: number, y: number, colour: Color) => {
    positions.push(x, y, 0);
    colours.push(colour.r, colour.g, colour.b);
  };
  const triangle = (
    a: [number, number],
    b: [number, number],
    c: [number, number],
    colour: Color,
  ) => {
    push(...a, colour);
    push(...b, colour);
    push(...c, colour);
  };
  const lighter = face.clone().lerp(groove, 0.45);
  for (let k = 0; k < 8; k++) {
    const angle = (k / 8) * Math.PI * 2 + Math.PI / 2;
    const reach = k % 2 === 0 ? radius : radius * 0.62;
    const tip: [number, number] = [Math.cos(angle) * reach, Math.sin(angle) * reach];
    const side = radius * 0.13;
    const left: [number, number] = [
      Math.cos(angle + Math.PI / 2) * side,
      Math.sin(angle + Math.PI / 2) * side,
    ];
    const right: [number, number] = [
      Math.cos(angle - Math.PI / 2) * side,
      Math.sin(angle - Math.PI / 2) * side,
    ];
    // Each point is cut as two facets, one deeper than the other, like a chiselled bevel.
    triangle([0, 0], left, tip, groove);
    triangle([0, 0], tip, right, lighter);
  }
  const ringSegments = 40;
  for (let k = 0; k < ringSegments; k++) {
    const a0 = (k / ringSegments) * Math.PI * 2;
    const a1 = ((k + 1) / ringSegments) * Math.PI * 2;
    const inner = radius * 0.74;
    const outer = radius * 0.8;
    const p = (a: number, r: number): [number, number] => [Math.cos(a) * r, Math.sin(a) * r];
    triangle(p(a0, inner), p(a0, outer), p(a1, outer), groove);
    triangle(p(a0, inner), p(a1, outer), p(a1, inner), groove);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colours, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * The waymarker at the centre of the world: a weathered pillar with a compass rose cut into its
 * face and its top, a collar of fallen stones and moss at the foot.
 */
export function buildWaymarker(rng: Rng, paint: StonePaint): Group {
  const group = new Group();
  const builder = new ShapeBuilder();
  const pillarHeight = 1.7;
  builder.stone(
    new Vector3(0, pillarHeight * 0.48, 0),
    new Vector3(0.34, pillarHeight * 0.52, 0.34),
    'waymarker',
    stonePainter(paint, 0.35),
    (outward, point) => {
      blockShaper(0.22)(outward, point);
      const taper = 1 - (point.y / pillarHeight + 0.5) * 0.14;
      point.x *= taper;
      point.z *= taper;
    },
  );
  // A capstone, slightly wider, like a lid.
  builder.stone(
    new Vector3(0, pillarHeight * 0.98, 0),
    new Vector3(0.4, 0.1, 0.4),
    'waymarker-cap',
    stonePainter(paint, 0.7),
    blockShaper(0.3),
  );
  for (let k = 0; k < 7; k++) {
    const angle = (k / 7) * Math.PI * 2 + rng.float(-0.3, 0.3);
    const distance = rng.float(0.55, 0.85);
    builder.stone(
      new Vector3(Math.cos(angle) * distance, 0.04, Math.sin(angle) * distance),
      new Vector3(rng.float(0.1, 0.2), rng.float(0.06, 0.11), rng.float(0.1, 0.18)),
      `collar-${k}`,
      stonePainter(paint, 0.8),
    );
  }
  const stone = new Mesh(
    builder.build(),
    new MeshLambertMaterial({ vertexColors: true, flatShading: true }),
  );
  stone.castShadow = true;
  stone.receiveShadow = true;
  group.add(stone);

  const groove = paint.stoneDark.clone().multiplyScalar(0.38);
  const roseMaterial = new MeshLambertMaterial({
    vertexColors: true,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const front = new Mesh(compassRose(0.24, groove, paint.stone), roseMaterial);
  front.position.set(0, pillarHeight * 0.62, 0.315);
  group.add(front);
  const top = new Mesh(compassRose(0.3, groove, paint.stone), roseMaterial);
  top.rotation.x = -Math.PI / 2;
  top.position.set(0, pillarHeight * 1.075, 0);
  group.add(top);
  return group;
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
