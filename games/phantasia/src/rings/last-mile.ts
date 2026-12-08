import { Color, PointLight, Vector3 } from 'three';
import { createRng } from '@usr-games/kit';
import type { GroundPoint, PointOfInterest, WalkableArea } from '../input/ground-cursor';
import { GroundMist, MistWall } from '../world/atmosphere';
import { ShapeBuilder } from '../world/builder';
import { Field, type FieldPlan } from '../world/grass';
import { FieldNoise } from '../world/noise';
import { addBoulder, addStandingStone, stoneMesh, type StonePaint } from '../world/props';
import { horizonHills } from '../world/sky';
import { Terrain, type LandShape } from '../world/terrain';
import { growBareTree, type TreePaint } from '../world/trees';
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

const noise = new FieldNoise('last-mile');

/** The boundary: standing stones along a shallow arc, and the mist a little way beyond. */
export const STONE_LINE_Z = -12;
const MIST_WALL_Z = -24;

function stoneLineZ(x: number): number {
  return STONE_LINE_Z - Math.pow(x / 18, 2) * 3;
}

function lastMileHeight(x: number, z: number): number {
  const rolling = (noise.fbm(x * 0.03 + 5, z * 0.03, 4) - 0.5) * 2.2;
  // The land rises gently to the stones and drops away into the mist past them.
  const rampUp = 1.2 * rise(-z, -6, 10);
  const beyond = -2.5 * rise(-z, 16, 30);
  return rolling + rampUp + beyond;
}

const ASH = hex(0x8a8a84);
const SLATE = hex(0x5c6068);
const BONE = hex(0xb9b3a4);
const DARK_EARTH = hex(0x3e3c3c);

const land: LandShape = {
  height: lastMileHeight,
  paint(x, z, _height, out) {
    out.copy(ASH).lerp(SLATE, noise.fbm(x * 0.07, z * 0.07, 3));
    out.lerp(BONE, rise(noise.at(x * 0.2 + 3, z * 0.2), 0.7, 0.9) * 0.5);
    out.lerp(DARK_EARTH, (1 - rise(Math.abs(z - stoneLineZ(x)), 0.5, 2.5)) * 0.45);
  },
};

const BARK: TreePaint = {
  barkRidge: hex(0x6e6a66),
  barkGroove: hex(0x2a2828),
  moss: hex(0x56604e),
  leaves: [hex(0x555555)],
  leafShade: hex(0x333333),
};

const STONE: StonePaint = {
  stone: hex(0x9a9a96),
  stoneDark: hex(0x55585e),
  lichen: hex(0xc8cbb8),
  moss: hex(0x6b7363),
};

/**
 * The edge of the point of no return: cold twilight, ash-grey grass bent by a hard wind, bare
 * twisted trees, a line of standing stones, and beyond it a slow wall of pale glowing mist.
 */
export class LastMile extends Ring {
  readonly id = 'last-mile' as const;
  readonly title = 'The Last Mile';
  readonly area: WalkableArea = { minX: -16, maxX: 16, minZ: -12, maxZ: 16 };
  readonly points: PointOfInterest[] = [
    { id: 'cairn', name: 'The cairn', at: { x: 6.5, z: 3.5 } },
    { id: 'stones', name: 'The standing stones', at: { x: 0, z: -9.6 } },
  ];
  readonly opening: Opening = {
    at: { x: -0.6, z: 9 },
    facing: Math.PI + 0.1,
    framing: { yaw: -0.18, pitch: 0.17, distance: 8.4, lookHeight: 2.2 },
  };
  readonly terrain: Terrain;
  readonly wall: MistWall;
  private readonly mist: GroundMist;
  private readonly beyondLight = new PointLight(0x9be8ff, 0, 40, 1.2);
  private readonly fields: Field[] = [];
  private beyondGlow = 6;
  override readonly windStrength = 1.8;

  constructor(context: RingContext) {
    super(context);
    const rng = createRng('last-mile-props');
    this.terrain = new Terrain(land);
    this.scene.add(this.terrain.mesh);
    this.installSky();
    this.scene.add(horizonHills('last-mile-hills', 170, 30, hex(0x6c7482), 1));

    this.fields.push(new Field(this.grassPlan(), 'grass', context.quality.grassDensity));
    for (const field of this.fields) this.scene.add(field.mesh);

    const bark = new ShapeBuilder();
    for (const [x, z] of [
      [-9, 4],
      [11, -2],
      [-15, -6],
      [16, 9],
      [-5, 14],
      [21, -8],
      [-22, 2],
    ] as const) {
      growBareTree(bark, new Vector3(x, lastMileHeight(x, z), z), rng, BARK);
    }
    for (const mesh of treeMeshes(bark, new ShapeBuilder())) this.scene.add(mesh);

    const stones = new ShapeBuilder();
    for (let k = -5; k <= 5; k++) {
      const x = k * 3.4 + rng.float(-0.4, 0.4);
      const z = stoneLineZ(x) + rng.float(-0.3, 0.3);
      // A gap in the middle of the line: the way through.
      if (k === 0) continue;
      const height = rng.float(2.6, 3.8) * (Math.abs(k) === 1 ? 1.15 : 1);
      addStandingStone(stones, new Vector3(x, lastMileHeight(x, z), z), height, rng, STONE);
    }
    // A cairn of piled stones, left by those who turned back.
    const cairn = new Vector3(7.2, 0, 2.6);
    for (let layer = 0; layer < 5; layer++) {
      const ring = 5 - layer;
      for (let k = 0; k < ring; k++) {
        const angle = (k / ring) * Math.PI * 2 + layer;
        const reach = (ring - 1) * 0.16;
        const x = cairn.x + Math.cos(angle) * reach;
        const z = cairn.z + Math.sin(angle) * reach;
        addBoulder(
          stones,
          new Vector3(x, lastMileHeight(cairn.x, cairn.z) + layer * 0.22, z),
          0.22,
          rng,
          STONE,
          0.2,
        );
      }
    }
    for (const [x, z, size] of [
      [-6, 6, 0.6],
      [4, -4, 0.45],
      [-11, -3, 0.8],
      [12, 4, 0.5],
    ] as const) {
      addBoulder(stones, new Vector3(x, lastMileHeight(x, z), z), size, rng, STONE, 0.15);
    }
    // Low back-light speckles faceted stone with shadow acne; these stones only cast shadows.
    const stoneSet = stoneMesh(stones);
    stoneSet.receiveShadow = false;
    this.scene.add(stoneSet);

    // A low bank, not a curtain to the sky: the dusk above it must stay dark for the mist to glow.
    this.wall = new MistWall(
      new Vector3(0, lastMileHeight(0, MIST_WALL_Z), MIST_WALL_Z),
      150,
      13,
      hex(0xd7dde2),
      hex(0xbff2ff),
    );
    this.wall.mesh.renderOrder = 1;
    this.scene.add(this.wall.mesh);
    const mistSpots: Vector3[] = [];
    for (let k = 0; k < 30; k++) {
      const x = rng.float(-30, 30);
      const z = rng.float(-22, -8);
      mistSpots.push(new Vector3(x, lastMileHeight(x, z), z));
    }
    this.mist = new GroundMist(mistSpots, [8, 14], hex(0xdfe6ea), 0.45, rng);
    this.scene.add(this.mist.group);

    this.beyondLight.position.set(0, lastMileHeight(0, -18) + 3, -18);
    this.beyondLight.layers.enableAll();
    this.scene.add(this.beyondLight);
    this.setAppearance(context.appearance);
  }

  private grassPlan(): FieldPlan {
    const ash = hex(0xa8a69c);
    const silver = hex(0xcfd3d4);
    const dead = hex(0x8c8270);
    return {
      seed: 'last-mile-grass',
      count: 80000,
      extent: 30,
      size: [0.35, 0.75],
      height: lastMileHeight,
      density(x, z) {
        if (z < stoneLineZ(x) - 1.5) return 0.25;
        return 0.35 + 0.6 * rise(noise.fbm(x * 0.08, z * 0.08 + 9, 3), 0.35, 0.6);
      },
      colour(x, z, tint, out) {
        out
          .copy(ash)
          .lerp(silver, tint * 0.8)
          .lerp(dead, noise.at(x * 0.15, z * 0.15) * 0.5);
      },
    };
  }

  /** True once the hero stands by the stones, where the choice is offered. */
  atTheStones(point: GroundPoint): boolean {
    return point.z < stoneLineZ(point.x) + 3 && Math.abs(point.x) < 4;
  }

  danger(point: GroundPoint): Danger {
    return point.z < 0 ? 'dangerous' : 'uneasy';
  }

  protected designLight(appearance: Appearance): LightPlan {
    if (appearance === 'light') {
      const lowSun = new Vector3(0.25, 0.14, -1);
      return {
        sunColour: hex(0xc4d2e2),
        sunIntensity: 1.0,
        sunDirection: lowSun,
        skyLight: hex(0x8090a8),
        groundLight: hex(0x2e2d32),
        ambientIntensity: 1.0,
        fog: hex(0x5d6878),
        fogDensity: 0.016,
        exposure: 1.0,
        sky: {
          zenith: hex(0x26314a),
          horizon: hex(0x66738a),
          lightDirection: lowSun,
          disc: hex(0xe8f0f6),
          discSize: 0.0016,
          glow: hex(0xc8e6f2),
          cloudLight: hex(0x8a96a8),
          cloudShade: hex(0x3c4658),
          cloudCover: 0.7,
          stars: 0,
          aurora: 0,
          auroraColour: new Color(),
        },
        grade: {
          tint: new Color(0.94, 0.98, 1.04),
          saturation: 0.62,
          vignette: 0.45,
          outlineTint: new Color(0.36, 0.38, 0.44),
          cloudLight: hex(0xdfe5ec),
          cloudShade: hex(0x8f9aa8),
          flashColor: new Color(0.85, 0.95, 1),
        },
      };
    }
    const high = new Vector3(-0.2, 0.9, -0.3);
    return {
      sunColour: hex(0x6e8fae),
      sunIntensity: 0.6,
      sunDirection: high,
      skyLight: hex(0x223448),
      groundLight: hex(0x0c0e12),
      ambientIntensity: 0.85,
      fog: hex(0x101a26),
      fogDensity: 0.024,
      exposure: 1.25,
      sky: {
        zenith: hex(0x040912),
        horizon: hex(0x14233a),
        lightDirection: high,
        disc: hex(0x000000),
        discSize: 0,
        glow: hex(0x0a1220),
        cloudLight: hex(0x223044),
        cloudShade: hex(0x0a0f18),
        cloudCover: 0.3,
        stars: 0.7,
        aurora: 0.5,
        auroraColour: hex(0x48e0b8),
      },
      grade: {
        tint: new Color(0.9, 1.0, 1.06),
        saturation: 0.75,
        vignette: 0.52,
        outlineTint: new Color(0.25, 0.32, 0.38),
        cloudLight: hex(0x3a4c62),
        cloudShade: hex(0x111a26),
        flashColor: new Color(0.7, 0.95, 1),
      },
    };
  }

  protected paint(appearance: Appearance): void {
    const day = appearance === 'light';
    wind.uCloudShadow.value = 0;
    // Brighter than the sky behind it: the mist gives off its own pale light.
    this.wall.repaint(
      day ? hex(0xe4eaee).multiplyScalar(1.15) : hex(0x31475a),
      day ? hex(0xd2f8ff).multiplyScalar(1.4) : hex(0x7ff4e4).multiplyScalar(2.0),
    );
    this.mist.repaint(day ? hex(0xdfe6ea) : hex(0x2b3d50), day ? 0.45 : 0.5);
    this.beyondGlow = day ? 6 : 10;
  }

  protected animate(now: number): void {
    // The light past the stones breathes slowly, as if something were behind the mist.
    this.beyondLight.intensity = this.beyondGlow * (0.85 + Math.sin(now * 0.7) * 0.15);
  }
}
