import { CatmullRomCurve3, Color, MathUtils, Vector3 } from 'three';
import { createRng } from '@usr-games/kit';
import { AdventurerFigure } from '../actors/adventurer/figure';
import { cloakColours, defaultLook } from '../actors/adventurer/look';
import type { GroundPoint, PointOfInterest, WalkableArea } from '../input/ground-cursor';
import { Flock } from '../world/birds';
import { buildHedge, buildWall, type Boundary, type HedgePaint } from '../world/boundaries';
import { ShapeBuilder } from '../world/builder';
import { Countryside, Quilt } from '../world/countryside';
import { Field, type FieldPlan } from '../world/grass';
import { FieldNoise } from '../world/noise';
import { GlowMotes } from '../world/particles';
import { addBoulder, stoneMesh, type StonePaint } from '../world/props';
import { buildWaymarker } from '../world/waymarker';
import { horizonHills } from '../world/sky';
import { Terrain, type LandShape } from '../world/terrain';
import { growOak, type TreePaint } from '../world/trees';
import { Stream } from '../world/water';
import {
  hex,
  Ring,
  type Appearance,
  type Danger,
  type LightPlan,
  type Opening,
  type RingContext,
  type SceneId,
} from './ring';
import { rise, SampledCurve, treeMeshes } from './shared';
import { onDetailLayer } from '../stage/layers';
import { wind } from '../world/wind';

/**
 * Everything that makes one Heartland scene its own: the water, the path, the trees, the stones,
 * and the clear ground the play controller keeps for landmarks and creatures. The hero frame
 * uses `FRAME_LAYOUT`; play builds one per cell from its seed (`seededHeartlandLayout`).
 */
export interface HeartlandLayout {
  seed: string;
  stream: Vector3[] | null;
  footpath: Vector3[];
  oaks: [number, number, number][];
  boulders: [number, number, number][];
  /** Stones across the water; when left out they are laid where the path meets the stream. */
  stepping?: [number, number, number][];
  waymarker: { x: number; z: number; turn: number } | null;
  /** The skyline ridge to the north, where a rival may walk. */
  ridge: boolean;
  rival: boolean;
  /** Ground kept clear of trees and stones: landmarks and creatures stand here. */
  clearings: { x: number; z: number; r: number }[];
  /** Walls and hedges at the meadow's edges. */
  bounds?: Boundary[];
}

/** The approved hero frame: the waymarker, the stream and its stepping stones, the ridge. */
export const FRAME_LAYOUT: HeartlandLayout = {
  seed: 'heartland',
  stream: [
    new Vector3(-70, 0, -8),
    new Vector3(-36, 0, -13),
    new Vector3(-16, 0, -9),
    new Vector3(-3, 0, -11),
    new Vector3(9, 0, -15.5),
    new Vector3(24, 0, -13),
    new Vector3(44, 0, -18),
    new Vector3(70, 0, -15),
  ],
  footpath: [
    new Vector3(2, 0, 26),
    new Vector3(0.6, 0, 9),
    new Vector3(0, 0, 0),
    new Vector3(-1.6, 0, -5),
    new Vector3(-3, 0, -9.5),
    new Vector3(-4.5, 0, -14),
    new Vector3(-2, 0, -24),
    new Vector3(4, 0, -36),
    new Vector3(5, 0, -44),
  ],
  oaks: [
    [-15, -7, 1.1],
    [14, -4, 0.95],
    [-21, -22, 1],
    [24, -25, 1.1],
    [-33, 6, 1.2],
    [8, -27, 0.8],
    [-7, -32, 0.75],
    [31, -6, 1],
  ],
  boulders: [
    [3, -12.5, 0.7],
    [-8, -7.6, 0.5],
    [6.5, 3.5, 0.55],
    [-5, 4, 0.35],
    [16, -12, 0.9],
    [-15, -11, 0.6],
  ],
  stepping: [
    [-2.4, -8.6, 0.42],
    [-3.1, -9.8, 0.38],
    [-3.7, -11.0, 0.45],
    [-4.3, -12.2, 0.4],
    [-4.8, -13.4, 0.36],
  ],
  waymarker: { x: 0, z: 0, turn: 0.25 },
  ridge: true,
  rival: true,
  clearings: [],
};

/** The ridge the rival walks: the skyline across the meadow, north of the stream. */
const RIDGE_Z = -41;

/** The land of one layout: its height and the distances its painters need. */
class HeartlandLand {
  readonly noise: FieldNoise;
  readonly stream: SampledCurve | null;
  readonly footpath: SampledCurve;
  readonly quilt: Quilt;

  constructor(readonly layout: HeartlandLayout) {
    this.noise = new FieldNoise(layout.seed);
    this.quilt = new Quilt(`${layout.seed}-fields`);
    this.stream = layout.stream ? new SampledCurve(new CatmullRomCurve3(layout.stream), 140) : null;
    this.footpath = new SampledCurve(new CatmullRomCurve3(layout.footpath), 100);
  }

  streamDistance(x: number, z: number): number {
    return this.stream ? this.stream.distance(x, z) : Infinity;
  }

  height = (x: number, z: number): number => {
    const noise = this.noise;
    const rolling = (noise.fbm(x * 0.025 + 3, z * 0.025, 4) - 0.5) * 2.6;
    const mound = this.layout.waymarker
      ? 0.3 *
        Math.exp(-((x - this.layout.waymarker.x) ** 2 + (z - this.layout.waymarker.z) ** 2) / 28)
      : 0;
    const ridgeHeight = this.layout.ridge ? 8 : 3.5;
    const ridge =
      ridgeHeight * rise(-z, 18, 40) * (0.85 + 0.3 * noise.fbm(x * 0.035, 5.5, 3)) -
      3 * rise(-z, 46, 70);
    const south = 2.5 * rise(z, 14, 42);
    // A shallow, wide bed: the water must show from the waymarker, not hide behind its banks.
    const bed = 0.55 * (1 - rise(this.streamDistance(x, z), 1.2, 5));
    return rolling + mound + ridge + south - bed + this.farmHills(x, z);
  };

  /** Distance from the middle of the meadow, where the hero walks. */
  static reach(x: number, z: number): number {
    return Math.hypot(x, z + 8);
  }

  /**
   * Beyond the meadow the land rolls up into farmed hills, higher the further they lie, so fields
   * show over the ridge and the country has a middle distance.
   */
  private farmHills(x: number, z: number): number {
    const out = Math.pow(rise(HeartlandLand.reach(x, z), 44, 150), 1.3);
    if (out === 0) return 0;
    return out * (8 + 14 * this.noise.fbm(x * 0.012 + 7, z * 0.012 - 3, 3));
  }
}

const MEADOW = hex(0x5d8a35);
const MEADOW_SUN = hex(0x93ad4b);
const RIDGE_GRASS = hex(0xa5a457);
const EARTH = hex(0x9c8361);
const WET_EARTH = hex(0x5f5140);
const BANK = hex(0x46682d);

function landShape(land: HeartlandLand): LandShape {
  const noise = land.noise;
  return {
    height: land.height,
    paint(x, z, _height, out) {
      out.copy(MEADOW).lerp(MEADOW_SUN, noise.fbm(x * 0.06, z * 0.06, 3));
      out.lerp(RIDGE_GRASS, rise(-z, 22, 38) * 0.7);
      const stream = land.streamDistance(x, z);
      out.lerp(BANK, 1 - rise(stream, 2, 4.5));
      out.lerp(WET_EARTH, 1 - rise(stream, 1.1, 2.2));
      const path = land.footpath.distance(x, z) + (noise.at(x * 0.4, z * 0.4) - 0.5) * 0.6;
      out.lerp(EARTH, (1 - rise(path, 0.45, 1.1)) * 0.85);
      const farmland = rise(HeartlandLand.reach(x, z), 38, 56);
      if (farmland > 0) {
        land.quilt.paint(x, z, FARM_SCRATCH);
        out.lerp(FARM_SCRATCH, farmland);
      }
    },
  };
}

const FARM_SCRATCH = new Color();

const HEDGE: HedgePaint = {
  leaves: [hex(0x4c7a2c), hex(0x5d8a30), hex(0x426e2a)],
  shade: hex(0x1f3519),
  blossom: hex(0xf3efe2),
  tree: {
    barkRidge: hex(0x8a7b66),
    barkGroove: hex(0x3b3026),
    moss: hex(0x5d7a2e),
    leaves: [hex(0x4f7d2a), hex(0x6a922f), hex(0x3f6b2a)],
    leafShade: hex(0x22361d),
  },
};

const BARK: TreePaint = {
  barkRidge: hex(0x8a7b66),
  barkGroove: hex(0x3b3026),
  moss: hex(0x5d7a2e),
  leaves: [hex(0x4f7d2a), hex(0x6a922f), hex(0x3f6b2a), hex(0x7d9a35)],
  leafShade: hex(0x22361d),
};

const STONE: StonePaint = {
  stone: hex(0xa39d8f),
  stoneDark: hex(0x6d6a62),
  lichen: hex(0xc9c07a),
  moss: hex(0x617f33),
};

/** The centre of the world: a broad meadow at late morning, a stream, old oaks, blue hills. */
export class Heartland extends Ring {
  readonly id: SceneId = 'heartland';
  readonly title: string = 'The Heartland';
  readonly area: WalkableArea = { minX: -26, maxX: 26, minZ: -36, maxZ: 14 };
  readonly points: PointOfInterest[];
  readonly opening: Opening = {
    at: { x: 1.35, z: 0.75 },
    facing: 0.45,
    framing: { yaw: 0.3, pitch: 0.27, distance: 9.5, lookHeight: 2.0 },
  };
  readonly terrain: Terrain;
  readonly rival: AdventurerFigure | null = null;
  readonly land: HeartlandLand;
  private readonly fields: Field[] = [];
  protected readonly stream: Stream | null = null;
  private readonly fireflies: GlowMotes;
  private readonly heroAt = new Vector3();
  private readonly country: Countryside;
  private readonly flock: Flock | null;

  constructor(
    context: RingContext,
    readonly layout: HeartlandLayout = FRAME_LAYOUT,
  ) {
    super(context);
    const rng = createRng(`${layout.seed}-props`);
    this.land = new HeartlandLand(layout);
    const height = this.land.height;
    this.points = this.pointsOfInterest();
    this.terrain = new Terrain(landShape(this.land));
    this.scene.add(this.terrain.mesh);
    this.installSky();
    this.country = new Countryside({
      seed: layout.seed,
      height,
      quilt: this.land.quilt,
      from: 46,
      to: 150,
      groundFrom: 78,
      share: context.quality.grassDensity,
    });
    this.scene.add(this.country.group);
    this.scene.add(horizonHills(`${layout.seed}-hills`, 172, 52, hex(0x6f8fb0), 2));
    this.flock = context.reducedMotion
      ? null
      : new Flock(layout.seed, new Vector3(0, height(0, -20), -20), 7);
    if (this.flock) this.scene.add(this.flock.group);

    if (layout.stream) {
      this.stream = new Stream(
        new CatmullRomCurve3(layout.stream),
        3.6,
        height,
        this.waterPaint('light'),
      );
      this.scene.add(this.stream.mesh);
    }

    const share = context.quality.grassDensity;
    this.fields.push(new Field(this.grassPlan(), 'grass', share));
    this.fields.push(new Field(this.flowerPlan(), 'flowers', share));
    for (const field of this.fields) this.scene.add(field.mesh);

    const bark = new ShapeBuilder();
    const leaves = new ShapeBuilder();
    for (const [x, z, scale] of layout.oaks) {
      growOak(bark, leaves, new Vector3(x, height(x, z), z), rng, BARK, scale);
    }
    for (const mesh of treeMeshes(bark, leaves)) this.scene.add(mesh);

    const stones = new ShapeBuilder();
    for (const [x, z, size] of this.steppingStones()) {
      // Stepping stones: flat-topped, sitting proud of the water.
      stones.stone(
        new Vector3(x, height(x, z) + 0.12, z),
        new Vector3(size, 0.16, size * 0.85),
        `step-${x}`,
        (info, out) => {
          out.copy(STONE.stone).lerp(STONE.stoneDark, Math.max(0, -info.outward.y) * 0.7 + 0.1);
        },
      );
    }
    for (const [x, z, size] of layout.boulders) {
      addBoulder(stones, new Vector3(x, height(x, z), z), size, rng, STONE);
    }
    const hedgeBark = new ShapeBuilder();
    const hedgeLeaves = new ShapeBuilder();
    for (const bound of layout.bounds ?? []) {
      if (bound.kind === 'wall') buildWall(stones, bound, height, rng, STONE);
      else buildHedge(hedgeBark, hedgeLeaves, bound, height, rng, HEDGE);
    }
    for (const mesh of treeMeshes(hedgeBark, hedgeLeaves)) this.scene.add(mesh);
    this.scene.add(stoneMesh(stones));

    if (layout.waymarker) {
      const { x, z, turn } = layout.waymarker;
      const waymarker = onDetailLayer(buildWaymarker(STONE));
      waymarker.position.set(x, height(x, z) - 0.05, z);
      waymarker.rotation.y = turn;
      this.scene.add(waymarker);
    }

    if (layout.rival)
      this.rival = new AdventurerFigure(
        defaultLook('mage', {
          ...cloakColours('Rowan'),
          garment: 0x6e2a24,
          skin: 0xc2916c,
          hair: 0x2b1d14,
          hairStyle: 'tied',
          face: 'heart',
          mark: 'feather',
          seed: 'rival-ridge',
        }),
        { hood: 'up-pointed' },
      );
    if (this.rival) this.scene.add(this.rival.root);

    // Fireflies gather over the water and drift into the meadow near the waymarker.
    const fireflySpots = (
      layout.stream ? new CatmullRomCurve3(layout.stream).getSpacedPoints(160) : []
    )
      .filter((point) => Math.abs(point.x) < 30)
      .map((point) => point.clone().setY(height(point.x, point.z) + 0.5));
    for (let k = 0; k < (layout.stream ? 40 : 90); k++) {
      const x = rng.float(-14, 14);
      const z = rng.float(-9, 6);
      fireflySpots.push(new Vector3(x, height(x, z) + 0.4, z));
    }
    this.fireflies = new GlowMotes(
      fireflySpots,
      new Vector3(2.2, 1.4, 2.2),
      hex(0xe4ff9a),
      0.8,
      0,
      'fireflies',
    );
    this.scene.add(this.fireflies.points);
    this.setAppearance(context.appearance);
  }

  danger(point: GroundPoint): Danger {
    return point.z < -30 ? 'uneasy' : 'calm';
  }

  /** Named spots for captions and Tab: the landmarks this layout has. */
  private pointsOfInterest(): PointOfInterest[] {
    const layout = this.layout;
    const points: PointOfInterest[] = [];
    if (layout.waymarker) {
      points.push({
        id: 'waymarker',
        name: 'The waymarker',
        at: { x: layout.waymarker.x, z: layout.waymarker.z + 1.3 },
      });
    }
    const crossing = this.steppingStones()[0];
    if (crossing)
      points.push({
        id: 'stream',
        name: 'Stepping stones',
        at: { x: crossing[0], z: crossing[1] + 0.6 },
      });
    const oak = layout.oaks.find(([x, z]) => Math.hypot(x, z) < 20);
    if (oak) points.push({ id: 'oak', name: 'The old oak', at: { x: oak[0] + 5, z: oak[1] + 5 } });
    if (layout.ridge) points.push({ id: 'ridge', name: 'The ridge path', at: { x: 3.5, z: -33 } });
    return points;
  }

  /** Stones across the water where the footpath meets the stream, nearest the middle. */
  private steppingStones(): [number, number, number][] {
    if (this.layout.stepping) return this.layout.stepping;
    const land = this.land ?? new HeartlandLand(this.layout);
    if (!land.stream) return [];
    let best: { x: number; z: number; d: number } | null = null;
    for (const point of new CatmullRomCurve3(this.layout.footpath).getSpacedPoints(160)) {
      const d = land.streamDistance(point.x, point.z);
      if (d < 1.6 && Math.abs(point.z) < 30 && (!best || d < best.d))
        best = { x: point.x, z: point.z, d };
    }
    if (!best) return [];
    const along = new Vector3(0, 0, 1);
    const sizes = [0.42, 0.38, 0.45, 0.4, 0.36];
    return sizes.map((size, k) => {
      const offset = (k - 2) * 1.25;
      const wobble = (this.land?.noise.at(k * 3.1, 1.7) ?? 0.5) - 0.5;
      return [best.x + along.x * offset + wobble * 0.5, best.z + along.z * offset, size] as [
        number,
        number,
        number,
      ];
    });
  }

  private grassPlan(): FieldPlan {
    const land = this.land;
    const noise = land.noise;
    const clearings = [
      ...this.layout.clearings,
      ...(this.layout.waymarker
        ? [{ x: this.layout.waymarker.x, z: this.layout.waymarker.z, r: 1.5 }]
        : []),
    ];
    const tipLight = hex(0xa8c45c);
    const tipDeep = hex(0x5a8a31);
    const dry = hex(0xc2b86a);
    const blueGreen = hex(0x4f8a5a);
    const yellowGreen = hex(0xb8c452);
    const straw = hex(0xcdb978);
    return {
      seed: `${this.layout.seed}-grass`,
      count: 120000,
      extent: 34,
      size: [0.26, 0.5],
      rootShade: 0.64,
      height: land.height,
      density(x, z) {
        if (land.streamDistance(x, z) < 2.3) return 0;
        for (const clearing of clearings)
          if (Math.hypot(x - clearing.x, z - clearing.z) < clearing.r * 0.6) return 0;
        const path = land.footpath.distance(x, z);
        const near = 1 - rise(Math.hypot(x, z - 2), 18, 34);
        return Math.min(1, rise(path, 0.5, 1.4) * (0.35 + 0.65 * near));
      },
      colour(x, z, tint, out) {
        out.copy(tipDeep).lerp(tipLight, tint * 0.75 + noise.at(x * 0.1, z * 0.1) * 0.35);
        out.lerp(dry, rise(-z, 24, 36) * 0.6);
        // A meadow is never one green: some blades run blue, some yellow, a few are last year's straw.
        const blade = (tint * 97.13) % 1;
        if (blade > 0.94) out.lerp(straw, 0.65);
        else if (blade > 0.8) out.lerp(yellowGreen, 0.45);
        else if (blade < 0.14) out.lerp(blueGreen, 0.4);
      },
    };
  }

  private flowerPlan(): FieldPlan {
    const land = this.land;
    const noise = land.noise;
    // Buttercups, ox-eye daisies, clover, poppies and cornflowers, each kind in its own clumps.
    const kinds = [
      hex(0xf3c824),
      hex(0xf6f2e4),
      hex(0xc27bb0),
      hex(0xd8402e),
      hex(0x5a78d6),
      hex(0xf3c824),
    ];
    return {
      seed: `${this.layout.seed}-flowers`,
      count: 20000,
      extent: 34,
      size: [0.34, 0.55],
      height: land.height,
      density(x, z) {
        if (land.streamDistance(x, z) < 1.8 || land.footpath.distance(x, z) < 1.2) return 0;
        return rise(noise.fbm(x * 0.11 + 40, z * 0.11, 3), 0.53, 0.6);
      },
      colour(x, z, tint, out) {
        // Each patch is mostly one kind of flower, as meadows grow.
        const patch = Math.floor(noise.at(x * 0.07 + 9, z * 0.07) * kinds.length * 0.999);
        out.copy(tint < 0.85 ? kinds[patch]! : kinds[(patch + 1) % kinds.length]!);
      },
    };
  }

  protected waterPaint(appearance: Appearance) {
    return appearance === 'light'
      ? { deep: hex(0x2d5f6e), shallow: hex(0x6c9a86), sky: hex(0xb9d8ee), glint: hex(0xfff6dc) }
      : { deep: hex(0x0b1a2c), shallow: hex(0x1b3343), sky: hex(0x3b5583), glint: hex(0xc9d8ff) };
  }

  protected designLight(appearance: Appearance): LightPlan {
    if (appearance === 'light') {
      return {
        sunColour: hex(0xfff0d2),
        sunIntensity: 2.7,
        sunDirection: new Vector3(-0.72, 0.6, 0.3),
        skyLight: hex(0xbfd8ff),
        groundLight: hex(0x6d7d3a),
        ambientIntensity: 1.15,
        fog: hex(0xc4d8ea),
        // Light enough that the fields keep their colours over the rise, as on a clear spring day.
        fogDensity: 0.0048,
        exposure: 1.0,
        sky: {
          zenith: hex(0x3f86d6),
          horizon: hex(0xcbe2f3),
          lightDirection: new Vector3(-0.72, 0.6, 0.3),
          disc: hex(0xfff8e2),
          discSize: 0.0015,
          glow: hex(0xfff0c4),
          cloudLight: hex(0xffffff),
          cloudShade: hex(0xb4c3d8),
          cloudCover: 0.5,
          stars: 0,
          aurora: 0,
          auroraColour: new Color(),
        },
        grade: {
          tint: new Color(1.03, 1.0, 0.95),
          saturation: 1.14,
          vignette: 0.28,
          outlineTint: new Color(0.45, 0.42, 0.38),
          cloudLight: hex(0xffffff),
          cloudShade: hex(0xbfcde0),
          flashColor: new Color(1, 0.92, 0.75),
        },
      };
    }
    // The moon stands behind the viewer's shoulder, so faces and the waymarker catch its light.
    const moon = new Vector3(-0.5, 0.55, 0.65);
    return {
      sunColour: hex(0xb4c8ff),
      sunIntensity: 1.7,
      sunDirection: moon,
      skyLight: hex(0x3e5c9a),
      groundLight: hex(0x16221a),
      ambientIntensity: 1.25,
      fog: hex(0x1a2944),
      fogDensity: 0.011,
      exposure: 1.2,
      sky: {
        zenith: hex(0x08122c),
        horizon: hex(0x2a4068),
        lightDirection: moon,
        disc: hex(0xf6f1dc),
        discSize: 0.0028,
        glow: hex(0x7d97cc),
        cloudLight: hex(0x5d70a0),
        cloudShade: hex(0x1a2440),
        cloudCover: 0.35,
        stars: 1,
        aurora: 0,
        auroraColour: new Color(),
      },
      grade: {
        tint: new Color(0.94, 0.99, 1.08),
        saturation: 0.98,
        vignette: 0.42,
        outlineTint: new Color(0.3, 0.33, 0.45),
        cloudLight: hex(0x5a6c98),
        cloudShade: hex(0x1d2845),
        flashColor: new Color(0.8, 0.9, 1.0),
      },
    };
  }

  protected paint(appearance: Appearance): void {
    this.stream?.repaint(this.waterPaint(appearance));
    // Birds by day; by night the fireflies have the meadow and the farm windows are lit.
    if (this.flock) this.flock.group.visible = appearance === 'light';
    this.country.setNight(appearance === 'dark');
    wind.uCloudShadow.value = appearance === 'light' ? 0.32 : 0;
    this.fireflies.strength = appearance === 'dark' ? 1 : 0;
    this.rival?.setNight(appearance === 'dark');
  }

  /**
   * The rival walks the ridge one way, stops to look down at the hero for a few seconds, walks
   * on, and comes back the other way: a person with somewhere to be, not a patrol.
   */
  private walkRival(rival: AdventurerFigure, now: number, delta: number): void {
    const span = 56;
    const pace = 1.05;
    const pause = 4.5;
    const legTime = span / pace + pause;
    const cycle = now % (legTime * 2);
    const outward = cycle < legTime;
    const t = outward ? cycle : cycle - legTime;
    const pauseStart = (span * 0.5) / pace;
    let travelled: number;
    let pausing = false;
    if (t < pauseStart) travelled = t * pace;
    else if (t < pauseStart + pause) {
      travelled = span * 0.5;
      pausing = true;
    } else travelled = (t - pause) * pace;
    const x = outward ? -span / 2 + travelled : span / 2 - travelled;
    const z = RIDGE_Z + Math.sin(x * 0.12) * 1.2;
    rival.position.set(x, this.land.height(x, z), z);
    const walkingFacing = outward ? Math.PI / 2 : -Math.PI / 2;
    // While pausing, the rival half turns to face the hero, then turns back to the road.
    const paused = pausing ? (t - pauseStart) / pause : 0;
    const turn = MathUtils.smoothstep(paused, 0, 0.2) * (1 - MathUtils.smoothstep(paused, 0.8, 1));
    const towardHero = Math.atan2(this.heroAt.x - x, this.heroAt.z - z);
    const difference = Math.atan2(
      Math.sin(towardHero - walkingFacing),
      Math.cos(towardHero - walkingFacing),
    );
    rival.facing = walkingFacing + difference * turn * 0.75;
    rival.speed = pausing ? 0 : pace;
    rival.lookAt(pausing ? this.heroAt : null);
    rival.update(now, delta);
  }

  /** Where the rival was last seen, for the map. */
  get rivalSeenAt(): GroundPoint | null {
    return this.rival ? { x: this.rival.position.x, z: this.rival.position.z } : null;
  }

  protected animate(now: number, delta: number, focus: Vector3): void {
    this.heroAt.copy(focus);
    if (this.flock?.group.visible) this.flock.update(now);
    if (this.rival) this.walkRival(this.rival, now, delta);
  }
}
