import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { concreteFloor } from '../textures/surfaces';

/**
 * A small photographic studio for characters: a concrete plinth in a dark cellar, a soft cool key,
 * a warm lantern-coloured fill from below and a rim from behind. Used for the turntable sheet,
 * the role line-up, the Journal's bestiary and the role picker.
 */
export interface Studio {
  root: THREE.Group;
  key: THREE.DirectionalLight;
  fill: THREE.PointLight;
  rim: THREE.DirectionalLight;
}

export function buildStudio(scene: THREE.Scene, dark: boolean, width = 8, depth = 5): Studio {
  const root = new THREE.Group();
  scene.background = new THREE.Color(dark ? 0x0c0b0b : 0x3a3e46);
  scene.fog = new THREE.Fog(dark ? 0x0c0b0b : 0x3a3e46, 9, 22);
  root.add(new THREE.HemisphereLight(dark ? 0x3a4458 : 0xb8c4d8, 0x1a1510, dark ? 0.35 : 1.0));

  const concrete = concreteFloor();
  const plinth = new THREE.Mesh(
    new RoundedBoxGeometry(width, 0.2, depth, 4, 0.06),
    new THREE.MeshStandardMaterial({
      map: concrete.map,
      normalMap: concrete.normalMap,
      roughness: 0.9,
    }),
  );
  plinth.position.y = -0.1;
  plinth.receiveShadow = true;
  root.add(plinth);

  const key = new THREE.DirectionalLight(dark ? 0xc8d4ff : 0xf0f4ff, dark ? 1.6 : 2.6);
  key.position.set(-3, 6, 5);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = -width / 2 - 1;
  key.shadow.camera.right = width / 2 + 1;
  key.shadow.camera.top = depth / 2 + 2;
  key.shadow.camera.bottom = -depth / 2 - 1;
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.01;
  root.add(key);
  const fill = new THREE.PointLight(0xffa04a, dark ? 6 : 2.5, 8, 1.6);
  fill.position.set(1.5, 0.6, 2.5);
  root.add(fill);
  const rim = new THREE.DirectionalLight(0xffe0c0, dark ? 2.2 : 1.6);
  rim.position.set(2, 3, -5);
  root.add(rim);
  scene.add(root);
  return { root, key, fill, rim };
}
