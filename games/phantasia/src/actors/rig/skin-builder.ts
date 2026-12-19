import type { BufferAttribute } from 'three';
import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Matrix3,
  Matrix4,
  Uint16BufferAttribute,
  Vector3,
} from 'three';
import type { RestJoint } from './skeleton';

/** Any skeleton a skin can be bound to: humanoids and creatures alike. */
export interface BoneRig {
  readonly rest: Readonly<Record<string, RestJoint>>;
  index(name: string): number;
}

/** Bone influences for one vertex: up to four bones and their weights. */
export type Influence = [string, number][];
/** Bone influences for a vertex, from its rest position and its place on the shape. */
export type Binder = (restPosition: Vector3, info: PaintInfo) => Influence;

/** What a painter learns about the vertex it colours. */
export interface PaintInfo {
  position: Vector3;
  normal: Vector3;
  /** 0 at a sweep's start, 1 at its end; 0 for other shapes. */
  along: number;
  /** Angle round a sweep, 0 at the front, as a share of a full turn. */
  around: number;
}

export type Painter = (info: PaintInfo, out: Color) => void;

export interface PartOptions {
  bind: Binder;
  paint: Painter | Color;
  /** Placement of the part in rest space. */
  matrix?: Matrix4;
  /** How much the wind may move each vertex (cloth), 0 for everything solid. */
  sway?: (info: PaintInfo) => number;
  /** How much of a woven weave the painted shading lays on each vertex: 1 for cloth, 0 for skin. */
  weave?: number | ((info: PaintInfo) => number);
}

const point = new Vector3();
const normal = new Vector3();
const distanceScratch = new Vector3();

/** Distance from `p` to the segment `a`–`b`. */
function segmentDistance(p: Vector3, a: Vector3, b: Vector3): number {
  const ab = distanceScratch.subVectors(b, a);
  const lengthSq = ab.lengthSq();
  const t = lengthSq > 0 ? Math.max(0, Math.min(1, p.clone().sub(a).dot(ab) / lengthSq)) : 0;
  return p.distanceTo(a.clone().addScaledVector(ab, t));
}

/** Every vertex follows one bone. Used for rigid parts sculpted into the skin (a belt). */
export function rigid(bone: string): Binder {
  const influence: Influence = [[bone, 1]];
  return () => influence;
}

/**
 * Blends between nearby bones by distance to their segments, so the skin bends smoothly at
 * joints. Only the listed bones may pull on the part, which keeps an arm from tugging a hip.
 * A higher sharpness gives a tighter crease.
 */
export function nearestBones(rig: BoneRig, candidates: string[], sharpness = 5): Binder {
  return (p) => {
    const scored = candidates.map((name): [string, number] => {
      const joint = rig.rest[name]!;
      const d = segmentDistance(p, joint.head, joint.tail);
      return [name, 1 / Math.pow(d + 0.012, sharpness)];
    });
    scored.sort((a, b) => b[1] - a[1]);
    const top = scored.slice(0, 3);
    const total = top.reduce((sum, [, w]) => sum + w, 0);
    return top.map(([name, w]) => [name, w / total]);
  };
}

/** Mixes two binders: `t(p)` of the second, the rest of the first. */
export function blendBinders(first: Binder, second: Binder, t: (p: Vector3) => number): Binder {
  return (p, info) => {
    const share = Math.max(0, Math.min(1, t(p)));
    const merged = new Map<string, number>();
    for (const [name, w] of first(p, info))
      merged.set(name, (merged.get(name) ?? 0) + w * (1 - share));
    for (const [name, w] of second(p, info)) merged.set(name, (merged.get(name) ?? 0) + w * share);
    return [...merged.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
  };
}

/**
 * Collects sculpted parts into one skinned geometry with vertex colour, so a character's whole
 * body (or whole cloak) is a single draw call that bends with its bones.
 */
export class SkinBuilder {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly colours: number[] = [];
  private readonly skinIndices: number[] = [];
  private readonly skinWeights: number[] = [];
  private readonly sways: number[] = [];
  private readonly weaves: number[] = [];
  private readonly indices: number[] = [];
  private readonly colour = new Color();

  constructor(private readonly rig: BoneRig) {}

  add(geometry: BufferGeometry, options: PartOptions): void {
    const source = geometry;
    if (!source.attributes.normal) source.computeVertexNormals();
    const positions = source.attributes.position as BufferAttribute;
    const normals = source.attributes.normal as BufferAttribute;
    const params = source.attributes.param as BufferAttribute | undefined;
    const matrix = options.matrix ?? new Matrix4();
    const normalMatrix = new Matrix3().getNormalMatrix(matrix);
    const first = this.positions.length / 3;
    const info: PaintInfo = { position: point, normal, along: 0, around: 0 };

    for (let i = 0; i < positions.count; i++) {
      point.fromBufferAttribute(positions, i).applyMatrix4(matrix);
      normal.fromBufferAttribute(normals, i).applyMatrix3(normalMatrix).normalize();
      info.along = params ? params.getX(i) : 0;
      info.around = params ? params.getY(i) : 0;
      if (options.paint instanceof Color) this.colour.copy(options.paint);
      else options.paint(info, this.colour);
      this.positions.push(point.x, point.y, point.z);
      this.normals.push(normal.x, normal.y, normal.z);
      this.colours.push(this.colour.r, this.colour.g, this.colour.b);
      this.sways.push(options.sway ? options.sway(info) : 0);
      this.weaves.push(
        typeof options.weave === 'function' ? options.weave(info) : (options.weave ?? 0),
      );
      const influence = options.bind(point, info);
      for (let k = 0; k < 4; k++) {
        const entry = influence[k];
        this.skinIndices.push(entry ? this.rig.index(entry[0]) : 0);
        this.skinWeights.push(entry ? entry[1] : 0);
      }
    }
    if (source.index) {
      for (let i = 0; i < source.index.count; i++) this.indices.push(first + source.index.getX(i));
    } else {
      for (let i = 0; i < positions.count; i++) this.indices.push(first + i);
    }
  }

  get isEmpty(): boolean {
    return this.positions.length === 0;
  }

  build(): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(this.colours, 3));
    geometry.setAttribute('sway', new Float32BufferAttribute(this.sways, 1));
    geometry.setAttribute('weave', new Float32BufferAttribute(this.weaves, 1));
    geometry.setAttribute('skinIndex', new Uint16BufferAttribute(this.skinIndices, 4));
    geometry.setAttribute('skinWeight', new Float32BufferAttribute(this.skinWeights, 4));
    geometry.setIndex(this.indices);
    geometry.computeBoundingSphere();
    return geometry;
  }
}
