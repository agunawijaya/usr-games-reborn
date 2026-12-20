import type * as THREE from 'three';

/**
 * Fine surface for sculpted bodies, which have no UVs: value noise sampled at the model-space
 * position (so it sticks to the body as it bends) bumps the shading normal through screen-space
 * derivatives and mottles the colour a little. Skin gets pores and wrinkles, hide gets grain,
 * cloth a soft weave; nothing reads as modelling clay any more.
 *
 * `scale` is the size of the finest feature in model units; `bump` its depth.
 */
export interface SurfaceDetail {
  scale: number;
  bump: number;
  mottle: number;
}

const NOISE = /* glsl */ `
  float dwHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float dwNoise(vec3 x) {
    vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(dwHash(i), dwHash(i + vec3(1, 0, 0)), f.x), mix(dwHash(i + vec3(0, 1, 0)), dwHash(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(dwHash(i + vec3(0, 0, 1)), dwHash(i + vec3(1, 0, 1)), f.x), mix(dwHash(i + vec3(0, 1, 1)), dwHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }
  float dwDetail(vec3 p) { return dwNoise(p) * 0.55 + dwNoise(p * 2.3 + 7.1) * 0.3 + dwNoise(p * 5.1 + 3.7) * 0.15; }
`;

export function withSurfaceDetail<T extends THREE.MeshStandardMaterial>(
  material: T,
  detail: SurfaceDetail,
): T {
  const previous = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    shader.uniforms.uDetailScale = { value: 1 / detail.scale };
    shader.uniforms.uDetailBump = { value: detail.bump };
    shader.uniforms.uDetailMottle = { value: detail.mottle };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vDetailPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDetailPos = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec3 vDetailPos;\nuniform float uDetailScale; uniform float uDetailBump; uniform float uDetailMottle;\n${NOISE}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float dwH = dwDetail(vDetailPos * uDetailScale);
        diffuseColor.rgb *= 1.0 - uDetailMottle * (dwH - 0.5);`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        {
          // Bump from screen-space derivatives of the height (the classic surface-gradient trick).
          vec3 dpdx = dFdx(-vViewPosition); vec3 dpdy = dFdy(-vViewPosition);
          float dhdx = dFdx(dwH) * uDetailBump; float dhdy = dFdy(dwH) * uDetailBump;
          vec3 r1 = cross(dpdy, normal); vec3 r2 = cross(normal, dpdx);
          float det = dot(dpdx, r1);
          vec3 grad = sign(det) * (dhdx * r1 + dhdy * r2);
          vec3 bumped = abs(det) * normal - grad;
          // A degenerate pixel (no screen derivative) keeps its normal: a NaN here would bloom
          // across the whole frame.
          if (abs(det) > 1e-14 && dot(bumped, bumped) > 1e-28) normal = normalize(bumped);
        }`,
      );
  };
  const previousKey = material.customProgramCacheKey.bind(material);
  material.customProgramCacheKey = () => `${previousKey()}|detail`;
  return material;
}
