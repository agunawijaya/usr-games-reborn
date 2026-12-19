import { CatmullRomCurve3, Color, Vector3 } from 'three';
import { createRng } from '@usr-games/kit';
import type { GroundPoint, PointOfInterest, WalkableArea } from '../input/ground-cursor';
import { MeshBuilder } from '../actors/rig/mesh-builder';
import { line, sweep } from '../actors/rig/sculpt';
import { GroundMist } from '../world/atmosphere';
import { Flock } from '../world/birds';
import { ShapeBuilder } from '../world/builder';
import { Field, type FieldPlan } from '../world/grass';
import { FieldNoise } from '../world/noise';
import { GlowMotes } from '../world/particles';
import { addBoulder, stoneMesh, type StonePaint } from '../world/props';
import { Terrain, type LandShape } from '../world/terrain';
import { poolOf, Sea, Stream, type WaterPaint } from '../world/water';
import { wind } from '../world/wind';
import { Mesh, MeshLambertMaterial } from 'three';
import {
  hex,
  Ring,
  type Appearance,
  type Danger,
  type LightPlan,
  type Opening,
  type RingContext,
} from './ring';
import { rise, SampledCurve } from './shared';

/**
 * The Saltreach: where the land runs out into marsh and the marsh into the sea. Tidal creeks wind
 * through reed beds and mudflats to a shingle strand; old posts march out into the shallows, a boat
 * lies on its side above the tide line, and fog banks drift in off the water. By night marsh
 * lights hang over the creeks.
 */
export interface SaltreachLayout {
  seed: string;
  creeks: Vector3[][];
  pools: [number, number, number][];
  posts: [number, number][];
  boat: { x: number; z: number; turn: number } | null;
  driftwood: [number, number, number][];
  rocks: [number, number, number][];
  footpath: Vector3[];
  clearings: { x: number; z: number; r: number }[];
}

const SHORE_Z = -42;
const SEA_LEVEL = -0.9;

const MARSH = hex(0x7d8a5c);
const SALTGRASS = hex(0x9a9a6a);
const MUD = hex(0x6a5e4c);
const WET_MUD = hex(0x4a443a);
const SHINGLE = hex(0xb4ab98);
const SAND = hex(0xcdbf9a);

const ROCK: StonePaint = {
  stone: hex(0x8a8a84),
  stoneDark: hex(0x4e4e4a),
  lichen: hex(0xd8c87a),
  moss: hex(0x3e5a32),
};

class SaltreachLand {
  readonly noise: FieldNoise;
  readonly creeks: SampledCurve[];
  readonly footpath: SampledCurve;

  constructor(readonly layout: SaltreachLayout) {
    this.noise = new FieldNoise(layout.seed);
    this.creeks = layout.creeks.map((points) => new SampledCurve(new CatmullRomCurve3(points), 120));
    this.footpath = new SampledCurve(new CatmullRomCurve3(layout.footpath), 100);
  }

  creekDistance(x: number, z: number): number {
    return this.creeks.reduce((best, creek) => Math.min(best, creek.distance(x, z)), Infinity);
  }

  height = (x: number, z: number): number => {
    const n = this.noise;
    const flats = (n.fbm(x * 0.03, z * 0.03, 3) - 0.5) * 0.8;
    const creek = -0.7 * (1 - rise(this.creekDistance(x, z), 1.2, 3.5));
    const pools = this.layout.pools.reduce((sum, [px, pz, r]) => sum - 0.35 * (1 - rise(Math.hypot(x - px, z - pz), r * 0.7, r * 1.4)), 0);
    // The land shelves down to the strand and under the sea; inland it rises a little.
    const strand = -2.6 * rise(-z, -SHORE_Z - 8, -SHORE_Z + 14);
    const inland = 1.6 * rise(z, 8, 60) + 3 * rise(Math.abs(x), 60, 140);
    return flats + creek + pools + strand + inland;
  };
}

function landShape(land: SaltreachLand): LandShape {
  const n = land.noise;
  return {
    height: land.height,
    paint(x, z, h, out) {
      out.copy(MARSH).lerp(SALTGRASS, n.fbm(x * 0.06, z * 0.06, 3) * 0.9);
      out.lerp(MUD, rise(n.fbm(x * 0.09 + 7, z * 0.09, 3), 0.55, 0.7) * 0.8);
      const creek = land.creekDistance(x, z);
      out.lerp(WET_MUD, 1 - rise(creek, 1.4, 3));
      // The strand: shingle at the top of the beach, sand below it where the tide reaches.
      const beach = rise(-z, -SHORE_Z - 6, -SHORE_Z - 1);
      out.lerp(SHINGLE, beach * 0.9);
      out.lerp(SAND, rise(-z, -SHORE_Z, -SHORE_Z + 4));
      if (h < SEA_LEVEL + 0.2) out.lerp(WET_MUD, 0.6);
      const path = land.footpath.distance(x, z);
      out.lerp(SHINGLE, (1 - rise(path, 0.4, 1.0)) * 0.5);
    },
  };
}

/** A wooden post sunk in the mud, its top worn round and grey, weed at the water line. */
function post(builder: MeshBuilder, x: number, y: number, z: number, height: number, lean: number): void {
  builder.add(
    sweep(line(new Vector3(x, y - 0.5, z), new Vector3(x + lean, y + height, z + lean * 0.5), 4), {
      sides: 8,
      capEnd: true,
      radius: (t) => 0.11 * (1 - t * 0.15),
    }),
    (info, out) => {
      out.set(0x6e6458).lerp(new Color(0x9a9286), Math.max(0, info.normal.y) * 0.5);
      if (info.position.y < y + 0.25) out.lerp(new Color(0x3e5a32), 0.7);
    },
  );
}

/** A rowing boat drawn up and left on its side: clinker planks, a thwart, a pale keel. */
function boat(builder: MeshBuilder, at: Vector3, turn: number): void {
  const length = 3.4;
  for (let plank = 0; plank < 6; plank++) {
    const sheer = plank / 5;
    builder.add(
      sweep(
        Array.from({ length: 11 }, (_, k) => {
          const t = k / 10;
          const half = Math.sin(t * Math.PI) * (0.35 + sheer * 0.35);
          const local = new Vector3(half, 0.12 + sheer * 0.55 - Math.pow(Math.abs(t - 0.5) * 2, 3) * 0.1 * (1 - sheer), (t - 0.5) * length);
          // On its side: the hull rolled over so it lies across the shingle.
          return local.applyAxisAngle(new Vector3(0, 0, 1), 1.2).applyAxisAngle(new Vector3(0, 1, 0), turn).add(at);
        }),
        { sides: 4, radius: () => 0.06 },
      ),
      (_info, out) => out.set(plank % 2 ? 0x5a6e7a : 0x6e8290).lerp(new Color(0xd8d0c0), plank === 5 ? 0.5 : 0),
    );
  }
}

/**
 * The marsh flats painted per pixel: ripple marks left by the tide, darker wet ground where the
 * water has only just gone, and shallow pools holding the sky.
 */
const SALT_MUD = /* glsl */ `
  float tide = phFbm(p * 0.09 + 2.0);
  // Ripple marks left by the tide, crossing the flats in soft bands.
  float ripple = sin(dot(p, vec2(0.7, 0.4)) * 3.2 + phFbm(p * 0.2) * 5.0) * 0.5 + 0.5;
  float wet = smoothstep(0.45, 0.62, tide);
  float pools = smoothstep(0.7, 0.78, phFbm(p * 0.22 + 8.0));
  vec3 mud = colour * (0.94 + ripple * 0.1 * (1.0 - wet));
  mud = mix(mud, mud * vec3(0.74, 0.78, 0.84), wet * 0.6);
  mud = mix(mud, uSky, pools * 0.35);
  float grain = phNoise(p * 6.0) * 0.06 - 0.03;
  return mud + grain;
`;

export class Saltreach extends Ring {
  readonly id = 'saltreach' as const;
  readonly title = 'The Saltreach';
  override readonly windStrength = 1.3;
  readonly area: WalkableArea = { minX: -26, maxX: 26, minZ: -36, maxZ: 14 };
  readonly points: PointOfInterest[];
  readonly opening: Opening = {
    at: { x: 0, z: 4 },
    facing: 0.2,
    framing: { yaw: 0.25, pitch: 0.26, distance: 10, lookHeight: 1.8 },
  };
  /** The sky the pools on the flats hold, kept in step with the appearance. */
  private readonly mudSky = { uSky: { value: new Color(0xc0d0dc) } };
  readonly terrain: Terrain;
  readonly land: SaltreachLand;
  private readonly sea: Sea;
  private readonly creeks: Stream[] = [];
  private readonly pools: ReturnType<typeof poolOf>[] = [];
  private readonly fog: GroundMist;
  private readonly lights: GlowMotes;
  private readonly gulls: Flock | null;

  constructor(
    context: RingContext,
    readonly layout: SaltreachLayout,
  ) {
    super(context);
    const rng = createRng(`${layout.seed}-props`);
    this.land = new SaltreachLand(layout);
    const height = this.land.height;
    this.terrain = new Terrain(landShape(this.land), 280, 200);
    this.terrain.paintSurface(SALT_MUD, this.mudSky);
    this.scene.add(this.terrain.mesh);
    this.installSky();
    this.points = layout.boat ? [{ id: 'boat', name: 'The boat', at: { x: layout.boat.x + 2, z: layout.boat.z + 2 } }] : [];

    this.sea = new Sea(SEA_LEVEL, SHORE_Z, this.waterPaint('light'));
    this.scene.add(this.sea.mesh);
    for (const points of layout.creeks) {
      const creek = new Stream(new CatmullRomCurve3(points), 2.6, height, this.waterPaint('light'));
      this.creeks.push(creek);
      this.scene.add(creek.mesh);
    }
    for (const [x, z, r] of layout.pools) {
      const pool = poolOf(x, z, r, height(x, z) + 0.12, this.waterPaint('light'));
      this.pools.push(pool);
      this.scene.add(pool);
    }

    const share = context.quality.grassDensity;
    this.scene.add(new Field(this.reeds(), 'grass', share).mesh);
    this.scene.add(new Field(this.saltGrass(), 'grass', share).mesh);
    this.scene.add(new Field(this.seaLavender(), 'flowers', share).mesh);

    const wood = new MeshBuilder();
    for (const [k, [x, z]] of layout.posts.entries()) post(wood, x, height(x, z), z, 1.1 + ((k * 37) % 5) * 0.12, ((k * 13) % 5 - 2) * 0.03);
    if (layout.boat) boat(wood, new Vector3(layout.boat.x, height(layout.boat.x, layout.boat.z) + 0.3, layout.boat.z), layout.boat.turn);
    for (const [x, z, turn] of layout.driftwood) {
      const from = new Vector3(x - Math.cos(turn) * 1.2, height(x, z) + 0.12, z - Math.sin(turn) * 1.2);
      const to = new Vector3(x + Math.cos(turn) * 1.2, height(x, z) + 0.1, z + Math.sin(turn) * 1.2);
      wood.add(sweep(line(from, to, 6, new Vector3(0, 0.05, 0.15)), { sides: 7, capStart: true, capEnd: true, radius: (t) => 0.12 * (1 - t * 0.4) }), (info, out) =>
        out.set(0xb0a690).lerp(new Color(0x6e6456), Math.max(0, -info.normal.y) * 0.6),
      );
    }
    const timber = new Mesh(wood.build(), new MeshLambertMaterial({ vertexColors: true }));
    timber.castShadow = true;
    this.scene.add(timber);

    const stones = new ShapeBuilder();
    for (const [x, z, size] of layout.rocks) addBoulder(stones, new Vector3(x, height(x, z), z), size, rng, ROCK, 0.9);
    this.scene.add(stoneMesh(stones));

    const banks: Vector3[] = [];
    for (let k = 0; k < 30; k++) {
      const x = rng.float(-60, 60);
      const z = rng.float(-70, 0);
      banks.push(new Vector3(x, Math.max(height(x, z), SEA_LEVEL) + 0.4, z));
    }
    this.fog = new GroundMist(banks, [10, 22], hex(0xe4e8ec), 0.4, rng);
    this.scene.add(this.fog.group);

    const lights: Vector3[] = [];
    for (const creek of layout.creeks) for (const point of new CatmullRomCurve3(creek).getSpacedPoints(24)) lights.push(point.clone().setY(height(point.x, point.z) + 0.7));
    this.lights = new GlowMotes(lights, new Vector3(2.5, 1, 2.5), hex(0xb8ffe0), 1.0, 0, 'fireflies');
    this.scene.add(this.lights.points);

    this.gulls = context.reducedMotion ? null : new Flock(layout.seed, new Vector3(0, 0, -30), 6, { body: hex(0xeef0f2), wing: hex(0xd8dce0) });
    if (this.gulls) this.scene.add(this.gulls.group);
    this.setAppearance(context.appearance);
  }

  danger(point: GroundPoint): Danger {
    return this.land.creekDistance(point.x, point.z) < 2 ? 'uneasy' : 'calm';
  }

  /** Reed beds thick along the creeks, salt grass between, nothing on the open mud. */
  private reeds(): FieldPlan {
    const land = this.land;
    const n = land.noise;
    const clearings = this.layout.clearings;
    const straw = hex(0xc0ad78);
    const green = hex(0x7a8a4a);
    const rust = hex(0x9a7a4a);
    return {
      seed: `${this.layout.seed}-reeds`,
      count: 100000,
      extent: 36,
      size: [0.6, 1.5],
      rootShade: 0.55,
      height: land.height,
      density(x, z) {
        for (const c of clearings) if (Math.hypot(x - c.x, z - c.z) < c.r * 0.6) return 0;
        if (z < SHORE_Z + 6 || land.footpath.distance(x, z) < 1.1) return 0;
        const creek = land.creekDistance(x, z);
        if (creek < 1.1) return 0;
        // Reeds crowd the creek banks and stand in a few beds; the open flats are left to salt grass.
        const bank = (1 - rise(creek, 2, 5)) * 0.9;
        const bed = rise(n.fbm(x * 0.06 + 11, z * 0.06, 3), 0.62, 0.72) * 0.8;
        return Math.min(1, bank + bed);
      },
      colour(x, z, tint, out) {
        out.copy(green).lerp(straw, tint * 0.8 + n.at(x * 0.1, z * 0.1) * 0.3);
        if ((tint * 47.1) % 1 > 0.85) out.lerp(rust, 0.6);
      },
    };
  }

  /** Short salt grass over the flats, thinning out on the mud. */
  private saltGrass(): FieldPlan {
    const land = this.land;
    const n = land.noise;
    const clearings = this.layout.clearings;
    const green = hex(0x8a9a5e);
    const grey = hex(0x9aa08a);
    return {
      seed: `${this.layout.seed}-saltgrass`,
      count: 80000,
      extent: 34,
      size: [0.14, 0.3],
      rootShade: 0.65,
      height: land.height,
      density(x, z) {
        for (const c of clearings) if (Math.hypot(x - c.x, z - c.z) < c.r * 0.5) return 0;
        if (z < SHORE_Z + 5 || land.creekDistance(x, z) < 2.4) return 0;
        return 0.3 + 0.6 * (1 - rise(n.fbm(x * 0.09 + 7, z * 0.09, 3), 0.55, 0.7));
      },
      colour(x, z, tint, out) {
        out.copy(green).lerp(grey, tint * 0.6 + n.at(x * 0.2, z * 0.2) * 0.3);
      },
    };
  }

  /** Sea lavender and thrift in drifts on the higher salt marsh. */
  private seaLavender(): FieldPlan {
    const land = this.land;
    const n = land.noise;
    const kinds = [hex(0x9a8ac8), hex(0xd890a8), hex(0xb0a0d8)];
    return {
      seed: `${this.layout.seed}-lavender`,
      count: 14000,
      extent: 32,
      size: [0.2, 0.34],
      height: land.height,
      density(x, z) {
        if (land.creekDistance(x, z) < 3 || z < SHORE_Z + 6) return 0;
        return rise(n.fbm(x * 0.1 + 20, z * 0.1, 3), 0.56, 0.66);
      },
      colour(_x, _z, tint, out) {
        out.copy(kinds[Math.floor(tint * 2.999)]!);
      },
    };
  }

  private waterPaint(appearance: Appearance): WaterPaint {
    return appearance === 'light'
      ? { deep: hex(0x24506a), shallow: hex(0x5a8e8a), sky: hex(0xc4d8e4), glint: hex(0xfffaf0) }
      : { deep: hex(0x0a1624), shallow: hex(0x1a2e3c), sky: hex(0x40567e), glint: hex(0xd0dcff) };
  }

  protected designLight(appearance: Appearance): LightPlan {
    if (appearance === 'light') {
      // A silver coast: bright high haze, the sun a pale disc, light coming off the water.
      const sun = new Vector3(-0.45, 0.55, -0.7);
      return {
        sunColour: hex(0xfff4e4),
        sunIntensity: 2.2,
        sunDirection: sun,
        skyLight: hex(0xd8e2ec),
        groundLight: hex(0x8a8a6a),
        ambientIntensity: 1.25,
        fog: hex(0xd0dae2),
        fogDensity: 0.0044,
        exposure: 1.0,
        sky: {
          zenith: hex(0x8aa4c4),
          horizon: hex(0xe8eef2),
          lightDirection: sun,
          disc: hex(0xfffaf0),
          discSize: 0.0018,
          glow: hex(0xfff4e0),
          cloudLight: hex(0xffffff),
          cloudShade: hex(0xb8c4d0),
          cloudCover: 0.45,
          stars: 0,
          aurora: 0,
          auroraColour: new Color(),
        },
        grade: {
          tint: new Color(0.99, 1.0, 1.02),
          saturation: 0.94,
          vignette: 0.26,
          outlineTint: new Color(0.42, 0.44, 0.46),
          cloudLight: hex(0xffffff),
          cloudShade: hex(0xc0ccd8),
          flashColor: new Color(0.95, 0.97, 1.0),
        },
      };
    }
    // The moon low over the sea, laying a path of light on the water towards the viewer.
    const moon = new Vector3(-0.2, 0.35, -0.9);
    return {
      sunColour: hex(0xb8ccf0),
      sunIntensity: 1.5,
      sunDirection: moon,
      skyLight: hex(0x34466c),
      groundLight: hex(0x141c1e),
      ambientIntensity: 1.2,
      fog: hex(0x1c2a3c),
      fogDensity: 0.01,
      exposure: 1.2,
      sky: {
        zenith: hex(0x081224),
        horizon: hex(0x28385a),
        lightDirection: moon,
        disc: hex(0xf2eee0),
        discSize: 0.003,
        glow: hex(0x8a9cc4),
        cloudLight: hex(0x5a6a90),
        cloudShade: hex(0x182238),
        cloudCover: 0.3,
        stars: 0.9,
        aurora: 0,
        auroraColour: new Color(),
      },
      grade: {
        tint: new Color(0.93, 0.98, 1.08),
        saturation: 0.92,
        vignette: 0.42,
        outlineTint: new Color(0.3, 0.34, 0.42),
        cloudLight: hex(0x56688e),
        cloudShade: hex(0x182440),
        flashColor: new Color(0.8, 0.9, 1.0),
      },
    };
  }

  protected paint(appearance: Appearance): void {
    const night = appearance === 'dark';
    const water = this.waterPaint(appearance);
    this.sea.repaint(water);
    for (const creek of this.creeks) creek.repaint(water);
    for (const pool of this.pools) {
      const u = pool.material.uniforms;
      (u.uDeep!.value as Color).copy(water.deep);
      (u.uShallow!.value as Color).copy(water.shallow);
      (u.uSky!.value as Color).copy(water.sky);
      (u.uGlint!.value as Color).copy(water.glint);
    }
    this.mudSky.uSky.value.copy(water.sky);
    this.fog.repaint(night ? hex(0x8a9ab8) : hex(0xe8ecf0), night ? 0.5 : 0.36);
    this.lights.strength = night ? 1 : 0;
    wind.uCloudShadow.value = night ? 0 : 0.22;
    if (this.gulls) this.gulls.group.visible = !night;
  }

  protected animate(now: number): void {
    if (this.gulls?.group.visible) this.gulls.update(now);
  }
}
