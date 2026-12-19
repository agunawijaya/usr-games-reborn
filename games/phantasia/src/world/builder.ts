import { BufferGeometry, Color, Float32BufferAttribute, IcosahedronGeometry, Vector3 } from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Rng } from '@usr-games/kit';
import { FieldNoise } from './noise';

/** What a painter callback learns about a vertex it colours. */
export interface VertexInfo {
  position: Vector3;
  /** Outward direction of the surface at this vertex. */
  outward: Vector3;
  /** 0 at the start of a tube, 1 at its end. */
  along: number;
  /** Angle round a tube, in radians. */
  around: number;
  /** Depth of the bark groove here, in [0, 1]. */
  groove: number;
}

export type Painter = (info: VertexInfo, out: Color) => void;

export interface TubeOptions {
  sides?: number;
  /** Radius multiplier by angle and height: grooves, root buttresses, knots. */
  relief?: (around: number, along: number) => number;
  /** Sway weight at the start and end of the tube. */
  sway?: [number, number];
}

const grain = new FieldNoise('bark-grain');

/**
 * Accumulates hand-shaped pieces (tubes, clumps, cards) into one geometry with vertex colour and
 * a `sway` weight, so a whole tree is one draw call and moves in the shared wind.
 */
export class ShapeBuilder {
  private readonly positions: number[] = [];
  private readonly colours: number[] = [];
  private readonly sways: number[] = [];
  private readonly index: number[] = [];
  private readonly scratch = new Color();

  private vertex(position: Vector3, colour: Color, sway: number): number {
    this.positions.push(position.x, position.y, position.z);
    this.colours.push(colour.r, colour.g, colour.b);
    this.sways.push(sway);
    return this.positions.length / 3 - 1;
  }

  /** A tube along `path` with a radius per point; bark relief comes from `options.relief`. */
  tube(path: Vector3[], radii: number[], paint: Painter, options: TubeOptions = {}): void {
    const sides = options.sides ?? 10;
    const [swayStart, swayEnd] = options.sway ?? [0, 0];
    const tangent = new Vector3();
    const normal = new Vector3();
    const binormal = new Vector3();
    const reference = new Vector3(0, 0, 1);
    const outward = new Vector3();
    const point = new Vector3();
    const first = this.positions.length / 3;

    for (let i = 0; i < path.length; i++) {
      const previous = path[Math.max(0, i - 1)]!;
      const next = path[Math.min(path.length - 1, i + 1)]!;
      tangent.subVectors(next, previous).normalize();
      if (Math.abs(tangent.dot(reference)) > 0.95) reference.set(1, 0, 0);
      normal.crossVectors(tangent, reference).normalize();
      binormal.crossVectors(tangent, normal).normalize();
      const along = i / (path.length - 1);
      for (let side = 0; side <= sides; side++) {
        const around = (side / sides) * Math.PI * 2;
        outward
          .copy(normal)
          .multiplyScalar(Math.cos(around))
          .addScaledVector(binormal, Math.sin(around));
        const relief = options.relief ? options.relief(around, along) : 1;
        const fissure = Math.sin(around * 7 + grain.at(i * 0.7, side * 0.9) * 5);
        const groove = Math.max(0, -fissure);
        const radius = radii[i]! * relief * (1 - groove * 0.07);
        point.copy(path[i]!).addScaledVector(outward, radius);
        paint({ position: point, outward, along, around, groove }, this.scratch);
        this.vertex(point, this.scratch, swayStart + (swayEnd - swayStart) * along);
      }
    }
    const ring = sides + 1;
    for (let i = 0; i < path.length - 1; i++) {
      for (let side = 0; side < sides; side++) {
        const a = first + i * ring + side;
        const b = a + ring;
        this.index.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  }

  /** A lumpy clump of foliage: lighter where it faces the sky, darker underneath. */
  clump(
    centre: Vector3,
    radius: number,
    squash: number,
    rng: Rng,
    paint: Painter,
    sway: number,
    detail = 2,
  ): void {
    // Welded, so the clump shades as one soft mass instead of facets.
    const raw = new IcosahedronGeometry(1, detail);
    raw.deleteAttribute('normal');
    raw.deleteAttribute('uv');
    const shape = mergeVertices(raw);
    raw.dispose();
    const positions = shape.attributes.position!;
    const first = this.positions.length / 3;
    const outward = new Vector3();
    const point = new Vector3();
    const wobbleSeed = rng.float(0, 100);
    const lumps = new FieldNoise(`clump-${wobbleSeed}`);
    for (let i = 0; i < positions.count; i++) {
      outward.set(positions.getX(i), positions.getY(i), positions.getZ(i)).normalize();
      const lump = 0.78 + 0.42 * lumps.at(outward.x * 2.2 + 5, outward.z * 2.2 + outward.y * 1.7);
      point.set(
        outward.x * radius * lump,
        outward.y * radius * lump * squash,
        outward.z * radius * lump,
      );
      point.add(centre);
      paint({ position: point, outward, along: 1, around: 0, groove: 0 }, this.scratch);
      this.vertex(point, this.scratch, sway);
    }
    const shapeIndex = shape.index;
    if (shapeIndex) {
      for (let i = 0; i < shapeIndex.count; i++) this.index.push(first + shapeIndex.getX(i));
    } else {
      for (let i = 0; i < positions.count; i++) this.index.push(first + i);
    }
    shape.dispose();
  }

  /** Small leaf cards scattered over a clump's skin, so its silhouette breaks into leaves. */
  leafCards(
    centre: Vector3,
    radius: number,
    squash: number,
    count: number,
    size: number,
    rng: Rng,
    paint: Painter,
    sway: number,
  ): void {
    const outward = new Vector3();
    const point = new Vector3();
    const across = new Vector3();
    const up = new Vector3();
    for (let k = 0; k < count; k++) {
      outward.set(rng.float(-1, 1), rng.float(-0.6, 1), rng.float(-1, 1)).normalize();
      point.set(outward.x * radius, outward.y * radius * squash, outward.z * radius).add(centre);
      across
        .set(rng.float(-1, 1), rng.float(-0.3, 0.3), rng.float(-1, 1))
        .normalize()
        .multiplyScalar(size);
      up.crossVectors(outward, across)
        .normalize()
        .multiplyScalar(size * 0.55);
      paint({ position: point, outward, along: 1, around: 0, groove: 0 }, this.scratch);
      const tip = this.vertex(point.clone().add(across), this.scratch, sway);
      const left = this.vertex(point.clone().add(up), this.scratch, sway);
      const base = this.vertex(point.clone().sub(across), this.scratch, sway);
      const right = this.vertex(point.clone().sub(up), this.scratch, sway);
      this.index.push(tip, left, base, tip, base, right);
    }
  }

  /**
   * A rock or a stone: a displaced icosahedron, facets kept for the material's flat shading.
   * `detail` 0 suits the hundreds of small stones in a wall; 2 suits a boulder seen up close.
   */
  stone(
    centre: Vector3,
    size: Vector3,
    seed: string,
    paint: Painter,
    shaper?: (outward: Vector3, point: Vector3) => void,
    detail = 2,
  ): void {
    // Welded, so a stone shades as weathered rounded rock rather than cut facets.
    const raw = new IcosahedronGeometry(1, detail);
    raw.deleteAttribute('normal');
    raw.deleteAttribute('uv');
    const shape = mergeVertices(raw);
    raw.dispose();
    const positions = shape.attributes.position!;
    const first = this.positions.length / 3;
    const bumps = new FieldNoise(seed);
    const outward = new Vector3();
    const point = new Vector3();
    for (let i = 0; i < positions.count; i++) {
      outward.set(positions.getX(i), positions.getY(i), positions.getZ(i)).normalize();
      const bump =
        0.82 + 0.3 * bumps.fbm(outward.x * 1.6 + 3, outward.z * 1.6 + outward.y * 1.3, 3);
      point.set(outward.x * size.x * bump, outward.y * size.y * bump, outward.z * size.z * bump);
      shaper?.(outward, point);
      point.add(centre);
      paint({ position: point, outward, along: 0, around: 0, groove: 0 }, this.scratch);
      this.vertex(point, this.scratch, 0);
    }
    const shapeIndex = shape.index!;
    for (let i = 0; i < shapeIndex.count; i++) this.index.push(first + shapeIndex.getX(i));
    shape.dispose();
  }

  get isEmpty(): boolean {
    return this.positions.length === 0;
  }

  build(): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(this.colours, 3));
    geometry.setAttribute('sway', new Float32BufferAttribute(this.sways, 1));
    geometry.setIndex(this.index);
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    return geometry;
  }
}

/** A gently wandering path from `start` heading along `direction`, for trunks and limbs. */
export function limbPath(
  start: Vector3,
  direction: Vector3,
  length: number,
  steps: number,
  rng: Rng,
  wander = 0.25,
  rise = 0,
): Vector3[] {
  const path = [start.clone()];
  const heading = direction.clone().normalize();
  const point = start.clone();
  for (let step = 1; step <= steps; step++) {
    heading.x += rng.float(-wander, wander);
    heading.z += rng.float(-wander, wander);
    heading.y += rise;
    heading.normalize();
    point.addScaledVector(heading, length / steps);
    path.push(point.clone());
  }
  return path;
}
