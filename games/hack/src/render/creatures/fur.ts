import * as THREE from 'three';
import { furStrands } from '../textures/surfaces';
import { withRim, type Rim } from './rim';

/**
 * Shell fur: a body is redrawn a few times, each copy pushed out along its normals and cut down
 * to the hairs that still reach that high. Seen at gameplay distance it reads as a real coat
 * catching the lantern, which smooth shapes never do.
 *
 * Strands are looked up from the surface's own position (triplanar), so fur needs no UVs and
 * works on sculpted bodies. Shells follow skinned bodies through the same skeleton. Colour comes
 * from the material colour times any vertex colours, so markings painted into a sculpt carry
 * into the coat.
 */
export interface FurStyle {
  /** Root colour multiplier; white keeps the vertex colours as painted. */
  colour: number;
  /** How much brighter the tips are than the roots. */
  tipLift?: number;
  /** Hair length in model units. */
  length: number;
  /** Strands per model unit. */
  density?: number;
  /** How much the outer hairs sag, 0–1. */
  droop?: number;
  /** The way the coat lies (towards the tail on most animals), in model space. */
  comb?: readonly [number, number, number];
  roughness?: number;
  /** A coat pattern texture, for rigid parts that have UVs. */
  pattern?: THREE.Texture;
  /** The species' outline light, shared with its body (see rim.ts). */
  rim?: Rim;
  /** Names the rim in the material cache, since the rim itself is an object. */
  rimKey?: string;
}

/** Shell count by quality; Low draws no shells and leans on the base colour alone. */
export const furQuality = { layers: 12 };

const STRAND_CELLS = 64;

interface ShellUniforms {
  uShell: { value: number };
  uLength: { value: number };
  uDroop: { value: number };
  uComb: { value: THREE.Vector3 };
  uStrands: { value: THREE.Texture };
  uScale: { value: number };
  uTipLift: { value: number };
  uMasked: { value: number };
}

const materialCache = new Map<string, THREE.MeshStandardMaterial[]>();

function shellMaterials(
  style: FurStyle,
  layers: number,
  vertexColours: boolean,
  masked: boolean,
): THREE.MeshStandardMaterial[] {
  const key = JSON.stringify([
    { ...style, pattern: style.pattern?.uuid, rim: undefined },
    layers,
    vertexColours,
    masked,
  ]);
  const hit = materialCache.get(key);
  if (hit) return hit;
  const strands = furStrands(STRAND_CELLS);
  const made = Array.from({ length: layers }, (_, index) => {
    const shell = (index + 1) / layers;
    const material = new THREE.MeshStandardMaterial({
      color: style.colour,
      roughness: style.roughness ?? 0.92,
      metalness: 0,
      vertexColors: vertexColours,
      ...(style.pattern ? { map: style.pattern } : {}),
    });
    const uniforms: ShellUniforms = {
      uShell: { value: shell },
      uLength: { value: style.length },
      uDroop: { value: style.droop ?? 0.35 },
      uComb: { value: new THREE.Vector3(...(style.comb ?? [0, 0, -0.5])) },
      uStrands: { value: strands },
      uScale: { value: (style.density ?? 300) / STRAND_CELLS },
      uTipLift: { value: style.tipLift ?? 1.3 },
      uMasked: { value: masked ? 1 : 0 },
    };
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform float uShell; uniform float uLength; uniform float uDroop; uniform vec3 uComb; uniform float uMasked;
          varying vec3 vFurPosition; varying vec3 vFurNormal; varying float vFurMask;
          #ifdef DEEPWICK_FUR_MASK
          attribute float furMask;
          #endif`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          // Bind-space normal: skinning moves the pushed-out shell along with its bones.
          vec3 furNormal = normalize(normal);
          vFurPosition = transformed;
          vFurNormal = furNormal;
          #ifdef DEEPWICK_FUR_MASK
          vFurMask = furMask;
          #else
          vFurMask = 1.0;
          #endif
          float furReach = uLength * uShell * vFurMask;
          transformed += furNormal * furReach + uComb * furReach * uShell;
          transformed.y -= uDroop * furReach * uShell;`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform float uShell; uniform sampler2D uStrands; uniform float uScale; uniform float uTipLift;
          varying vec3 vFurPosition; varying vec3 vFurNormal; varying float vFurMask;`,
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          vec3 blend = pow(abs(vFurNormal), vec3(4.0));
          blend /= (blend.x + blend.y + blend.z);
          vec3 p = vFurPosition * uScale;
          vec4 strand = texture2D(uStrands, p.yz) * blend.x + texture2D(uStrands, p.xz) * blend.y + texture2D(uStrands, p.xy) * blend.z;
          if (strand.r < uShell || vFurMask < 0.5) discard;
          // Roots sit in each other's shadow; tips catch the light.
          diffuseColor.rgb *= mix(0.45, uTipLift, uShell * uShell) * (0.85 + strand.g * 0.3);`,
        );
    };
    if (masked) material.defines = { DEEPWICK_FUR_MASK: '' };
    material.customProgramCacheKey = () => `deepwick-fur-shell${masked ? '-masked' : ''}`;
    if (style.rim) withRim(material, style.rim);
    return material;
  });
  materialCache.set(key, made);
  return made;
}

/** Puts shells around a rigid `part` and returns it. */
export function addFur<T extends THREE.Mesh>(part: T, style: FurStyle): T {
  const layers = furQuality.layers;
  if (layers <= 0) return part;
  const vertexColours = Boolean(part.geometry.getAttribute('color'));
  for (const material of shellMaterials(style, layers, vertexColours, false)) {
    const shell = new THREE.Mesh(part.geometry, material);
    shell.castShadow = false;
    shell.receiveShadow = true;
    shell.userData.furShell = true;
    part.add(shell);
  }
  return part;
}

/** Shells around a skinned body; they share its skeleton, so they bend with it. */
export function addSkinnedFur(body: THREE.SkinnedMesh, style: FurStyle): THREE.SkinnedMesh[] {
  const layers = furQuality.layers;
  if (layers <= 0) return [];
  const vertexColours = Boolean(body.geometry.getAttribute('color'));
  const masked = Boolean(body.geometry.getAttribute('furMask'));
  return shellMaterials(style, layers, vertexColours, masked).map((material) => {
    const shell = new THREE.SkinnedMesh(body.geometry, material);
    shell.castShadow = false;
    shell.receiveShadow = true;
    shell.frustumCulled = false;
    shell.bind(body.skeleton, body.bindMatrix);
    body.parent?.add(shell);
    return shell;
  });
}
