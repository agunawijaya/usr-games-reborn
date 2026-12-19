import {
  Color,
  type Material,
  type WebGLProgramParametersWithUniforms,
  type WebGLRenderer,
} from 'three';
import { GLSL_NOISE } from '../world/noise';

/**
 * How the current ring lights its figures, shared by every actor material. A ring sets these
 * when its appearance changes, so a hero in the Ember Wood picks up its amber and one under the
 * moon its blue.
 */
export const figureLight = {
  /** Colour of the soft rim that lifts a figure off the painting behind it. */
  uRimColour: { value: new Color(0xfff2d8) },
  uRimStrength: { value: 0.55 },
  /** Where the light turns away, colour cools towards the ring's shade instead of going grey. */
  uShadeTint: { value: new Color(0.82, 0.86, 1.0) },
  /** Strength of the painted grain on cloth and skin. */
  uBrush: { value: 0.17 },
};

/**
 * Alpha written by faces into the detail layer. The figures' brushwork leaves these pixels alone,
 * so an eye two pixels wide survives at a distance. Any other figure pixel is fully opaque.
 */
export const SHARP_ALPHA = 254 / 255;

export interface PaintOptions {
  /** A face: kept out of the figures' brushwork (see `SHARP_ALPHA`). */
  sharp?: boolean;
  /** Skin: where light turns to shadow it warms, as light does under skin, and the grain is finer. */
  skin?: boolean;
  /**
   * Woven cloth: a fine weave of threads up close, fading out before it can shimmer. `marked`
   * lays it only where the geometry's `weave` attribute says the surface is cloth.
   */
  cloth?: boolean | 'marked';
}

const FRAGMENT_PARTS = /* glsl */ `
  uniform vec3 uRimColour;
  uniform float uRimStrength;
  uniform vec3 uShadeTint;
  uniform float uBrush;
  varying vec3 vBrush;
  varying float vWeave;
  ${GLSL_NOISE}
`;

/**
 * Painted shading, applied after the lights: the shadow side takes the ring's shade colour, the
 * lit side keeps its warmth, a soft rim catches the silhouette, and a grain of short strokes
 * fixed to the cloth and skin breaks up the plastic smoothness of plain shading.
 */
const PAINT = /* glsl */ `
  {
    vec3 viewDirection = normalize(vViewPosition);
    float facing = clamp(dot(normal, viewDirection), 0.0, 1.0);
    float lit = clamp(dot(reflectedLight.directDiffuse, vec3(0.3333)) / max(dot(diffuseColor.rgb, vec3(0.3333)), 0.02), 0.0, 1.5);
    vec3 shade = mix(uShadeTint, vec3(1.0), smoothstep(0.05, 0.75, lit));
    outgoingLight *= shade;
    float rim = pow(1.0 - facing, 3.0) * uRimStrength;
    outgoingLight += uRimColour * rim * (0.35 + diffuseColor.rgb * 0.65);
    float stroke = phNoise(vec2(vBrush.x * 22.0 + vBrush.z * 14.0, vBrush.y * 6.0)) - 0.5;
    float tooth = phNoise(vBrush.xy * 140.0 + vBrush.z * 90.0) - 0.5;
    #ifdef PAINT_SKIN
      float turning = smoothstep(0.0, 0.28, lit) * (1.0 - smoothstep(0.28, 0.9, lit));
      outgoingLight += diffuseColor.rgb * vec3(0.5, 0.15, 0.06) * turning * 0.35;
      // Light passing under the skin: the shadow side glows a warm red, strongest where the light
      // has only just turned away, so a face is never one flat tone.
      float under = (1.0 - smoothstep(0.0, 0.7, lit)) * smoothstep(-0.2, 0.5, facing);
      outgoingLight += diffuseColor.rgb * vec3(0.26, 0.09, 0.05) * under;
      // Shadowed skin stays warm and open rather than going grey.
      outgoingLight = max(outgoingLight, diffuseColor.rgb * vec3(0.38, 0.29, 0.27) * uShadeTint);
      outgoingLight *= 1.0 + (stroke * 0.7 + tooth * 0.3) * uBrush;
    #else
      outgoingLight *= 1.0 + (stroke * 1.4 + tooth * 0.5) * uBrush;
    #endif
    #ifdef PAINT_CLOTH
      vec3 threads = vBrush * 560.0;
      float weave = sin(threads.x + threads.z) * sin(threads.y);
      float slub = phNoise(vec2(threads.y * 0.05, (threads.x + threads.z) * 0.6)) - 0.5;
      float near = 1.0 - smoothstep(0.35, 1.1, length(fwidth(threads)));
      outgoingLight *= 1.0 + (weave * 0.06 + slub * 0.05) * near * vWeave;
    #endif
  }
`;

const SHARP = /* glsl */ `
  #include <opaque_fragment>
  gl_FragColor.a = ${SHARP_ALPHA.toFixed(6)};
`;

/**
 * Gives an actor material the painted look on top of whatever it already does (skinning, the
 * cloak's lining, the wind). Lambert and Phong materials only.
 */
export function paintedFigure<T extends Material>(material: T, options: PaintOptions = {}): T {
  const defines = `${options.skin ? '#define PAINT_SKIN\n' : ''}${options.cloth ? '#define PAINT_CLOTH\n' : ''}`;
  const weaveVertex =
    options.cloth === 'marked'
      ? 'attribute float weave;\nvarying float vWeave;'
      : 'varying float vWeave;';
  const weaveValue = options.cloth === 'marked' ? 'vWeave = weave;' : 'vWeave = 1.0;';
  const previous = material.onBeforeCompile.bind(material);
  const previousKey = material.customProgramCacheKey.bind(material);
  material.onBeforeCompile = (
    shader: WebGLProgramParametersWithUniforms,
    renderer: WebGLRenderer,
  ) => {
    previous(shader, renderer);
    Object.assign(shader.uniforms, figureLight);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vBrush;\n${weaveVertex}`)
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>\nvBrush = position;\n${weaveValue}`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `${defines}#include <common>\n${FRAGMENT_PARTS}`)
      .replace(
        '#include <opaque_fragment>',
        `${PAINT}\n${options.sharp ? SHARP : '#include <opaque_fragment>'}`,
      );
  };
  material.customProgramCacheKey = () =>
    `${previousKey()}-painted${options.sharp ? '-sharp' : ''}${options.skin ? '-skin' : ''}${options.cloth ? `-cloth-${options.cloth}` : ''}`;
  return material;
}

/** Keeps an unlit material (a catch-light) out of the figures' brushwork, as `sharp` does. */
export function markSharp<T extends Material>(material: T): T {
  const previous = material.onBeforeCompile.bind(material);
  material.onBeforeCompile = (
    shader: WebGLProgramParametersWithUniforms,
    renderer: WebGLRenderer,
  ) => {
    previous(shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', SHARP);
  };
  material.customProgramCacheKey = () => 'sharp';
  return material;
}
