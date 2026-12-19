import { Vector2, Vector3, type Material, type WebGLProgramParametersWithUniforms } from 'three';
import { GLSL_NOISE } from './noise';

/**
 * One wind for the whole painting. Grass, leaves and cloaks all read the same uniforms, so a gust
 * visibly rolls across the meadow, through the trees and into the hero's cloak in that order.
 */
export const wind = {
  uTime: { value: 0 },
  uWindDir: { value: new Vector2(0.86, -0.5).normalize() },
  uWindStrength: { value: 1 },
  /** The hero's feet: grass bends away from them. */
  uHero: { value: new Vector3(0, -100, 0) },
  /** How dark the shadows of passing clouds are on the land; 0 where the sky is clear or night. */
  uCloudShadow: { value: 0 },
};

export type SwayKind = 'grass' | 'foliage' | 'cloth' | 'ground';

const SWAY_PARS = /* glsl */ `
  uniform float uTime;
  uniform vec2 uWindDir;
  uniform float uWindStrength;
  uniform vec3 uHero;
  uniform vec3 uDrag;
  uniform float uCloudShadow;
  attribute float sway;
  varying float vSheen;
  ${GLSL_NOISE}

  /** Broad gusts travelling downwind, broken up by noise so they never look like stripes. */
  float gustAt(vec2 p) {
    float travel = dot(p, uWindDir) * 0.32 - uTime * 1.7;
    float wave = 0.5 + 0.5 * sin(travel + phNoise(p * 0.07) * 4.0);
    return wave * wave * (0.55 + 0.8 * phNoise(p * 0.11 + uWindDir * uTime * 0.35));
  }

  /** Shadows of clouds sailing over the land, slower than the gusts and much larger. */
  float cloudShade(vec2 p) {
    float body = phFbm(p * 0.018 - uWindDir * uTime * 0.05);
    return smoothstep(0.48, 0.62, body) * uCloudShadow;
  }
`;

const DISPLACE = {
  grass: /* glsl */ `
    float bend = pow(uv.y, 1.6);
    float gust = gustAt(phWorld.xz) * uWindStrength;
    float flutter = sin(uTime * 4.3 + phWorld.x * 1.7 + phWorld.z * 1.3) * 0.12;
    phWorld.xz += uWindDir * (gust * 0.5 + flutter * (0.4 + gust)) * bend;
    vec2 fromHero = phWorld.xz - uHero.xz;
    float near = max(0.0, 1.0 - length(fromHero) / 1.25);
    phWorld.xz += normalize(fromHero + 1e-4) * near * 0.65 * bend;
    phWorld.y -= (gust * 0.18 + near * 0.35) * bend;
    #ifdef USE_INSTANCING
      float tall = length(instanceMatrix[1].xyz);
    #else
      float tall = 0.5;
    #endif
    // Blades right in front of the lens stay short, so the foreground reads as turf, not spikes.
    float lens = smoothstep(2.5, 10.0, distance(cameraPosition, phWorld.xyz));
    // Underfoot the grass is trodden flat, so the hero's feet always show.
    float underfoot = max(0.0, 1.0 - length(phWorld.xz - uHero.xz) / 0.9);
    phWorld.y -= uv.y * tall * min(0.85, (1.0 - lens) * 0.7 + underfoot * 0.6);
    vSheen = gust * bend * 0.32 - cloudShade(phWorld.xz);
  `,
  foliage: /* glsl */ `
    float gust = gustAt(phWorld.xz) * uWindStrength;
    float flutter = sin(uTime * 2.3 + phWorld.x * 0.8 + phWorld.y * 1.1);
    phWorld.xz += uWindDir * (gust * 0.22 + flutter * 0.05) * sway;
    phWorld.y += sin(uTime * 3.1 + phWorld.z * 1.9) * 0.03 * sway;
    vSheen = gust * sway * 0.12 - cloudShade(phWorld.xz);
  `,
  cloth: /* glsl */ `
    float gust = gustAt(phWorld.xz) * uWindStrength;
    float ripple = sin(uTime * 5.0 + phWorld.y * 5.0 + phWorld.x * 3.0) * 0.035;
    vec3 push = uDrag + vec3(uWindDir.x, 0.0, uWindDir.y) * (gust * 0.12 + ripple);
    phWorld.xyz += push * pow(sway, 1.4);
    vSheen = 0.0;
  `,
  ground: /* glsl */ `
    vSheen = -cloudShade(phWorld.xz);
  `,
} satisfies Record<SwayKind, string>;

function vertexReplacement(kind: SwayKind): string {
  return /* glsl */ `
    vec4 phLocal = vec4(transformed, 1.0);
    #ifdef USE_INSTANCING
      phLocal = instanceMatrix * phLocal;
    #endif
    vec4 phWorld = modelMatrix * phLocal;
    ${DISPLACE[kind]}
    vec4 mvPosition = viewMatrix * phWorld;
    gl_Position = projectionMatrix * mvPosition;
  `;
}

/**
 * Makes a built-in material move in the wind. Geometry for `foliage` and `cloth` must carry a
 * `sway` attribute: 0 where it is fixed (trunk, shoulders), 1 where it moves most.
 * `drag` is a per-object push (a cloak trailing behind a walking hero).
 */
export function applySway(material: Material, kind: SwayKind, drag = new Vector3()): Material {
  material.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
    Object.assign(shader.uniforms, wind, { uDrag: { value: drag } });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${SWAY_PARS}`)
      .replace('#include <project_vertex>', vertexReplacement(kind));
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vSheen;')
      .replace(
        '#include <color_fragment>',
        '#include <color_fragment>\ndiffuseColor.rgb *= 1.0 + vSheen;',
      )
      // Blades, petals and leaf cards are double-sided with normals set for their front. Three.js
      // turns a back face's normal over, which lit it as if it faced the soil: from a low camera
      // half a field went near-black. Both faces keep the one normal.
      .replace(
        '#include <normal_fragment_begin>',
        '#include <normal_fragment_begin>\nnormal *= faceDirection;',
      );
  };
  material.customProgramCacheKey = () => `sway-${kind}`;
  return material;
}
