import { CatmullRomCurve3, Color, PointLight, Vector3 } from 'three';
import { createRng } from '@usr-games/kit';
import { Boar } from '../actors/boar';
import type { GroundPoint, PointOfInterest, WalkableArea } from '../input/ground-cursor';
import { GroundMist, LightShafts } from '../world/atmosphere';
import { ShapeBuilder } from '../world/builder';
import { Field, type FieldPlan } from '../world/grass';
import { FieldNoise } from '../world/noise';
import { BreathPuffs, GlowMotes, LeafFall } from '../world/particles';
import { addBoulder, stoneMesh, type StonePaint } from '../world/props';
import { Terrain, type LandShape } from '../world/terrain';
import { growTallTree, type TreePaint } from '../world/trees';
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

const noise = new FieldNoise('ember-wood');

/** The deer trail the hero follows into the wood. */
const TRAIL = new CatmullRomCurve3([
  new Vector3(0, 0, 24),
  new Vector3(0.5, 0, 12),
  new Vector3(-0.5, 0, 3),
  new Vector3(1.5, 0, -7),
  new Vector3(-1, 0, -17),
  new Vector3(2.5, 0, -30),
  new Vector3(0, 0, -48),
]);
const trailLine = new SampledCurve(TRAIL, 110);

/** Past this line the wood grows quiet and something is watching. */
export const ENCOUNTER_LINE_Z = -6.5;
/** Where the creature waits, out of sight between the trunks, and where it steps out to. */
export const BOAR_HIDING: GroundPoint = { x: -2.6, z: -18.5 };
export const BOAR_STAND: GroundPoint = { x: -0.6, z: -12.8 };

function emberHeight(x: number, z: number): number {
  const swell = (noise.fbm(x * 0.04 + 2, z * 0.04, 4) - 0.5) * 3.2;
  const hummocks = (noise.at(x * 0.35, z * 0.35) - 0.5) * 0.25;
  const trail = 0.18 * (1 - rise(trailLine.distance(x, z), 0.4, 1.6));
  return swell + hummocks - trail;
}

const LITTER = hex(0x8a4a24);
const LITTER_GOLD = hex(0xb7762e);
const LITTER_DARK = hex(0x4c2d1c);
const TRAIL_EARTH = hex(0x6b5038);
const MOSS = hex(0x5b6b2a);

const land: LandShape = {
  height: emberHeight,
  paint(x, z, _height, out) {
    out.copy(LITTER).lerp(LITTER_GOLD, noise.fbm(x * 0.12, z * 0.12, 3) * 0.8);
    out.lerp(LITTER_DARK, rise(noise.at(x * 0.05 + 7, z * 0.05), 0.55, 0.8) * 0.6);
    out.lerp(MOSS, rise(noise.fbm(x * 0.08 + 31, z * 0.08, 3), 0.62, 0.72) * 0.55);
    out.lerp(TRAIL_EARTH, (1 - rise(trailLine.distance(x, z), 0.5, 1.4)) * 0.75);
  },
};

const BARK: TreePaint = {
  barkRidge: hex(0x7d6a58),
  barkGroove: hex(0x2c211b),
  moss: hex(0x56662a),
  leaves: [hex(0xd8892a), hex(0xb64f24), hex(0xe6b43c), hex(0x9b3a20), hex(0xc96a22)],
  leafShade: hex(0x4a2a2a),
};

const STONE: StonePaint = {
  stone: hex(0x8b8178),
  stoneDark: hex(0x544a44),
  lichen: hex(0xb3a15c),
  moss: hex(0x58702b),
};

/** Leaf colours of the falling and the fallen. */
const LEAF_COLOURS = [hex(0xe08f2c), hex(0xc0532a), hex(0xeec14a), hex(0xa23d22), hex(0xd27426)];

/**
 * The second ring: a dense autumn wood in amber, rust and gold. Tall trunks climb out of the
 * frame, mist lies between them, light slants down through the canopy and leaves never stop
 * falling. Walking deeper wakes the creature that guards it.
 */
export class EmberWood extends Ring {
  readonly id = 'ember-wood' as const;
  readonly title = 'The Ember Wood';
  readonly area: WalkableArea = { minX: -14, maxX: 14, minZ: -24, maxZ: 20 };
  readonly points: PointOfInterest[] = [
    { id: 'edge', name: 'The wood’s edge', at: { x: 0.3, z: 10 } },
    { id: 'hollow', name: 'The mossy hollow', at: { x: -6, z: 1 } },
    { id: 'deeper', name: 'Deeper into the wood', at: { x: 0.8, z: -9.5 } },
  ];
  readonly opening: Opening = {
    at: { x: 0.4, z: 4.5 },
    facing: Math.PI - 0.25,
    framing: { yaw: 0.22, pitch: 0.2, distance: 8.6, lookHeight: 2.1 },
  };
  readonly terrain: Terrain;
  readonly leaves: LeafFall;
  readonly mist: GroundMist;
  readonly boar: Boar;
  readonly breath: BreathPuffs;
  private readonly shafts: LightShafts;
  private readonly embers: GlowMotes;
  private readonly fields: Field[] = [];
  private readonly emberLights: PointLight[] = [];
  /** Where the camera is; set by the preview each frame so leaves keep clear of it. */
  readonly eye = new Vector3();
  override readonly windStrength = 0.75;

  constructor(context: RingContext) {
    super(context);
    const rng = createRng('ember-wood-props');
    this.terrain = new Terrain(land);
    this.scene.add(this.terrain.mesh);
    this.installSky();

    const share = context.quality.grassDensity;
    this.fields.push(new Field(this.litterPlan(), 'litter', share));
    this.fields.push(new Field(this.brackenPlan(), 'grass', share));
    for (const field of this.fields) this.scene.add(field.mesh);

    const bark = new ShapeBuilder();
    const canopy = new ShapeBuilder();
    let planted = 0;
    for (let attempt = 0; attempt < 400 && planted < 78; attempt++) {
      const x = rng.float(-46, 46);
      const z = rng.float(-70, 30);
      const fromTrail = trailLine.distance(x, z);
      // Keep the trail open and a little clearing round the hero's first steps.
      if (fromTrail < 2.6 || (Math.abs(x) < 6 && z > 6 && z < 20)) continue;
      const closeToCamera = z > 18 && Math.abs(x) < 10;
      if (closeToCamera) continue;
      growTallTree(bark, canopy, new Vector3(x, emberHeight(x, z), z), rng, BARK);
      planted++;
    }
    // Two trunks placed by hand: they frame the trail and hide the creature.
    for (const [x, z] of [
      [-4.5, -17.6],
      [-0.7, -19.9],
      [7.2, -1.5],
      [-5.2, 6],
    ] as const) {
      growTallTree(bark, canopy, new Vector3(x, emberHeight(x, z), z), rng, BARK);
    }
    for (const mesh of treeMeshes(bark, canopy)) this.scene.add(mesh);

    const stones = new ShapeBuilder();
    for (const [x, z, size] of [
      [-6.5, 1.5, 0.9],
      [-7.6, 0.4, 0.5],
      [5.5, -11, 0.7],
      [-3.8, -9, 0.45],
      [7.5, 6, 0.6],
    ] as const) {
      addBoulder(stones, new Vector3(x, emberHeight(x, z), z), size, rng, STONE, 0.9);
    }
    this.addFallenLog(stones);
    this.scene.add(stoneMesh(stones));

    const mistSpots: Vector3[] = [];
    for (let k = 0; k < 46; k++) {
      const x = rng.float(-30, 30);
      const z = rng.float(-50, 12);
      mistSpots.push(new Vector3(x, emberHeight(x, z), z));
    }
    this.mist = new GroundMist(mistSpots, [7, 13], hex(0xe8c9a0), 0.5, rng);
    this.scene.add(this.mist.group);

    const sunward = new Vector3(-0.55, 0.62, -0.56);
    const shaftSpots = [
      new Vector3(-3, 0, 4),
      new Vector3(2.5, 0, -4),
      new Vector3(-1.2, 0, -12),
      new Vector3(6, 0, -18),
      new Vector3(-8, 0, -6),
    ].map((spot) => spot.setY(emberHeight(spot.x, spot.z)));
    this.shafts = new LightShafts(shaftSpots, sunward, hex(0xffcf8a), 0.16, rng);
    this.scene.add(this.shafts.group);

    const particleShare = context.quality.particleShare;
    this.leaves = new LeafFall(
      Math.round(300 * particleShare),
      LEAF_COLOURS,
      14,
      9,
      'ember-leaves',
    );
    this.scene.add(this.leaves.mesh);

    const emberSpots: Vector3[] = [];
    for (let k = 0; k < Math.round(160 * particleShare); k++) {
      const x = rng.float(-16, 16);
      const z = rng.float(-26, 16);
      emberSpots.push(new Vector3(x, emberHeight(x, z) + 0.05, z));
    }
    this.embers = new GlowMotes(
      emberSpots,
      new Vector3(0.4, 0.3, 0.4),
      hex(0xff8a3a),
      0.55,
      0.12,
      'embers',
    );
    this.scene.add(this.embers.points);
    // A few low warm lights, so the embers seem to light the leaves round them.
    for (const [x, z] of [
      [-4, 3],
      [3, -6],
      [-2, -15],
      [6, 8],
    ] as const) {
      const light = new PointLight(0xff7a2e, 0, 7, 1.8);
      light.position.set(x, emberHeight(x, z) + 0.4, z);
      light.layers.enableAll();
      this.emberLights.push(light);
      this.scene.add(light);
    }

    this.boar = new Boar();
    this.boar.place(BOAR_HIDING, emberHeight(BOAR_HIDING.x, BOAR_HIDING.z));
    this.scene.add(this.boar.root);
    this.breath = new BreathPuffs(hex(0xf3ece2));
    this.scene.add(this.breath.points);
    this.setAppearance(context.appearance);
  }

  private addFallenLog(builder: ShapeBuilder): void {
    const start = new Vector3(-9, 0, -2);
    const end = new Vector3(-4.5, 0, -4.2);
    const path: Vector3[] = [];
    for (let k = 0; k <= 8; k++) {
      const point = start.clone().lerp(end, k / 8);
      point.y = emberHeight(point.x, point.z) + 0.32;
      path.push(point);
    }
    builder.tube(
      path,
      path.map((_, k) => 0.42 - k * 0.012),
      (info, out) => {
        out.copy(BARK.barkRidge).lerp(BARK.barkGroove, info.groove * 1.3);
        // Moss on the upper side of a log that has lain here for years.
        out.lerp(BARK.moss, Math.max(0, info.outward.y - 0.2) * 1.1);
      },
      { sides: 12 },
    );
  }

  private litterPlan(): FieldPlan {
    return {
      seed: 'ember-litter',
      count: 52000,
      extent: 24,
      size: [0.8, 1.5],
      height: emberHeight,
      // Thinner on the trail, where feet have scuffed the leaves aside.
      density: (x, z) => 0.3 + 0.7 * rise(trailLine.distance(x, z), 0.3, 1.2),
      colour(x, z, tint, out) {
        out
          .copy(LEAF_COLOURS[Math.floor(tint * LEAF_COLOURS.length)]!)
          .multiplyScalar(0.62 + noise.at(x * 0.3, z * 0.3) * 0.3);
      },
    };
  }

  private brackenPlan(): FieldPlan {
    const rust = hex(0xa6512a);
    const straw = hex(0xc99a4a);
    return {
      seed: 'ember-bracken',
      count: 16000,
      extent: 26,
      size: [0.3, 0.62],
      height: emberHeight,
      density(x, z) {
        if (trailLine.distance(x, z) < 1.6) return 0;
        return rise(noise.fbm(x * 0.07 + 12, z * 0.07, 3), 0.48, 0.64);
      },
      colour(_x, _z, tint, out) {
        out.copy(rust).lerp(straw, tint).multiplyScalar(1.25);
      },
    };
  }

  danger(point: GroundPoint): Danger {
    if (point.z < ENCOUNTER_LINE_Z) return 'dangerous';
    return point.z < 3 ? 'uneasy' : 'calm';
  }

  protected designLight(appearance: Appearance): LightPlan {
    if (appearance === 'light') {
      const sun = new Vector3(-0.55, 0.62, -0.56);
      return {
        sunColour: hex(0xffc98a),
        sunIntensity: 2.4,
        sunDirection: sun,
        skyLight: hex(0xf0b77e),
        groundLight: hex(0x5a2e1c),
        ambientIntensity: 1.05,
        fog: hex(0xc98e5c),
        fogDensity: 0.019,
        exposure: 1.02,
        sky: {
          zenith: hex(0xd9a26a),
          horizon: hex(0xe7b07a),
          lightDirection: sun,
          disc: hex(0xffe3b0),
          discSize: 0.002,
          glow: hex(0xffc477),
          cloudLight: hex(0xf5d2a8),
          cloudShade: hex(0xb7805a),
          cloudCover: 0.3,
          stars: 0,
          aurora: 0,
          auroraColour: new Color(),
        },
        grade: {
          tint: new Color(1.05, 0.99, 0.9),
          saturation: 1.18,
          vignette: 0.42,
          outlineTint: new Color(0.42, 0.3, 0.32),
          cloudLight: hex(0xfff1dc),
          cloudShade: hex(0xd6b08a),
          flashColor: new Color(1, 0.82, 0.55),
        },
      };
    }
    const moon = new Vector3(0.3, 0.8, -0.4);
    return {
      sunColour: hex(0x8a9ad8),
      sunIntensity: 0.45,
      sunDirection: moon,
      skyLight: hex(0x2c2a52),
      groundLight: hex(0x1a0f10),
      ambientIntensity: 0.75,
      fog: hex(0x1c1730),
      fogDensity: 0.034,
      exposure: 1.25,
      sky: {
        zenith: hex(0x0d0c1e),
        horizon: hex(0x221c38),
        lightDirection: moon,
        disc: hex(0xe9e4d6),
        discSize: 0.0018,
        glow: hex(0x4b4a7a),
        cloudLight: hex(0x3a3660),
        cloudShade: hex(0x14122a),
        cloudCover: 0.4,
        stars: 0.4,
        aurora: 0,
        auroraColour: new Color(),
      },
      grade: {
        tint: new Color(1.0, 0.95, 1.06),
        saturation: 1.05,
        vignette: 0.5,
        outlineTint: new Color(0.3, 0.24, 0.36),
        cloudLight: hex(0x4c4678),
        cloudShade: hex(0x1a1630),
        flashColor: new Color(1, 0.7, 0.4),
      },
    };
  }

  protected paint(appearance: Appearance): void {
    const day = appearance === 'light';
    wind.uCloudShadow.value = 0;
    this.mist.repaint(day ? hex(0xefd3ae) : hex(0x4a4470), day ? 0.5 : 0.55);
    this.shafts.group.visible = day;
    this.embers.strength = day ? 0 : 1.1;
    for (const light of this.emberLights) light.intensity = day ? 0 : 2.2;
  }

  protected animate(now: number, delta: number, focus: Vector3): void {
    this.leaves.follow(focus, this.eye);
    this.leaves.update(now, delta, this.groundAt);
    this.breath.update(delta);
    this.boar.update(now, delta);
    for (const [index, light] of this.emberLights.entries()) {
      if (light.intensity > 0) light.intensity = 2.0 + Math.sin(now * 3.1 + index * 2) * 0.5;
    }
  }
}
