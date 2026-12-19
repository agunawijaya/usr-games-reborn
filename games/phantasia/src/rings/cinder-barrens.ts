import { BoxGeometry, CatmullRomCurve3, Euler, Color, CylinderGeometry, Group, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, Vector3 } from 'three';
import { createRng } from '@usr-games/kit';
import type { GroundPoint, PointOfInterest, WalkableArea } from '../input/ground-cursor';
import { MeshBuilder } from '../actors/rig/mesh-builder';
import { ShapeBuilder } from '../world/builder';
import { FieldNoise } from '../world/noise';
import { GlowMotes } from '../world/particles';
import { addBoulder, stoneMesh, type StonePaint } from '../world/props';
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
import { rise, SampledCurve, treeMeshes } from './shared';

/**
 * The Cinder Barrens: old lava, black and cracked, the cracks still glowing. Basalt stands in
 * tall six-sided columns; vents breathe heat and sparks; a few trees stand burnt to silver; ash
 * drifts down out of a smoky sky. At night the whole plain smoulders red.
 */
export interface CinderLayout {
  seed: string;
  footpath: Vector3[];
  columns: { x: number; z: number; count: number; height: number }[];
  vents: [number, number][];
  snags: [number, number][];
  boulders: [number, number, number][];
  clearings: { x: number; z: number; r: number }[];
  /** A lava channel beside the path, x = x0 + amplitude × sin(wave × z + phase), or none. */
  channel: { x0: number; amplitude: number; wave: number; phase: number } | null;
  /** A ruined watchtower in the far half of the scene, or none. */
  ruin: { x: number; z: number } | null;
}

const BASALT = hex(0x4a4648);
const ASH = hex(0x8e8882);
const RUST = hex(0x5a3a2a);
const EMBER = hex(0xff7a2a);

const SLAG: StonePaint = {
  stone: hex(0x2a2628),
  stoneDark: hex(0x0e0c0e),
  lichen: hex(0x5a3a2a),
  moss: hex(0x3a2a26),
};

// Ash-grey on top and warm below, never pure black: a cinder boulder still catches the light.
const STONE: StonePaint = {
  stone: hex(0x5e5856),
  stoneDark: hex(0x2c2624),
  lichen: hex(0x7a6a5a),
  moss: hex(0x5a5048),
};

const SNAG: TreePaint = {
  barkRidge: hex(0xa8a49c),
  barkGroove: hex(0x2a2624),
  moss: hex(0x4a4440),
  leaves: [hex(0x555555)],
  leafShade: hex(0x333333),
};

class CinderLand {
  readonly noise: FieldNoise;
  readonly footpath: SampledCurve;
  constructor(readonly layout: CinderLayout) {
    this.noise = new FieldNoise(layout.seed);
    this.footpath = new SampledCurve(new CatmullRomCurve3(layout.footpath), 100);
  }

  /** Lava cools in lobes and ropes: broad low swells with sharp little steps between. */
  height = (x: number, z: number): number => {
    const n = this.noise;
    const lobes = (n.fbm(x * 0.025, z * 0.025, 4) - 0.5) * 3.2;
    const cones = Math.pow(rise(Math.hypot(x, z + 8), 60, 180), 1.3) * (12 + 30 * n.fbm(x * 0.008 + 5, z * 0.008, 3));
    // The lava channel: a sunk bed between raised, crusted banks.
    const fromChannel = this.channelDistance(x, z);
    const bed = -0.55 * (1 - rise(fromChannel, 1.0, 2.2)) + 0.35 * Math.exp(-Math.pow((fromChannel - 2.4) / 0.9, 2));
    return lobes + cones + bed;
  };

  /** How far a point is from the lava channel's centre line, across it. */
  channelDistance(x: number, z: number): number {
    const c = this.layout.channel;
    return c ? Math.abs(x - (c.x0 + c.amplitude * Math.sin(c.wave * z + c.phase))) : Infinity;
  }

  /**
   * How hot the ground is here: high by a vent, falling away over a dozen metres. The cracks
   * themselves are painted per pixel (`CRACKS`); this is the warmth they burn brighter in.
   */
  glow(x: number, z: number): number {
    return this.layout.vents.reduce((best, [vx, vz]) => Math.max(best, 1 - rise(Math.hypot(x - vx, z - vz), 1.5, 12)), 0);
  }
}

function landShape(land: CinderLand): LandShape {
  const n = land.noise;
  return {
    height: land.height,
    paint(x, z, _h, out) {
      out.copy(BASALT).lerp(ASH, rise(n.fbm(x * 0.05 + 9, z * 0.05, 3), 0.5, 0.75) * 0.8);
      out.lerp(RUST, rise(n.at(x * 0.12, z * 0.12), 0.7, 0.85) * 0.5);
      out.lerp(RUST, land.glow(x, z) * 0.6);
      const path = land.footpath.distance(x, z);
      out.lerp(ASH, (1 - rise(path, 0.4, 1.1)) * 0.6);
    },
  };
}

/**
 * The cracks in the cooled lava, painted per pixel: a branching web of fine fissures from
 * warped noise contours, some wide and some hair-thin, glowing where the crust is still fresh and
 * brightest where the ground is warm (by a vent, painted rust). They give off their own light,
 * so the plain smoulders by night.
 */
const CRACKS = /* glsl */ `
  vec2 warp = vec2(phFbm(p * 0.06 + 2.0), phFbm(p * 0.06 + 9.0)) * 6.0;
  float wide = 1.0 - smoothstep(0.0, 0.014, abs(phFbm(p * 0.16 + warp * 0.3) - 0.5));
  float fine = 1.0 - smoothstep(0.0, 0.01, abs(phFbm(p * 0.5 + warp) - 0.5));
  float web = max(wide, fine * 0.55);
  float fresh = smoothstep(0.52, 0.72, phFbm(p * 0.045 + 5.0));
  float warm = clamp((colour.r - colour.b) * 3.0, 0.0, 1.0);
  float heat = web * clamp(0.1 + fresh * 0.45 + warm * 0.9, 0.0, 1.1);
  vec3 ember = mix(uEmber, uFresh, clamp(fresh * 0.4 + warm * 0.6, 0.0, 1.0));
  surfaceEmit = ember * heat * uBurn;
  // The crust either side of a crack is darker, as if scorched.
  vec3 crust = colour * (1.0 - web * 0.35);
  vec3 ground = mix(crust, ember, min(1.0, heat));
  // The lava channel: molten rock creeping downhill under drifting plates of dark crust, the
  // banks crusted black and glowing where they meet it.
  float across = abs(p.x - (uChannelX0 + uChannelAmp * sin(uChannelWave * p.y + uChannelPhase)));
  float molten = (1.0 - smoothstep(0.85, 1.25, across)) * uChannelOn;
  float bank = (1.0 - smoothstep(1.2, 2.6, across)) * uChannelOn * (1.0 - molten);
  float plates = smoothstep(0.55, 0.7, phFbm(vec2(p.x * 0.9, p.y * 0.35 - uTime * 0.12)));
  vec3 lava = mix(uFresh * 1.15, uEmber * 0.35, plates * 0.85);
  ground = mix(ground, colour * 0.35, bank * 0.8);
  surfaceEmit += (lava * (1.0 - plates * 0.8) * molten + uEmber * bank * 0.12) * mix(0.7, 1.4, uBurn / 1.5);
  return mix(ground, lava, molten);
`;

/**
 * A watchtower long fallen: a ring of dark dressed blocks standing to a broken height, higher on
 * one side, with blocks tumbled round its foot.
 */
function ruinedTower(at: Vector3, seed: string): Mesh {
  const rng = createRng(seed);
  const builder = new MeshBuilder();
  const radius = 2.1;
  const courses = 11;
  const around = 14;
  const tallest = rng.float(0, Math.PI * 2);
  for (let course = 0; course < courses; course++) {
    for (let k = 0; k < around; k++) {
      const angle = (k + (course % 2) * 0.5) / around * Math.PI * 2;
      // Broken: the wall stands high on one side and falls away round the ring.
      const standing = 3 + 8 * (0.5 + 0.5 * Math.cos(angle - tallest)) + rng.float(-1.5, 1.5);
      if (course > standing) continue;
      const block = new BoxGeometry(0.95, 0.5, 0.55);
      builder.add(
        block,
        (info, out) => out.set(rng.chance(0.15) ? 0x6a5a50 : 0x4e4644).multiplyScalar(0.75 + Math.max(0, info.normal.y) * 0.3),
        new Matrix4()
          .makeRotationY(-angle + Math.PI / 2)
          .setPosition(at.x + Math.cos(angle) * radius, at.y + 0.25 + course * 0.52, at.z + Math.sin(angle) * radius),
      );
      block.dispose();
    }
  }
  for (let k = 0; k < 16; k++) {
    const angle = rng.float(0, Math.PI * 2);
    const reach = radius + rng.float(0.8, 4);
    const block = new BoxGeometry(0.95, 0.5, 0.55);
    builder.add(
      block,
      (info, out) => out.set(0x4a4240).multiplyScalar(0.75 + Math.max(0, info.normal.y) * 0.3),
      new Matrix4()
        .makeRotationFromEuler(new Euler(rng.float(-0.6, 0.6), rng.float(0, 3), rng.float(-0.6, 0.6)))
        .setPosition(at.x + Math.cos(angle) * reach, at.y + 0.15, at.z + Math.sin(angle) * reach),
    );
    block.dispose();
  }
  const mesh = new Mesh(builder.build(), new MeshLambertMaterial({ vertexColors: true }));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * A volcano far off on the skyline: a weathered stone pulled up to a peak with a notched crater,
 * built like the ring's boulders so it takes the light the same way, breathing a slow grey plume.
 */
function smokingCone(seed: string, reducedMotion: boolean): { group: Group; plume: GlowMotes; silhouette: MeshLambertMaterial } {
  const rng = createRng(seed);
  const group = new Group();
  const at = new Vector3(rng.float(78, 88), -6, rng.float(0, 24));
  const height = 40;
  const builder = new ShapeBuilder();
  builder.stone(
    at,
    new Vector3(34, height, 34),
    `${seed}-body`,
    (info, out) => out.set(0xffffff).multiplyScalar(0.85 + Math.max(0, info.outward.y) * 0.15),
    (outward, point) => {
      // Slopes that steepen toward the top, a flat base buried in the plain, and a crater's notch.
      const up = Math.max(0, outward.y);
      const narrow = Math.pow(1 - up, 1.6);
      point.x *= narrow;
      point.z *= narrow;
      if (outward.y < 0) point.y *= 0.1;
      if (up > 0.94) point.y -= (up - 0.94) * height * 3;
    },
    3,
  );
  const silhouette = new MeshLambertMaterial({ vertexColors: true, color: 0x4a3e3a });
  const cone = new Mesh(builder.build(), silhouette);
  group.add(cone);
  const crater = new Vector3(at.x, at.y + height * 0.92, at.z);
  const spots = Array.from({ length: 40 }, () => crater.clone());
  const plume = new GlowMotes(spots, new Vector3(3, 20, 3), hex(0x8a807a), 16, reducedMotion ? 0 : 1.6, `${seed}-plume`, reducedMotion ? undefined : { x: 1.2, z: 0.4, span: 30 });
  group.add(plume.points);
  return { group, plume, silhouette };
}

/** A cluster of basalt columns: six-sided pillars standing close, tops at broken heights. */
function basaltColumns(builder: MeshBuilder, at: Vector3, count: number, height: number, seed: string): void {
  const rng = createRng(seed);
  for (let k = 0; k < count; k++) {
    const angle = k * 2.4;
    const reach = Math.sqrt(k) * 0.62;
    const x = at.x + Math.cos(angle) * reach;
    const z = at.z + Math.sin(angle) * reach;
    const h = height * rng.float(0.45, 1.05) * (1 - reach / (Math.sqrt(count) * 0.9));
    const column = new CylinderGeometry(0.34, 0.36, Math.max(0.4, h), 6);
    builder.add(
      column,
      (info, out) => {
        const top = info.normal.y > 0.9;
        out.set(top ? 0x6a6466 : 0x3e3a3c).multiplyScalar(0.8 + Math.abs(info.normal.x) * 0.35);
      },
      new Matrix4().makeRotationY(rng.float(0, Math.PI)).setPosition(x, at.y + Math.max(0.4, h) / 2 - 0.1, z),
    );
    column.dispose();
  }
}

export class CinderBarrens extends Ring {
  readonly id = 'cinder-barrens' as const;
  readonly title = 'The Cinder Barrens';
  override readonly windStrength = 0.8;
  readonly area: WalkableArea = { minX: -26, maxX: 26, minZ: -36, maxZ: 14 };
  readonly points: PointOfInterest[];
  readonly opening: Opening = {
    at: { x: 0, z: 4 },
    facing: 0.2,
    framing: { yaw: 0.28, pitch: 0.28, distance: 10, lookHeight: 2 },
  };
  readonly terrain: Terrain;
  readonly land: CinderLand;
  private readonly ash: GlowMotes;
  private readonly sparks: GlowMotes;
  private readonly ventGlows: MeshBasicMaterial;
  /** The cracks' colours and how brightly they give off light: dimmer by day, full by night. */
  private readonly cracks: {
    uEmber: { value: Color };
    uFresh: { value: Color };
    uBurn: { value: number };
    uTime: { value: number };
    uChannelOn: { value: number };
    uChannelX0: { value: number };
    uChannelAmp: { value: number };
    uChannelWave: { value: number };
    uChannelPhase: { value: number };
  };
  private readonly smoke: GlowMotes;
  /** The far cone on the skyline and its plume. */
  private readonly distantCone: { group: Group; plume: GlowMotes; silhouette: MeshLambertMaterial };
  private readonly embers: GlowMotes;

  constructor(
    context: RingContext,
    readonly layout: CinderLayout,
  ) {
    super(context);
    const rng = createRng(`${layout.seed}-props`);
    this.land = new CinderLand(layout);
    const height = this.land.height;
    this.terrain = new Terrain(landShape(this.land), 300, 210);
    const channel = layout.channel;
    this.cracks = {
      uEmber: { value: hex(0xd8401a) },
      uFresh: { value: hex(0xffb347) },
      uBurn: { value: 1 },
      uTime: wind.uTime,
      uChannelOn: { value: channel ? 1 : 0 },
      uChannelX0: { value: channel?.x0 ?? 0 },
      uChannelAmp: { value: channel?.amplitude ?? 0 },
      uChannelWave: { value: channel?.wave ?? 0 },
      uChannelPhase: { value: channel?.phase ?? 0 },
    };
    this.terrain.paintSurface(CRACKS, this.cracks);
    this.scene.add(this.terrain.mesh);
    this.installSky();
    this.scene.add(horizonHills(`${layout.seed}-cones`, 220, 60, hex(0x4a4448), 2));
    this.distantCone = smokingCone(`${layout.seed}-cone`, context.reducedMotion ?? false);
    this.scene.add(this.distantCone.group);
    if (layout.ruin) this.scene.add(ruinedTower(new Vector3(layout.ruin.x, height(layout.ruin.x, layout.ruin.z), layout.ruin.z), `${layout.seed}-ruin`));
    const vent = layout.vents[0];
    this.points = vent ? [{ id: 'vent', name: 'The vent', at: { x: vent[0] + 2.5, z: vent[1] + 2.5 } }] : [];

    const rock = new MeshBuilder();
    for (const [k, c] of layout.columns.entries()) basaltColumns(rock, new Vector3(c.x, height(c.x, c.z), c.z), c.count, c.height, `${layout.seed}-col-${k}`);
    const columns = new Mesh(rock.build(), new MeshLambertMaterial({ vertexColors: true, flatShading: true }));
    columns.castShadow = true;
    columns.receiveShadow = true;
    this.scene.add(columns);

    // Vents: a ragged ring of cinders round a glowing throat.
    const stones = new ShapeBuilder();
    const throats = new MeshBuilder();
    for (const [x, z] of layout.vents) {
      const y = height(x, z);
      for (let k = 0; k < 9; k++) {
        const angle = (k / 9) * Math.PI * 2;
        addBoulder(stones, new Vector3(x + Math.cos(angle) * 1.3, y, z + Math.sin(angle) * 1.3), rng.float(0.35, 0.6), rng, STONE, 0);
      }
      const throat = new CylinderGeometry(0.85, 0.6, 0.2, 12);
      throats.add(throat, EMBER, new Matrix4().makeTranslation(x, y + 0.05, z));
      throat.dispose();
    }
    for (const [x, z, size] of layout.boulders) addBoulder(stones, new Vector3(x, height(x, z), z), size, rng, STONE, 0);
    // Slag heaps: low glassy mounds of clinker by the larger boulders, as if raked out of a forge.
    for (const [x, z, size] of layout.boulders.slice(0, 4)) {
      const at = new Vector3(x + 1.6, 0, z - 0.8);
      at.y = height(at.x, at.z) - 0.35;
      addBoulder(stones, at, 1.1 + size, rng, SLAG, 0);
    }
    this.scene.add(stoneMesh(stones));
    this.ventGlows = new MeshBasicMaterial({ vertexColors: true });
    this.scene.add(new Mesh(throats.build(), this.ventGlows));

    const bark = new ShapeBuilder();
    const unused = new ShapeBuilder();
    for (const [x, z] of layout.snags) growBareTree(bark, new Vector3(x, height(x, z), z), rng, SNAG);
    for (const mesh of treeMeshes(bark, unused)) this.scene.add(mesh);

    // Ash drifting down everywhere; sparks rising from the vents.
    const ashSpots: Vector3[] = [];
    for (let k = 0; k < Math.round(500 * context.quality.particleShare); k++) ashSpots.push(new Vector3(rng.float(-28, 28), rng.float(0, 12), rng.float(-34, 16)));
    this.ash = new GlowMotes(ashSpots, new Vector3(2, 4, 2), hex(0xb8b0a8), 0.4, context.reducedMotion ? 0 : -0.3, `${layout.seed}-ash`);
    this.scene.add(this.ash.points);
    const sparkSpots = layout.vents.flatMap(([x, z]) => Array.from({ length: 24 }, () => new Vector3(x, height(x, z) + 0.3, z)));
    this.sparks = new GlowMotes(sparkSpots, new Vector3(0.6, 3, 0.6), hex(0xffa040), 0.6, context.reducedMotion ? 0 : 1.2, `${layout.seed}-sparks`);
    this.scene.add(this.sparks.points);
    // Smoke from each vent: slow pale fume rising and leaning with the wind.
    const smokeSpots = layout.vents.flatMap(([x, z]) => Array.from({ length: 16 }, () => new Vector3(x, height(x, z) + 0.5, z)));
    this.smoke = new GlowMotes(smokeSpots, new Vector3(0.9, 4, 0.9), hex(0x6a625c), 3.2, context.reducedMotion ? 0 : 0.55, `${layout.seed}-smoke`, context.reducedMotion ? undefined : { x: 0.5, z: -0.3, span: 6 });
    this.scene.add(this.smoke.points);
    // Embers carried on the wind across the whole plain, low over the ground.
    const emberSpots: Vector3[] = [];
    for (let k = 0; k < Math.round(160 * context.quality.particleShare); k++) emberSpots.push(new Vector3(rng.float(-24, 24), rng.float(0.2, 2.5), rng.float(-30, 12)));
    this.embers = new GlowMotes(emberSpots, new Vector3(1, 1, 1), hex(0xff8a30), 0.35, context.reducedMotion ? 0 : 0.15, `${layout.seed}-embers`, context.reducedMotion ? undefined : { x: 1.8, z: -1.0, span: 44 });
    this.scene.add(this.embers.points);
    this.setAppearance(context.appearance);
  }

  danger(point: GroundPoint): Danger {
    return this.land.glow(point.x, point.z) > 0.4 ? 'uneasy' : 'calm';
  }

  protected designLight(appearance: Appearance): LightPlan {
    if (appearance === 'light') {
      // A smoky day: the sun a copper disc through the haze, light the colour of old brass.
      const sun = new Vector3(-0.55, 0.5, 0.5);
      return {
        sunColour: hex(0xffd8a8),
        sunIntensity: 2.0,
        sunDirection: sun,
        skyLight: hex(0xb8a898),
        groundLight: hex(0x5a4438),
        ambientIntensity: 1.2,
        fog: hex(0xa89a8e),
        fogDensity: 0.0062,
        exposure: 1.05,
        sky: {
          zenith: hex(0x7a6a62),
          horizon: hex(0xc8b098),
          lightDirection: sun,
          disc: hex(0xffc890),
          discSize: 0.002,
          glow: hex(0xffb070),
          cloudLight: hex(0xc8b8a8),
          cloudShade: hex(0x5a4e48),
          cloudCover: 0.7,
          stars: 0,
          aurora: 0,
          auroraColour: new Color(),
        },
        grade: {
          tint: new Color(1.04, 0.99, 0.94),
          saturation: 0.96,
          vignette: 0.34,
          outlineTint: new Color(0.34, 0.28, 0.24),
          cloudLight: hex(0xd8c8b8),
          cloudShade: hex(0x6a5a50),
          flashColor: new Color(1.0, 0.85, 0.7),
        },
      };
    }
    // Night: the land itself is the light, red from below; the sky smoke-dark with no stars.
    const glow = new Vector3(-0.3, 0.45, 0.8);
    return {
      sunColour: hex(0xff8a4a),
      sunIntensity: 1.3,
      sunDirection: glow,
      skyLight: hex(0x5a4250),
      groundLight: hex(0x8a3a20),
      ambientIntensity: 1.55,
      fog: hex(0x2a1a1c),
      fogDensity: 0.0095,
      exposure: 1.35,
      sky: {
        zenith: hex(0x0e0a10),
        horizon: hex(0x4a2420),
        lightDirection: glow,
        disc: hex(0xff7a3a),
        discSize: 0.0001,
        glow: hex(0x8a3a24),
        cloudLight: hex(0x6a3a2e),
        cloudShade: hex(0x1a1014),
        cloudCover: 0.6,
        stars: 0,
        aurora: 0,
        auroraColour: new Color(),
      },
      grade: {
        tint: new Color(1.06, 0.96, 0.92),
        saturation: 1.0,
        vignette: 0.45,
        outlineTint: new Color(0.3, 0.2, 0.18),
        cloudLight: hex(0x6a3a2e),
        cloudShade: hex(0x1a1014),
        flashColor: new Color(1.0, 0.7, 0.5),
      },
    };
  }

  protected paint(appearance: Appearance): void {
    const night = appearance === 'dark';
    wind.uCloudShadow.value = night ? 0 : 0.28;
    this.ventGlows.color.set(night ? 0xffffff : 0xe0c0a0);
    this.sparks.strength = night ? 1 : 0.6;
    this.ash.strength = night ? 0.5 : 1;
    this.cracks.uBurn.value = night ? 1.3 : 0.3;
    this.smoke.strength = night ? 0.25 : 0.4;
    this.embers.strength = night ? 1 : 0.7;
    this.distantCone.plume.strength = night ? 0.3 : 0.55;
    this.distantCone.silhouette.color.set(night ? 0x3a2a2a : 0x5a4e4a);
  }

  protected animate(): void {}
}
