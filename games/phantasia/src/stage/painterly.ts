import {
  Color,
  DepthTexture,
  HalfFloatType,
  LinearFilter,
  Mesh,
  NearestFilter,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Vector2,
  WebGLRenderTarget,
  type Camera,
  type PerspectiveCamera,
  type WebGLRenderer,
} from 'three';
import { CANVAS_LAYER, DETAIL_LAYER, OVERLAY_LAYER } from './layers';

/**
 * The living-painting pipeline, sharp where the eye looks and painterly where it rests.
 *
 * 1. The landscape (canvas layer) is rendered at full resolution on High, with its depth.
 * 2. A sector filter turns it into brushwork. Strokes follow the local edges, and the brush
 *    shrinks wherever the picture has structure: at silhouettes, at depth edges and close to the
 *    camera. Flat grass, sky and distance carry the strokes; edges stay clean.
 * 3. The detail layer (figures, creatures, leaves) is rendered at the device's own resolution and
 *    given a lighter stroke that never reaches across a figure's outline.
 * 4. The composite lays the detail over the painting, draws outlines, grades each ring, and carries
 *    the screen effects (travel clouds, flashes, fades).
 * 5. A final pass sharpens by local contrast, tone-maps, adds the vignette and the canvas weave.
 *
 * There is no depth of field and no bloom: nothing softens the subject.
 */

const FULLSCREEN_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const DEPTH_HELPERS = /* glsl */ `
  #include <packing>
  uniform float uNear;
  uniform float uFar;
  float viewDistance(sampler2D depthMap, vec2 uv) {
    return -perspectiveDepthToViewZ(texture2D(depthMap, uv).x, uNear, uFar);
  }
`;

const STROKE_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform sampler2D tSource;
  uniform sampler2D tDepth;
  uniform vec2 uTexel;
  uniform float uRadius;
  uniform float uStretch;
  varying vec2 vUv;
  ${DEPTH_HELPERS}

  float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }

  void main() {
    vec3 centre = texture2D(tSource, vUv).rgb;
    float d0 = viewDistance(tDepth, vUv);

    // Local structure: the luminance gradient gives the stroke direction and says how busy the
    // picture is here; the depth difference across the same taps finds silhouettes.
    vec2 t = uTexel * 1.5;
    vec2 offsets[4];
    offsets[0] = vec2(-t.x, 0.0);
    offsets[1] = vec2(t.x, 0.0);
    offsets[2] = vec2(0.0, -t.y);
    offsets[3] = vec2(0.0, t.y);
    float lum[4];
    float depthStep = 0.0;
    for (int i = 0; i < 4; i++) {
      lum[i] = luma(texture2D(tSource, vUv + offsets[i]).rgb);
      depthStep = max(depthStep, abs(viewDistance(tDepth, vUv + offsets[i]) - d0));
    }
    vec2 gradient = vec2(lum[1] - lum[0], lum[3] - lum[2]);
    float strength = length(gradient);
    float silhouette = smoothstep(0.04, 0.16, depthStep / max(d0, 0.5));
    // Only strong edges hold the brush back; grass and leaves are busy everywhere and should
    // still be painted.
    float edge = smoothstep(0.14, 0.4, strength);
    // Near the camera every pixel is worth more: the brush gets finer.
    float nearness = clamp((d0 - 1.5) / 10.0, 0.4, 1.0);
    float radius = uRadius * nearness * mix(1.0, 0.3, silhouette) * mix(1.0, 0.6, edge);

    vec2 along = strength > 1e-4 ? vec2(-gradient.y, gradient.x) / strength : vec2(1.0, 0.0);
    vec2 across = vec2(-along.y, along.x);
    float anisotropy = mix(1.1, uStretch, smoothstep(0.02, 0.14, strength));

    vec3 sum = vec3(0.0);
    float total = 0.0;
    // Eight sectors of a turned, stretched disc; each is a candidate stroke.
    for (int s = 0; s < 8; s++) {
      float base = (float(s) + 0.5) * 0.7853982;
      vec3 mean = centre;
      vec3 square = centre * centre;
      for (int k = 1; k <= 2; k++) {
        float angle = base + (mod(float(k), 2.0) - 0.5) * 0.36;
        float reach = radius * float(k) / 2.0;
        vec2 o = (along * cos(angle) * anisotropy + across * sin(angle) / anisotropy) * reach * uTexel;
        vec3 c = min(texture2D(tSource, vUv + o).rgb, vec3(4.0));
        mean += c;
        square += c * c;
      }
      mean /= 3.0;
      vec3 variance = abs(square / 3.0 - mean * mean);
      float sigma = sqrt(variance.r + variance.g + variance.b) * 22.0;
      float w = 1.0 / (1.0 + pow(sigma, 5.0));
      sum += mean * w;
      total += w;
    }
    gl_FragColor = vec4(sum / total, 1.0);
  }
`;

/**
 * The figures' own, lighter stroke, on premultiplied colour. Taps outside the figure's coverage
 * are left out, so the brush never drags the background into a face or a hand.
 */
const DETAIL_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform sampler2D tDetail;
  uniform vec2 uTexel;
  uniform float uRadius;
  varying vec2 vUv;

  void main() {
    vec4 centre = texture2D(tDetail, vUv);
    if (centre.a < 0.002 || uRadius < 0.5) {
      gl_FragColor = centre;
      return;
    }
    if (centre.a > 0.99 && centre.a < 0.999) {
      // A face (see SHARP_ALPHA): no brushwork, only enough smoothing that its fine lines hold
      // still instead of flickering from pixel to pixel.
      vec2 nudge = 0.5 * uTexel;
      gl_FragColor = centre * 0.5 + 0.125 * (
        texture2D(tDetail, vUv + vec2(nudge.x, nudge.y)) + texture2D(tDetail, vUv + vec2(-nudge.x, nudge.y)) +
        texture2D(tDetail, vUv + vec2(nudge.x, -nudge.y)) + texture2D(tDetail, vUv - nudge));
      return;
    }
    vec3 base = centre.rgb / centre.a;
    vec3 sum = vec3(0.0);
    float total = 0.0;
    for (int s = 0; s < 8; s++) {
      float angle = (float(s) + 0.5) * 0.7853982;
      vec3 mean = base;
      vec3 square = base * base;
      float n = 1.0;
      for (int k = 1; k <= 2; k++) {
        vec2 o = vec2(cos(angle), sin(angle)) * uRadius * float(k) / 2.0 * uTexel;
        vec4 c = texture2D(tDetail, vUv + o);
        if (c.a > 0.5) {
          vec3 straight = c.rgb / c.a;
          mean += straight;
          square += straight * straight;
          n += 1.0;
        }
      }
      mean /= n;
      vec3 variance = abs(square / n - mean * mean);
      float w = 1.0 / (1.0 + pow(sqrt(variance.r + variance.g + variance.b) * 26.0, 4.0));
      sum += mean * w;
      total += w;
    }
    gl_FragColor = vec4(sum / total * centre.a, centre.a);
  }
`;

const COMPOSITE_FRAGMENT = /* glsl */ `
  uniform sampler2D tPaint;
  uniform sampler2D tWorldDepth;
  uniform sampler2D tDetail;
  uniform sampler2D tDetailDepth;
  uniform vec2 uWorldTexel;
  uniform vec2 uScreenTexel;
  uniform float uPainterly;
  uniform float uOutlineReach;
  uniform vec3 uOutlineTint;
  uniform vec3 uGrade;
  uniform float uSaturation;
  uniform float uCloud;
  uniform vec2 uCloudDrift;
  uniform vec3 uCloudLight;
  uniform vec3 uCloudShade;
  uniform float uFlash;
  uniform vec3 uFlashColor;
  uniform float uFade;
  uniform vec3 uFadeColor;
  varying vec2 vUv;
  ${DEPTH_HELPERS}

  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float valueNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 s = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), s.x),
               mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), s.x), s.y);
  }

  float fbm(vec2 p) {
    float sum = 0.0;
    float amplitude = 0.5;
    for (int octave = 0; octave < 5; octave++) {
      sum += amplitude * valueNoise(p);
      p = p * 2.03 + vec2(17.1, 9.2);
      amplitude *= 0.5;
    }
    return sum;
  }

  /** Dark lines where a nearer surface meets a farther one, fading with distance. */
  float landscapeOutline(float centre) {
    vec2 o = uWorldTexel * uOutlineReach;
    float farther = 0.0;
    farther = max(farther, viewDistance(tWorldDepth, vUv + vec2(o.x, 0.0)) - centre);
    farther = max(farther, viewDistance(tWorldDepth, vUv - vec2(o.x, 0.0)) - centre);
    farther = max(farther, viewDistance(tWorldDepth, vUv + vec2(0.0, o.y)) - centre);
    farther = max(farther, viewDistance(tWorldDepth, vUv - vec2(0.0, o.y)) - centre);
    float relative = farther / max(centre, 0.5);
    return smoothstep(0.08, 0.3, relative) * (1.0 - smoothstep(10.0, 34.0, centre));
  }

  float detailVisibility(vec2 uv, float worldDistance) {
    float detailDistance = viewDistance(tDetailDepth, uv);
    return smoothstep(-0.35, 0.05, worldDistance - detailDistance);
  }

  void main() {
    vec3 colour = texture2D(tPaint, vUv).rgb;
    float worldDistance = viewDistance(tWorldDepth, vUv);
    if (uPainterly > 0.5) {
      colour = mix(colour, colour * uOutlineTint, landscapeOutline(worldDistance) * 0.75);
    }
    vec4 detail = texture2D(tDetail, vUv);
    float shown = detailVisibility(vUv, worldDistance);
    float coverage = detail.a * shown;
    // A thin, soft line round each figure: a painter's contour, one pixel wide.
    float rim = 0.0;
    if (uPainterly > 0.5) {
      for (int k = 0; k < 4; k++) {
        float angle = float(k) * 1.5707963 + 0.7853982;
        vec2 offset = vec2(cos(angle), sin(angle)) * uScreenTexel * 1.25;
        rim = max(rim, texture2D(tDetail, vUv + offset).a * detailVisibility(vUv + offset, worldDistance));
      }
      rim = clamp(rim - coverage, 0.0, 1.0);
    }
    colour = mix(colour, colour * uOutlineTint * 0.8, rim * 0.7);
    colour = colour * (1.0 - coverage) + detail.rgb * shown;

    float grey = dot(colour, vec3(0.299, 0.587, 0.114));
    colour = mix(vec3(grey), colour, uSaturation) * uGrade;
    colour += uFlashColor * uFlash;

    if (uCloud > 0.0) {
      vec2 cloudUv = vUv * vec2(2.4, 1.4) + uCloudDrift;
      float body = fbm(cloudUv);
      float edge = 1.0 - uCloud * 1.25;
      float cover = smoothstep(edge, edge + 0.22, body + (1.0 - vUv.y) * 0.08);
      vec3 cloud = mix(uCloudShade, uCloudLight, smoothstep(0.35, 0.8, fbm(cloudUv * 1.7 + 3.1)));
      colour = mix(colour, cloud, cover);
    }
    colour = mix(colour, uFadeColor, uFade);
    gl_FragColor = vec4(colour, 1.0);
  }
`;

/**
 * The last pass: contrast-adaptive sharpening (stronger where local contrast is low, so edges
 * do not ring), then tone mapping, the vignette, the canvas weave and the output colour space.
 */
const FINISH_FRAGMENT = /* glsl */ `
  uniform sampler2D tImage;
  uniform vec2 uTexel;
  uniform float uSharpen;
  uniform float uVignette;
  uniform float uGrain;
  uniform float uPainterly;
  varying vec2 vUv;

  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float valueNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 s = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), s.x),
               mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), s.x), s.y);
  }

  float canvasWeave(vec2 pixel) {
    float warp = sin(pixel.x * 1.15 + 3.0 * valueNoise(pixel * 0.045));
    float weft = sin(pixel.y * 1.15 + 3.0 * valueNoise(pixel.yx * 0.05 + 7.0));
    float tooth = valueNoise(pixel * 0.6) - 0.5;
    return warp * weft * 0.55 + tooth * 0.8;
  }

  vec3 imageAt(vec2 uv) {
    return min(texture2D(tImage, uv).rgb, vec3(8.0));
  }

  void main() {
    vec3 c = imageAt(vUv);
    vec3 n = imageAt(vUv + vec2(0.0, uTexel.y));
    vec3 s = imageAt(vUv - vec2(0.0, uTexel.y));
    vec3 e = imageAt(vUv + vec2(uTexel.x, 0.0));
    vec3 w = imageAt(vUv - vec2(uTexel.x, 0.0));
    vec3 lowest = min(c, min(min(n, s), min(e, w)));
    vec3 highest = max(c, max(max(n, s), max(e, w)));
    vec3 room = clamp(min(lowest, max(vec3(1.0) - highest, vec3(0.0))) / max(highest, vec3(1e-4)), 0.0, 1.0);
    vec3 weight = -sqrt(room) * mix(0.125, 0.2, uSharpen) * uSharpen * 2.0;
    vec3 sharp = (c + (n + s + e + w) * weight) / (1.0 + 4.0 * weight);
    gl_FragColor = vec4(max(sharp, vec3(0.0)), 1.0);
    #include <tonemapping_fragment>
    vec2 centred = vUv - 0.5;
    gl_FragColor.rgb *= 1.0 - uVignette * smoothstep(0.25, 0.85, dot(centred, centred) * 2.2);
    if (uPainterly > 0.5) gl_FragColor.rgb *= 1.0 + canvasWeave(gl_FragCoord.xy) * uGrain;
    #include <colorspace_fragment>
  }
`;

export interface PaintQuality {
  /** Share of the full resolution the landscape is painted at (1 on High: never upscaled). */
  canvasScale: number;
  /** Largest stroke radius, in canvas pixels, where the picture is flat and far. */
  brushRadius: number;
  /** The figures' lighter stroke, in screen pixels. */
  detailRadius: number;
  /** Strength of the final sharpening, 0 to 1. */
  sharpen: number;
}

/** Screen-wide effects any part of the game may drive. */
export interface ScreenEffects {
  cloud: number;
  cloudDrift: Vector2;
  flash: number;
  fade: number;
  fadeColor: Color;
}

export interface Grade {
  tint: Color;
  saturation: number;
  vignette: number;
  outlineTint: Color;
  cloudLight: Color;
  cloudShade: Color;
  flashColor: Color;
}

function makeTarget(width: number, height: number, withDepth: boolean): WebGLRenderTarget {
  const target = new WebGLRenderTarget(width, height, {
    type: HalfFloatType,
    minFilter: LinearFilter,
    magFilter: LinearFilter,
  });
  if (withDepth) {
    target.depthTexture = new DepthTexture(width, height);
    target.depthTexture.minFilter = NearestFilter;
    target.depthTexture.magFilter = NearestFilter;
  }
  return target;
}

function pass(
  fragmentShader: string,
  uniforms: Record<string, { value: unknown }>,
): ShaderMaterial {
  return new ShaderMaterial({
    vertexShader: FULLSCREEN_VERTEX,
    fragmentShader,
    uniforms,
    depthTest: false,
    depthWrite: false,
  });
}

export class PainterlyPipeline {
  painterly = true;
  readonly effects: ScreenEffects = {
    cloud: 0,
    cloudDrift: new Vector2(),
    flash: 0,
    fade: 0,
    fadeColor: new Color(1, 1, 1),
  };

  private quality: PaintQuality = {
    canvasScale: 1,
    brushRadius: 5.5,
    detailRadius: 2,
    sharpen: 0.45,
  };
  private canvasTarget = makeTarget(1, 1, true);
  private strokeTarget = makeTarget(1, 1, false);
  private detailTarget = makeTarget(1, 1, true);
  private detailPaintTarget = makeTarget(1, 1, false);
  private compositeTarget = makeTarget(1, 1, false);
  private readonly stroke: ShaderMaterial;
  private readonly detailStroke: ShaderMaterial;
  private readonly composite: ShaderMaterial;
  private readonly finish: ShaderMaterial;
  private readonly quad: Mesh;
  private readonly quadScene = new Scene();
  private readonly quadCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly clearColour = new Color();
  private width = 1;
  private height = 1;
  private frameCount = 0;

  constructor() {
    this.stroke = pass(STROKE_FRAGMENT, {
      tSource: { value: null },
      tDepth: { value: null },
      uTexel: { value: new Vector2() },
      uRadius: { value: this.quality.brushRadius },
      uStretch: { value: 2.4 },
      uNear: { value: 0.1 },
      uFar: { value: 400 },
    });
    this.detailStroke = pass(DETAIL_FRAGMENT, {
      tDetail: { value: null },
      uTexel: { value: new Vector2() },
      uRadius: { value: this.quality.detailRadius },
    });
    this.composite = pass(COMPOSITE_FRAGMENT, {
      tPaint: { value: null },
      tWorldDepth: { value: null },
      tDetail: { value: null },
      tDetailDepth: { value: null },
      uWorldTexel: { value: new Vector2() },
      uScreenTexel: { value: new Vector2() },
      uNear: { value: 0.1 },
      uFar: { value: 400 },
      uPainterly: { value: 1 },
      uOutlineReach: { value: 1.6 },
      uOutlineTint: { value: new Color(0.42, 0.36, 0.4) },
      uGrade: { value: new Color(1, 1, 1) },
      uSaturation: { value: 1.12 },
      uCloud: { value: 0 },
      uCloudDrift: { value: new Vector2() },
      uCloudLight: { value: new Color(1, 1, 1) },
      uCloudShade: { value: new Color(0.7, 0.74, 0.82) },
      uFlash: { value: 0 },
      uFlashColor: { value: new Color(1, 0.9, 0.7) },
      uFade: { value: 0 },
      uFadeColor: { value: new Color(1, 1, 1) },
    });
    this.finish = pass(FINISH_FRAGMENT, {
      tImage: { value: null },
      uTexel: { value: new Vector2() },
      uSharpen: { value: this.quality.sharpen },
      uVignette: { value: 0.35 },
      uGrain: { value: 0.035 },
      uPainterly: { value: 1 },
    });
    this.quad = new Mesh(new PlaneGeometry(2, 2), this.stroke);
    this.quad.frustumCulled = false;
    this.quadScene.add(this.quad);
  }

  /** What the brush is doing right now, for the review scripts' check that every scene is painted. */
  brush(): { painterly: boolean; brushRadius: number; detailRadius: number; canvasScale: number } {
    return {
      painterly: this.painterly,
      brushRadius: this.painterly ? this.quality.brushRadius : 0,
      detailRadius: this.painterly ? this.quality.detailRadius : 0,
      canvasScale: this.quality.canvasScale,
    };
  }

  setQuality(quality: PaintQuality): void {
    this.quality = quality;
    this.stroke.uniforms.uRadius!.value = quality.brushRadius;
    this.detailStroke.uniforms.uRadius!.value = quality.detailRadius;
    this.finish.uniforms.uSharpen!.value = quality.sharpen;
    this.setSize(this.width, this.height);
  }

  setGrade(grade: Grade): void {
    const u = this.composite.uniforms;
    (u.uGrade!.value as Color).copy(grade.tint);
    u.uSaturation!.value = grade.saturation;
    (u.uOutlineTint!.value as Color).copy(grade.outlineTint);
    (u.uCloudLight!.value as Color).copy(grade.cloudLight);
    (u.uCloudShade!.value as Color).copy(grade.cloudShade);
    (u.uFlashColor!.value as Color).copy(grade.flashColor);
    this.finish.uniforms.uVignette!.value = grade.vignette;
  }

  /** Sizes every target from the drawing buffer's size in device pixels. */
  setSize(width: number, height: number): void {
    this.width = width;
    this.height = height;
    const scale = this.painterly ? this.quality.canvasScale : 1;
    const canvasWidth = Math.max(1, Math.round(width * scale));
    const canvasHeight = Math.max(1, Math.round(height * scale));
    for (const target of [
      this.canvasTarget,
      this.strokeTarget,
      this.detailTarget,
      this.detailPaintTarget,
      this.compositeTarget,
    ]) {
      target.dispose();
    }
    this.canvasTarget = makeTarget(canvasWidth, canvasHeight, true);
    this.strokeTarget = makeTarget(canvasWidth, canvasHeight, false);
    this.detailTarget = makeTarget(width, height, true);
    this.detailPaintTarget = makeTarget(width, height, false);
    this.compositeTarget = makeTarget(width, height, false);
    (this.stroke.uniforms.uTexel!.value as Vector2).set(1 / canvasWidth, 1 / canvasHeight);
    (this.detailStroke.uniforms.uTexel!.value as Vector2).set(1 / width, 1 / height);
    (this.composite.uniforms.uWorldTexel!.value as Vector2).set(1 / canvasWidth, 1 / canvasHeight);
    (this.composite.uniforms.uScreenTexel!.value as Vector2).set(1 / width, 1 / height);
    (this.finish.uniforms.uTexel!.value as Vector2).set(1 / width, 1 / height);
  }

  setPainterly(on: boolean): void {
    this.painterly = on;
    this.setSize(this.width, this.height);
  }

  render(renderer: WebGLRenderer, scene: Scene, camera: PerspectiveCamera): void {
    // Shadows are redrawn every other frame: the sun's box follows a walking pace, so a frame's
    // delay never shows, and the shadow pass is one of the heaviest.
    renderer.shadowMap.needsUpdate = this.frameCount++ % 2 === 0;
    for (const material of [this.stroke, this.composite]) {
      material.uniforms.uNear!.value = camera.near;
      material.uniforms.uFar!.value = camera.far;
    }
    camera.layers.set(CANVAS_LAYER);
    renderer.setRenderTarget(this.canvasTarget);
    renderer.render(scene, camera);

    if (this.painterly) {
      this.stroke.uniforms.tSource!.value = this.canvasTarget.texture;
      this.stroke.uniforms.tDepth!.value = this.canvasTarget.depthTexture;
      this.drawQuad(renderer, this.stroke, this.strokeTarget);
    }

    this.renderDetail(renderer, scene, camera);
    this.detailStroke.uniforms.tDetail!.value = this.detailTarget.texture;
    this.detailStroke.uniforms.uRadius!.value = this.painterly ? this.quality.detailRadius : 0;
    this.drawQuad(renderer, this.detailStroke, this.detailPaintTarget);

    const u = this.composite.uniforms;
    u.tPaint!.value = this.painterly ? this.strokeTarget.texture : this.canvasTarget.texture;
    u.tWorldDepth!.value = this.canvasTarget.depthTexture;
    u.tDetail!.value = this.detailPaintTarget.texture;
    u.tDetailDepth!.value = this.detailTarget.depthTexture;
    u.uPainterly!.value = this.painterly ? 1 : 0;
    u.uCloud!.value = this.effects.cloud;
    (u.uCloudDrift!.value as Vector2).copy(this.effects.cloudDrift);
    u.uFlash!.value = this.effects.flash;
    u.uFade!.value = this.effects.fade;
    (u.uFadeColor!.value as Color).copy(this.effects.fadeColor);
    this.drawQuad(renderer, this.composite, this.compositeTarget);

    this.finish.uniforms.tImage!.value = this.compositeTarget.texture;
    this.finish.uniforms.uPainterly!.value = this.painterly ? 1 : 0;
    this.drawQuad(renderer, this.finish, null);
    this.renderOverlay(renderer, scene, camera);
  }

  private renderOverlay(renderer: WebGLRenderer, scene: Scene, camera: Camera): void {
    const background = scene.background;
    scene.background = null;
    renderer.autoClear = false;
    camera.layers.set(OVERLAY_LAYER);
    renderer.setRenderTarget(null);
    renderer.render(scene, camera);
    renderer.autoClear = true;
    camera.layers.set(CANVAS_LAYER);
    scene.background = background;
  }

  private renderDetail(renderer: WebGLRenderer, scene: Scene, camera: Camera): void {
    const background = scene.background;
    scene.background = null;
    renderer.getClearColor(this.clearColour);
    const clearAlpha = renderer.getClearAlpha();
    renderer.setClearColor(0x000000, 0);
    camera.layers.set(DETAIL_LAYER);
    renderer.setRenderTarget(this.detailTarget);
    renderer.clear();
    renderer.render(scene, camera);
    renderer.setClearColor(this.clearColour, clearAlpha);
    scene.background = background;
    camera.layers.set(CANVAS_LAYER);
  }

  private drawQuad(
    renderer: WebGLRenderer,
    material: ShaderMaterial,
    target: WebGLRenderTarget | null,
  ): void {
    this.quad.material = material;
    renderer.setRenderTarget(target);
    renderer.render(this.quadScene, this.quadCamera);
  }
}
