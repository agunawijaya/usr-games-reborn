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
 * The living-painting pipeline.
 *
 * 1. The landscape (canvas layer) is rendered at a reduced resolution.
 * 2. A Kuwahara filter turns it into brushwork. Its sample grid is turned to follow the local
 *    edges and stretched along them, so strokes run with the shapes instead of forming the blocky
 *    squares of the plain filter.
 * 3. The detail layer (hero, creature, leaves, marker) is rendered sharp at full resolution.
 * 4. A composite pass lays the detail over the painting with a depth test, draws soft outlines on
 *    silhouettes, adds the canvas weave, and carries the screen effects: travel clouds, hit flash,
 *    fades.
 */

const FULLSCREEN_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const STROKE_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform sampler2D tSource;
  uniform vec2 uTexel;
  uniform float uStretch;
  varying vec2 vUv;

  float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }

  void main() {
    // Stroke direction from a smoothed luminance gradient: strokes run along edges.
    vec2 t = uTexel * 2.0;
    float l = luma(texture2D(tSource, vUv - vec2(t.x, 0.0)).rgb);
    float r = luma(texture2D(tSource, vUv + vec2(t.x, 0.0)).rgb);
    float d = luma(texture2D(tSource, vUv - vec2(0.0, t.y)).rgb);
    float u = luma(texture2D(tSource, vUv + vec2(0.0, t.y)).rgb);
    vec2 gradient = vec2(r - l, u - d);
    float strength = length(gradient);
    vec2 along = strength > 1e-4 ? vec2(-gradient.y, gradient.x) / strength : vec2(0.70710678);
    vec2 across = vec2(-along.y, along.x);
    float anisotropy = mix(1.15, uStretch, smoothstep(0.01, 0.12, strength));
    vec2 stepAlong = along * anisotropy * uTexel;
    vec2 stepAcross = across / anisotropy * uTexel;

    vec3 mean[4];
    vec3 square[4];
    for (int k = 0; k < 4; k++) { mean[k] = vec3(0.0); square[k] = vec3(0.0); }

    // Four overlapping quadrants of a rotated (2R+1)^2 window.
    for (int i = -RADIUS; i <= RADIUS; i++) {
      for (int j = -RADIUS; j <= RADIUS; j++) {
        vec3 c = texture2D(tSource, vUv + stepAlong * float(i) + stepAcross * float(j)).rgb;
        c = min(c, vec3(4.0));
        vec3 c2 = c * c;
        if (i <= 0 && j <= 0) { mean[0] += c; square[0] += c2; }
        if (i >= 0 && j <= 0) { mean[1] += c; square[1] += c2; }
        if (i <= 0 && j >= 0) { mean[2] += c; square[2] += c2; }
        if (i >= 0 && j >= 0) { mean[3] += c; square[3] += c2; }
      }
    }

    float n = float((RADIUS + 1) * (RADIUS + 1));
    vec3 result = vec3(0.0);
    float total = 0.0;
    for (int k = 0; k < 4; k++) {
      vec3 m = mean[k] / n;
      vec3 v = abs(square[k] / n - m * m);
      // Softly favour the calmest quadrant instead of picking it outright: no hard seams.
      float sigma = sqrt(v.r + v.g + v.b) * 24.0;
      float w = 1.0 / (1.0 + pow(sigma, 6.0));
      result += m * w;
      total += w;
    }
    gl_FragColor = vec4(result / total, 1.0);
  }
`;

const COMPOSITE_FRAGMENT = /* glsl */ `
  #include <packing>
  uniform sampler2D tPaint;
  uniform sampler2D tWorldDepth;
  uniform sampler2D tDetail;
  uniform sampler2D tDetailDepth;
  uniform vec2 uWorldTexel;
  uniform vec2 uScreenTexel;
  uniform float uNear;
  uniform float uFar;
  uniform float uPainterly;
  uniform float uOutlineReach;
  uniform vec3 uOutlineTint;
  uniform vec3 uGrade;
  uniform float uSaturation;
  uniform float uVignette;
  uniform float uGrain;
  uniform float uCloud;
  uniform vec2 uCloudDrift;
  uniform vec3 uCloudLight;
  uniform vec3 uCloudShade;
  uniform float uFlash;
  uniform vec3 uFlashColor;
  uniform float uFade;
  uniform vec3 uFadeColor;
  varying vec2 vUv;

  float viewDistance(sampler2D depthMap, vec2 uv) {
    return -perspectiveDepthToViewZ(texture2D(depthMap, uv).x, uNear, uFar);
  }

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
    // Lines only on near shapes: outlined far shapes would stack up like cut-out layers.
    return smoothstep(0.08, 0.3, relative) * (1.0 - smoothstep(10.0, 34.0, centre));
  }

  /** How much of a detail-layer pixel shows in front of the painted landscape. */
  float detailVisibility(vec2 uv, float worldDistance) {
    float detailDistance = viewDistance(tDetailDepth, uv);
    return smoothstep(-0.35, 0.05, worldDistance - detailDistance);
  }

  /**
   * A finer brush for the detail layer: a small Kuwahara on the premultiplied colour, so the hero
   * and the creature are painted with the same hand as the land, but at a size that keeps a face.
   */
  vec4 paintedDetail(vec2 uv) {
    vec4 centre = texture2D(tDetail, uv);
    if (uPainterly < 0.5 || centre.a < 0.002) return centre;
    vec4 mean[4];
    vec3 square[4];
    for (int k = 0; k < 4; k++) { mean[k] = vec4(0.0); square[k] = vec3(0.0); }
    for (int i = -2; i <= 2; i++) {
      for (int j = -2; j <= 2; j++) {
        vec4 c = texture2D(tDetail, uv + vec2(float(i), float(j)) * uScreenTexel);
        vec3 c2 = c.rgb * c.rgb;
        if (i <= 0 && j <= 0) { mean[0] += c; square[0] += c2; }
        if (i >= 0 && j <= 0) { mean[1] += c; square[1] += c2; }
        if (i <= 0 && j >= 0) { mean[2] += c; square[2] += c2; }
        if (i >= 0 && j >= 0) { mean[3] += c; square[3] += c2; }
      }
    }
    vec4 result = vec4(0.0);
    float total = 0.0;
    for (int k = 0; k < 4; k++) {
      vec4 m = mean[k] / 9.0;
      vec3 v = abs(square[k] / 9.0 - m.rgb * m.rgb);
      float w = 1.0 / (1.0 + pow(sqrt(v.r + v.g + v.b) * 30.0, 4.0));
      result += m * w;
      total += w;
    }
    // Keep the true silhouette from the centre sample: the brush may not grow the figure.
    vec4 painted = result / total;
    return vec4(painted.rgb * (centre.a / max(painted.a, 1e-3)), centre.a);
  }

  /** The canvas weave: fine crossing threads plus a little tooth. */
  float canvasWeave(vec2 pixel) {
    float warp = sin(pixel.x * 1.15 + 3.0 * valueNoise(pixel * 0.045));
    float weft = sin(pixel.y * 1.15 + 3.0 * valueNoise(pixel.yx * 0.05 + 7.0));
    float threads = warp * weft;
    float tooth = valueNoise(pixel * 0.6) - 0.5;
    return threads * 0.55 + tooth * 0.8;
  }

  void main() {
    vec3 colour = texture2D(tPaint, vUv).rgb;
    float worldDistance = viewDistance(tWorldDepth, vUv);

    if (uPainterly > 0.5) {
      float outline = landscapeOutline(worldDistance);
      colour = mix(colour, colour * uOutlineTint, outline * 0.75);
    }

    // The detail layer, premultiplied, with its own soft silhouette line.
    vec4 detail = paintedDetail(vUv);
    float shown = detailVisibility(vUv, worldDistance);
    float coverage = detail.a * shown;
    float rim = 0.0;
    if (uPainterly > 0.5) {
      for (int k = 0; k < 8; k++) {
        float angle = float(k) * 0.78539816;
        vec2 offset = vec2(cos(angle), sin(angle)) * uScreenTexel * 1.7;
        float a = texture2D(tDetail, vUv + offset).a;
        rim = max(rim, a * detailVisibility(vUv + offset, worldDistance));
      }
      rim = clamp(rim - coverage, 0.0, 1.0);
    }
    colour = mix(colour, colour * uOutlineTint * 0.8, rim * 0.85);
    colour = colour * (1.0 - coverage) + detail.rgb * shown;

    // Grade: a ring's own tint and a little extra saturation, as oil paint has.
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
    #include <tonemapping_fragment>

    vec2 centred = vUv - 0.5;
    float vignette = 1.0 - uVignette * smoothstep(0.25, 0.85, dot(centred, centred) * 2.2);
    gl_FragColor.rgb *= vignette;
    if (uPainterly > 0.5) {
      gl_FragColor.rgb *= 1.0 + canvasWeave(gl_FragCoord.xy) * uGrain;
    }
    #include <colorspace_fragment>
  }
`;

export interface PaintQuality {
  /** Fraction of the screen resolution the landscape is painted at. */
  canvasScale: number;
  /** Half-size of the brush window in canvas pixels. */
  brushRadius: number;
}

/** Screen-wide effects any part of the preview may drive. */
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

export class PainterlyPipeline {
  painterly = true;
  readonly effects: ScreenEffects = {
    cloud: 0,
    cloudDrift: new Vector2(),
    flash: 0,
    fade: 0,
    fadeColor: new Color(1, 1, 1),
  };

  private quality: PaintQuality = { canvasScale: 0.6, brushRadius: 4 };
  private canvasTarget = makeTarget(1, 1, true);
  private strokeTarget = makeTarget(1, 1, false);
  private detailTarget = makeTarget(1, 1, true);
  private readonly stroke: ShaderMaterial;
  private readonly composite: ShaderMaterial;
  private readonly quad: Mesh;
  private readonly quadScene = new Scene();
  private readonly quadCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly clearColour = new Color();
  private width = 1;
  private height = 1;

  constructor() {
    this.stroke = new ShaderMaterial({
      vertexShader: FULLSCREEN_VERTEX,
      fragmentShader: STROKE_FRAGMENT,
      defines: { RADIUS: this.quality.brushRadius },
      uniforms: {
        tSource: { value: null },
        uTexel: { value: new Vector2() },
        uStretch: { value: 2.6 },
      },
      depthTest: false,
      depthWrite: false,
    });
    this.composite = new ShaderMaterial({
      vertexShader: FULLSCREEN_VERTEX,
      fragmentShader: COMPOSITE_FRAGMENT,
      uniforms: {
        tPaint: { value: null },
        tWorldDepth: { value: null },
        tDetail: { value: null },
        tDetailDepth: { value: null },
        uWorldTexel: { value: new Vector2() },
        uScreenTexel: { value: new Vector2() },
        uNear: { value: 0.1 },
        uFar: { value: 400 },
        uPainterly: { value: 1 },
        uOutlineReach: { value: 1.4 },
        uOutlineTint: { value: new Color(0.42, 0.36, 0.4) },
        uGrade: { value: new Color(1, 1, 1) },
        uSaturation: { value: 1.12 },
        uVignette: { value: 0.35 },
        uGrain: { value: 0.045 },
        uCloud: { value: 0 },
        uCloudDrift: { value: new Vector2() },
        uCloudLight: { value: new Color(1, 1, 1) },
        uCloudShade: { value: new Color(0.7, 0.74, 0.82) },
        uFlash: { value: 0 },
        uFlashColor: { value: new Color(1, 0.9, 0.7) },
        uFade: { value: 0 },
        uFadeColor: { value: new Color(1, 1, 1) },
      },
      depthTest: false,
      depthWrite: false,
    });
    this.quad = new Mesh(new PlaneGeometry(2, 2), this.stroke);
    this.quad.frustumCulled = false;
    this.quadScene.add(this.quad);
  }

  setQuality(quality: PaintQuality): void {
    this.quality = quality;
    this.stroke.defines.RADIUS = quality.brushRadius;
    this.stroke.needsUpdate = true;
    this.setSize(this.width, this.height);
  }

  setGrade(grade: Grade): void {
    const u = this.composite.uniforms;
    (u.uGrade!.value as Color).copy(grade.tint);
    u.uSaturation!.value = grade.saturation;
    u.uVignette!.value = grade.vignette;
    (u.uOutlineTint!.value as Color).copy(grade.outlineTint);
    (u.uCloudLight!.value as Color).copy(grade.cloudLight);
    (u.uCloudShade!.value as Color).copy(grade.cloudShade);
    (u.uFlashColor!.value as Color).copy(grade.flashColor);
  }

  setSize(width: number, height: number): void {
    this.width = width;
    this.height = height;
    // Without the filter the landscape is painted at full size, so the comparison is fair.
    const scale = this.painterly ? this.quality.canvasScale : 1;
    const canvasWidth = Math.max(1, Math.round(width * scale));
    const canvasHeight = Math.max(1, Math.round(height * scale));
    for (const target of [this.canvasTarget, this.strokeTarget, this.detailTarget]) {
      target.dispose();
    }
    this.canvasTarget = makeTarget(canvasWidth, canvasHeight, true);
    this.strokeTarget = makeTarget(canvasWidth, canvasHeight, false);
    this.detailTarget = makeTarget(width, height, true);
    (this.stroke.uniforms.uTexel!.value as Vector2).set(1 / canvasWidth, 1 / canvasHeight);
    (this.composite.uniforms.uWorldTexel!.value as Vector2).set(1 / canvasWidth, 1 / canvasHeight);
    (this.composite.uniforms.uScreenTexel!.value as Vector2).set(1 / width, 1 / height);
  }

  setPainterly(on: boolean): void {
    this.painterly = on;
    this.setSize(this.width, this.height);
  }

  render(renderer: WebGLRenderer, scene: Scene, camera: PerspectiveCamera): void {
    // One shadow map per frame, shared by both layer passes.
    renderer.shadowMap.needsUpdate = true;
    camera.layers.set(CANVAS_LAYER);
    renderer.setRenderTarget(this.canvasTarget);
    renderer.render(scene, camera);

    if (this.painterly) {
      this.stroke.uniforms.tSource!.value = this.canvasTarget.texture;
      this.drawQuad(renderer, this.stroke, this.strokeTarget);
    }

    this.renderDetail(renderer, scene, camera);
    this.compose(renderer, camera);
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

  private compose(renderer: WebGLRenderer, camera: PerspectiveCamera): void {
    const u = this.composite.uniforms;
    u.tPaint!.value = this.painterly ? this.strokeTarget.texture : this.canvasTarget.texture;
    u.tWorldDepth!.value = this.canvasTarget.depthTexture;
    u.tDetail!.value = this.detailTarget.texture;
    u.tDetailDepth!.value = this.detailTarget.depthTexture;
    u.uNear!.value = camera.near;
    u.uFar!.value = camera.far;
    u.uPainterly!.value = this.painterly ? 1 : 0;
    u.uCloud!.value = this.effects.cloud;
    (u.uCloudDrift!.value as Vector2).copy(this.effects.cloudDrift);
    u.uFlash!.value = this.effects.flash;
    u.uFade!.value = this.effects.fade;
    (u.uFadeColor!.value as Color).copy(this.effects.fadeColor);
    this.drawQuad(renderer, this.composite, null);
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
