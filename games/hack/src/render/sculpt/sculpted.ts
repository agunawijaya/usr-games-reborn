import * as THREE from 'three';
import { addSkinnedFur, type FurStyle } from '../creatures/fur';
import { rimFor, withRim, type Rim } from '../creatures/rim';
import { withSurfaceDetail, type SurfaceDetail } from './detail';
import { doJob } from '../workshop';
import type { BodySpec } from './body';

/**
 * A creature sculpted from blended shapes and skinned to a skeleton automatically: every vertex
 * follows the bones of the parts it is closest to, so a leg bends at its joint with soft flesh
 * either side and no seam. Markings are painted into vertex colours from paint parts.
 */
export interface SculptSpec extends BodySpec {
  roughness?: number;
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

const geometryCache = new Map<string, THREE.BufferGeometry>();

function sculptGeometry(spec: SculptSpec): THREE.BufferGeometry {
  const hit = geometryCache.get(spec.id);
  if (hit) return hit;
  const geometry = new THREE.BufferGeometry();
  // Materials and fur are chosen by which attributes a body has, before the sculpting is done.
  geometry.setAttribute('color', new THREE.Float32BufferAttribute([], 3));
  geometry.setAttribute('furMask', new THREE.Float32BufferAttribute([], 1));
  geometryCache.set(spec.id, geometry);
  const { id, bones, parts, cell, skinSoftness, jointReach } = spec;
  doJob(
    { kind: 'body', spec: { id, bones, parts, cell, skinSoftness, jointReach } },
    ({ positions, normals, indices, colours, furMask, skinIndex, skinWeight }) => {
      geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
      geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
      geometry.setAttribute('furMask', new THREE.BufferAttribute(furMask, 1));
      geometry.setAttribute('skinIndex', new THREE.BufferAttribute(skinIndex, 4));
      geometry.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeight, 4));
      geometry.setIndex(new THREE.BufferAttribute(indices, 1));
      geometry.computeBoundingSphere();
    },
  );
  return geometry;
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
