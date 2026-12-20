import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * A furnished cellar is hundreds of small meshes (jars, spokes, pebbles, planks), and every one
 * is its own draw call. Once a room is built, everything that will never move is merged into one
 * mesh per material and shadow setting, which is what lets a dense room hold its frame rate.
 *
 * Left alone: anything marked `userData.dynamic`, lines and points, shader materials (water, light
 * shafts), instanced and skinned meshes.
 */
export function mergeStatic(root: THREE.Object3D): void {
  root.updateMatrixWorld(true);
  const toRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const groups = new Map<
    string,
    {
      material: THREE.Material;
      cast: boolean;
      receive: boolean;
      parts: THREE.BufferGeometry[];
      meshes: THREE.Mesh[];
    }
  >();
  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (
      !mesh.isMesh ||
      (mesh as THREE.SkinnedMesh).isSkinnedMesh ||
      (mesh as THREE.InstancedMesh).isInstancedMesh
    )
      return;
    if (
      isDynamic(mesh) ||
      Array.isArray(mesh.material) ||
      (mesh.material as THREE.ShaderMaterial).isShaderMaterial
    )
      return;
    const geometry = mesh.geometry;
    const attributes = Object.keys(geometry.attributes).sort().join(',');
    const key = [
      (mesh.material as THREE.Material).uuid,
      mesh.castShadow,
      mesh.receiveShadow,
      attributes,
      geometry.index ? 'i' : 'n',
    ].join('|');
    const placed = geometry
      .clone()
      .applyMatrix4(new THREE.Matrix4().multiplyMatrices(toRoot, mesh.matrixWorld));
    let group = groups.get(key);
    if (!group) {
      group = {
        material: mesh.material as THREE.Material,
        cast: mesh.castShadow,
        receive: mesh.receiveShadow,
        parts: [],
        meshes: [],
      };
      groups.set(key, group);
    }
    group.parts.push(placed);
    group.meshes.push(mesh);
  });
  for (const group of groups.values()) {
    if (group.parts.length < 2) continue;
    const merged = mergeGeometries(group.parts, false);
    if (!merged) continue;
    for (const mesh of group.meshes) mesh.removeFromParent();
    const combined = new THREE.Mesh(merged, group.material);
    combined.castShadow = group.cast;
    combined.receiveShadow = group.receive;
    root.add(combined);
  }
}

function isDynamic(object: THREE.Object3D): boolean {
  for (let o: THREE.Object3D | null = object; o; o = o.parent) if (o.userData.dynamic) return true;
  return false;
}
