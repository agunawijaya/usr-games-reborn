import * as THREE from 'three';
import type { SurfaceMaps } from '../textures/surfaces';
import { withMemory } from './memory';

/**
 * Materials for the world (walls, props, junk). They are separate from the creature kit's so
 * that every one of them shows the memory layer and none of them is shared with a monster.
 */
export interface EnvSurface {
  colour?: number;
  maps?: SurfaceMaps;
  roughness?: number;
  metalness?: number;
  emissive?: number;
  emissiveIntensity?: number;
  transparent?: boolean;
  opacity?: number;
  side?: THREE.Side;
  normalScale?: number;
  vertexColors?: boolean;
}

const cache = new Map<string, THREE.MeshStandardMaterial>();

export function envSurface(spec: EnvSurface): THREE.MeshStandardMaterial {
  const key = JSON.stringify({ ...spec, maps: spec.maps?.map.uuid });
  const hit = cache.get(key);
  if (hit) return hit;
  const material = new THREE.MeshStandardMaterial({
    color: spec.colour ?? 0xffffff,
    roughness: spec.maps ? 1 : (spec.roughness ?? 0.85),
    metalness: spec.maps ? 1 : (spec.metalness ?? 0),
    emissive: spec.emissive ?? 0x000000,
    emissiveIntensity: spec.emissiveIntensity ?? 1,
    transparent: spec.transparent ?? false,
    opacity: spec.opacity ?? 1,
    side: spec.side ?? THREE.FrontSide,
    vertexColors: spec.vertexColors ?? false,
    ...(spec.maps
      ? {
          map: spec.maps.map,
          normalMap: spec.maps.normalMap,
          roughnessMap: spec.maps.ormMap,
          metalnessMap: spec.maps.ormMap,
          aoMap: spec.maps.ormMap,
          normalScale: new THREE.Vector2(spec.normalScale ?? 1, spec.normalScale ?? 1),
        }
      : {}),
  });
  if (spec.maps && spec.roughness !== undefined) material.roughness = spec.roughness;
  withMemory(material);
  cache.set(key, material);
  return material;
}

export function mesh(
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  position: readonly [number, number, number] = [0, 0, 0],
  rotation: readonly [number, number, number] = [0, 0, 0],
  shadows: { cast?: boolean; receive?: boolean } = {},
): THREE.Mesh {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(...position);
  m.rotation.set(...rotation);
  m.castShadow = shadows.cast ?? true;
  m.receiveShadow = shadows.receive ?? true;
  return m;
}
