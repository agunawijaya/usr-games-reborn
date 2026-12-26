import * as THREE from 'three';
import {
  ellipsoid,
  eye,
  part,
  sculpt as sculptGeometry,
  surface,
  taperedTube,
  wobble,
} from '../creatures/kit';
import { pair } from '../sculpt/anatomy';
import type { BoneSpec } from '../sculpt/body';
import { sculpt } from '../sculpt/sculpted';
import type { Part, Vec3 } from '../sculpt/sdf';
import { weave } from '../textures/surfaces';
import type { HeroLook, HairStyle } from './look';

/**
 * The hero's body: a young explorer with a big readable head (the face must read from the
 * gameplay camera) on one sculpted, skinned body: a real chest, waist and hips, soft elbows and
 * knees, mitten hands and sturdy boots, with the clothes painted in as colour and volume. The
 * face, hair and hats are crafted rigid parts on the head bone; outfits add the rest of the kit.
 *
 * Units: one floor tile is 1; the hero stands about 1.05 tall. The hero faces +z; its left hand
 * is on +x. Every joint is a bone, so outfits hang things on the same names the animation turns.
 */
export interface HeroBody {
  root: THREE.Group;
  hips: THREE.Object3D;
  torso: THREE.Object3D;
  head: THREE.Object3D;
  neckTop: number;
  shoulders: { left: THREE.Object3D; right: THREE.Object3D };
  elbows: { left: THREE.Object3D; right: THREE.Object3D };
  hands: { left: THREE.Object3D; right: THREE.Object3D };
  hipsJoints: { left: THREE.Object3D; right: THREE.Object3D };
  knees: { left: THREE.Object3D; right: THREE.Object3D };
  /** Torso radius at the chest, for outfits that wrap around it. */
  chest: number;
  width: number;
  skin: THREE.MeshStandardMaterial;
}

/** What the outfit paints onto the body, and any volume it adds (robes, tabards, tunics). */
export interface BodyColours {
  shirt: number;
  sleeve: number;
  trousers: number;
  boots: number;
  gloves?: number;
  /** Bare arms for the Brawler, short sleeves for the Tourist. */
  bareForearms?: boolean;
  bareUpperArms?: boolean;
  bareShins?: boolean;
  /** The colour of cuffs where sleeves end; the sleeve colour by default. */
  cuffs?: number;
  /** Extra sculpted volume and paint, in model space, given the body width. */
  extra?: (width: number) => Part[];
  /**
   * How the role is built, as multipliers on the shoulder cap, the forearm and the hand: a
   * Brawler's arms should read as strong from the gameplay camera, a Mage's as slight.
   */
  build?: { shoulders?: number; forearms?: number; hands?: number };
}

export const HIP_HEIGHT = 0.4;
export const SHOULDER_HEIGHT = 0.66;
export const HEAD_HEIGHT = 0.86;
export const HEAD_RADIUS = 0.148;

export function clothMaterial(colour: number, roughness = 0.9): THREE.MeshStandardMaterial {
  const maps = weave();
  return surface({ colour, roughness, map: maps.map, normalMap: maps.normalMap });
}

/**
 * The arms are sculpted and bound turned out from the body (an A-pose), so no arm ever fuses
 * with the torso it rests against; the animation turns them back down. Angles are radians.
 */
export const ARM_SPREAD = 0.32;
const UPPER_ARM = 0.15;
const FOREARM = 0.14;

/** A point along the left (+1) or right (-1) arm: `along` down the arm, `forward` to the front. */
function armPoint(w: number, side: 1 | -1, along: number, forward = 0, out = 0): Vec3 {
  const sx = Math.sin(ARM_SPREAD);
  const cy = Math.cos(ARM_SPREAD);
  const shoulder = 0.136 * w;
  return [
    side * (shoulder + sx * along + cy * out),
    SHOULDER_HEIGHT - cy * along + sx * out,
    forward,
  ];
}

/** The skeleton: the same joint names the animation and the outfits use. */
function skeleton(w: number): BoneSpec[] {
  const hip = 0.07 * w;
  return [
    { name: 'hips', at: [0, HIP_HEIGHT, 0] },
    { name: 'torso', parent: 'hips', at: [0, HIP_HEIGHT, 0] },
    { name: 'neck', parent: 'torso', at: [0, 0.7, 0] },
    { name: 'head', parent: 'neck', at: [0, HEAD_HEIGHT, 0] },
    ...(['L', 'R'] as const).flatMap((suffix): BoneSpec[] => {
      const side = suffix === 'L' ? 1 : -1;
      const x = side * hip;
      const turn: Vec3 = [0, 0, side * ARM_SPREAD];
      return [
        { name: `shoulder${suffix}`, parent: 'torso', at: armPoint(w, side, 0), turn },
        {
          name: `elbow${suffix}`,
          parent: `shoulder${suffix}`,
          at: armPoint(w, side, UPPER_ARM),
          turn,
        },
        {
          name: `hand${suffix}`,
          parent: `elbow${suffix}`,
          at: armPoint(w, side, UPPER_ARM + FOREARM),
          turn,
        },
        { name: `hip${suffix}`, parent: 'hips', at: [x, HIP_HEIGHT - 0.01, 0] },
        { name: `knee${suffix}`, parent: `hip${suffix}`, at: [x, HIP_HEIGHT - 0.185, 0] },
        { name: `ankle${suffix}`, parent: `knee${suffix}`, at: [x, HIP_HEIGHT - 0.335, 0] },
      ];
    }),
  ];
}

function bodyParts(look: HeroLook, c: BodyColours, w: number): Part[] {
  const skin = look.skin;
  const hip = 0.07 * w;
  const arm = (side: 1 | -1, suffix: 'L' | 'R'): Part[] => {
    const at = (along: number, forward = 0, out = 0) => armPoint(w, side, along, forward, out);
    const tilt: Vec3 = [0, 0, side * ARM_SPREAD];
    const upper = c.bareUpperArms ? skin : c.sleeve;
    const lower = c.bareForearms ? skin : c.sleeve;
    const hand = c.gloves ?? skin;
    const wrist = UPPER_ARM + FOREARM;
    const shoulders = c.build?.shoulders ?? 1;
    const forearms = c.build?.forearms ?? 1;
    // Hands drawn a size up: at gameplay distance they are where a grip or a gesture is read.
    const hands = (c.build?.hands ?? 1) * 1.1;
    const limb = (
      bone: string,
      colour: number,
      from: Vec3,
      to: Vec3,
      ra: number,
      rb: number,
      blend: number,
    ): Part => ({
      shape: { kind: 'cone', a: from, b: to, ra: ra * w, rb: rb * w },
      bone: `${bone}${suffix}`,
      colour,
      blend,
    });
    const blob = (
      bone: string,
      colour: number,
      centre: Vec3,
      r: Vec3,
      blend: number,
      turn: Vec3 = tilt,
    ): Part => ({
      shape: { kind: 'ellipsoid', c: centre, r: [r[0] * w, r[1], r[2] * w], turn },
      bone: `${bone}${suffix}`,
      colour,
      blend,
    });
    const parts: Part[] = [
      // The deltoid: a rounded cap that gives the shoulder its width and slope.
      blob(
        'shoulder',
        c.shirt,
        at(0.014, 0, -0.004 * shoulders),
        [0.056 * shoulders, 0.054 * shoulders, 0.056 * shoulders],
        0.035,
      ),
      // Upper arm with the swell of the bicep in front.
      limb('shoulder', upper, at(0.01), at(UPPER_ARM), 0.04, 0.032, 0.012),
      blob('shoulder', upper, at(0.075, 0.012, 0.002), [0.03, 0.05, 0.03], 0.02),
      // Forearm: full near the elbow, narrowing to a slim wrist.
      limb(
        'elbow',
        lower,
        at(UPPER_ARM),
        at(UPPER_ARM + 0.07, 0.004),
        0.034 * forearms,
        0.031 * forearms,
        0.01,
      ),
      blob(
        'elbow',
        lower,
        at(UPPER_ARM + 0.035, 0.004, 0.009),
        [0.027 * forearms, 0.045, 0.026 * forearms],
        0.016,
      ),
      limb(
        'elbow',
        lower,
        at(UPPER_ARM + 0.07, 0.004),
        at(wrist - 0.008, 0.006),
        0.031 * forearms,
        0.023 * Math.sqrt(forearms),
        0.01,
      ),
      // The hand: a palm turned towards the body, four fingers curling in, and a thumb.
      blob(
        'hand',
        hand,
        at(wrist + 0.028 * hands, 0.006, -0.002),
        [0.018 * hands, 0.033 * hands, 0.027 * hands],
        0.01,
      ),
      // Knuckles: a slight ridge across the back of the hand, so a fist reads as a fist.
      blob(
        'hand',
        hand,
        at(wrist + 0.046 * hands, 0.006, 0.008 * hands),
        [0.012 * hands, 0.01 * hands, 0.026 * hands],
        0.006,
      ),
      ...[-0.017, -0.0057, 0.0057, 0.017].map((z, i) =>
        limb(
          'hand',
          hand,
          at(wrist + 0.05 * hands, 0.006 + z * hands, -0.002),
          at(wrist + (0.08 - Math.abs(i - 1.5) * 0.006) * hands, 0.01 + z * hands, -0.014 * hands),
          0.0085 * hands,
          0.0065 * hands,
          0.006,
        ),
      ),
      limb(
        'hand',
        hand,
        at(wrist + 0.018 * hands, 0.02 * hands, -0.01),
        at(wrist + 0.048 * hands, 0.03 * hands, -0.018 * hands),
        0.01 * hands,
        0.008 * hands,
        0.006,
      ),
    ];
    // The armhole seam: a darker line where the sleeve is sewn to the body, so the shoulder reads
    // as tailored cloth over a joint rather than a ball on a stick.
    if (!c.bareUpperArms)
      parts.push({
        shape: {
          kind: 'ellipsoid',
          c: at(0.03, 0, 0.002),
          r: [0.05 * w * shoulders, 0.0055, 0.05 * w * shoulders],
          turn: tilt,
        },
        bone: '',
        colour: new THREE.Color(c.sleeve).multiplyScalar(0.62).getHex(),
        paint: true,
        soft: 0.003,
      });
    // A turned-back cuff where a sleeve ends, so a sleeve reads as cloth over an arm.
    if (!c.bareForearms)
      parts.push({
        shape: {
          kind: 'frustum',
          a: at(wrist - 0.035),
          b: at(wrist - 0.008),
          ra: 0.035 * w,
          rb: 0.036 * w,
          round: 0.004,
        },
        bone: `elbow${suffix}`,
        colour: c.cuffs ?? c.sleeve,
        blend: 0.004,
      });
    else if (!c.bareUpperArms)
      parts.push({
        shape: {
          kind: 'frustum',
          a: at(UPPER_ARM - 0.05),
          b: at(UPPER_ARM - 0.02),
          ra: 0.04 * w,
          rb: 0.04 * w,
          round: 0.004,
        },
        bone: `shoulder${suffix}`,
        colour: c.cuffs ?? c.sleeve,
        blend: 0.004,
      });
    return parts;
  };
  const leg = (side: 1 | -1, suffix: 'L' | 'R'): Part[] => {
    const x = side * hip;
    const shin = c.bareShins ? skin : c.trousers;
    return [
      {
        shape: {
          kind: 'cone',
          a: [x, HIP_HEIGHT - 0.01, 0],
          b: [x, HIP_HEIGHT - 0.185, 0.006],
          ra: 0.05 * w,
          rb: 0.04 * w,
        },
        bone: `hip${suffix}`,
        colour: c.trousers,
        blend: 0.02,
      },
      {
        shape: {
          kind: 'cone',
          a: [x, HIP_HEIGHT - 0.185, 0.006],
          b: [x, HIP_HEIGHT - 0.32, 0],
          ra: 0.04 * w,
          rb: 0.034 * w,
        },
        bone: `knee${suffix}`,
        colour: shin,
        blend: 0.012,
      },
      // Boots: a shaft with a turned-down top, a round toe cap and a sole on the floor.
      {
        shape: {
          kind: 'frustum',
          a: [x, 0.03, -0.004],
          b: [x, 0.125, -0.004],
          ra: 0.047 * w,
          rb: 0.045 * w,
          round: 0.01,
        },
        bone: `ankle${suffix}`,
        colour: c.boots,
        blend: 0.008,
      },
      {
        shape: {
          kind: 'frustum',
          a: [x, 0.118, -0.004],
          b: [x, 0.138, -0.004],
          ra: 0.05 * w,
          rb: 0.05 * w,
          round: 0.006,
        },
        bone: `ankle${suffix}`,
        colour: c.boots,
        blend: 0.004,
      },
      {
        shape: { kind: 'ellipsoid', c: [x, 0.034, 0.03], r: [0.046 * w, 0.035, 0.074] },
        bone: `ankle${suffix}`,
        colour: c.boots,
        blend: 0.02,
      },
      {
        shape: { kind: 'box', c: [x, 0.008, 0.026], h: [0.049 * w, 0.009, 0.08], round: 0.008 },
        bone: `ankle${suffix}`,
        colour: 0x1c1714,
        blend: 0.005,
      },
    ];
  };
  return [
    {
      shape: { kind: 'ellipsoid', c: [0, HIP_HEIGHT + 0.01, -0.006], r: [0.112 * w, 0.078, 0.082] },
      bone: 'hips',
      colour: c.trousers,
    },
    // Waist, then a chest that is deeper than the waist and a back with shoulder blades.
    {
      shape: {
        kind: 'cone',
        a: [0, HIP_HEIGHT + 0.05, 0],
        b: [0, 0.55, 0],
        ra: 0.098 * w,
        rb: 0.108 * w,
      },
      bone: 'torso',
      colour: c.shirt,
      blend: 0.04,
    },
    {
      shape: { kind: 'ellipsoid', c: [0, 0.585, 0.012], r: [0.122 * w, 0.094, 0.084] },
      bone: 'torso',
      colour: c.shirt,
      blend: 0.045,
    },
    {
      shape: { kind: 'ellipsoid', c: [0, 0.6, -0.03], r: [0.11 * w, 0.07, 0.06] },
      bone: 'torso',
      colour: c.shirt,
      blend: 0.04,
    },
    // The slope from neck to shoulder, so the shoulders are not a flat shelf.
    ...pair((side) => ({
      shape: {
        kind: 'cone',
        a: [side * 0.03, 0.68, -0.008],
        b: [side * 0.11 * w, 0.655, -0.004],
        ra: 0.04,
        rb: 0.035,
      },
      bone: 'torso',
      colour: c.shirt,
      blend: 0.035,
    })),
    {
      shape: { kind: 'cone', a: [0, 0.64, -0.004], b: [0, 0.79, -0.006], ra: 0.046, rb: 0.041 },
      bone: 'neck',
      colour: skin,
      blend: 0.025,
    },
    ...pair(arm),
    ...pair(leg),
    ...(c.extra?.(w) ?? []),
  ];
}

export function buildBody(look: HeroLook, colours: BodyColours): HeroBody {
  const width = look.body === 'sturdy' ? 1.16 : 1;
  const skin = surface({ colour: look.skin, roughness: 0.62 });
  const body = sculpt({
    id: `hero:${JSON.stringify([look.role, look.body, look.skin, colours, colours.extra?.toString()])}`,
    bones: skeleton(width),
    parts: bodyParts(look, colours, width),
    cell: 0.0062,
    roughness: 0.82,
    skinSoftness: 0.018,
    jointReach: 0.07,
  });
  clothNoise(body.mesh.material as THREE.MeshStandardMaterial);
  const b = body.bones;
  buildHead(b.head!, look, skin);
  return {
    root: body.root,
    hips: b.hips!,
    torso: b.torso!,
    head: b.head!,
    neckTop: HEAD_HEIGHT - HIP_HEIGHT - 0.08,
    shoulders: { left: b.shoulderL!, right: b.shoulderR! },
    elbows: { left: b.elbowL!, right: b.elbowR! },
    hands: { left: b.handL!, right: b.handR! },
    hipsJoints: { left: b.hipL!, right: b.hipR! },
    knees: { left: b.kneeL!, right: b.kneeR! },
    chest: 0.125 * width,
    width,
    skin,
  };
}

/**
 * A fine woven bump for the sculpted body, looked up by position because a sculpt has no UVs.
 * It keeps cloth from reading as plastic at close range and costs one texture fetch.
 */
function clothNoise(material: THREE.MeshStandardMaterial): void {
  const maps = weave();
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWeave = { value: maps.normalMap };
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vClothPosition; varying vec3 vClothNormal;',
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvClothPosition = transformed; vClothNormal = normal;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform sampler2D uWeave; varying vec3 vClothPosition; varying vec3 vClothNormal;',
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        vec3 weaveBlend = pow(abs(vClothNormal), vec3(4.0));
        weaveBlend /= weaveBlend.x + weaveBlend.y + weaveBlend.z;
        vec3 wp = vClothPosition * 22.0;
        vec2 weaveSlope = (texture2D(uWeave, wp.yz).xy * weaveBlend.x + texture2D(uWeave, wp.xz).xy * weaveBlend.y + texture2D(uWeave, wp.xy).xy * weaveBlend.z) * 2.0 - 1.0;
        normal = normalize(normal + vec3(weaveSlope * 0.22, 0.0));`,
      );
  };
  material.customProgramCacheKey = () => 'deepwick-cloth';
}

function buildHead(head: THREE.Object3D, look: HeroLook, skin: THREE.Material): void {
  const r = HEAD_RADIUS;
  // A soft skull with a narrower jaw and fuller cheeks, so the face reads young and friendly.
  const skull = part(
    sculptGeometry(new THREE.SphereGeometry(r, 40, 30), (p) => {
      const below = Math.max(0, -p.y) / r;
      p.x *= 1 - below * below * 0.22;
      p.z *= 0.96 - below * 0.04;
      if (p.z > 0 && p.y < 0) p.z += Math.sin((p.x / r) * Math.PI + Math.PI / 2) * below * 0.012;
    }),
    skin,
  );
  head.add(skull);

  for (const side of [1, -1]) {
    const e = eye({ radius: 0.027, iris: look.eyes, irisSize: 0.72 });
    e.position.set(side * 0.054, -0.006, r * 0.83);
    e.scale.set(0.95, 1.12, 0.75);
    e.rotation.y = side * 0.18;
    head.add(e);
    // Upper lid line: a soft dark crease that gives the eye its shape and some expression.
    const lid = part(
      taperedTube(
        [
          new THREE.Vector3(side * 0.03, 0.012, r * 0.9),
          new THREE.Vector3(side * 0.054, 0.024, r * 0.93),
          new THREE.Vector3(side * 0.078, 0.014, r * 0.86),
        ],
        (t) => 0.0055 * Math.sin(Math.PI * (0.15 + t * 0.7)),
        10,
        6,
      ),
      surface({ colour: 0x2a1a12, roughness: 0.7 }),
      [0, 0, 0],
      { cast: false },
    );
    head.add(lid);
    const brow = part(
      taperedTube(
        [
          new THREE.Vector3(side * 0.028, 0.05, r * 0.92),
          new THREE.Vector3(side * 0.055, 0.062, r * 0.9),
          new THREE.Vector3(side * 0.082, 0.052, r * 0.82),
        ],
        (t) => 0.008 * (1 - t * 0.5),
        10,
        6,
      ),
      surface({ colour: look.hairColour, roughness: 0.8 }),
      [0, 0, 0],
      { cast: false },
    );
    head.add(brow);
    const ear = part(ellipsoid(0.02, 0.034, 0.026), skin, [side * r * 0.97, -0.01, -0.005]);
    head.add(ear);
    const cheek = part(
      ellipsoid(0.026, 0.016, 0.01),
      surface({ colour: 0xe0806a, roughness: 0.8, transparent: true, opacity: 0.35 }),
      [side * 0.072, -0.045, r * 0.86],
      { cast: false },
    );
    cheek.rotation.y = side * 0.5;
    head.add(cheek);
  }
  head.add(part(ellipsoid(0.017, 0.016, 0.014), skin, [0, -0.034, r * 0.97]));
  const mouth = part(
    taperedTube(
      [
        new THREE.Vector3(-0.026, -0.072, r * 0.9),
        new THREE.Vector3(0, -0.081, r * 0.94),
        new THREE.Vector3(0.026, -0.072, r * 0.9),
      ],
      (t) => 0.004 + Math.sin(t * Math.PI) * 0.002,
      10,
      6,
    ),
    surface({ colour: 0x6a2c22, roughness: 0.6 }),
    [0, 0, 0],
    { cast: false },
  );
  head.add(mouth);
  head.add(hair(look.hair, look.hairColour, HATTED.has(look.role)));
}

/** Roles whose hat covers the crown, so the hair keeps tight to the skull underneath. */
const HATTED = new Set(['caver', 'knight', 'mage', 'tourist', 'hunter']);

/** Hair: a clumpy cap over the skull plus the shape that makes each style read from above. */
export function hair(style: HairStyle, colour: number, underHat = false): THREE.Group {
  const group = new THREE.Group();
  const material = surface({ colour, roughness: 0.55 });
  const r = HEAD_RADIUS;
  const cap = part(
    sculptGeometry(
      new THREE.SphereGeometry(r * 1.07, 36, 24, 0, Math.PI * 2, 0, Math.PI * 0.56),
      (p) => {
        // Clumps: a few soft ridges running back from the crown.
        const angle = Math.atan2(p.z, p.x);
        const clumps = underHat
          ? 0
          : Math.sin(angle * 9) * 0.018 + Math.sin(angle * 23 + 1) * 0.006;
        p.multiplyScalar((underHat ? 0.97 : 1) + clumps);
      },
    ),
    material,
    [0, 0.01, -0.012],
  );
  cap.rotation.x = -0.32;
  group.add(cap);
  // The fringe: locks curling down over the forehead.
  const locks = style === 'curly' ? 0 : underHat ? 5 : 7;
  for (let i = 0; i < locks; i += 1) {
    const x = (i / (locks - 1) - 0.5) * 0.19;
    const lift = wobble(i + 3) * 0.012;
    group.add(
      part(
        taperedTube(
          [
            new THREE.Vector3(x * 0.6, underHat ? 0.06 : 0.11, 0.09),
            new THREE.Vector3(x * 0.95, (underHat ? 0.055 : 0.09) + lift, r * 0.92),
            new THREE.Vector3(x * 1.05 + (wobble(i) - 0.5) * 0.02, 0.058 + lift, r * 0.97),
          ],
          (t) => 0.022 * (1 - t * 0.8),
          10,
          8,
        ),
        material,
      ),
    );
  }
  if (style === 'bob' || style === 'braids' || style === 'ponytail') {
    // Side curtains down to the jaw, open at the face.
    const curtain = part(
      new THREE.SphereGeometry(
        r * 1.1,
        32,
        20,
        Math.PI * 0.72,
        Math.PI * 1.56,
        Math.PI * 0.22,
        Math.PI * 0.42,
      ),
      surface({ colour, roughness: 0.55, side: THREE.DoubleSide }),
      [0, -0.01, -0.01],
    );
    if (style === 'bob') group.add(curtain);
    else {
      curtain.scale.set(0.98, 0.7, 0.98);
      curtain.position.y = 0.03;
      group.add(curtain);
    }
  }
  if (style === 'ponytail') {
    group.add(
      part(
        new THREE.TorusGeometry(0.022, 0.009, 8, 16),
        surface({ colour: 0xb0402a, roughness: 0.6 }),
        [0, 0.06, -r * 1.02],
      ),
    );
    group.add(
      part(
        taperedTube(
          [
            new THREE.Vector3(0, 0.06, -r * 1.02),
            new THREE.Vector3(0, 0.02, -r * 1.35),
            new THREE.Vector3(0, -0.1, -r * 1.42),
            new THREE.Vector3(0.01, -0.2, -r * 1.3),
          ],
          (t) => 0.03 * (1 - t * 0.7) + Math.sin(t * Math.PI) * 0.012,
          18,
          10,
        ),
        material,
      ),
    );
  }
  if (style === 'braids') {
    for (const side of [1, -1]) {
      const points = [
        new THREE.Vector3(side * r * 0.9, -0.02, -0.03),
        new THREE.Vector3(side * r * 1.0, -0.1, 0.0),
        new THREE.Vector3(side * r * 0.9, -0.2, 0.03),
      ];
      // Braids read from their bumps: a chain of beads rather than a smooth tube.
      const curve = new THREE.CatmullRomCurve3(points);
      for (let i = 0; i < 7; i += 1) {
        const p = curve.getPointAt(i / 6);
        group.add(part(ellipsoid(0.024 - i * 0.0015, 0.022, 0.022), material, [p.x, p.y, p.z]));
      }
      const tip = curve.getPointAt(1);
      group.add(
        part(
          new THREE.SphereGeometry(0.011, 8, 6),
          surface({ colour: 0xc9a046, roughness: 0.4, metalness: 0.6 }),
          [tip.x, tip.y - 0.025, tip.z],
        ),
      );
    }
  }
  if (style === 'curly') {
    for (let i = 0; i < 46; i += 1) {
      const a = wobble(i) * Math.PI * 2;
      const up = 0.15 + wobble(i + 50) * 0.85;
      const radius = r * 1.06;
      const y = Math.cos(up * Math.PI * 0.5) * radius * 0.9 + 0.01;
      const ring = Math.sin(up * Math.PI * 0.5) * radius;
      const z = Math.sin(a) * ring - 0.015;
      if (z > r * 0.55 && y < 0.09) continue;
      group.add(
        part(new THREE.SphereGeometry(0.03 + wobble(i + 9) * 0.014, 12, 10), material, [
          Math.cos(a) * ring,
          y,
          z,
        ]),
      );
    }
  }
  if (style === 'short') {
    group.add(part(ellipsoid(r * 0.95, r * 0.5, r * 0.5), material, [0, -0.04, -r * 0.55]));
  }
  return group;
}
