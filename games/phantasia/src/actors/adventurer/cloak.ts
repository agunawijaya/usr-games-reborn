import {
  Color,
  DoubleSide,
  Float32BufferAttribute,
  MeshLambertMaterial,
  Vector3,
  type BufferGeometry,
  type WebGLProgramParametersWithUniforms,
} from 'three';
import type { BoneName } from '../rig/skeleton';
import { bump, ramp, surface, sweep } from '../rig/sculpt';
import {
  rigid,
  SkinBuilder,
  type Binder,
  type Influence,
  type PaintInfo,
} from '../rig/skin-builder';
import { wind } from '../../world/wind';
import { GLSL_NOISE } from '../../world/noise';
import { ellipseRadius, torsoSize, type SculptContext } from './body';
import { headFrame } from './head';

function ease(from: number, to: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

/** The cloak's measurements at a height share `v` (0 collar, 1 hem), in rest space. */
interface CloakFrame {
  y: number;
  rx: number;
  rz: number;
  zCentre: number;
  gap: number;
  foldDepth: number;
}

function cloakFrame(ctx: SculptContext, v: number): CloakFrame {
  const { rig, design } = ctx;
  const g = rig.proportions.girth;
  const collarY = rig.rest.neck.head.y + 0.02;
  const shoulderY = rig.rest.upperArmL.head.y + 0.045;
  const hem = design.cloak.hem;
  const shoulderRx = rig.proportions.shoulderWidth / 2 + 0.085 * g;
  const [, chestRz] = torsoSize(ctx, 0.8);
  const shoulderRz = chestRz + 0.055 * g;
  const flare = design.cloak.flare;
  if (v < 0.1) {
    // The collar stands close round the neck, the cloth then runs out along the slope of the
    // shoulders and rounds down over their caps.
    const t = ramp(v, 0, 0.1);
    const out = ease(0.12, 0.95, t);
    const drop = 0.3 * ease(0, 0.28, t) + 0.3 * ease(0.2, 0.75, t) + 0.4 * ease(0.62, 1, t);
    return {
      y: collarY + (shoulderY - collarY) * drop,
      rx: 0.085 * g + (shoulderRx - 0.085 * g) * out,
      rz: 0.08 * g + (shoulderRz - 0.08 * g) * out,
      zCentre: -0.01 - 0.01 * t,
      gap: 0.42 + 0.6 * t,
      foldDepth: 0,
    };
  }
  const t = (v - 0.1) / 0.9;
  const spread = Math.pow(t, 1.3);
  // The cloth falls close past the arms, then opens towards the hem, more behind than beside.
  return {
    y: shoulderY + (hem - shoulderY) * t,
    rx: shoulderRx * (1 - 0.12 * bump(t, 0, 0.6)) + flare * 0.7 * spread,
    rz: shoulderRz + (0.06 * g + flare * 1.1) * spread,
    zCentre: -0.025 - 0.08 * spread,
    gap: 1.1 + 0.58 * ramp(t, 0, 0.35) + 0.05 * t,
    foldDepth: 0.17 * ramp(t, 0.02, 0.75),
  };
}

/** Pipe folds hanging from the shoulder blades: a few broad ones and some narrow between. */
function foldAt(phi: number, phase: number): number {
  const broad = Math.sin(phi * 6 + phase);
  const narrow = Math.sin(phi * 11 + phase * 2.3);
  // Rounded ridges and sharper valleys, as heavy wool hangs.
  const shaped = Math.sign(broad) * Math.pow(Math.abs(broad), 0.7);
  return shaped * 0.62 + narrow * 0.25 + Math.sin(phi * 3 + phase * 0.7) * 0.2;
}

/** Weights to the three bone chains: across by `u`, down by `v`, the chest near the top. */
function cloakBinder(uOf: (info: PaintInfo) => number, vOf: (info: PaintInfo) => number): Binder {
  const chains: [string, number][] = [
    ['cloakL', 0.2],
    ['cloakBack', 0.5],
    ['cloakR', 0.8],
  ];
  return (_p, info) => {
    const u = uOf(info);
    const v = vOf(info);
    const chestShare = 1 - ramp(v, 0.08, 0.26);
    const across = chains.map(([name, centre]) => {
      const w = Math.max(0, 1 - Math.abs(u - centre) / 0.3);
      return [name, u <= 0.2 && name === 'cloakL' ? 1 : u >= 0.8 && name === 'cloakR' ? 1 : w] as [
        string,
        number,
      ];
    });
    const acrossTotal = across.reduce((sum, [, w]) => sum + w, 0) || 1;
    const t = Math.max(0, (v - 0.1) / 0.9);
    const levels = [0.12, 0.5, 0.88].map((centre) => Math.max(0, 1 - Math.abs(t - centre) / 0.38));
    if (t < 0.12) levels[0] = 1;
    if (t > 0.88) levels[2] = 1;
    const levelTotal = levels.reduce((sum, w) => sum + w, 0) || 1;
    const influence: Influence = [];
    if (chestShare > 0) influence.push(['chest', chestShare]);
    for (const [name, wu] of across) {
      for (let level = 0; level < 3; level++) {
        const w = (wu / acrossTotal) * (levels[level]! / levelTotal) * (1 - chestShare);
        if (w > 0.01) influence.push([`${name}${level + 1}` as BoneName, w]);
      }
    }
    influence.sort((a, b) => b[1] - a[1]);
    const top = influence.slice(0, 4);
    const total = top.reduce((sum, [, w]) => sum + w, 0);
    return top.map(([name, w]) => [name, w / total]);
  };
}

/** Second colour per vertex for the inside of the cloth, picked by the material on back faces. */
class LinedBuilder {
  readonly skin: SkinBuilder;
  private readonly linings: number[] = [];

  constructor(ctx: SculptContext) {
    this.skin = new SkinBuilder(ctx.rig);
  }

  add(
    geometry: BufferGeometry,
    bind: Binder,
    outer: (info: PaintInfo, out: Color) => void,
    inner: (info: PaintInfo, out: Color) => void,
    sway: (info: PaintInfo) => number,
  ): void {
    this.skin.add(geometry, {
      bind,
      paint: (info, out) => {
        const lining = new Color();
        inner(info, lining);
        this.linings.push(lining.r, lining.g, lining.b);
        outer(info, out);
      },
      sway,
    });
  }

  build(): BufferGeometry {
    const geometry = this.skin.build();
    geometry.setAttribute('lining', new Float32BufferAttribute(this.linings, 3));
    return geometry;
  }
}

/** How far a royal mantle stands out from the cloak beneath it, so the two never cross. */
const ROYAL_OUTSET = 0.035;
/** The depth of the mantle's fur border at the hem and down the front edges, in metres. */
const FUR_DEPTH = 0.1;

/**
 * Ermine: white winter fur with the small black tail-tips set in rows. `u` runs round the mantle,
 * `metres` down from where the fur begins.
 */
function ermine(u: number, metres: number, out: Color): Color {
  const row = Math.floor(metres / 0.045);
  const across = u * 46 + (row % 2) * 0.5;
  const nearTip =
    Math.abs((across % 1) - 0.5) < 0.09 && Math.abs(((metres / 0.045) % 1) - 0.5) < 0.2;
  return out
    .copy(nearTip ? FUR_TIP : FUR)
    .multiplyScalar(0.94 + Math.sin(u * 900 + metres * 300) * 0.04);
}
const FUR = new Color(0xf1ece0);
const FUR_TIP = new Color(0x1c1714);

function sculptMantle(builder: LinedBuilder, ctx: SculptContext, royal = false): void {
  const { palette, design, noise } = ctx;
  const phase = noise.at(3.3, 7.1) * 6;
  const hemY = design.cloak.hem;
  const patch = new Color();
  // Patches are cloth of a similar weight and dye, mended in over years: close, not loud.
  const patchColours = [
    palette.cloak,
    palette.cloak.clone().offsetHSL(0.04, -0.08, 0.05),
    palette.cloak.clone().lerp(palette.lining, 0.35),
    palette.cloak.clone().offsetHSL(-0.05, -0.1, -0.04),
    palette.garment.clone().lerp(palette.cloak, 0.55),
  ];
  const uSegments = 64;
  const vSegments = 90;
  const place = (u: number, v: number, out: Vector3) => {
    const f = cloakFrame(ctx, v);
    const phi = f.gap + u * (Math.PI * 2 - 2 * f.gap);
    const fold = foldAt(phi, phase);
    let r = ellipseRadius(f.rx, f.rz, phi) * (1 + fold * f.foldDepth) + (royal ? ROYAL_OUTSET : 0);
    // The front edges roll outwards a little, showing the lining.
    const edge = Math.min(u, 1 - u);
    if (v > 0.12) r += (1 - ramp(edge, 0, 0.03)) * 0.012;
    let y = f.y;
    if (v > 0.9) {
      y += -fold * 0.02 * ramp(v, 0.9, 1) + (noise.at(u * 30, 4.2) - 0.5) * 0.02 * ramp(v, 0.95, 1);
    }
    out.set(Math.sin(phi) * r, y, Math.cos(phi) * r + f.zCentre);
  };
  const geometry = surface(uSegments, vSegments, place);
  const bind = cloakBinder(
    (info) => info.around,
    (info) => info.along,
  );

  const shadeOf = (info: PaintInfo) => {
    const v = info.along;
    const u = info.around;
    const f = cloakFrame(ctx, v);
    const phi = f.gap + u * (Math.PI * 2 - 2 * f.gap);
    const fold = foldAt(phi, phase) * ramp(v, 0.12, 0.6);
    // Ridges catch the light, valleys hold shadow; the shoulders face the sky.
    const valley = Math.max(0, -fold);
    return (
      0.92 + fold * 0.12 - valley * 0.16 + ramp(0.25 - v, 0, 0.15) * 0.1 - ramp(v, 0.8, 1) * 0.05
    );
  };

  builder.add(
    geometry,
    bind,
    (info, out) => {
      const u = info.around;
      const v = info.along;
      const metresAboveHem = info.position.y - hemY;
      if (royal) {
        // Deep cloth, an ermine cape over the shoulders, a broad border at the hem and down the front.
        const edgeMetres = Math.min(u, 1 - u) * Math.PI * 2 * cloakFrame(ctx, v).rx;
        if (v < 0.2) ermine(u, v * 0.6, out);
        else if (metresAboveHem < FUR_DEPTH) ermine(u, FUR_DEPTH - metresAboveHem, out);
        else if (edgeMetres < FUR_DEPTH * 0.8) ermine(u * 0.3, info.position.y, out);
        else out.copy(palette.cloak);
        out.multiplyScalar(shadeOf(info));
        return;
      }
      if (design.cloak.patchwork) {
        const cell = Math.floor(u * 9) * 7 + Math.floor(v * 6) * 3;
        patch.copy(patchColours[cell % patchColours.length]!);
        const stitchU = Math.abs(((u * 9) % 1) - 0.5) > 0.47;
        const stitchV = Math.abs(((v * 6) % 1) - 0.5) > 0.46;
        const dash = Math.sin((u + v) * 300) > 0;
        out.copy(patch);
        if ((stitchU || stitchV) && dash) out.copy(palette.trim).multiplyScalar(0.7);
      } else {
        out.copy(palette.cloak);
      }
      if (metresAboveHem < 0.085 && metresAboveHem > 0.035) {
        const motif = Math.abs(Math.sin(u * 120)) * Math.abs(Math.sin(metresAboveHem * 60 + 0.4));
        out.copy(palette.trim).multiplyScalar(motif > 0.55 ? 0.72 : 1);
      } else if (metresAboveHem <= 0.035 && metresAboveHem > 0.024) {
        out.copy(palette.cloak).multiplyScalar(0.45);
      }
      const edge = Math.min(u, 1 - u);
      if (edge < 0.022 && v > 0.12) out.copy(palette.lining);
      if (v < 0.03) out.copy(palette.trim);
      out.multiplyScalar(shadeOf(info));
    },
    (info, out) => {
      out.copy(palette.lining).multiplyScalar(0.82 + (shadeOf(info) - 0.9) * 0.8);
    },
    (info) => ramp(info.along, 0.15, 1) * design.cloak.lightness,
  );

  if (royal) sculptErmineCape(builder, ctx, phase);

  // A rolled edge gives the cloth thickness along the hem, where a thin sheet would show.
  const hemPath: Vector3[] = [];
  for (let k = 0; k <= uSegments; k++) {
    const point = new Vector3();
    place(k / uSegments, 1, point);
    hemPath.push(point);
  }
  const rolled = sweep(hemPath, {
    sides: 6,
    // A fur border is thick and soft; a plain hem is a rolled edge.
    radius: () => (royal ? 0.026 : 0.011),
    front: new Vector3(0, 1, 0),
  });
  builder.add(
    rolled,
    cloakBinder(
      (info) => info.along,
      () => 1,
    ),
    (info, out) =>
      royal ? ermine(info.along, 0.02, out) : out.copy(palette.trim).multiplyScalar(0.85),
    (_info, out) =>
      royal ? out.copy(FUR).multiplyScalar(0.8) : out.copy(palette.trim).multiplyScalar(0.7),
    () => design.cloak.lightness,
  );
}

/**
 * A hood worn down: a soft roll of cloth round the back of the neck, and the hood itself lying
 * on the shoulder blades, its peak hanging down the back. The lining shows at its open edge.
 */
function sculptCowl(builder: LinedBuilder, ctx: SculptContext): void {
  const { palette, rig, noise } = ctx;
  const g = rig.proportions.girth;
  const collar = cloakFrame(ctx, 0.05);
  const path: Vector3[] = [];
  for (let k = 0; k <= 48; k++) {
    const phi = 0.75 + (k / 48) * (Math.PI * 2 - 1.5);
    const r = ellipseRadius(collar.rx + 0.03 * g, collar.rz + 0.035 * g, phi);
    const back = Math.max(0, -Math.cos(phi));
    path.push(
      new Vector3(
        Math.sin(phi) * r,
        collar.y + 0.01 - back * 0.02,
        Math.cos(phi) * r - back * 0.03,
      ),
    );
  }
  const roll = sweep(path, {
    sides: 16,
    front: new Vector3(0, 1, 0),
    // Tapering to nothing at both ends, gathered into soft folds along its length.
    radius: (t, angle) =>
      Math.pow(bump(t, -0.02, 1.02), 0.55) * 0.05 * g * (1 + Math.sin(t * 38 + angle * 2) * 0.12),
    capStart: true,
    capEnd: true,
  });
  builder.add(
    roll,
    rigid('chest'),
    (info, out) =>
      out
        .copy(palette.cloak)
        .lerp(palette.lining, ramp(info.normal.y, 0.35, 0.85) * 0.85)
        .multiplyScalar(0.86 + info.normal.y * 0.12 + Math.sin(info.along * 38) * 0.03),
    (_info, out) => out.copy(palette.lining),
    () => 0,
  );
  // The hood body: a pouch of cloth lying on the back, wide at the neck, narrowing to its peak.
  const top = collar.y - 0.005;
  const length = (0.33 * rig.proportions.height) / 1.8;
  const backZ = -(collar.rz + 0.07 * g);
  const pouch = surface(
    24,
    16,
    (u, v, out) => {
      const across = (u - 0.5) * 2;
      const width = 0.19 * g * (1 - Math.pow(v, 1.4) * 0.92);
      const sag = Math.sin(v * Math.PI) * 0.035;
      const puff = (1 - across * across) * 0.05 * (1 - v) + (noise.at(u * 5, v * 4) - 0.5) * 0.012;
      out.set(across * width, top - v * length, backZ - v * 0.07 - puff - sag);
      // The sides curl in towards the back, as an empty hood does.
      out.z += Math.abs(across) * 0.04 * (1 - v);
    },
    true,
  );
  builder.add(
    pouch,
    rigid('chest'),
    (info, out) => {
      out.copy(palette.cloak).multiplyScalar(0.84 + (1 - Math.abs(info.around - 0.5) * 2) * 0.12);
      out.lerp(palette.trim.clone().multiplyScalar(0.85), 1 - ramp(info.along, 0.05, 0.09));
    },
    (_info, out) => out.copy(palette.lining).multiplyScalar(0.75),
    () => 0,
  );
}

/** A hood worn up: a deep shell round the head with a peak behind, its lining framing the face. */
function sculptHood(builder: LinedBuilder, ctx: SculptContext, pointed: boolean): void {
  const { palette } = ctx;
  const { centre, size } = headFrame(ctx);
  const opening = 1.05;
  const shell = surface(48, 28, (u, v, out) => {
    const azimuth = opening + u * (Math.PI * 2 - 2 * opening);
    const polar = 0.08 + v * 1.9;
    const radius = size * (1.32 + 0.12 * Math.sin(azimuth * 5) * v);
    let x = Math.sin(polar) * Math.sin(azimuth) * radius;
    let y = Math.cos(polar) * radius * 1.06;
    let z = Math.sin(polar) * Math.cos(azimuth) * radius - size * 0.12;
    const back = Math.max(0, -Math.cos(azimuth));
    const crown = Math.max(0, Math.cos(polar));
    if (pointed) {
      y += crown * back * size * 0.55;
      z -= crown * back * size * 0.6;
    }
    // Below the jaw the hood spreads onto the shoulders.
    if (polar > 1.6) {
      const spread = (polar - 1.6) / 0.38;
      x *= 1 + spread * 0.45;
      z *= 1 + spread * 0.3;
      y -= spread * size * 0.35;
    }
    out.set(x + centre.x, y + centre.y, z + centre.z);
  });
  const bind: Binder = (p) => {
    const below = ramp(centre.y - p.y, size * 0.4, size * 1.6);
    return below > 0.01
      ? [
          ['head', 1 - below],
          ['chest', below],
        ]
      : [['head', 1]];
  };
  builder.add(
    shell,
    bind,
    (info, out) => {
      out.copy(palette.cloak).multiplyScalar(0.86 + info.normal.y * 0.14);
      const edge = Math.min(info.around, 1 - info.around);
      out.lerp(palette.trim, 1 - ramp(edge, 0.028, 0.04));
    },
    (_info, out) => out.copy(palette.lining).multiplyScalar(0.7),
    () => 0,
  );
}

/**
 * Cloth that is a different colour inside, which moves in the shared wind. The lining colour is
 * a second vertex colour; back faces pick it.
 */
export function clothMaterial(): MeshLambertMaterial {
  const material = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide });
  material.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
    Object.assign(shader.uniforms, wind);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         attribute vec3 lining;
         attribute float sway;
         varying vec3 vLining;
         uniform float uTime;
         uniform vec2 uWindDir;
         uniform float uWindStrength;
         ${GLSL_NOISE}`,
      )
      .replace('#include <color_vertex>', '#include <color_vertex>\n vLining = lining;')
      .replace(
        '#include <project_vertex>',
        `vec4 clothWorld = modelMatrix * vec4(transformed, 1.0);
         float gust = phNoise(clothWorld.xz * 0.15 - uWindDir * uTime * 0.6) * uWindStrength;
         float ripple = sin(uTime * 4.6 + clothWorld.y * 7.0 + clothWorld.x * 4.0) * 0.012;
         clothWorld.xz += uWindDir * (gust * 0.035 + ripple) * sway;
         vec4 mvPosition = viewMatrix * clothWorld;
         gl_Position = projectionMatrix * mvPosition;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n varying vec3 vLining;')
      .replace(
        '#include <color_fragment>',
        '#include <color_fragment>\n if (!gl_FrontFacing) diffuseColor.rgb = vLining;',
      );
  };
  material.customProgramCacheKey = () => 'cloth-lined';
  return material;
}

/**
 * The short ermine cape over a ruler's shoulders: closed at the throat under the clasp, round over
 * the shoulder caps and down to the upper chest, so the robe reads from the front as well.
 */
function sculptErmineCape(builder: LinedBuilder, ctx: SculptContext, phase: number): void {
  const depth = 0.21;
  const place = (u: number, v: number, out: Vector3) => {
    const f = cloakFrame(ctx, v * depth);
    // Nearly closed in front: only a narrow parting under the clasp.
    const gap = 0.14 + 0.12 * v;
    const phi = gap + u * (Math.PI * 2 - 2 * gap);
    const r =
      ellipseRadius(f.rx, f.rz, phi) * (1 + foldAt(phi, phase) * 0.025) + ROYAL_OUTSET + 0.004;
    // The front dips lower than the back, as a cape hangs over the chest.
    const front = Math.max(0, Math.cos(phi));
    out.set(Math.sin(phi) * r, f.y - front * front * v * 0.09, Math.cos(phi) * r + f.zCentre);
  };
  builder.add(
    surface(40, 16, place),
    cloakBinder(
      (info) => info.around,
      (info) => info.along * depth,
    ),
    (info, out) => ermine(info.around, info.along * 0.16, out),
    (_info, out) => out.copy(FUR).multiplyScalar(0.72),
    () => 0.2,
  );
  // A soft rolled fur edge where the cape ends.
  const edge: Vector3[] = [];
  for (let k = 0; k <= 40; k++) {
    const point = new Vector3();
    place(k / 40, 1, point);
    edge.push(point);
  }
  builder.add(
    sweep(edge, { sides: 6, radius: () => 0.016, front: new Vector3(0, 1, 0) }),
    cloakBinder(
      (info) => info.along,
      () => depth,
    ),
    (info, out) => ermine(info.along, 0.02, out),
    (_info, out) => out.copy(FUR).multiplyScalar(0.8),
    () => 0.2,
  );
}

/**
 * A crowned ruler's mantle, worn over the class's own cloak: deep cloth to the ankles, lined in
 * a darker shade so it reads the same from any side, an ermine cape over the shoulders, and an
 * ermine border at the hem and down the front.
 */
export function sculptRoyalMantle(ctx: SculptContext, colour: Color): BufferGeometry {
  const ankle = ctx.rig.rest.footL.head.y;
  const royal: SculptContext = {
    ...ctx,
    design: {
      ...ctx.design,
      cloak: { hem: ankle + 0.05, flare: 0.2, lightness: 0.5, hood: 'none', patchwork: false },
    },
    palette: { ...ctx.palette, cloak: colour, lining: ROYAL_LINING, trim: FUR },
  };
  const builder = new LinedBuilder(royal);
  sculptMantle(builder, royal, true);
  return builder.build();
}
const ROYAL_LINING = new Color(0x3a0c18);

/** The whole cloak and hood as one lined, skinned geometry. */
export function sculptCloak(
  ctx: SculptContext,
  rivalHood: 'up-pointed' | null = null,
): BufferGeometry {
  const builder = new LinedBuilder(ctx);
  sculptMantle(builder, ctx);
  const hood = rivalHood ? 'up' : ctx.design.cloak.hood;
  if (hood === 'down') sculptCowl(builder, ctx);
  if (hood === 'up') sculptHood(builder, ctx, rivalHood === 'up-pointed');
  return builder.build();
}
