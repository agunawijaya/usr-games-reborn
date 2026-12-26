import * as THREE from 'three';
import { addSkinnedFur, type FurStyle } from '../creatures/fur';
import { rimFor, withRim, type Rim } from '../creatures/rim';
import { bodyDistance, shapeBounds, shapeDistance, type Part, type Vec3 } from './sdf';
import { withSurfaceDetail, type SurfaceDetail } from './detail';
import { doWork, type Work } from '../workshop';
import { surfaceNetsInSteps } from './surface-nets';

/**
 * A creature sculpted from blended shapes and skinned to a skeleton automatically: every vertex
 * follows the bones of the parts it is closest to, so a leg bends at its joint with soft flesh
 * either side and no seam. Markings are painted into vertex colours from paint parts.
 */
export interface BoneSpec {
  name: string;
  parent?: string;
  /** Bind position in model space. */
  at: Vec3;
  /** Bind rotation in model space (x, y, z radians), for limbs that rest turned out. */
  turn?: Vec3;
}

export interface SculptSpec {
  /** A name, for caching: every rat shares one sculpted mesh. */
  id: string;
  bones: readonly BoneSpec[];
  parts: readonly Part[];
  /** Grid cell size; smaller is finer and slower. */
  cell: number;
  roughness?: number;
  /** How far apart joints soften, in model units. */
  skinSoftness?: number;
  /** How far from a joint a vertex may still bend with the neighbouring bone. */
  jointReach?: number;
  fur?: FurStyle;
  /** Fine surface grain (opt-in: the hero and the cellar's first creatures are smooth by design). */
  detail?: SurfaceDetail;
}

export interface Sculpted {
  root: THREE.Group;
  /** The species' outline light (0 off). */
  rim: Rim;
  mesh: THREE.SkinnedMesh;
  bones: Record<string, THREE.Bone>;
  /** Bind-pose rotations, so animation can add to them. */
  rest: Record<string, THREE.Euler>;
}

/** How many vertices are painted and skinned between yields. */
const VERTICES_PER_STEP = 128;

const geometryCache = new Map<string, THREE.BufferGeometry>();

function linear(hex: number): [number, number, number] {
  const c = new THREE.Color().setHex(hex);
  return [c.r, c.g, c.b];
}

function sculptGeometry(spec: SculptSpec): THREE.BufferGeometry {
  const hit = geometryCache.get(spec.id);
  if (hit) return hit;
  const geometry = new THREE.BufferGeometry();
  // Materials and fur are chosen by which attributes a body has, before the sculpting is done.
  geometry.setAttribute('color', new THREE.Float32BufferAttribute([], 3));
  geometry.setAttribute('furMask', new THREE.Float32BufferAttribute([], 1));
  geometryCache.set(spec.id, geometry);
  doWork(sculptInto(geometry, spec));
  return geometry;
}

function* sculptInto(geometry: THREE.BufferGeometry, spec: SculptSpec): Work {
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

  geometry.setAttribute('position', new THREE.BufferAttribute(net.positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(net.normals, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  geometry.setAttribute('furMask', new THREE.BufferAttribute(furMask, 1));
  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndex, 4));
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeight, 4));
  geometry.setIndex(new THREE.BufferAttribute(net.indices, 1));
  geometry.computeBoundingSphere();
}

/** Joint positions keyed by "boneA:boneB" for every parent and child pair, both ways round. */
function jointTable(spec: SculptSpec): Map<string, Vec3> {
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

export function sculpt(spec: SculptSpec): Sculpted {
  const geometry = sculptGeometry(spec);
  const bones: Record<string, THREE.Bone> = {};
  const rest: Record<string, THREE.Euler> = {};
  const list = spec.bones.map((b) => {
    const bone = new THREE.Bone();
    bone.name = b.name;
    bones[b.name] = bone;
    return bone;
  });
  // Every bone is first placed in model space, then attached to its parent keeping that
  // placement, so bones may carry a bind rotation (an arm already turned out in an A-pose).
  const root = new THREE.Group();
  spec.bones.forEach((b, i) => {
    const bone = list[i]!;
    bone.position.set(...b.at);
    if (b.turn) bone.rotation.set(...b.turn);
    root.add(bone);
  });
  root.updateMatrixWorld(true);
  spec.bones.forEach((b, i) => {
    if (b.parent) bones[b.parent]!.attach(list[i]!);
  });
  spec.bones.forEach((b) => {
    rest[b.name] = bones[b.name]!.rotation.clone();
  });
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: spec.roughness ?? 0.85,
  });
  const rim = rimFor(spec.id);
  withRim(material, rim);
  if (spec.detail) withSurfaceDetail(material, spec.detail);
  const mesh = new THREE.SkinnedMesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  root.add(mesh);
  root.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(list));
  if (spec.fur) addSkinnedFur(mesh, { ...spec.fur, rim, rimKey: spec.id });
  return { root, mesh, bones, rest, rim };
}

/** Sets a bone's rotation relative to its bind pose. */
export function pose(s: Sculpted, bone: string, x: number, y = 0, z = 0): void {
  const b = s.bones[bone];
  const r = s.rest[bone];
  if (!b || !r) return;
  b.rotation.set(r.x + x, r.y + y, r.z + z);
}
