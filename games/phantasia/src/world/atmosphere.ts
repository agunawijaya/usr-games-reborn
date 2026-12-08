import type { Color } from 'three';
import {
  AdditiveBlending,
  DoubleSide,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  UniformsLib,
  UniformsUtils,
  Vector3,
} from 'three';
import type { Rng } from '@usr-games/kit';
import { GLSL_NOISE } from './noise';
import { wind } from './wind';

const SHEET_VERTEX = /* glsl */ `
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

const SHAFT_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform vec3 uColour;
  uniform float uOpacity;
  uniform float uSeed;
  varying vec2 vUv;
  varying vec3 vWorld;
  ${GLSL_NOISE}
  void main() {
    float across = 1.0 - abs(vUv.x - 0.5) * 2.0;
    float soft = pow(across, 2.2);
    // Brightest high up where it enters the canopy, fading as it reaches the floor.
    float along = smoothstep(0.0, 0.35, vUv.y) * (1.0 - smoothstep(0.85, 1.0, vUv.y));
    float dust = 0.65 + 0.35 * phNoise(vec2(vUv.x * 6.0 + uSeed, vUv.y * 2.0 - uTime * 0.1));
    float breathe = 0.8 + 0.2 * sin(uTime * 0.4 + uSeed);
    gl_FragColor = vec4(uColour * soft * along * dust * breathe * uOpacity, 1.0);
  }
`;

const WALL_FRAGMENT = /* glsl */ `
  #include <fog_pars_fragment>
  uniform float uTime;
  uniform vec3 uColour;
  uniform vec3 uGlow;
  uniform float uOpacity;
  varying vec2 vUv;
  varying vec3 vWorld;
  ${GLSL_NOISE}
  void main() {
    vec2 p = vec2(vWorld.x * 0.05 + uTime * 0.015, vWorld.y * 0.07 - uTime * 0.02);
    float churn = phFbm(p + phFbm(p * 1.7 + uTime * 0.01) * 1.4);
    float rise = smoothstep(0.0, 0.2, vUv.y) * (1.0 - smoothstep(0.45, 1.0, vUv.y));
    vec3 colour = mix(uColour, uGlow, smoothstep(0.4, 0.85, churn) * (1.0 - vUv.y * 0.5));
    float alpha = (0.55 + 0.45 * churn) * rise * uOpacity;
    gl_FragColor = vec4(colour, alpha);
    #include <fog_fragment>
  }
`;

function sheetMaterial(
  fragmentShader: string,
  extra: Record<string, { value: unknown }>,
  fog: boolean,
) {
  const material = new ShaderMaterial({
    vertexShader: SHEET_VERTEX,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    fog,
    uniforms: fog ? UniformsUtils.merge([UniformsLib.fog, extra]) : extra,
  });
  material.uniforms.uTime = wind.uTime;
  material.uniforms.uWindDir = wind.uWindDir;
  return material;
}

const BANK_VERTEX = /* glsl */ `
  #include <fog_pars_vertex>
  attribute vec4 bank;
  varying vec2 vUv;
  varying float vSeed;
  void main() {
    vUv = uv;
    vSeed = bank.w;
    // Each bank turns to face the camera round the vertical axis, so it never shows an edge.
    vec3 right = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0]));
    vec3 world = bank.xyz + right * position.x * bank.w + vec3(0.0, position.y * bank.w * 0.35, 0.0);
    vec4 mvPosition = viewMatrix * vec4(world, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

const BANK_FRAGMENT = /* glsl */ `
  #include <fog_pars_fragment>
  uniform float uTime;
  uniform vec3 uColour;
  uniform float uOpacity;
  varying vec2 vUv;
  varying float vSeed;
  ${GLSL_NOISE}
  void main() {
    vec2 centred = (vUv - 0.5) * vec2(1.0, 1.0);
    float shape = 1.0 - smoothstep(0.2, 0.5, length(centred));
    // Fade out at the foot as well, so a bank never shows a line where it meets the ground.
    shape *= smoothstep(0.0, 0.3, vUv.y);
    float body = phFbm(vUv * vec2(3.0, 1.5) + vec2(uTime * 0.03 + vSeed, vSeed * 0.37));
    float alpha = shape * smoothstep(0.3, 0.75, body) * uOpacity;
    gl_FragColor = vec4(uColour, alpha);
    #include <fog_fragment>
  }
`;

/** Low banks of drifting mist between the trees: soft billboards that always face the camera. */
export class GroundMist {
  readonly group = new Group();
  private readonly material: ShaderMaterial;
  private baseOpacity: number;

  constructor(spots: Vector3[], sizes: [number, number], colour: Color, opacity: number, rng: Rng) {
    this.baseOpacity = opacity;
    this.material = new ShaderMaterial({
      vertexShader: BANK_VERTEX,
      fragmentShader: BANK_FRAGMENT,
      transparent: true,
      depthWrite: false,
      fog: true,
      uniforms: UniformsUtils.merge([
        UniformsLib.fog,
        { uColour: { value: colour.clone() }, uOpacity: { value: opacity } },
      ]),
    });
    this.material.uniforms.uTime = wind.uTime;
    const plane = new PlaneGeometry(1, 1);
    plane.translate(0, 0.5, 0);
    const geometry = new InstancedBufferGeometry();
    geometry.index = plane.index;
    geometry.setAttribute('position', plane.attributes.position!);
    geometry.setAttribute('uv', plane.attributes.uv!);
    const banks = new Float32Array(spots.length * 4);
    spots.forEach((spot, i) =>
      banks.set([spot.x, spot.y - 0.4, spot.z, rng.float(sizes[0], sizes[1])], i * 4),
    );
    geometry.setAttribute('bank', new InstancedBufferAttribute(banks, 4));
    geometry.instanceCount = spots.length;
    const mesh = new Mesh(geometry, this.material);
    mesh.frustumCulled = false;
    mesh.renderOrder = 2;
    this.group.add(mesh);
  }

  /** 1 is the scene's own mist; the encounter raises it. */
  set thickness(amount: number) {
    this.material.uniforms.uOpacity!.value = this.baseOpacity * amount;
  }

  repaint(colour: Color, opacity: number): void {
    this.baseOpacity = opacity;
    (this.material.uniforms.uColour!.value as Color).copy(colour);
    this.material.uniforms.uOpacity!.value = opacity;
  }
}

/** Slanting shafts of light through the canopy: crossed additive sheets along the sun's path. */
export class LightShafts {
  readonly group = new Group();
  private readonly materials: ShaderMaterial[] = [];

  constructor(spots: Vector3[], sunDirection: Vector3, colour: Color, opacity: number, rng: Rng) {
    const towardSun = sunDirection.clone().normalize();
    const upright = new Vector3(0, 1, 0);
    for (const spot of spots) {
      const material = sheetMaterial(
        SHAFT_FRAGMENT,
        {
          uColour: { value: colour.clone() },
          uOpacity: { value: opacity * rng.float(0.6, 1) },
          uSeed: { value: rng.float(0, 50) },
        },
        false,
      );
      material.blending = AdditiveBlending;
      this.materials.push(material);
      const length = 26;
      const width = rng.float(1.4, 3.2);
      for (const turn of [0, Math.PI / 2]) {
        const sheet = new Mesh(new PlaneGeometry(width, length), material);
        // Stand the sheet along the light: its top is up the beam, its foot on the floor.
        sheet.position.copy(spot).addScaledVector(towardSun, length / 2);
        sheet.quaternion.setFromUnitVectors(upright, towardSun);
        sheet.rotateY(turn);
        sheet.renderOrder = 3;
        this.group.add(sheet);
      }
    }
  }

  repaint(colour: Color, opacity: number): void {
    for (const material of this.materials) {
      (material.uniforms.uColour!.value as Color).copy(colour);
      material.uniforms.uOpacity!.value =
        opacity * (0.6 + (material.uniforms.uSeed!.value as number) / 125);
    }
  }
}

/** The pale wall at the point of no return: a curtain of slowly churning, faintly glowing mist. */
export class MistWall {
  readonly mesh: Mesh<PlaneGeometry, ShaderMaterial>;

  constructor(centre: Vector3, width: number, height: number, colour: Color, glow: Color) {
    const material = sheetMaterial(
      WALL_FRAGMENT,
      {
        uColour: { value: colour.clone() },
        uGlow: { value: glow.clone() },
        uOpacity: { value: 0.92 },
      },
      false,
    );
    const geometry = new PlaneGeometry(width, height, 40, 1);
    // A gentle curve, so the wall wraps round the stones instead of standing like a screen.
    const positions = geometry.attributes.position!;
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i);
      positions.setZ(i, Math.pow(x / (width / 2), 2) * 9);
    }
    this.mesh = new Mesh(geometry, material);
    this.mesh.position.copy(centre).setY(centre.y + height / 2 - 2.5);
    this.mesh.renderOrder = 1;
  }

  repaint(colour: Color, glow: Color): void {
    (this.mesh.material.uniforms.uColour!.value as Color).copy(colour);
    (this.mesh.material.uniforms.uGlow!.value as Color).copy(glow);
  }
}
