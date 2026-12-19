import {
  Color,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PointLight,
  SpotLight,
  Sprite,
  SpriteMaterial,
  Vector3,
} from 'three';
import { createRng } from '@usr-games/kit';
import { MeshBuilder } from '../actors/rig/mesh-builder';
import { blob, line, sweep } from '../actors/rig/sculpt';
import type { GroundPoint, PointOfInterest, WalkableArea } from '../input/ground-cursor';
import { asGlow, softDiscTexture } from '../stage/layers';
import { LightShafts } from '../world/atmosphere';
import { buildBanner, bannerWind } from '../world/banner';
import { ShapeBuilder } from '../world/builder';
import { Field, type FieldPlan } from '../world/grass';
import { FieldNoise } from '../world/noise';
import { GlowMotes } from '../world/particles';
import { layPaving } from '../world/paving';
import { addStandingStone, stoneMesh, type StonePaint } from '../world/props';
import { horizonHills } from '../world/sky';
import { Terrain, type LandShape } from '../world/terrain';
import { buildThrone } from '../world/throne';
import { growOak, type TreePaint } from '../world/trees';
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
import { rise, treeMeshes } from './shared';

const noise = new FieldNoise('throne-hill');
/** The summit, where the dais lies. */
export const SUMMIT = 7.2;
/** Where the throne stands on the dais, facing south down the processional way. */
export const THRONE_AT = new Vector3(0, 0, -2.4);

function hillHeight(x: number, z: number): number {
  const r = Math.hypot(x, z);
  const hill = 7.5 * Math.exp(-Math.pow(Math.max(0, r - SUMMIT) / 26, 2));
  const rolling = (noise.fbm(x * 0.03 + 4, z * 0.03, 4) - 0.5) * 3 * rise(r, 14, 40);
  return hill + rolling;
}

const GRASS = hex(0x6a9440);
const GRASS_SUN = hex(0xa3b65a);
const EARTH = hex(0x6a5f40);

const land: LandShape = {
  height: hillHeight,
  paint(x, z, _h, out) {
    out.copy(GRASS).lerp(GRASS_SUN, noise.fbm(x * 0.06, z * 0.06, 3) * 0.9);
    const r = Math.hypot(x, z);
    out.lerp(EARTH, (1 - rise(r, SUMMIT - 0.4, SUMMIT + 0.8)) * 0.8);
    // The processional way runs south down the hill.
    if (z > 0)
      out.lerp(EARTH, (1 - rise(Math.abs(x), 0.9, 1.8)) * 0.7 * rise(z, SUMMIT, SUMMIT + 2));
  },
};

const STONE: StonePaint = {
  stone: hex(0xb3ab9a),
  stoneDark: hex(0x74705f),
  lichen: hex(0xd2c88c),
  moss: hex(0x6c8a3a),
};

const BARK: TreePaint = {
  barkRidge: hex(0x8d806c),
  barkGroove: hex(0x3a3027),
  moss: hex(0x617d30),
  leaves: [hex(0x4f7d2a), hex(0x6a922f), hex(0x3f6b2a), hex(0x86a23a)],
  leafShade: hex(0x26401f),
};

/** An iron brazier on three legs, its fire lit by night. */
function brazier(): { group: Group; light: PointLight; fire: Group } {
  const group = new Group();
  const iron = new Color(0x2c2824);
  const metal = new MeshBuilder();
  metal.add(
    blob(new Vector3(0, 1.05, 0), new Vector3(0.3, 0.14, 0.3), [16, 8], (d, out) => {
      if (d.y > 0.2) out.y = 0.14 * 0.2;
    }),
    iron,
  );
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2;
    metal.add(
      sweep(
        line(
          new Vector3(Math.cos(a) * 0.12, 1.0, Math.sin(a) * 0.12),
          new Vector3(Math.cos(a) * 0.32, 0, Math.sin(a) * 0.32),
          3,
        ),
        {
          sides: 5,
          radius: () => 0.022,
        },
      ),
      iron,
    );
  }
  // Banked coals heaped in the bowl: grey ash by day with a few live sparks.
  for (let k = 0; k < 9; k++) {
    const a = k * 2.4;
    const r = (k % 3) * 0.08;
    metal.add(
      blob(
        new Vector3(Math.cos(a) * r, 1.1, Math.sin(a) * r),
        new Vector3(0.09, 0.06, 0.08),
        [6, 4],
      ),
      (info, out) => {
        out.set(info.normal.y > 0.6 && k % 3 === 0 ? 0xd06a2a : 0x6a625a);
      },
    );
  }
  const body = new Mesh(metal.build(), new MeshLambertMaterial({ vertexColors: true }));
  body.castShadow = true;
  group.add(body);
  const fire = new Group();
  const flames = new MeshBuilder();
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2;
    flames.add(
      blob(
        new Vector3(Math.cos(a) * 0.1, 1.2, Math.sin(a) * 0.1),
        new Vector3(0.09, 0.2 + (k % 2) * 0.08, 0.09),
        [6, 5],
        (d, out) => {
          if (d.y > 0) out.multiplyScalar(1 - d.y * 0.5);
        },
      ),
      (info, out) => out.set(info.position.y > 1.3 ? 0xffd27a : 0xff8a2a),
    );
  }
  fire.add(new Mesh(flames.build(), new MeshBasicMaterial({ vertexColors: true })));
  const halo = new Sprite(
    asGlow(new SpriteMaterial({ map: softDiscTexture(), color: 0xff9a40, opacity: 0.9 })),
  );
  halo.position.set(0, 1.3, 0);
  halo.scale.setScalar(1.0);
  fire.add(halo);
  group.add(fire);
  const light = new PointLight(0xff9a48, 0, 14, 1.4);
  light.position.set(0, 1.5, 0);
  light.layers.enableAll();
  group.add(light);
  return { group, light, fire };
}

/**
 * The Throne Hill at the centre of the world: a broad green hill, a stone dais in a ring of
 * standing stones, the empty throne under two long banners. From the top the rings of the world
 * lie round about: the autumn wood, the grey heights, and far off the pale wall of mist.
 */
export class ThroneHill extends Ring {
  readonly id = 'throne-hill' as const;
  readonly title = 'The Throne Hill';
  readonly area: WalkableArea = { minX: -12, maxX: 12, minZ: -12, maxZ: 16 };
  readonly points: PointOfInterest[] = [
    { id: 'throne', name: 'The throne', at: { x: 0, z: -1.4 } },
  ];
  readonly opening: Opening = {
    at: { x: 0, z: 9 },
    facing: Math.PI,
    framing: { yaw: 0.3, pitch: 0.2, distance: 9, lookHeight: 2 },
  };
  readonly terrain: Terrain;
  readonly throne: Group;
  readonly top: number;
  private readonly braziers: ReturnType<typeof brazier>[] = [];
  private readonly sunbreakLight: SpotLight;
  private readonly shafts: LightShafts;
  private readonly fireflies: GlowMotes;

  constructor(context: RingContext) {
    super(context);
    const rng = createRng('throne-hill-props');
    this.top = hillHeight(0, 0);
    this.terrain = new Terrain(land, 240, 200);
    this.scene.add(this.terrain.mesh);
    this.installSky();
    // The rings of the world on the horizon, nearest first.
    this.scene.add(horizonHills('ember-treeline', 115, 7, hex(0xb8742e), 1));
    this.scene.add(horizonHills('stonefold-heights', 165, 26, hex(0x7a8a7c), 1));
    this.scene.add(horizonHills('far-mist', 250, 46, hex(0xd9dde2), 1));

    const share = context.quality.grassDensity;
    const grass: FieldPlan = {
      seed: 'throne-grass',
      count: 90000,
      extent: 30,
      size: [0.25, 0.5],
      height: hillHeight,
      density: (x, z) =>
        rise(Math.hypot(x, z), SUMMIT + 0.4, SUMMIT + 1.6) *
        (z > 0 && Math.abs(x) < 1.6 ? 0.15 : 1),
      colour(x, z, tint, out) {
        out.copy(hex(0x4f7d2a)).lerp(hex(0xb1c862), tint * 0.7 + noise.at(x * 0.1, z * 0.1) * 0.3);
      },
    };
    const flowers: FieldPlan = {
      seed: 'throne-flowers',
      count: 9000,
      extent: 26,
      size: [0.3, 0.5],
      height: hillHeight,
      density: (x, z) =>
        rise(Math.hypot(x, z), SUMMIT + 1, SUMMIT + 3) *
        rise(noise.fbm(x * 0.1 + 3, z * 0.1, 3), 0.5, 0.6),
      colour(_x, _z, tint, out) {
        out.copy(tint < 0.55 ? hex(0xf3c824) : tint < 0.85 ? hex(0xf4efe0) : hex(0xc0566a));
      },
    };
    this.scene.add(
      new Field(grass, 'grass', share).mesh,
      new Field(flowers, 'flowers', share).mesh,
    );

    this.scene.add(
      layPaving(
        {
          centre: 1.1,
          rings: [2.0, 2.9, 3.8, 4.7, 5.6, 6.5, 7.2],
          slabLength: 0.72,
          height: hillHeight,
        },
        STONE,
        rng,
      ),
    );
    const stones = new ShapeBuilder();
    for (let k = 0; k < 11; k++) {
      const a = (k / 11) * Math.PI * 2 + Math.PI / 2 + 0.29;
      // Leave the processional way open to the south.
      if (Math.abs(Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2))) < 0.3)
        continue;
      const x = Math.cos(a) * 8.3;
      const z = Math.sin(a) * 8.3;
      addStandingStone(
        stones,
        new Vector3(x, hillHeight(x, z), z),
        rng.float(1.6, 2.4),
        rng,
        STONE,
      );
    }
    this.scene.add(stoneMesh(stones));

    this.throne = buildThrone(STONE, hex(0x7a2430));
    this.throne.position.set(THRONE_AT.x, this.top + 0.04, THRONE_AT.z);
    this.scene.add(this.throne);
    for (const side of [1, -1]) {
      const banner = buildBanner(
        {
          field: hex(0x2b5f9e),
          stripe: hex(0xe0c070),
          device: hex(0xf0d890),
          pole: hex(0x4a3524),
          finial: hex(0xd6a840),
        },
        4.3,
        2.6,
      );
      banner.position.set(side * 2.3, this.top, THRONE_AT.z - 1.1);
      banner.rotation.y = side > 0 ? -0.45 : 0.25;
      this.scene.add(banner);
      const fire = brazier();
      fire.group.position.set(side * 2.0, this.top, THRONE_AT.z + 2.2);
      this.scene.add(fire.group);
      this.braziers.push(fire);
    }

    const bark = new ShapeBuilder();
    const leaves = new ShapeBuilder();
    for (const [x, z, scale] of [
      [-17, -9, 1.1],
      [16, -14, 1.2],
      [-22, 10, 1],
      [21, 8, 0.95],
      [-6, -24, 1.15],
      [9, -27, 1],
    ] as const) {
      growOak(bark, leaves, new Vector3(x, hillHeight(x, z), z), rng, BARK, scale);
    }
    for (const mesh of treeMeshes(bark, leaves)) this.scene.add(mesh);

    // The break in the cloud: a hard warm light straight down on the throne, and its shafts.
    this.sunbreakLight = new SpotLight(0xffe2a8, 0, 60, 0.13, 0.75, 1.2);
    this.sunbreakLight.position.set(THRONE_AT.x - 8, this.top + 30, THRONE_AT.z + 6);
    this.sunbreakLight.target.position.set(THRONE_AT.x, this.top, THRONE_AT.z + 0.6);
    this.sunbreakLight.castShadow = true;
    this.sunbreakLight.shadow.mapSize.set(1024, 1024);
    this.sunbreakLight.layers.enableAll();
    this.scene.add(this.sunbreakLight, this.sunbreakLight.target);
    const towardsBreak = this.sunbreakLight.position
      .clone()
      .sub(this.sunbreakLight.target.position)
      .normalize();
    this.shafts = new LightShafts(
      [
        new Vector3(THRONE_AT.x, this.top, THRONE_AT.z + 0.4),
        new Vector3(THRONE_AT.x + 1.4, this.top, THRONE_AT.z + 1.6),
      ],
      towardsBreak,
      hex(0xffe4b0),
      0.2,
      rng,
    );
    this.scene.add(this.shafts.group);

    const spots: Vector3[] = [];
    for (let k = 0; k < 70; k++) {
      const a = rng.float(0, Math.PI * 2);
      const r = rng.float(SUMMIT + 1.5, 18);
      spots.push(
        new Vector3(
          Math.cos(a) * r,
          hillHeight(Math.cos(a) * r, Math.sin(a) * r) + 0.5,
          Math.sin(a) * r,
        ),
      );
    }
    this.fireflies = new GlowMotes(
      spots,
      new Vector3(1.2, 1.2, 1.2),
      hex(0xe4ff9a),
      0.8,
      0,
      'throne-fireflies',
    );
    this.scene.add(this.fireflies.points);
    this.setAppearance(context.appearance);
  }

  danger(_point: GroundPoint): Danger {
    return 'calm';
  }

  private sunbreakFull = 760;
  private sunbreakShare = 1;

  /** How much of the break in the cloud falls on the throne: a little in play, all of it when a crown is won. */
  /** How far the cloud has broken over the throne, 0 to 1. */
  get sunbreak(): number {
    return this.sunbreakShare;
  }

  set sunbreak(share: number) {
    this.sunbreakShare = share;
    this.sunbreakLight.intensity = this.sunbreakFull * share;
  }

  /** The coronation's wind: banners lift and stream while the crown settles. */
  set coronationWind(amount: number) {
    bannerWind.uLift.value = 0.35 + amount * 0.9;
  }

  protected designLight(appearance: Appearance): LightPlan {
    if (appearance === 'light') {
      // Overcast and soft, so the one break in the cloud over the throne carries the eye.
      const sun = new Vector3(-0.4, 0.75, 0.5);
      return {
        sunColour: hex(0xe6eaf0),
        sunIntensity: 0.85,
        sunDirection: sun,
        skyLight: hex(0xb8c4d2),
        groundLight: hex(0x5a6a3a),
        ambientIntensity: 1.05,
        fog: hex(0xc6ced8),
        fogDensity: 0.0055,
        exposure: 1.0,
        fill: 0.6,
        sky: {
          zenith: hex(0x5f7390),
          horizon: hex(0xc9d2dc),
          lightDirection: new Vector3(-0.3, 0.9, 0.2),
          disc: hex(0xfff6dc),
          discSize: 0.0012,
          glow: hex(0xfff0c8),
          cloudLight: hex(0xf4f4f2),
          cloudShade: hex(0x7c889a),
          cloudCover: 0.86,
          stars: 0,
          aurora: 0,
          auroraColour: new Color(),
        },
        grade: {
          tint: new Color(1.02, 1.0, 0.97),
          saturation: 1.1,
          vignette: 0.36,
          outlineTint: new Color(0.45, 0.42, 0.38),
          cloudLight: hex(0xffffff),
          cloudShade: hex(0xbfcde0),
          flashColor: new Color(1, 0.92, 0.75),
        },
      };
    }
    const moon = new Vector3(-0.35, 0.7, 0.6);
    return {
      sunColour: hex(0xa9bdf2),
      sunIntensity: 0.9,
      sunDirection: moon,
      skyLight: hex(0x34507e),
      groundLight: hex(0x141d18),
      ambientIntensity: 1.0,
      fog: hex(0x17233d),
      fogDensity: 0.009,
      exposure: 1.2,
      fill: 0.35,
      sky: {
        zenith: hex(0x070f26),
        horizon: hex(0x243a60),
        lightDirection: moon,
        disc: hex(0xf6f1dc),
        discSize: 0.0028,
        glow: hex(0x7d97cc),
        cloudLight: hex(0x5d70a0),
        cloudShade: hex(0x161f38),
        cloudCover: 0.55,
        stars: 1,
        aurora: 0,
        auroraColour: new Color(),
      },
      grade: {
        tint: new Color(0.96, 0.98, 1.06),
        saturation: 1.02,
        vignette: 0.45,
        outlineTint: new Color(0.3, 0.33, 0.45),
        cloudLight: hex(0x5a6c98),
        cloudShade: hex(0x1d2845),
        flashColor: new Color(0.8, 0.9, 1.0),
      },
    };
  }

  protected paint(appearance: Appearance): void {
    const night = appearance === 'dark';
    wind.uCloudShadow.value = night ? 0 : 0.2;
    this.sunbreakLight.color.set(night ? 0xbcd0ff : 0xffe2a8);
    this.sunbreakFull = night ? 260 : 760;
    this.sunbreakLight.intensity = this.sunbreakFull * this.sunbreakShare;
    this.shafts.repaint(night ? hex(0x9fb6e8) : hex(0xffe4b0), night ? 0.16 : 0.42);
    this.fireflies.strength = night ? 0.8 : 0;
    for (const fire of this.braziers) {
      fire.light.intensity = night ? 16 : 0;
      fire.fire.visible = night;
    }
  }

  protected animate(now: number): void {
    for (const [index, fire] of this.braziers.entries()) {
      if (fire.light.intensity > 0)
        fire.light.intensity =
          15 + Math.sin(now * 9 + index * 2) * 1.5 + Math.sin(now * 5.1 + index) * 1.2;
      fire.fire.scale.y = 1 + Math.sin(now * 11 + index) * 0.08;
    }
  }
}
