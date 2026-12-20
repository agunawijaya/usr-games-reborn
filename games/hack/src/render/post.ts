import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { FXAAShader } from 'three/examples/jsm/shaders/FXAAShader.js';
import type { Look } from './looks';
import { quality } from './quality';

/**
 * The finishing passes: bloom on light sources (flame, bulb, eyeshine, potion glow), then tone
 * mapping, then a grade in display space with vignette and film grain. A `wash` colour tints the
 * whole frame for moments like drinking an unknown potion.
 */
const GradeShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uLift: { value: new THREE.Vector3() },
    uGain: { value: new THREE.Vector3(1, 1, 1) },
    uSaturation: { value: 1 },
    uVignette: { value: 0.5 },
    uGrain: { value: 0.05 },
    uTime: { value: 0 },
    uWash: { value: new THREE.Vector4(0, 0, 0, 0) },
    uAspect: { value: 16 / 9 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec3 uLift; uniform vec3 uGain; uniform float uSaturation;
    uniform float uVignette; uniform float uGrain; uniform float uTime; uniform vec4 uWash; uniform float uAspect;
    varying vec2 vUv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + uTime) * 43758.5453); }
    void main() {
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      c = c * uGain + uLift * (1.0 - c);
      float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(luma), c, uSaturation);
      // A coloured wash multiplies and lifts at once, so it tints the dark too.
      c = mix(c, c * uWash.rgb * 1.6 + uWash.rgb * 0.12, uWash.a);
      vec2 centred = (vUv - 0.5) * vec2(uAspect, 1.0);
      float vignette = smoothstep(0.35, 1.15, length(centred));
      c *= 1.0 - vignette * uVignette;
      c += (hash(vUv * 1000.0) - 0.5) * uGrain;
      gl_FragColor = vec4(c, 1.0);
    }
  `,
};

export interface Post {
  composer: EffectComposer;
  bloom: UnrealBloomPass;
  setLook(look: Look): void;
  /** A full-frame colour wash, alpha 0–1. */
  setWash(colour: THREE.Color, amount: number): void;
  setSize(width: number, height: number): void;
  render(time: number, animateGrain: boolean): void;
}

export function createPost(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
): Post {
  const target = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    samples: quality.msaa,
  });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.5, 0.5, 0.85);
  if (quality.bloom) composer.addPass(bloom);
  composer.addPass(new OutputPass());
  // Without multisampling, a cheap edge smoother after tone mapping keeps edges from crawling.
  const fxaa = quality.msaa === 0 ? new ShaderPass(FXAAShader) : null;
  if (fxaa) composer.addPass(fxaa);
  const grade = new ShaderPass(GradeShader);
  composer.addPass(grade);
  const u = grade.uniforms as typeof GradeShader.uniforms;

  return {
    composer,
    bloom,
    setLook(look) {
      bloom.strength = look.bloom.strength;
      bloom.radius = look.bloom.radius;
      bloom.threshold = look.bloom.threshold;
      u.uLift.value.set(...look.grade.lift);
      u.uGain.value.set(...look.grade.gain);
      u.uSaturation.value = look.grade.saturation;
      u.uVignette.value = look.grade.vignette;
      u.uGrain.value = look.grade.grain;
    },
    setWash(colour, amount) {
      u.uWash.value.set(colour.r, colour.g, colour.b, amount);
    },
    setSize(width, height) {
      composer.setSize(width, height);
      const ratio = renderer.getPixelRatio();
      fxaa?.uniforms.resolution!.value.set(1 / (width * ratio), 1 / (height * ratio));
      u.uAspect.value = width / height;
    },
    render(time, animateGrain) {
      u.uTime.value = animateGrain ? time % 100 : 0;
      composer.render();
    },
  };
}
