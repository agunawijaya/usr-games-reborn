import {
  BackSide,
  DoubleSide,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshLambertMaterial,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
} from 'three';
import { FieldNoise, GLSL_NOISE } from './noise';
import { wind } from './wind';

export interface SkyPaint {
  zenith: Color;
  horizon: Color;
  /** Sun by day, moon by night. */
  lightDirection: Vector3;
  disc: Color;
  discSize: number;
  glow: Color;
  cloudLight: Color;
  cloudShade: Color;
  cloudCover: number;
  /** 0 by day; how thick the field of stars is at night. */
  stars: number;
  /** 0 except at the Last Mile by night: a dim curtain of light. */
  aurora: number;
  auroraColour: Color;
}

const SKY_VERTEX = /* glsl */ `
  varying vec3 vDirection;
  void main() {
    vDirection = normalize(position);
    vec4 world = modelMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * viewMatrix * world;
    gl_Position.z = gl_Position.w; // always at the far plane
  }
`;

const SKY_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform vec3 uZenith;
  uniform vec3 uHorizon;
  uniform vec3 uLightDirection;
  uniform vec3 uDisc;
  uniform float uDiscSize;
  uniform vec3 uGlow;
  uniform vec3 uCloudLight;
  uniform vec3 uCloudShade;
  uniform float uCloudCover;
  uniform float uStars;
  uniform float uAurora;
  uniform vec3 uAuroraColour;
  varying vec3 vDirection;
  ${GLSL_NOISE}

  void main() {
    vec3 d = normalize(vDirection);
    float up = clamp(d.y, -0.2, 1.0);
    vec3 colour = mix(uHorizon, uZenith, pow(max(up, 0.0), 0.55));

    float toLight = max(dot(d, normalize(uLightDirection)), 0.0);
    colour += uGlow * pow(toLight, 6.0) * 0.55 + uGlow * pow(toLight, 60.0) * 0.6;
    float disc = smoothstep(1.0 - uDiscSize, 1.0 - uDiscSize * 0.6, toLight);
    colour = mix(colour, uDisc, disc);

    if (uStars > 0.0) {
      vec2 cell = floor(d.xz / max(d.y, 0.05) * 90.0);
      float star = step(0.9965, phHash(cell)) * smoothstep(0.05, 0.4, d.y);
      float twinkle = 0.6 + 0.4 * sin(uTime * 2.0 + phHash(cell + 3.0) * 30.0);
      colour += vec3(0.85, 0.9, 1.0) * star * twinkle * uStars;
    }

    if (uAurora > 0.0) {
      float sweep = d.x * 2.4 + phNoise(vec2(d.x * 3.0, uTime * 0.05)) * 1.6;
      float curtain = pow(0.5 + 0.5 * sin(sweep * 3.0 + uTime * 0.15), 3.0);
      float band = smoothstep(0.08, 0.25, d.y) * (1.0 - smoothstep(0.35, 0.7, d.y));
      float rays = 0.6 + 0.4 * phNoise(vec2(d.x * 40.0, d.y * 3.0 - uTime * 0.2));
      colour += uAuroraColour * curtain * band * rays * uAurora;
    }

    // Painted clouds: soft bodies drifting with the wind, lit on the side facing the light.
    if (d.y > 0.0) {
      vec2 p = d.xz / (d.y + 0.25) * 1.6 + vec2(uTime * 0.012, uTime * 0.004);
      float body = phFbm(p);
      float cover = smoothstep(1.0 - uCloudCover, 1.25 - uCloudCover, body);
      float lit = smoothstep(0.3, 0.9, phFbm(p * 1.8 + 4.0 - uLightDirection.xz * 0.15));
      vec3 cloud = mix(uCloudShade, uCloudLight, lit);
      colour = mix(colour, cloud, cover * smoothstep(0.0, 0.12, d.y) * 0.92);
    }
    gl_FragColor = vec4(colour, 1.0);
  }
`;

/** The sky dome: gradient, sun or moon, painted clouds, stars and aurora by night. */
export class Sky {
  readonly mesh: Mesh<SphereGeometry, ShaderMaterial>;

  constructor(paint: SkyPaint) {
    const material = new ShaderMaterial({
      vertexShader: SKY_VERTEX,
      fragmentShader: SKY_FRAGMENT,
      side: BackSide,
      depthWrite: false,
      uniforms: {
        uTime: wind.uTime,
        uZenith: { value: new Color() },
        uHorizon: { value: new Color() },
        uLightDirection: { value: new Vector3() },
        uDisc: { value: new Color() },
        uDiscSize: { value: 0 },
        uGlow: { value: new Color() },
        uCloudLight: { value: new Color() },
        uCloudShade: { value: new Color() },
        uCloudCover: { value: 0 },
        uStars: { value: 0 },
        uAurora: { value: 0 },
        uAuroraColour: { value: new Color() },
      },
    });
    this.mesh = new Mesh(new SphereGeometry(380, 32, 16), material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -1;
    this.repaint(paint);
  }

  repaint(paint: SkyPaint): void {
    const u = this.mesh.material.uniforms;
    (u.uZenith!.value as Color).copy(paint.zenith);
    (u.uHorizon!.value as Color).copy(paint.horizon);
    (u.uLightDirection!.value as Vector3).copy(paint.lightDirection).normalize();
    (u.uDisc!.value as Color).copy(paint.disc);
    u.uDiscSize!.value = paint.discSize;
    (u.uGlow!.value as Color).copy(paint.glow);
    (u.uCloudLight!.value as Color).copy(paint.cloudLight);
    (u.uCloudShade!.value as Color).copy(paint.cloudShade);
    u.uCloudCover!.value = paint.cloudCover;
    u.uStars!.value = paint.stars;
    u.uAurora!.value = paint.aurora;
    (u.uAuroraColour!.value as Color).copy(paint.auroraColour);
  }
}

/**
 * Distant hills in a ring round the scene: a ragged skyline that fog turns blue with distance,
 * the way painters push far land back.
 */
export function horizonHills(
  seed: string,
  radius: number,
  height: number,
  colour: Color,
  layers = 2,
): Group {
  const group = new Group();
  const noise = new FieldNoise(seed);
  for (let layer = 0; layer < layers; layer++) {
    const r = radius + layer * 40;
    const segments = 120;
    const positions: number[] = [];
    const colours: number[] = [];
    const index: number[] = [];
    const tone = colour.clone().multiplyScalar(1 - layer * 0.08);
    for (let i = 0; i <= segments; i++) {
      const angle = (i / segments) * Math.PI * 2;
      const x = Math.cos(angle) * r;
      const z = Math.sin(angle) * r;
      const ridge =
        height *
        (0.35 + 0.9 * noise.fbm(i * 0.09 + layer * 13, layer * 7.1, 4)) *
        (1 + layer * 0.5);
      positions.push(x, -6, z, x, ridge, z);
      colours.push(tone.r * 0.8, tone.g * 0.8, tone.b * 0.8, tone.r, tone.g, tone.b);
      if (i < segments) {
        const a = i * 2;
        index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(colours, 3));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    const mesh = new Mesh(
      geometry,
      new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }),
    );
    group.add(mesh);
  }
  return group;
}
