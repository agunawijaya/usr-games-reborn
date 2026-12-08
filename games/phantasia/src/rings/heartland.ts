import { CatmullRomCurve3, Color, MathUtils, Vector3 } from 'three';
import { createRng } from '@usr-games/kit';
import { Figure } from '../actors/figure';
import type { GroundPoint, PointOfInterest, WalkableArea } from '../input/ground-cursor';
import { ShapeBuilder } from '../world/builder';
import { Field, type FieldPlan } from '../world/grass';
import { FieldNoise } from '../world/noise';
import { GlowMotes } from '../world/particles';
import { addBoulder, buildWaymarker, stoneMesh, type StonePaint } from '../world/props';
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
} from './ring';
import { rise, SampledCurve, treeMeshes } from './shared';
import { onDetailLayer } from '../stage/layers';
import { wind } from '../world/wind';

const noise = new FieldNoise('heartland');

const STREAM = new CatmullRomCurve3([
  new Vector3(-70, 0, -8),
  new Vector3(-36, 0, -13),
  new Vector3(-16, 0, -9),
  new Vector3(-3, 0, -11),
  new Vector3(9, 0, -15.5),
  new Vector3(24, 0, -13),
  new Vector3(44, 0, -18),
  new Vector3(70, 0, -15),
]);
const streamLine = new SampledCurve(STREAM, 140);

const FOOTPATH = new CatmullRomCurve3([
  new Vector3(2, 0, 26),
  new Vector3(0.6, 0, 9),
  new Vector3(0, 0, 0),
  new Vector3(-1.6, 0, -5),
  new Vector3(-3, 0, -9.5),
  new Vector3(-4.5, 0, -14),
  new Vector3(-2, 0, -24),
  new Vector3(4, 0, -36),
  new Vector3(5, 0, -44),
]);
const footpathLine = new SampledCurve(FOOTPATH, 100);

/** The ridge the rival walks: the skyline across the meadow, north of the stream. */
const RIDGE_Z = -41;

function heartlandHeight(x: number, z: number): number {
  const rolling = (noise.fbm(x * 0.025 + 3, z * 0.025, 4) - 0.5) * 2.6;
  const mound = 0.3 * Math.exp(-(x * x + z * z) / 28);
  const ridge =
    8 * rise(-z, 18, 40) * (0.85 + 0.3 * noise.fbm(x * 0.035, 5.5, 3)) - 3 * rise(-z, 46, 70);
  const south = 2.5 * rise(z, 14, 42);
  // A shallow, wide bed: the water must show from the waymarker, not hide behind its banks.
  const bed = 0.55 * (1 - rise(streamLine.distance(x, z), 1.2, 5));
  return rolling + mound + ridge + south - bed;
}

const MEADOW = hex(0x5d8a35);
const MEADOW_SUN = hex(0x93ad4b);
const RIDGE_GRASS = hex(0xa5a457);
const EARTH = hex(0x9c8361);
const WET_EARTH = hex(0x5f5140);
const BANK = hex(0x46682d);

const land: LandShape = {
  height: heartlandHeight,
  paint(x, z, _height, out) {
    out.copy(MEADOW).lerp(MEADOW_SUN, noise.fbm(x * 0.06, z * 0.06, 3));
    out.lerp(RIDGE_GRASS, rise(-z, 22, 38) * 0.7);
    const stream = streamLine.distance(x, z);
    out.lerp(BANK, 1 - rise(stream, 2, 4.5));
    out.lerp(WET_EARTH, 1 - rise(stream, 1.1, 2.2));
    const path = footpathLine.distance(x, z) + (noise.at(x * 0.4, z * 0.4) - 0.5) * 0.6;
    out.lerp(EARTH, (1 - rise(path, 0.45, 1.1)) * 0.85);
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
  readonly id = 'heartland' as const;
  readonly title = 'The Heartland';
  readonly area: WalkableArea = { minX: -26, maxX: 26, minZ: -36, maxZ: 14 };
  readonly points: PointOfInterest[] = [
    { id: 'waymarker', name: 'The waymarker', at: { x: 0, z: 1.3 } },
    { id: 'stream', name: 'Stepping stones', at: { x: -3.6, z: -8 } },
    { id: 'oak', name: 'The old oak', at: { x: -9.5, z: -1.5 } },
    { id: 'ridge', name: 'The ridge path', at: { x: 3.5, z: -33 } },
  ];
  readonly opening: Opening = {
    at: { x: 1.35, z: 0.75 },
    facing: 0.45,
    framing: { yaw: 0.3, pitch: 0.27, distance: 9.5, lookHeight: 2.0 },
  };
  readonly terrain: Terrain;
  readonly rival: Figure;
  private readonly fields: Field[] = [];
  private readonly stream: Stream;
  private readonly fireflies: GlowMotes;
  private readonly heroAt = new Vector3();

  constructor(context: RingContext) {
    super(context);
    const rng = createRng('heartland-props');
    this.terrain = new Terrain(land);
    this.scene.add(this.terrain.mesh);
    this.installSky();
    this.scene.add(horizonHills('heartland-hills', 150, 46, hex(0x6f8fb0), 2));

    this.stream = new Stream(STREAM, 3.6, heartlandHeight, this.waterPaint('light'));
    this.scene.add(this.stream.mesh);

    const share = context.quality.grassDensity;
    this.fields.push(new Field(this.grassPlan(), 'grass', share));
    this.fields.push(new Field(this.flowerPlan(), 'flowers', share));
    for (const field of this.fields) this.scene.add(field.mesh);

    const bark = new ShapeBuilder();
    const leaves = new ShapeBuilder();
    const oaks: [number, number, number][] = [
      [-15, -7, 1.1],
      [14, -4, 0.95],
      [-21, -22, 1],
      [24, -25, 1.1],
      [-33, 6, 1.2],
      [8, -27, 0.8],
      [-7, -32, 0.75],
      [31, -6, 1],
    ];
    for (const [x, z, scale] of oaks) {
      growOak(bark, leaves, new Vector3(x, heartlandHeight(x, z), z), rng, BARK, scale);
    }
    for (const mesh of treeMeshes(bark, leaves)) this.scene.add(mesh);

    const stones = new ShapeBuilder();
    for (const [x, z, size] of [
      [-2.4, -8.6, 0.42],
      [-3.1, -9.8, 0.38],
      [-3.7, -11.0, 0.45],
      [-4.3, -12.2, 0.4],
      [-4.8, -13.4, 0.36],
    ] as const) {
      // Stepping stones: flat-topped, sitting proud of the water.
      stones.stone(
        new Vector3(x, heartlandHeight(x, z) + 0.12, z),
        new Vector3(size, 0.16, size * 0.85),
        `step-${x}`,
        (info, out) => {
          out.copy(STONE.stone).lerp(STONE.stoneDark, Math.max(0, -info.outward.y) * 0.7 + 0.1);
        },
      );
    }
    for (const [x, z, size] of [
      [3, -12.5, 0.7],
      [-8, -7.6, 0.5],
      [6.5, 3.5, 0.55],
      [-5, 4, 0.35],
      [16, -12, 0.9],
      [-15, -11, 0.6],
    ] as const) {
      addBoulder(stones, new Vector3(x, heartlandHeight(x, z), z), size, rng, STONE);
    }
    this.scene.add(stoneMesh(stones));

    const waymarker = onDetailLayer(buildWaymarker(rng, STONE));
    waymarker.position.set(0, heartlandHeight(0, 0) - 0.05, 0);
    waymarker.rotation.y = 0.25;
    this.scene.add(waymarker);

    this.rival = new Figure({
      cloak: hex(0x9e2b25),
      lining: hex(0x5a1714),
      tunic: hex(0x4a4036),
      leather: hex(0x5b3d26),
      skin: hex(0xc99a78),
      hair: hex(0x2b1d14),
      metal: hex(0xa7a9ad),
      pointedHood: true,
      staff: true,
      seed: 'rival',
    });
    this.scene.add(this.rival.root);

    // Fireflies gather over the water and drift into the meadow near the waymarker.
    const fireflySpots = STREAM.getSpacedPoints(160)
      .filter((point) => Math.abs(point.x) < 30)
      .map((point) => point.clone().setY(heartlandHeight(point.x, point.z) + 0.5));
    for (let k = 0; k < 40; k++) {
      const x = rng.float(-14, 14);
      const z = rng.float(-9, 6);
      fireflySpots.push(new Vector3(x, heartlandHeight(x, z) + 0.4, z));
    }
    this.fireflies = new GlowMotes(
      fireflySpots,
      new Vector3(2.2, 1.4, 2.2),
      hex(0xe4ff9a),
      1.5,
      0,
      'fireflies',
    );
    this.scene.add(this.fireflies.points);
    this.setAppearance(context.appearance);
  }

  danger(point: GroundPoint): Danger {
    return point.z < -30 ? 'uneasy' : 'calm';
  }

  private grassPlan(): FieldPlan {
    const tipLight = hex(0xa8c45c);
    const tipDeep = hex(0x4c7a2a);
    const dry = hex(0xc2b86a);
    return {
      seed: 'heartland-grass',
      count: 120000,
      extent: 34,
      size: [0.3, 0.58],
      height: heartlandHeight,
      density(x, z) {
        if (streamLine.distance(x, z) < 2.3) return 0;
        if (Math.hypot(x, z) < 0.9) return 0;
        const path = footpathLine.distance(x, z);
        const near = 1 - rise(Math.hypot(x, z - 2), 18, 34);
        return Math.min(1, rise(path, 0.5, 1.4) * (0.35 + 0.65 * near));
      },
      colour(x, z, tint, out) {
        out.copy(tipDeep).lerp(tipLight, tint * 0.75 + noise.at(x * 0.1, z * 0.1) * 0.35);
        out.lerp(dry, rise(-z, 24, 36) * 0.6);
      },
    };
  }

  private flowerPlan(): FieldPlan {
    const kinds = [hex(0xf3c824), hex(0xf6f2e4), hex(0x9a72cf), hex(0xf3c824)];
    return {
      seed: 'heartland-flowers',
      count: 14000,
      extent: 30,
      size: [0.38, 0.6],
      height: heartlandHeight,
      density(x, z) {
        if (streamLine.distance(x, z) < 1.8 || footpathLine.distance(x, z) < 1.2) return 0;
        return rise(noise.fbm(x * 0.09 + 40, z * 0.09, 3), 0.5, 0.62);
      },
      colour(x, z, tint, out) {
        // Each patch is mostly one kind of flower, as meadows grow.
        const patch = Math.floor(noise.at(x * 0.07 + 9, z * 0.07) * kinds.length * 0.999);
        out.copy(tint < 0.85 ? kinds[patch]! : kinds[(patch + 1) % kinds.length]!);
      },
    };
  }

  private waterPaint(appearance: Appearance) {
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
        fogDensity: 0.0065,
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
    this.stream.repaint(this.waterPaint(appearance));
    wind.uCloudShadow.value = appearance === 'light' ? 0.32 : 0;
    this.fireflies.strength = appearance === 'dark' ? 1 : 0;
  }

  /**
   * The rival walks the ridge one way, stops to look down at the hero for a few seconds, walks
   * on, and comes back the other way: a person with somewhere to be, not a patrol.
   */
  private walkRival(now: number, delta: number): void {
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
    const previous = this.rival.position.clone();
    this.rival.position.set(x, heartlandHeight(x, z), z);
    const walkingFacing = outward ? Math.PI / 2 : -Math.PI / 2;
    // While pausing, the rival half turns to face the hero, then turns back to the road.
    const paused = pausing ? (t - pauseStart) / pause : 0;
    const turn = MathUtils.smoothstep(paused, 0, 0.2) * (1 - MathUtils.smoothstep(paused, 0.8, 1));
    const towardHero = Math.atan2(this.heroAt.x - x, this.heroAt.z - z);
    const difference = Math.atan2(
      Math.sin(towardHero - walkingFacing),
      Math.cos(towardHero - walkingFacing),
    );
    this.rival.facing = walkingFacing + difference * turn * 0.75;
    this.rival.speed = pausing ? 0 : pace;
    this.rival.lookAt(pausing ? this.heroAt : null);
    const velocity = this.rival.position.clone().sub(previous).divideScalar(Math.max(delta, 1e-3));
    this.rival.update(now, delta, delta > 0 ? velocity : new Vector3());
  }

  /** Where the rival was last seen, for the map. */
  get rivalSeenAt(): GroundPoint {
    return { x: this.rival.position.x, z: this.rival.position.z };
  }

  protected animate(now: number, delta: number, focus: Vector3): void {
    this.heroAt.copy(focus);
    this.walkRival(now, delta);
  }
}
