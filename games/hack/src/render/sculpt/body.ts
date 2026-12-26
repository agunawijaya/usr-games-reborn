import { bodyDistance, shapeBounds, shapeDistance, type Part, type Vec3 } from './sdf';
import { surfaceNetsInSteps, type NetMesh } from './surface-nets';

/**
 * The sculpting itself, without three.js: a worker does it too (see `render/jobs.ts`). Turns a
 * list of blended shapes into a skinned, coloured mesh.
 */
export interface BoneSpec {
  name: string;
  parent?: string;
  /** Bind position in model space. */
  at: Vec3;
  /** Bind rotation in model space (x, y, z radians), for limbs that rest turned out. */
  turn?: Vec3;
}

export interface BodySpec {
  /** A name, for caching: every rat shares one sculpted mesh. */
  id: string;
  bones: readonly BoneSpec[];
  parts: readonly Part[];
  /** Grid cell size; smaller is finer and slower. */
  cell: number;
  /** How far apart joints soften, in model units. */
  skinSoftness?: number;
  /** How far from a joint a vertex may still bend with the neighbouring bone. */
  jointReach?: number;
}

/** A sculpted body as the arrays of its vertex attributes. */
export interface Body extends NetMesh {
  colours: Float32Array<ArrayBuffer>;
  /** 1 where fur grows, 0 on bare skin. */
  furMask: Float32Array<ArrayBuffer>;
  /** The four bones each vertex follows, and how strongly. */
  skinIndex: Uint16Array<ArrayBuffer>;
  skinWeight: Float32Array<ArrayBuffer>;
}

/**
 * Flattened and blended shapes overstate distances. Of every creature and hero in the game the
 * wumpus does so the most, by a factor of 2.9; a thinner new body may need more.
 */
const FIELD_SAFETY = 3.5;

/** How many vertices are painted and skinned between yields. */
const VERTICES_PER_STEP = 128;

/** One channel from sRGB to linear light, with three.js's own constants. */
function linearChannel(value: number): number {
  const c = value / 255;
  return c < 0.04045 ? c * 0.0773993808 : Math.pow(c * 0.9478672986 + 0.0521327014, 2.4);
}

const linear = (hex: number): [number, number, number] => [
  linearChannel((hex >> 16) & 255),
  linearChannel((hex >> 8) & 255),
  linearChannel(hex & 255),
];

export function* sculptBody(spec: BodySpec): Generator<void, Body, void> {
  const solid = spec.parts.filter((p) => !p.paint && !p.carve);
  const min: [number, number, number] = [Infinity, Infinity, Infinity];
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  for (const part of solid) {
    const b = shapeBounds(part.shape);
    for (let i = 0; i < 3; i += 1) {
      min[i] = Math.min(min[i]!, b.min[i]!);
      max[i] = Math.max(max[i]!, b.max[i]!);
    }
  }
  const margin = spec.cell * 3;
  for (let i = 0; i < 3; i += 1) {
    min[i] = min[i]! - margin;
    max[i] = max[i]! + margin;
  }
  const net = yield* surfaceNetsInSteps(
    (x, y, z) => bodyDistance(spec.parts, x, y, z),
    min,
    max,
    spec.cell,
    FIELD_SAFETY,
  );

  const boneIndex = new Map(spec.bones.map((b, i) => [b.name, i]));
  const count = net.positions.length / 3;
  const skinIndex = new Uint16Array(count * 4);
  const skinWeight = new Float32Array(count * 4);
  const colours = new Float32Array(count * 3);
  const furMask = new Float32Array(count);
  const softness = spec.skinSoftness ?? spec.cell * 4;
  const jointReach = spec.jointReach ?? softness * 3;
  const perBone = new Float32Array(spec.bones.length);
  const partDistance = new Float32Array(spec.parts.length);
  const joints = jointTable(spec);
  const solidColours = solid.map((p) => linear(p.colour));
  const paints = spec.parts
    .filter((p) => p.paint)
    .map((p) => ({ part: p, colour: linear(p.colour) }));

  for (let v = 0; v < count; v += 1) {
    const x = net.positions[v * 3]!;
    const y = net.positions[v * 3 + 1]!;
    const z = net.positions[v * 3 + 2]!;
    perBone.fill(0);
    let r = 0;
    let g = 0;
    let b = 0;
    let colourWeight = 0;
    let bare = 0;
    let nearest = 0;
    solid.forEach((part, i) => {
      const d = Math.max(0, shapeDistance(part.shape, x, y, z));
      partDistance[i] = d;
      if (d < partDistance[nearest]!) nearest = i;
      // Colour blends much more sharply than bending, so markings keep a clean edge.
      const tint = Math.exp(-d / (spec.cell * 0.55));
      const c = solidColours[i]!;
      r += c[0] * tint;
      g += c[1] * tint;
      b += c[2] * tint;
      colourWeight += tint;
      if (part.bare) bare += tint;
    });
    let bareness = bare / colourWeight;
    r /= colourWeight;
    g /= colourWeight;
    b /= colourWeight;
    for (const { part, colour } of paints) {
      const d = shapeDistance(part.shape, x, y, z);
      const soft = part.soft ?? spec.cell * 2;
      const t = Math.max(0, Math.min(1, (soft - d) / (soft * 1.5)));
      const k = t * t * (3 - 2 * t);
      r += (colour[0] - r) * k;
      g += (colour[1] - g) * k;
      b += (colour[2] - b) * k;
      if (part.bare) bareness = Math.max(bareness, k);
    }
    furMask[v] = 1 - bareness;

    // Bending: the nearest part's bone leads. A neighbouring bone joins in only if it shares a
    // joint with that bone and the vertex sits near the joint, so an arm resting against a side
    // can never drag the torso with it.
    const lead = boneIndex.get(solid[nearest]!.bone);
    if (lead === undefined)
      throw new Error(`${spec.id}: part on unknown bone ${solid[nearest]!.bone}`);
    perBone[lead] = 1;
    solid.forEach((part, i) => {
      const bone = boneIndex.get(part.bone)!;
      if (bone === lead) return;
      const joint = joints.get(`${lead}:${bone}`);
      if (!joint) return;
      const nearJoint = Math.max(
        0,
        1 - Math.hypot(x - joint[0], y - joint[1], z - joint[2]) / jointReach,
      );
      const influence =
        Math.exp(-(partDistance[i]! - partDistance[nearest]!) / softness) * nearJoint;
      perBone[bone] = Math.max(perBone[bone]!, influence);
    });
    colours[v * 3] = r;
    colours[v * 3 + 1] = g;
    colours[v * 3 + 2] = b;

    const top = Array.from(perBone.keys())
      .sort((p, q) => perBone[q]! - perBone[p]!)
      .slice(0, 4);
    let total = 0;
    for (const bone of top) total += perBone[bone]!;
    top.forEach((bone, slot) => {
      skinIndex[v * 4 + slot] = bone;
      skinWeight[v * 4 + slot] = total > 0 ? perBone[bone]! / total : slot === 0 ? 1 : 0;
    });
    if (v % VERTICES_PER_STEP === 0) yield;
  }

  return { ...net, colours, furMask, skinIndex, skinWeight };
}

/** Joint positions keyed by "boneA:boneB" for every parent and child pair, both ways round. */
function jointTable(spec: BodySpec): Map<string, Vec3> {
  const index = new Map(spec.bones.map((b, i) => [b.name, i]));
  const table = new Map<string, Vec3>();
  for (const bone of spec.bones) {
    if (!bone.parent) continue;
    const child = index.get(bone.name)!;
    const parent = index.get(bone.parent)!;
    table.set(`${child}:${parent}`, bone.at);
    table.set(`${parent}:${child}`, bone.at);
  }
  return table;
}
