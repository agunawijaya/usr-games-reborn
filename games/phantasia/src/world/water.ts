import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Mesh,
  PlaneGeometry,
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

const SEA_FRAGMENT = /* glsl */ `
  #include <fog_pars_fragment>
  uniform float uTime;
  uniform vec3 uDeep;
  uniform vec3 uShallow;
  uniform vec3 uSky;
  uniform vec3 uGlint;
  uniform float uShore;
  varying vec2 vUv;
  varying vec3 vWorld;
  ${GLSL_NOISE}

  void main() {
    // Shallow by the shore, deepening out to sea; long swells roll in towards the land.
    float out = clamp((uShore - vWorld.z) / 90.0, 0.0, 1.0);
    vec3 colour = mix(uShallow, uDeep, smoothstep(0.0, 0.6, out));
    vec2 p = vWorld.xz * vec2(0.05, 0.08);
    float swell = phFbm(p + vec2(0.0, uTime * 0.12));
    colour = mix(colour, uSky, smoothstep(0.55, 0.85, swell) * (0.12 + out * 0.18));
    // Glints: small bright scales of light on the water, more of them far out.
    float glint = phNoise(vWorld.xz * vec2(0.6, 1.4) + vec2(uTime * 0.6, uTime * 0.25));
    colour += uGlint * smoothstep(0.83, 0.95, glint) * (0.4 + out * 0.6);
    // A line of foam where the swell breaks on the strand.
    float foam = smoothstep(4.0, 0.0, abs(vWorld.z - uShore - 1.5 - sin(vWorld.x * 0.15 + uTime * 0.8) * 1.2));
    colour = mix(colour, uGlint * 0.9, foam * (0.45 + 0.35 * phNoise(vWorld.xz * 0.5 + uTime)));
    gl_FragColor = vec4(colour, 1.0);
    #include <fog_fragment>
  }
`;

/** The open sea beyond a strand: a wide still plane that deepens away from the shore line. */
export class Sea {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;

  constructor(level: number, shoreZ: number, paint: WaterPaint) {
    const geometry = new PlaneGeometry(520, 300, 2, 2);
    geometry.rotateX(-Math.PI / 2);
    geometry.translate(0, level, shoreZ - 150);
    const material = new ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: SEA_FRAGMENT,
      fog: true,
      uniforms: UniformsUtils.merge([
        UniformsLib.fog,
        {
          uDeep: { value: new Color() },
          uShallow: { value: new Color() },
          uSky: { value: new Color() },
          uGlint: { value: new Color() },
          uShore: { value: shoreZ },
        },
      ]),
    });
    material.uniforms.uTime = wind.uTime;
    this.mesh = new Mesh(geometry, material);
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

/** A tide pool: a round sheet of the stream's water, shallow at the rim, sunk in its hollow. */
export function poolOf(x: number, z: number, radius: number, surface: number, paint: WaterPaint): Mesh<BufferGeometry, ShaderMaterial> {
  const rings = 6;
  const around = 28;
  const positions: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  for (let r = 0; r <= rings; r++) {
    for (let a = 0; a <= around; a++) {
      const angle = (a / around) * Math.PI * 2;
      // A little wobble at the rim, so no pool is a perfect circle.
      const reach = (r / rings) * radius * (1 + Math.sin(angle * 3 + x) * 0.08);
      positions.push(x + Math.cos(angle) * reach, surface, z + Math.sin(angle) * reach);
      // The stream's shader reads uv.y as the distance from mid-water to the bank.
      uvs.push(a / around, 0.5 + (r / rings) * 0.5);
      if (r < rings && a < around) {
        const k = r * (around + 1) + a;
        index.push(k, k + around + 1, k + 1, k + 1, k + around + 1, k + around + 2);
      }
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
    side: DoubleSide,
    uniforms: UniformsUtils.merge([
      UniformsLib.fog,
      { uDeep: { value: paint.deep.clone() }, uShallow: { value: paint.shallow.clone() }, uSky: { value: paint.sky.clone() }, uGlint: { value: paint.glint.clone() } },
    ]),
  });
  material.uniforms.uTime = wind.uTime;
  return new Mesh(geometry, material);
}
