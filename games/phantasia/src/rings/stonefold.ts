import { Color, Vector3 } from 'three';
import { createRng } from '@usr-games/kit';
import type { GroundPoint, PointOfInterest, WalkableArea } from '../input/ground-cursor';
import { GroundMist } from '../world/atmosphere';
import { buildWall, type Boundary } from '../world/boundaries';
import { ShapeBuilder } from '../world/builder';
import { Field, type FieldPlan } from '../world/grass';
import { FieldNoise } from '../world/noise';
import { addBoulder, stonePainter, stoneMesh, type StonePaint } from '../world/props';
import { Flock } from '../world/sheep';
import { horizonHills } from '../world/sky';
import { Terrain, type LandShape } from '../world/terrain';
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
import { rise, SampledCurve, treeMeshes } from './shared';
import { CatmullRomCurve3 } from 'three';

/**
 * The Stonefold: high grey-green moorland under a wide windy sky. Tussock grass and heather,
 * tors of weathered slabs on the knolls, a cairn to mark the way, dry-stone walls climbing the
 * fells, a few hawthorns bent by the wind, and sheep that look up as you pass.
 */
export interface StonefoldLayout {
  seed: string;
  footpath: Vector3[];
  tors: [number, number, number][];
  cairn: { x: number; z: number } | null;
  boulders: [number, number, number][];
  thorns: [number, number][];
  sheep: [number, number][];
  walls: Boundary[];
  clearings: { x: number; z: number; r: number }[];
}

const MOOR = hex(0x7d8a58);
const MOOR_PALE = hex(0xa3a46a);
const HEATHER = hex(0x6e4e5e);
const BRACKEN = hex(0x9a6a36);
const SCREE = hex(0x9a978c);
const PEAT = hex(0x4e4234);
const PATH = hex(0x8c7c62);

const STONE: StonePaint = {
  stone: hex(0x9c9a92),
  stoneDark: hex(0x5c5c58),
  lichen: hex(0xcfd0a8),
  moss: hex(0x6a7a3a),
};

const THORN: TreePaint = {
  barkRidge: hex(0x6e665c),
  barkGroove: hex(0x2e2a26),
  moss: hex(0x6a7a3a),
  leaves: [hex(0x4e6a34), hex(0x5e7a3a), hex(0x445e2e)],
  leafShade: hex(0x1e2e18),
};

class StonefoldLand {
  readonly noise: FieldNoise;
  readonly footpath: SampledCurve;

  constructor(readonly layout: StonefoldLayout) {
    this.noise = new FieldNoise(layout.seed);
    this.footpath = new SampledCurve(new CatmullRomCurve3(layout.footpath), 100);
  }

  height = (x: number, z: number): number => {
    const n = this.noise;
    const rolling = (n.fbm(x * 0.022 + 3, z * 0.022, 4) - 0.5) * 6;
    // Knolls: rounded rises where the rock lies near the surface.
    const knolls = Math.pow(Math.max(0, n.fbm(x * 0.05 + 9, z * 0.05 - 4, 3) - 0.5), 2) * 18;
    // The path keeps to the lower ground.
    const valley = -1.2 * (1 - rise(this.footpath.distance(x, z), 2, 12));
    // Beyond the moor the fells rise steeply, as high ground does when the eye reaches it.
    const reach = Math.hypot(x, z + 8);
    const fells = Math.pow(rise(reach, 40, 140), 1.4) * (16 + 22 * n.fbm(x * 0.01 + 2, z * 0.01, 3));
    return rolling + knolls + valley + fells;
  };

  /** How steep the ground is, for scree on the slopes. */
  slope(x: number, z: number): number {
    const d = 1.5;
    return Math.hypot(this.height(x + d, z) - this.height(x - d, z), this.height(x, z + d) - this.height(x, z - d)) / (2 * d);
  }
}

function landShape(land: StonefoldLand): LandShape {
  const n = land.noise;
  return {
    height: land.height,
    paint(x, z, _height, out) {
      out.copy(MOOR).lerp(MOOR_PALE, n.fbm(x * 0.05, z * 0.05, 3) * 0.8);
      out.lerp(HEATHER, rise(n.fbm(x * 0.07 + 30, z * 0.07, 3), 0.56, 0.68) * 0.85);
      out.lerp(BRACKEN, rise(n.fbm(x * 0.06 - 12, z * 0.06 + 4, 3), 0.6, 0.7) * 0.7);
      out.lerp(PEAT, rise(n.at(x * 0.15, z * 0.15), 0.78, 0.9) * 0.5);
      out.lerp(SCREE, rise(land.slope(x, z), 0.45, 0.85));
      const path = land.footpath.distance(x, z) + (n.at(x * 0.5, z * 0.5) - 0.5) * 0.5;
      out.lerp(PATH, (1 - rise(path, 0.3, 0.85)) * 0.85);
    },
  };
}

/** A tor: a stack of rounded slabs weathered along their bedding, lichen on the tops. */
function addTor(stones: ShapeBuilder, at: Vector3, scale: number, seed: string): void {
  const rng = createRng(seed);
  const paint = stonePainter(STONE, 0.4);
  let y = at.y - 0.3;
  const layers = rng.int(3, 5);
  for (let layer = 0; layer < layers; layer++) {
    const height = rng.float(0.45, 0.75) * scale;
    const width = (1.6 - layer * 0.25) * scale * rng.float(0.85, 1.15);
    const slabs = layer === layers - 1 ? 1 : rng.int(1, 3);
    for (let k = 0; k < slabs; k++) {
      const offset = (k - (slabs - 1) / 2) * width * 0.9;
      const turn = rng.float(-0.4, 0.4);
      stones.stone(
        new Vector3(at.x + offset * Math.cos(turn) + rng.float(-0.2, 0.2), y + height * 0.5, at.z + offset * Math.sin(turn) + rng.float(-0.2, 0.2)),
        new Vector3(width * 0.55, height * 0.5, width * rng.float(0.4, 0.55)),
        `${seed}-${layer}-${k}`,
        paint,
        (outward, point) => {
          // Squared off along the bedding planes, rounded by weather at the corners.
          const largest = Math.max(Math.abs(outward.x), Math.abs(outward.y) * 1.4, Math.abs(outward.z));
          point.multiplyScalar(1 + (1 / largest - 1) * 0.5);
        },
        1,
      );
    }
    y += height * 0.92;
  }
}

/** A cairn: a careful cone of fist-sized stones, the kind walkers add to as they pass. */
function addCairn(stones: ShapeBuilder, at: Vector3, seed: string): void {
  const rng = createRng(seed);
  const paint = stonePainter(STONE, 0.2);
  const rows = 7;
  for (let row = 0; row < rows; row++) {
    const radius = 0.62 * (1 - row / rows) + 0.08;
    const count = Math.max(1, Math.round(radius * 11));
    for (let k = 0; k < count; k++) {
      const angle = (k / count) * Math.PI * 2 + row * 0.5;
      stones.stone(
        new Vector3(at.x + Math.cos(angle) * radius * 0.85, at.y + row * 0.21 + 0.1, at.z + Math.sin(angle) * radius * 0.85),
        new Vector3(rng.float(0.13, 0.2), rng.float(0.08, 0.11), rng.float(0.12, 0.18)),
        `${seed}-${row}-${k}`,
        paint,
        undefined,
        0,
      );
    }
  }
}

/**
 * The highland turf painted per pixel: tussocks in light and shade, patches of heather in flower,
 * flecks of yellow lichen. Only where the ground is green turf.
 */
const HIGHLAND_TURF = /* glsl */ `
  // Only on green turf: rock, the track and the cairns keep their own paint.
  float green = clamp((colour.g - max(colour.r, colour.b)) * 8.0, 0.0, 1.0);
  float heather = smoothstep(0.6, 0.78, phFbm(p * 0.35 + 3.0)) * smoothstep(0.4, 0.7, phNoise(p * 2.6));
  float lichen = smoothstep(0.72, 0.85, phNoise(p * 3.4 + 11.0));
  float tussock = phFbm(p * 1.3) * 0.16 - 0.08;
  vec3 turf = colour * (1.0 + tussock);
  turf = mix(turf, vec3(0.34, 0.2, 0.32) * (0.7 + colour.g), heather * 0.7);
  turf = mix(turf, vec3(0.55, 0.5, 0.3), lichen * 0.25);
  return mix(colour, turf, green);
`;

export class Stonefold extends Ring {
  readonly id = 'stonefold' as const;
  readonly title = 'The Stonefold';
  override readonly windStrength = 1.55;
  readonly area: WalkableArea = { minX: -26, maxX: 26, minZ: -36, maxZ: 14 };
  readonly points: PointOfInterest[];
  readonly opening: Opening = {
    at: { x: 0, z: 4 },
    facing: 0.3,
    framing: { yaw: 0.3, pitch: 0.28, distance: 10, lookHeight: 2.0 },
  };
  readonly terrain: Terrain;
  readonly land: StonefoldLand;
  private readonly fields: Field[] = [];
  private readonly flock: Flock;
  private readonly mist: GroundMist;

  constructor(
    context: RingContext,
    readonly layout: StonefoldLayout,
  ) {
    super(context);
    const rng = createRng(`${layout.seed}-props`);
    this.land = new StonefoldLand(layout);
    const height = this.land.height;
    this.terrain = new Terrain(landShape(this.land), 300, 210);
    this.terrain.paintSurface(HIGHLAND_TURF);
    this.scene.add(this.terrain.mesh);
    this.installSky();
    this.scene.add(horizonHills(`${layout.seed}-fells`, 200, 70, hex(0x7a8a9a), 2));
    this.points = this.pointsOfInterest();

    const share = context.quality.grassDensity;
    this.fields.push(new Field(this.tussocks(), 'grass', share));
    this.fields.push(new Field(this.heather(), 'flowers', share));
    for (const field of this.fields) this.scene.add(field.mesh);

    const stones = new ShapeBuilder();
    for (const [x, z, scale] of layout.tors) addTor(stones, new Vector3(x, height(x, z), z), scale, `${layout.seed}-tor-${x}`);
    if (layout.cairn) addCairn(stones, new Vector3(layout.cairn.x, height(layout.cairn.x, layout.cairn.z), layout.cairn.z), `${layout.seed}-cairn`);
    for (const [x, z, size] of layout.boulders) addBoulder(stones, new Vector3(x, height(x, z), z), size, rng, STONE, 0.5);
    for (const wall of layout.walls) buildWall(stones, wall, height, rng, STONE);
    this.scene.add(stoneMesh(stones));

    const bark = new ShapeBuilder();
    const leaves = new ShapeBuilder();
    for (const [x, z] of layout.thorns) growOak(bark, leaves, new Vector3(x, height(x, z), z), rng, THORN, rng.float(0.5, 0.7));
    for (const mesh of treeMeshes(bark, leaves)) {
      // Hawthorns up here grow leaning away from the wind.
      mesh.rotation.z = -0.12;
      this.scene.add(mesh);
    }

    this.flock = new Flock(layout.sheep, height, rng);
    this.scene.add(this.flock.group);

    // Mist lies in the hollows at night and on raw mornings.
    const hollows: Vector3[] = [];
    for (let k = 0; k < 26; k++) {
      const x = rng.float(-40, 40);
      const z = rng.float(-50, 10);
      hollows.push(new Vector3(x, height(x, z) + 0.6, z));
    }
    this.mist = new GroundMist(hollows, [8, 16], hex(0xd8dee6), 0.32, rng);
    this.scene.add(this.mist.group);
    this.setAppearance(context.appearance);
  }

  danger(point: GroundPoint): Danger {
    return point.z < -30 ? 'uneasy' : 'calm';
  }

  private pointsOfInterest(): PointOfInterest[] {
    const points: PointOfInterest[] = [];
    if (this.layout.cairn) points.push({ id: 'cairn', name: 'The cairn', at: { x: this.layout.cairn.x + 1.4, z: this.layout.cairn.z + 1.2 } });
    const tor = this.layout.tors[0];
    if (tor) points.push({ id: 'tor', name: 'The tor', at: { x: tor[0] + 3, z: tor[1] + 3 } });
    return points;
  }

  /** Moor grass in tussocks: wiry, grey-green and straw, bent by the wind. */
  private tussocks(): FieldPlan {
    const land = this.land;
    const n = land.noise;
    const clearings = this.layout.clearings;
    const grey = hex(0x7e8c5a);
    const straw = hex(0xb8ac74);
    const deep = hex(0x56683e);
    return {
      seed: `${this.layout.seed}-tussock`,
      count: 110000,
      extent: 34,
      size: [0.22, 0.46],
      rootShade: 0.6,
      height: land.height,
      density(x, z) {
        for (const c of clearings) if (Math.hypot(x - c.x, z - c.z) < c.r * 0.6) return 0;
        if (land.slope(x, z) > 0.7) return 0.1;
        // Tussocks: the grass grows in clumps with bare peat between.
        const clump = rise(n.fbm(x * 0.35, z * 0.35, 2), 0.42, 0.62);
        return Math.min(1, rise(land.footpath.distance(x, z), 0.4, 1.3) * (0.25 + clump * 0.8));
      },
      colour(x, z, tint, out) {
        out.copy(deep).lerp(grey, tint * 0.7 + n.at(x * 0.1, z * 0.1) * 0.3);
        if ((tint * 61.3) % 1 > 0.7) out.lerp(straw, 0.6);
      },
    };
  }

  /** Heather in its patches: low and dense, a haze of mauve flowers. */
  private heather(): FieldPlan {
    const land = this.land;
    const n = land.noise;
    const mauve = [hex(0xa86a9a), hex(0x8e5a86), hex(0xc08ab0)];
    return {
      seed: `${this.layout.seed}-heather`,
      count: 22000,
      extent: 34,
      size: [0.18, 0.3],
      height: land.height,
      density(x, z) {
        if (land.footpath.distance(x, z) < 1) return 0;
        return rise(n.fbm(x * 0.07 + 30, z * 0.07, 3), 0.55, 0.66);
      },
      colour(_x, _z, tint, out) {
        out.copy(mauve[Math.floor(tint * 2.999)]!);
      },
    };
  }

  protected designLight(appearance: Appearance): LightPlan {
    if (appearance === 'light') {
      // A wide windy sky, high cloud moving fast, the sun low and cool through gaps.
      const sun = new Vector3(-0.6, 0.48, 0.42);
      return {
        sunColour: hex(0xfff0dc),
        sunIntensity: 2.4,
        sunDirection: sun,
        skyLight: hex(0xc8d4e2),
        groundLight: hex(0x6a7050),
        ambientIntensity: 1.15,
        fog: hex(0xbac4ce),
        fogDensity: 0.0042,
        exposure: 1.0,
        sky: {
          zenith: hex(0x6a8ab4),
          horizon: hex(0xd4dce4),
          lightDirection: sun,
          disc: hex(0xfff6e4),
          discSize: 0.0014,
          glow: hex(0xf6ead0),
          cloudLight: hex(0xf4f6f8),
          cloudShade: hex(0x8e9aaa),
          cloudCover: 0.72,
          stars: 0,
          aurora: 0,
          auroraColour: new Color(),
        },
        grade: {
          tint: new Color(0.98, 1.0, 1.02),
          saturation: 0.98,
          vignette: 0.3,
          outlineTint: new Color(0.4, 0.42, 0.44),
          cloudLight: hex(0xffffff),
          cloudShade: hex(0xa8b4c4),
          flashColor: new Color(0.95, 0.95, 1.0),
        },
      };
    }
    const moon = new Vector3(-0.45, 0.6, 0.6);
    return {
      sunColour: hex(0xb8c8ec),
      sunIntensity: 1.6,
      sunDirection: moon,
      skyLight: hex(0x3a4a70),
      groundLight: hex(0x1a2018),
      ambientIntensity: 1.2,
      fog: hex(0x202c40),
      fogDensity: 0.0095,
      exposure: 1.2,
      sky: {
        zenith: hex(0x0a1226),
        horizon: hex(0x2e3c58),
        lightDirection: moon,
        disc: hex(0xf2eee0),
        discSize: 0.0026,
        glow: hex(0x7a8cb4),
        cloudLight: hex(0x5a6a90),
        cloudShade: hex(0x1a2238),
        cloudCover: 0.45,
        stars: 0.8,
        aurora: 0,
        auroraColour: new Color(),
      },
      grade: {
        tint: new Color(0.94, 0.98, 1.08),
        saturation: 0.9,
        vignette: 0.42,
        outlineTint: new Color(0.3, 0.33, 0.42),
        cloudLight: hex(0x56688e),
        cloudShade: hex(0x1a2440),
        flashColor: new Color(0.8, 0.88, 1.0),
      },
    };
  }

  protected paint(appearance: Appearance): void {
    const night = appearance === 'dark';
    wind.uCloudShadow.value = night ? 0 : 0.4;
    this.flock.setNight(night);
    this.mist.repaint(night ? hex(0x8a9ab8) : hex(0xdce2ea), night ? 0.42 : 0.18);
  }

  protected animate(now: number): void {
    this.flock.update(now);
  }
}
