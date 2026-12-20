import * as THREE from 'three';
import { lathe, part, surface } from '../creatures/kit';

/**
 * Items as they lie on the floor or sit in a hand. An unknown potion shows only what this run's
 * shuffle gave it (a bottle shape and a liquid colour), never what it is, so the model is built
 * from the appearance alone.
 */
export type BottleShape = 'round' | 'tall' | 'flask';

const PROFILES: Record<BottleShape, [number, number][]> = {
  round: [
    [0, 0],
    [0.05, 0.002],
    [0.062, 0.03],
    [0.064, 0.06],
    [0.05, 0.095],
    [0.02, 0.11],
    [0.017, 0.15],
    [0.02, 0.155],
    [0, 0.156],
  ],
  tall: [
    [0, 0],
    [0.04, 0.002],
    [0.042, 0.11],
    [0.03, 0.135],
    [0.015, 0.15],
    [0.015, 0.19],
    [0.018, 0.195],
    [0, 0.196],
  ],
  flask: [
    [0, 0],
    [0.065, 0.002],
    [0.07, 0.02],
    [0.03, 0.085],
    [0.016, 0.1],
    [0.016, 0.14],
    [0.019, 0.145],
    [0, 0.146],
  ],
};

export interface Potion {
  root: THREE.Group;
  light: THREE.PointLight;
  liquid: THREE.MeshStandardMaterial;
}

/**
 * `lit` adds a real point light (for the moment a potion is drunk); a bottle lying on the floor
 * only glows, because every light costs a lighting pass on every pixel of the screen.
 */
export function potionBottle(
  shape: BottleShape,
  liquidColour: number,
  glow = 0.6,
  lit = false,
): Potion {
  const root = new THREE.Group();
  const profile = PROFILES[shape];
  const glass = new THREE.MeshStandardMaterial({
    color: 0xe8f0ee,
    roughness: 0.06,
    metalness: 0,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
  });
  root.add(part(lathe(profile, 24), glass, [0, 0, 0], { cast: false }));
  // The liquid: the same profile shrunk a little and cut off below the shoulder.
  const fill = profile
    .filter(([, y]) => y < 0.09)
    .map(([r, y]) => [Math.max(0, r * 0.9 - 0.002), y + 0.004] as [number, number]);
  fill.push([0, fill[fill.length - 1]![1]]);
  const liquid = new THREE.MeshStandardMaterial({
    color: liquidColour,
    roughness: 0.15,
    emissive: liquidColour,
    emissiveIntensity: glow,
    transparent: true,
    opacity: 0.88,
  });
  root.add(part(lathe(fill, 24), liquid, [0, 0, 0], { cast: false }));
  const top = profile[profile.length - 2]![1];
  root.add(
    part(
      new THREE.CylinderGeometry(0.016, 0.014, 0.03, 12),
      surface({ colour: 0x8a6a46, roughness: 0.9 }),
      [0, top + 0.01, 0],
    ),
  );
  const light = new THREE.PointLight(liquidColour, glow * 0.6, 1.4, 2);
  light.position.y = 0.06;
  light.visible = lit;
  root.add(light);
  return { root, light, liquid };
}
