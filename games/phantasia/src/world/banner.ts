import type { Color } from 'three';
import {
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshLambertMaterial,
  Vector3,
  type WebGLProgramParametersWithUniforms,
} from 'three';
import { MeshBuilder } from '../actors/rig/mesh-builder';
import { blob, line, surface, sweep } from '../actors/rig/sculpt';
import { GLSL_NOISE } from './noise';
import { wind } from './wind';

export interface BannerPaint {
  field: Color;
  stripe: Color;
  device: Color;
  pole: Color;
  finial: Color;
}

/** Shared uniform: how hard the banners stream, raised for the coronation's sudden wind. */
export const bannerWind = { uLift: { value: 0.35 } };

/**
 * Cloth that streams from its pole: a wave runs from the hoist to the fly, growing towards the
 * free end, carried by the shared wind and lifted by `bannerWind`.
 */
function bannerMaterial(): MeshLambertMaterial {
  const material = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide });
  material.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
    Object.assign(shader.uniforms, wind, bannerWind);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         attribute float fly;
         uniform float uTime;
         uniform float uWindStrength;
         uniform float uLift;
         ${GLSL_NOISE}`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         float gust = 0.6 + 0.6 * phNoise(vec2(uTime * 0.4, position.y));
         float wave = sin(fly * 7.0 - uTime * 6.0) * 0.16 + sin(fly * 13.0 - uTime * 9.0 + position.y * 2.0) * 0.05;
         transformed.x += wave * fly * (0.5 + gust * uWindStrength);
         transformed.y += uLift * fly * fly * gust * 1.2;`,
      );
  };
  material.customProgramCacheKey = () => 'banner';
  return material;
}

/**
 * A tall pole with a long swallow-tailed banner: a field, hem stripes and the throne's device,
 * a ring round a small crown.
 */
export function buildBanner(paint: BannerPaint, height = 6.5, length = 3.2): Group {
  const group = new Group();
  const pole = new MeshBuilder();
  pole.add(
    sweep(line(new Vector3(0, 0, 0), new Vector3(0, height, 0), 8), {
      sides: 8,
      radius: (t) => 0.05 - t * 0.015,
      capEnd: true,
    }),
    paint.pole,
  );
  pole.add(
    blob(new Vector3(0, height + 0.12, 0), new Vector3(0.1, 0.16, 0.1), [10, 8]),
    paint.finial,
  );
  const poleMesh = new Mesh(pole.build(), new MeshLambertMaterial({ vertexColors: true }));
  poleMesh.castShadow = true;
  group.add(poleMesh);

  const drop = 1.15;
  const cloth = surface(30, 8, (u, v, out) => {
    // The fly end is cut into two tails: points in the notch fold back onto the hoist line.
    const notch = u > 0.8 && Math.abs(v - 0.5) < (u - 0.8) * 1.4;
    const reach = notch ? 0.8 + Math.abs(v - 0.5) / 1.4 : u;
    out.set(0.02, height - 0.25 - v * drop - reach * reach * 0.35, -reach * length);
  });
  const params = cloth.attributes.param!;
  const fly: number[] = [];
  for (let i = 0; i < params.count; i++) fly.push(params.getY(i));
  const painted = new MeshBuilder().add(cloth, (info, out) => {
    const u = info.around;
    const v = info.along;
    out.copy(paint.field);
    if (v < 0.1 || v > 0.9) out.copy(paint.stripe);
    const dx = (u - 0.3) * length;
    const dy = (0.5 - v) * drop;
    if (Math.abs(Math.hypot(dx, dy) - 0.36) < 0.045) out.copy(paint.device);
    // The crown: a band with three points.
    const band = dy > -0.12 && dy < -0.02 && Math.abs(dx) < 0.19;
    const point =
      dy >= -0.02 &&
      dy < 0.14 &&
      Math.abs(dx) < 0.19 &&
      Math.abs(((((dx + 0.19) / 0.38) * 3) % 1) - 0.5) < 0.5 - (dy + 0.02) * 3;
    if (band || point) out.copy(paint.device);
    out.multiplyScalar(0.92 + Math.sin(u * 40) * 0.03);
  });
  const geometry = painted.build();
  geometry.setAttribute('fly', new Float32BufferAttribute(fly, 1));
  const flag = new Mesh(geometry, bannerMaterial());
  flag.castShadow = true;
  group.add(flag);
  return group;
}
