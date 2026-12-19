import type { PointLight } from 'three';
import { Color, Vector3 } from 'three';
import { createRng } from '@usr-games/kit';
import type { GroundPoint, PointOfInterest, WalkableArea } from '../input/ground-cursor';
import { ShapeBuilder } from '../world/builder';
import { Field, type FieldPlan } from '../world/grass';
import { FieldNoise } from '../world/noise';
import { GlowMotes } from '../world/particles';
import { layPaving } from '../world/paving';
import type { StonePaint } from '../world/props';
import { horizonHills } from '../world/sky';
import { Terrain, type LandShape } from '../world/terrain';
import { growOak, type TreePaint } from '../world/trees';
import { wind } from '../world/wind';
import { buildLanternPost } from '../world/lantern';
import {
  hex,
  Ring,
  type Appearance,
  type Danger,
  type LightPlan,
  type Opening,
  type RingContext,
} from './ring';
import { rise, treeMeshes } from './shared';

const noise = new FieldNoise('clearing');
/** The old stone floor where heroes are chosen. */
export const FLOOR_RADIUS = 5.6;

function clearingHeight(x: number, z: number): number {
  const r = Math.hypot(x, z);
  const rolling = (noise.fbm(x * 0.05 + 2, z * 0.05, 3) - 0.5) * 0.8 * rise(r, 6, 14);
  return rolling + 0.012 * Math.max(0, r - 8) ** 2 * (0.8 + 0.4 * noise.at(x * 0.04, z * 0.04));
}

const GRASS = hex(0x6c9440);
const GRASS_SUN = hex(0x9db457);
const EARTH = hex(0x5e5a3a);

const land: LandShape = {
  height: clearingHeight,
  paint(x, z, _h, out) {
    out.copy(GRASS).lerp(GRASS_SUN, noise.fbm(x * 0.08, z * 0.08, 3) * 0.9);
    const r = Math.hypot(x, z);
    out.lerp(EARTH, (1 - rise(r, FLOOR_RADIUS - 0.2, FLOOR_RADIUS + 0.6)) * 0.85);
  },
};

const BARK: TreePaint = {
  barkRidge: hex(0x8d806c),
  barkGroove: hex(0x3a3027),
  moss: hex(0x617d30),
  leaves: [hex(0x4f7d2a), hex(0x6a922f), hex(0x3f6b2a), hex(0x86a23a)],
  leafShade: hex(0x223a1f),
};

const STONE: StonePaint = {
  stone: hex(0xa8a294),
  stoneDark: hex(0x6f6b62),
  lichen: hex(0xcfc489),
  moss: hex(0x67853a),
};

/**
 * A small clearing in the Heartland with an old flagstone floor: where a new hero is chosen and
 * the classes turn on show. Morning light by day; two lantern posts and fireflies by night.
 */
export class Clearing extends Ring {
  readonly id = 'clearing' as const;
  readonly title = 'The clearing';
  readonly area: WalkableArea = { minX: -6, maxX: 6, minZ: -6, maxZ: 6 };
  readonly points: PointOfInterest[] = [];
  readonly opening: Opening = {
    at: { x: 0, z: 0 },
    facing: 0,
    framing: { yaw: 0, pitch: 0.1, distance: 11, lookHeight: 1.1 },
  };
  readonly terrain: Terrain;
  private readonly fireflies: GlowMotes;
  private readonly lanterns: PointLight[] = [];
  private readonly lanternGlass: { visible: boolean }[] = [];

  constructor(context: RingContext) {
    super(context);
    const rng = createRng('clearing-props');
    this.terrain = new Terrain(land);
    this.scene.add(this.terrain.mesh);
    this.installSky();
    this.scene.add(horizonHills('clearing-hills', 140, 34, hex(0x7392b2), 2));

    const share = context.quality.grassDensity;
    const grass: FieldPlan = {
      seed: 'clearing-grass',
      count: 60000,
      extent: 26,
      size: [0.18, 0.42],
      height: clearingHeight,
      density: (x, z) => rise(Math.hypot(x, z), FLOOR_RADIUS + 0.1, FLOOR_RADIUS + 1.2),
      colour(x, z, tint, out) {
        out.copy(hex(0x4f7d2a)).lerp(hex(0xa8c45c), tint * 0.7 + noise.at(x * 0.1, z * 0.1) * 0.35);
      },
    };
    const flowers: FieldPlan = {
      seed: 'clearing-flowers',
      count: 5000,
      extent: 22,
      size: [0.3, 0.5],
      height: clearingHeight,
      density: (x, z) =>
        rise(Math.hypot(x, z), FLOOR_RADIUS + 1, FLOOR_RADIUS + 3) *
        rise(noise.fbm(x * 0.1 + 9, z * 0.1, 3), 0.5, 0.62),
      colour(_x, _z, tint, out) {
        out.copy(tint < 0.5 ? hex(0xf3c824) : tint < 0.8 ? hex(0xf6f2e4) : hex(0x9a72cf));
      },
    };
    this.scene.add(
      new Field(grass, 'grass', share).mesh,
      new Field(flowers, 'flowers', share).mesh,
    );

    this.scene.add(
      layPaving(
        { centre: 0.85, rings: [1.9, 2.95, 4.0, 5.1], slabLength: 1.05, height: clearingHeight },
        STONE,
        rng,
      ),
    );

    const bark = new ShapeBuilder();
    const leaves = new ShapeBuilder();
    for (const [x, z, scale] of [
      [-13, -10, 1.05],
      [12, -12, 1.15],
      [-19, 2, 0.95],
      [18, -2, 1],
      [2, -19, 1.2],
      [-8, -21, 0.9],
      [24, -16, 1.05],
    ] as const) {
      growOak(bark, leaves, new Vector3(x, clearingHeight(x, z), z), rng, BARK, scale);
    }
    for (const mesh of treeMeshes(bark, leaves)) this.scene.add(mesh);

    for (const [x, z] of [
      [-6.6, -1.8],
      [6.6, -1.8],
    ] as const) {
      const post = buildLanternPost(STONE, hex(0x5a3e28));
      post.group.position.set(x, clearingHeight(x, z), z);
      this.scene.add(post.group);
      this.lanterns.push(post.light);
      this.lanternGlass.push(post.glow);
    }

    const spots: Vector3[] = [];
    for (let k = 0; k < 80; k++) {
      const angle = rng.float(0, Math.PI * 2);
      const r = rng.float(FLOOR_RADIUS + 1, 16);
      const x = Math.cos(angle) * r;
      const z = Math.sin(angle) * r;
      spots.push(new Vector3(x, clearingHeight(x, z) + 0.4, z));
    }
    this.fireflies = new GlowMotes(
      spots,
      new Vector3(1.4, 1.2, 1.4),
      hex(0xe4ff9a),
      1.5,
      0,
      'clearing-fireflies',
    );
    this.scene.add(this.fireflies.points);
    this.setAppearance(context.appearance);
  }

  danger(_point: GroundPoint): Danger {
    return 'calm';
  }

  protected designLight(appearance: Appearance): LightPlan {
    if (appearance === 'light') {
      const sun = new Vector3(-0.55, 0.62, 0.56);
      return {
        sunColour: hex(0xfff1d6),
        sunIntensity: 2.7,
        sunDirection: sun,
        skyLight: hex(0xc4dcff),
        groundLight: hex(0x6f7f3c),
        ambientIntensity: 1.0,
        fog: hex(0xcadcec),
        fogDensity: 0.008,
        exposure: 1.0,
        sky: {
          zenith: hex(0x4c8fd8),
          horizon: hex(0xd3e6f4),
          lightDirection: sun,
          disc: hex(0xfff8e2),
          discSize: 0.0015,
          glow: hex(0xfff0c4),
          cloudLight: hex(0xffffff),
          cloudShade: hex(0xb4c3d8),
          cloudCover: 0.45,
          stars: 0,
          aurora: 0,
          auroraColour: new Color(),
        },
        grade: {
          tint: new Color(1.03, 1.0, 0.95),
          saturation: 1.12,
          vignette: 0.3,
          outlineTint: new Color(0.45, 0.42, 0.38),
          cloudLight: hex(0xffffff),
          cloudShade: hex(0xbfcde0),
          flashColor: new Color(1, 0.92, 0.75),
        },
      };
    }
    const moon = new Vector3(-0.45, 0.6, 0.66);
    return {
      sunColour: hex(0xb4c8ff),
      sunIntensity: 1.4,
      sunDirection: moon,
      skyLight: hex(0x3e5c9a),
      groundLight: hex(0x18241c),
      ambientIntensity: 1.2,
      fog: hex(0x1a2944),
      fogDensity: 0.014,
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
        cloudCover: 0.3,
        stars: 1,
        aurora: 0,
        auroraColour: new Color(),
      },
      grade: {
        tint: new Color(0.95, 0.99, 1.07),
        saturation: 1.0,
        vignette: 0.42,
        outlineTint: new Color(0.3, 0.33, 0.45),
        cloudLight: hex(0x5a6c98),
        cloudShade: hex(0x1d2845),
        flashColor: new Color(0.8, 0.9, 1.0),
      },
    };
  }

  protected paint(appearance: Appearance): void {
    const night = appearance === 'dark';
    wind.uCloudShadow.value = night ? 0 : 0.25;
    this.fireflies.strength = night ? 1 : 0;
    for (const light of this.lanterns) light.intensity = night ? 9 : 0;
    for (const glass of this.lanternGlass) glass.visible = night;
  }

  protected animate(now: number): void {
    for (const [index, light] of this.lanterns.entries()) {
      if (light.intensity > 0)
        light.intensity =
          9 + Math.sin(now * 9 + index * 3) * 0.6 + Math.sin(now * 5.3 + index) * 0.5;
    }
  }
}
