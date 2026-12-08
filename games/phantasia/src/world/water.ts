import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Mesh,
  ShaderMaterial,
  UniformsLib,
  UniformsUtils,
  type CatmullRomCurve3,
} from 'three';
import { GLSL_NOISE } from './noise';
import { wind } from './wind';

export interface WaterPaint {
  deep: Color;
  shallow: Color;
  sky: Color;
  glint: Color;
}

const VERTEX = /* glsl */ `
  #include <fog_pars_vertex>
  varying vec2 vUv;
  varying vec3 vWorld;
  void main() {
    vUv = uv;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vec4 mvPosition = viewMatrix * world;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

const FRAGMENT = /* glsl */ `
  #include <fog_pars_fragment>
  uniform float uTime;
  uniform vec3 uDeep;
  uniform vec3 uShallow;
  uniform vec3 uSky;
  uniform vec3 uGlint;
  varying vec2 vUv;
  varying vec3 vWorld;
  ${GLSL_NOISE}

  void main() {
    // uv.x runs downstream, uv.y from bank to bank.
    float bank = abs(vUv.y - 0.5) * 2.0;
    vec3 colour = mix(uDeep, uShallow, smoothstep(0.35, 1.0, bank));
    vec2 flow = vec2(vUv.x * 9.0 - uTime * 0.9, vUv.y * 3.0);
    float ripples = phFbm(flow + vec2(phNoise(flow * 0.5 + uTime * 0.2) * 1.5, 0.0));
    colour = mix(colour, uSky, smoothstep(0.45, 0.75, ripples) * 0.45);
    // Moving highlights: thin bright streaks that slide downstream.
    float streak = phNoise(vec2(vUv.x * 26.0 - uTime * 2.4, vUv.y * 7.0));
    colour += uGlint * smoothstep(0.78, 0.92, streak) * (1.0 - bank * 0.6);
    float foam = smoothstep(0.82, 1.0, bank) * (0.6 + 0.4 * phNoise(flow * 2.0));
    colour = mix(colour, uGlint * 0.85, foam * 0.55);
    gl_FragColor = vec4(colour, 1.0);
    #include <fog_fragment>
  }
`;

/** A stream: a ribbon laid along a curve just above the carved bed, with flowing light. */
export class Stream {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;

  constructor(
    curve: CatmullRomCurve3,
    width: number,
    groundAt: (x: number, z: number) => number,
    paint: WaterPaint,
  ) {
    const segments = 160;
    const positions: number[] = [];
    const uvs: number[] = [];
    const index: number[] = [];
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const point = curve.getPointAt(t);
      const tangent = curve.getTangentAt(t);
      const side = { x: -tangent.z, z: tangent.x };
      const length = Math.hypot(side.x, side.z) || 1;
      for (const edge of [-1, 1]) {
        const x = point.x + (side.x / length) * edge * width * 0.5;
        const z = point.z + (side.z / length) * edge * width * 0.5;
        positions.push(x, Math.max(groundAt(point.x, point.z), groundAt(x, z) - 0.05) + 0.06, z);
        uvs.push(t * (curve.getLength() / width) * 0.25, edge < 0 ? 0 : 1);
      }
      if (i < segments) {
        const a = i * 2;
        index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    const material = new ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      fog: true,
      uniforms: UniformsUtils.merge([
        UniformsLib.fog,
        {
          uDeep: { value: new Color() },
          uShallow: { value: new Color() },
          uSky: { value: new Color() },
          uGlint: { value: new Color() },
        },
      ]),
    });
    material.uniforms.uTime = wind.uTime;
    this.mesh = new Mesh(geometry, material);
    this.mesh.receiveShadow = true;
    this.repaint(paint);
  }

  repaint(paint: WaterPaint): void {
    const u = this.mesh.material.uniforms;
    (u.uDeep!.value as Color).copy(paint.deep);
    (u.uShallow!.value as Color).copy(paint.shallow);
    (u.uSky!.value as Color).copy(paint.sky);
    (u.uGlint!.value as Color).copy(paint.glint);
  }
}
