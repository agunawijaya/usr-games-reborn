import { CatmullRomCurve3, Color, Mesh, MeshLambertMaterial, Vector3 } from 'three';
import { createRng } from '@usr-games/kit';
import type { GroundPoint, PointOfInterest, WalkableArea } from '../input/ground-cursor';
import { MeshBuilder } from '../actors/rig/mesh-builder';
import { line, sweep } from '../actors/rig/sculpt';
import { ShapeBuilder } from '../world/builder';
import { FieldNoise } from '../world/noise';
import { Footprints } from '../world/footprints';
import { GlowMotes } from '../world/particles';
import { growPine, type PinePaint } from '../world/pines';
import { addBoulder, stoneMesh, type StonePaint } from '../world/props';
import { horizonHills } from '../world/sky';
import { Terrain, type LandShape } from '../world/terrain';
import { poolOf, type WaterPaint } from '../world/water';
import { wind } from '../world/wind';
import {
  hex,
  Ring,
  type Appearance,
  type Danger,
  type LightPlan,
  type Opening,
  type RingContext,
} from './ring';
import { rise, SampledCurve, treeMeshes } from './shared';

/**
 * The Frostwall: a high pass between white peaks. Deep snow with the path trodden through it,
 * rock breaking out on the steep ground, a frozen tarn of blue ice, spruces bowed under snow and
 * weathered way-poles with red rags for travellers caught in a white-out. Snow falls; by night the
 * aurora hangs over the peaks.
 */
export interface FrostwallLayout {
  seed: string;
  footpath: Vector3[];
  pines: [number, number, number][];
  rocks: [number, number, number][];
  tarn: { x: number; z: number; r: number } | null;
  poles: [number, number][];
  clearings: { x: number; z: number; r: number }[];
  /** A frozen stream across the pass, or none. */
  stream: Vector3[] | null;
}

const SNOW = hex(0xf2f6fa);
const SNOW_BLUE = hex(0xc8d8ec);
const ROCK = hex(0x5a5e66);
const SLUSH = hex(0xa8a49a);
const ICE_EDGE = hex(0xb4c8d8);
const ICE_CLEAR = hex(0x7fa6c4);

/**
 * Wind-carved snow, painted per pixel: long sastrugi ridges lying across the wind, their lee
 * faces in blue shade and their crests bright, and a fine glittering grain over everything.
 */
const SASTRUGI = /* glsl */ `
  vec2 across = vec2(0.5, 0.86);
  vec2 along = vec2(0.86, -0.5);
  vec2 q = vec2(dot(p, across), dot(p, along));
  float warp = phFbm(p * 0.08) * 6.0;
  float ridge = sin(q.x * 2.4 + warp + phNoise(q * vec2(0.3, 0.05)) * 3.0);
  float carved = smoothstep(0.2, 0.95, ridge) * smoothstep(0.25, 0.7, phFbm(q * vec2(0.12, 0.03) + 4.0));
  float lee = smoothstep(-0.2, -0.9, ridge) * 0.6;
  float grain = phNoise(p * 7.0) * 0.08 - 0.04;
  vec3 shade = colour * vec3(0.8, 0.88, 1.02);
  vec3 lit = min(colour * 1.07 + 0.02, vec3(1.0));
  vec3 snow = mix(colour, lit, carved);
  snow = mix(snow, shade * 0.92, lee * 1.4 * uSnowiness);
  // Only where the ground is mostly snow: rock, the path and the ice keep their own paint.
  float whiteness = smoothstep(0.62, 0.8, min(colour.r, min(colour.g, colour.b)));
  return mix(colour, snow + grain, whiteness);
`;

const STONE: StonePaint = {
  stone: hex(0x7a7e86),
  stoneDark: hex(0x40444c),
  lichen: hex(0xb8b8a0),
  moss: hex(0xf0f4f8),
};

const PINE: PinePaint = {
  bark: hex(0x4a3a30),
  needles: hex(0x3e5a48),
  needlesDark: hex(0x1e3028),
  snow: hex(0xf4f8fc),
  snowShade: hex(0xb8c8e0),
};

class FrostLand {
  readonly noise: FieldNoise;
  readonly footpath: SampledCurve;
  readonly stream: SampledCurve | null;

  constructor(readonly layout: FrostwallLayout) {
    this.noise = new FieldNoise(layout.seed);
    this.footpath = new SampledCurve(new CatmullRomCurve3(layout.footpath), 100);
    this.stream = layout.stream ? new SampledCurve(new CatmullRomCurve3(layout.stream), 140) : null;
  }

  streamDistance(x: number, z: number): number {
    return this.stream ? this.stream.distance(x, z) : Infinity;
  }

  height = (x: number, z: number): number => {
    const n = this.noise;
    const drifts = (n.fbm(x * 0.03 + 4, z * 0.03, 4) - 0.5) * 3;
    // The pass: the land climbs steeply away from the path on both sides, into peaks.
    const across = Math.abs(x - this.pathX(z));
    const walls = Math.pow(rise(across, 18, 80), 1.4) * 16;
    // Ridged noise for the peaks: sharp crests, as frost-shattered rock makes them.
    const ridge = 1 - Math.abs(n.fbm(x * 0.012 + 9, z * 0.012, 4) * 2 - 1);
    const peaks = Math.pow(rise(Math.hypot(x, z + 8), 75, 210), 1.5) * (8 + ridge * 42);
    const tarn = this.layout.tarn ? -1.2 * (1 - rise(Math.hypot(x - this.layout.tarn.x, z - this.layout.tarn.z), this.layout.tarn.r * 0.8, this.layout.tarn.r * 1.6)) : 0;
    // The stream's bed: a shallow channel with soft snow banks either side.
    const bed = -0.6 * (1 - rise(this.streamDistance(x, z), 0.9, 3.2));
    return drifts + walls + peaks + tarn + bed;
  };

  /** Where the path runs at a given z: the pass follows it. */
  pathX(z: number): number {
    const points = this.layout.footpath;
    for (let k = 0; k < points.length - 1; k++) {
      const a = points[k]!;
      const b = points[k + 1]!;
      if ((a.z - z) * (b.z - z) <= 0) return a.x + ((b.x - a.x) * (z - a.z)) / (b.z - a.z || 1);
    }
    return z > points[0]!.z ? points[0]!.x : points[points.length - 1]!.x;
  }

  slope(x: number, z: number): number {
    const d = 1.5;
    return Math.hypot(this.height(x + d, z) - this.height(x - d, z), this.height(x, z + d) - this.height(x, z - d)) / (2 * d);
  }
}

function landShape(land: FrostLand): LandShape {
  const n = land.noise;
  return {
    height: land.height,
    paint(x, z, _h, out) {
      out.copy(SNOW).lerp(SNOW_BLUE, n.fbm(x * 0.05, z * 0.05, 3) * 0.6);
      // Wind-carved ripples across the snowfield, running across the wind.
      const ripple = Math.sin((x * 0.86 - z * 0.5) * 1.6 + n.at(x * 0.1, z * 0.1) * 6);
      out.lerp(SNOW_BLUE, Math.max(0, ripple) * 0.22);
      // Rock shows where the slope is too steep for snow to lie.
      out.lerp(ROCK, rise(land.slope(x, z), 0.75, 1.3) * 0.85);
      const path = land.footpath.distance(x, z) + (n.at(x * 0.5, z * 0.5) - 0.5) * 0.4;
      out.lerp(SLUSH, (1 - rise(path, 0.35, 0.95)) * 0.55);
      // The frozen stream: grey-blue ice, clearer at the middle of the channel.
      const water = land.streamDistance(x, z);
      if (water < 1.4) out.copy(ICE_EDGE).lerp(ICE_CLEAR, 1 - rise(water, 0.2, 1.3));
    },
  };
}

export class Frostwall extends Ring {
  readonly id = 'frostwall' as const;
  readonly title = 'The Frostwall';
  override readonly windStrength = 1.4;
  readonly area: WalkableArea = { minX: -26, maxX: 26, minZ: -36, maxZ: 14 };
  readonly points: PointOfInterest[];
  readonly opening: Opening = {
    at: { x: 0, z: 4 },
    facing: 0.2,
    framing: { yaw: 0.25, pitch: 0.27, distance: 10, lookHeight: 2 },
  };
  readonly terrain: Terrain;
  readonly land: FrostLand;
  private readonly snowfall: GlowMotes;
  /** Snow blown low over the ground by the wind, never more than knee-high. */
  private readonly spindrift: GlowMotes;
  private readonly prints: Footprints;
  private readonly tarn: ReturnType<typeof poolOf> | null = null;

  constructor(
    context: RingContext,
    readonly layout: FrostwallLayout,
  ) {
    super(context);
    const rng = createRng(`${layout.seed}-props`);
    this.land = new FrostLand(layout);
    const height = this.land.height;
    this.terrain = new Terrain(landShape(this.land), 320, 220);
    this.scene.add(this.terrain.mesh);
    this.installSky();
    this.scene.add(horizonHills(`${layout.seed}-ranges`, 240, 48, hex(0xb4c6de), 2));
    this.points = layout.tarn ? [{ id: 'tarn', name: 'The frozen tarn', at: { x: layout.tarn.x, z: layout.tarn.z + layout.tarn.r + 1.5 } }] : [];

    if (layout.tarn) {
      this.tarn = poolOf(layout.tarn.x, layout.tarn.z, layout.tarn.r, height(layout.tarn.x, layout.tarn.z) + 0.15, this.icePaint('light'));
      this.scene.add(this.tarn);
    }

    const bark = new ShapeBuilder();
    const boughs = new ShapeBuilder();
    for (const [x, z, scale] of layout.pines) growPine(bark, boughs, new Vector3(x, height(x, z), z), rng, PINE, scale);
    // Spruce woods climb the pass's walls on both sides, thinning toward the crests.
    for (let k = 0; k < Math.round(70 * context.quality.particleShare + 20); k++) {
      const z = rng.float(-70, 12);
      const across = rng.float(22, 58) * (rng.chance(0.5) ? 1 : -1);
      const x = this.land.pathX(z) + across;
      if (this.land.slope(x, z) > 1.1) continue;
      growPine(bark, boughs, new Vector3(x, height(x, z), z), rng, PINE, rng.float(0.8, 1.35), 1, 'far');
    }
    for (const mesh of treeMeshes(bark, boughs)) this.scene.add(mesh);

    const stones = new ShapeBuilder();
    for (const [x, z, size] of layout.rocks) addBoulder(stones, new Vector3(x, height(x, z), z), size, rng, STONE, 1);
    this.scene.add(stoneMesh(stones));

    // Way poles: weathered timber with a short cross-arm and a red rag tied under it, so the
    // path can be found when the snow flies. A cap of snow sits on the top.
    const poles = new MeshBuilder();
    for (const [x, z] of layout.poles) {
      const y = height(x, z);
      const lean = new Vector3(rng.float(-0.06, 0.06), 1, rng.float(-0.06, 0.06)).normalize();
      const top = new Vector3(x, y, z).addScaledVector(lean, 2.3);
      poles.add(sweep(line(new Vector3(x, y - 0.3, z), top, 6), { sides: 7, capEnd: true, radius: (t) => 0.085 - t * 0.02 }), (info, out) =>
        out.set(0x6a5a4a).multiplyScalar(0.8 + Math.sin(info.position.y * 9 + x) * 0.08),
      );
      const arm = top.clone().addScaledVector(lean, -0.35);
      const side = new Vector3(0.38, 0, 0.1);
      poles.add(sweep(line(arm.clone().sub(side), arm.clone().add(side), 2), { sides: 6, capEnd: true, radius: () => 0.04 }), (_, out) => out.set(0x5e5040));
      const rag = arm.clone().add(new Vector3(0.05, -0.12, 0.09));
      poles.add(sweep(line(rag, rag.clone().add(new Vector3(0.18, -0.42, 0.05)), 4), { sides: 5, radius: (t) => 0.05 * (1 - t * 0.6) }), (_, out) => out.set(0xa8302a));
      poles.add(sweep(line(top.clone().add(new Vector3(0, -0.02, 0)), top.clone().add(new Vector3(0, 0.09, 0)), 2), { sides: 7, capEnd: true, radius: () => 0.1 }), (_, out) => out.copy(SNOW));
    }
    const poleMesh = new Mesh(poles.build(), new MeshLambertMaterial({ vertexColors: true }));
    poleMesh.castShadow = true;
    this.scene.add(poleMesh);

    // Falling snow, drifting with the wind round the hero.
    const flakes: Vector3[] = [];
    for (let k = 0; k < Math.round(700 * context.quality.particleShare); k++) flakes.push(new Vector3(rng.float(-28, 28), rng.float(0, 14), rng.float(-34, 16)));
    this.snowfall = new GlowMotes(flakes, new Vector3(3, 6, 3), hex(0xffffff), 0.55, context.reducedMotion ? 0 : -0.7, `${layout.seed}-snow`);
    this.scene.add(this.snowfall.points);

    const drift: Vector3[] = [];
    for (let k = 0; k < Math.round(900 * context.quality.particleShare); k++) drift.push(new Vector3(rng.float(-24, 24), 0, rng.float(-30, 12)));
    for (const spot of drift) spot.y = height(spot.x, spot.z) + 0.05;
    this.spindrift = new GlowMotes(drift, new Vector3(2, 0.5, 2), hex(0xf4f8ff), 0.22, 0, `${layout.seed}-spindrift`, context.reducedMotion ? undefined : { x: 2.6, z: -1.5, span: 40 });
    this.scene.add(this.spindrift.points);

    this.terrain.paintSurface(SASTRUGI, { uSnowiness: { value: 1 } });
    this.prints = new Footprints(hex(0x9db2cc), height);
    this.scene.add(this.prints.mesh);
    this.setAppearance(context.appearance);
  }

  danger(point: GroundPoint): Danger {
    return this.land.footpath.distance(point.x, point.z) > 12 ? 'uneasy' : 'calm';
  }

  private icePaint(appearance: Appearance): WaterPaint {
    // Ice, not water: still, pale, cracked by its own glints.
    return appearance === 'light'
      ? { deep: hex(0x6aa0c8), shallow: hex(0xb8dcf0), sky: hex(0xe8f4ff), glint: hex(0xffffff) }
      : { deep: hex(0x1a3458), shallow: hex(0x3a5a88), sky: hex(0x6a8ac0), glint: hex(0xd8e8ff) };
  }

  protected designLight(appearance: Appearance): LightPlan {
    if (appearance === 'light') {
      // Blue snow under a hard clear sky; the light off the snow fills every shadow with blue.
      const sun = new Vector3(-0.5, 0.62, 0.5);
      return {
        sunColour: hex(0xfff8ee),
        sunIntensity: 2.3,
        sunDirection: sun,
        skyLight: hex(0xbcd4f4),
        groundLight: hex(0xd8e4f2),
        ambientIntensity: 1.2,
        fog: hex(0xd8e4f2),
        fogDensity: 0.0042,
        exposure: 0.95,
        sky: {
          zenith: hex(0x2e68b8),
          horizon: hex(0xd8e8f8),
          lightDirection: sun,
          disc: hex(0xffffff),
          discSize: 0.0014,
          glow: hex(0xf4f8ff),
          cloudLight: hex(0xffffff),
          cloudShade: hex(0xc0d0e4),
          cloudCover: 0.3,
          stars: 0,
          aurora: 0,
          auroraColour: new Color(),
        },
        grade: {
          tint: new Color(0.97, 0.99, 1.04),
          saturation: 1.02,
          vignette: 0.28,
          outlineTint: new Color(0.36, 0.42, 0.52),
          cloudLight: hex(0xffffff),
          cloudShade: hex(0xc8d4e4),
          flashColor: new Color(0.92, 0.96, 1.0),
        },
      };
    }
    // Moonlit snow and the aurora over the peaks: the brightest of all the nights.
    const moon = new Vector3(-0.4, 0.6, 0.65);
    return {
      sunColour: hex(0xc4d8ff),
      sunIntensity: 1.8,
      sunDirection: moon,
      skyLight: hex(0x40609a),
      groundLight: hex(0x3a4a6a),
      ambientIntensity: 1.3,
      fog: hex(0x1e2c48),
      fogDensity: 0.008,
      exposure: 1.15,
      sky: {
        zenith: hex(0x060e22),
        horizon: hex(0x22385e),
        lightDirection: moon,
        disc: hex(0xf6f2e4),
        discSize: 0.0024,
        glow: hex(0x7a94c8),
        cloudLight: hex(0x5a6c98),
        cloudShade: hex(0x141c34),
        cloudCover: 0.15,
        stars: 1,
        aurora: 1,
        auroraColour: hex(0x6affb0),
      },
      grade: {
        tint: new Color(0.94, 1.0, 1.08),
        saturation: 1.0,
        vignette: 0.4,
        outlineTint: new Color(0.28, 0.34, 0.46),
        cloudLight: hex(0x56688e),
        cloudShade: hex(0x141e3a),
        flashColor: new Color(0.8, 0.92, 1.0),
      },
    };
  }

  protected paint(appearance: Appearance): void {
    wind.uCloudShadow.value = appearance === 'light' ? 0.18 : 0;
    if (this.tarn) {
      const ice = this.icePaint(appearance);
      const u = this.tarn.material.uniforms;
      (u.uDeep!.value as Color).copy(ice.deep);
      (u.uShallow!.value as Color).copy(ice.shallow);
      (u.uSky!.value as Color).copy(ice.sky);
      (u.uGlint!.value as Color).copy(ice.glint);
    }
  }

  protected animate(_now: number, _delta: number, focus: Vector3): void {
    this.snowfall.strength = 1;
    this.spindrift.strength = 0.6;
    this.prints.update(focus);
  }
}
