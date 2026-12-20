import * as THREE from 'three';

/**
 * A faint light along a creature's outline. Beyond the lantern's circle a monster is first two
 * eyes; a beat later its outline catches a little light and the shape around the eyes appears.
 * The rim is a material term (brightest where the surface turns away from the camera), not a
 * light, so it costs nothing per pixel elsewhere.
 *
 * One rim per species: every rat shares the rats' rim, so the game sets it for the nearest.
 */
export interface Rim {
  uRim: { value: number };
  uRimColour: { value: THREE.Color };
}

const rims = new Map<string, Rim>();

export function rimFor(species: string): Rim {
  let rim = rims.get(species);
  if (!rim) {
    rim = { uRim: { value: 0 }, uRimColour: { value: new THREE.Color(0x9fb4d6) } };
    rims.set(species, rim);
  }
  return rim;
}

/** Adds the rim term to a standard material's shader. Safe to chain with other patches. */
export function withRim<T extends THREE.MeshStandardMaterial>(material: T, rim: Rim): T {
  const previous = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    Object.assign(shader.uniforms, rim);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform float uRim; uniform vec3 uRimColour;',
      )
      .replace(
        '#include <opaque_fragment>',
        `{
          float facing = abs(dot(normal, normalize(-vViewPosition)));
          outgoingLight += uRimColour * uRim * pow(1.0 - facing, 3.0);
        }
        #include <opaque_fragment>`,
      );
  };
  const previousKey = material.customProgramCacheKey.bind(material);
  material.customProgramCacheKey = () => `${previousKey()}|rim`;
  return material;
}

/**
 * A soft light from the camera's side for the hero and the pet. When the lantern is beyond the
 * hero, everything the camera sees of them faces away from the only light, and they would become a
 * black cut-out; this term lights what faces the camera, through the surface's own colour, so cloth,
 * skin and fur still read as themselves. The game raises it when the hero is backlit.
 */
export interface Fill {
  uFill: { value: number };
  uFillColour: { value: THREE.Color };
}

export function createFill(colour = 0xd8c0a0): Fill {
  return { uFill: { value: 0 }, uFillColour: { value: new THREE.Color(colour) } };
}

export function withFill<T extends THREE.MeshStandardMaterial>(material: T, fill: Fill): T {
  const previous = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    Object.assign(shader.uniforms, fill);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform float uFill; uniform vec3 uFillColour;',
      )
      .replace(
        '#include <opaque_fragment>',
        `{
          float towards = max(dot(normal, normalize(vViewPosition * -1.0)), 0.0);
          outgoingLight += uFillColour * diffuseColor.rgb * uFill * (0.3 + 0.7 * towards);
        }
        #include <opaque_fragment>`,
      );
  };
  const previousKey = material.customProgramCacheKey.bind(material);
  material.customProgramCacheKey = () => `${previousKey()}|fill`;
  return material;
}

/**
 * Gives every lit surface under `root` its own copy of its material with the fill (and a faint
 * rim), so materials shared with props and monsters through the surface cache stay untouched.
 * Earlier shader patches (fur shells, skinning) travel with the copy.
 */
export function lightFromCamera(root: THREE.Object3D, fill: Fill, rim?: Rim): void {
  const copies = new Map<THREE.Material, THREE.Material>();
  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh) return;
    const swap = (material: THREE.Material): THREE.Material => {
      const standard = material as THREE.MeshStandardMaterial;
      if (!standard.isMeshStandardMaterial || standard.userData.noFill) return material;
      let copy = copies.get(material);
      if (!copy) {
        const clone = standard.clone();
        clone.onBeforeCompile = standard.onBeforeCompile;
        clone.customProgramCacheKey = standard.customProgramCacheKey;
        copy = withFill(rim ? withRim(clone, rim) : clone, fill);
        copies.set(material, copy);
      }
      return copy;
    };
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(swap) : swap(mesh.material);
  });
}
