import * as THREE from 'three';
import { chain, legPair, pair, paint } from '../sculpt/anatomy';
import type { BoneSpec } from '../sculpt/body';
import { pose, sculpt, type Sculpted } from '../sculpt/sculpted';
import type { Part } from '../sculpt/sdf';
import { ringedTail } from '../textures/coats';
import { restPose, type Creature } from './creature';
import {
  contactShadow,
  ellipsoid,
  eye,
  eyeHalo,
  eyeshineMaterial,
  part,
  surface,
  taperedTube,
} from './kit';

/**
 * The first three things that live under the house, built to frighten 10 to 13-year-olds
 * without a drop of gore: the giant rat (hunched, bristling, red eyes and yellow teeth), the
 * cellar bat (tall pointed ears, a screeching mouth, needle fangs), and the tunnel hound (the
 * original's jackal: lean and low, lips back over long teeth, eyes that burn green).
 *
 * Every monster's eyes glow a little even in total darkness, and much more when the lantern
 * finds them (the scene drives `eyeshine`), so the first thing a player sees is the eyes.
 */

// Teeth keep a faint pale glow: in the dark a snarl must read right after the eyes do.
export const TOOTH = surface({
  colour: 0xe8dcb8,
  roughness: 0.35,
  emissive: 0x8a8070,
  emissiveIntensity: 0.45,
});
export const YELLOW_TOOTH = surface({ colour: 0xd8b860, roughness: 0.4 });
export const NOSE = surface({ colour: 0x1c1614, roughness: 0.25 });
export const GUM = surface({ colour: 0x3a2a2c, roughness: 0.6 });

/** The glow a monster's eyes keep in the dark, before any light reaches them. */
export const RESTING_EYESHINE = 1.6;

/** Converts a model-space point to a bone's local space (bones carry no rotation at bind). */
export function onBone(
  s: Sculpted,
  bone: string,
  x: number,
  y: number,
  z: number,
): [number, number, number] {
  const origin = new THREE.Vector3();
  s.bones[bone]!.getWorldPosition(origin);
  return [x - origin.x, y - origin.y, z - origin.z];
}

export function eyes(
  s: Sculpted,
  at: [number, number, number],
  radius: number,
  options: {
    iris: number;
    shine: THREE.MeshStandardMaterial;
    turn: number;
    slit?: boolean;
    squint?: number;
  },
): void {
  for (const side of [1, -1]) {
    const e = eye({
      radius,
      iris: options.iris,
      white: 0x140c08,
      irisSize: 1,
      slit: options.slit ?? false,
      shine: options.shine,
      glowIris: true,
      halo: { material: options.shine.userData.halo as THREE.SpriteMaterial, size: 9 },
    });
    e.position.set(...onBone(s, 'head', side * at[0], at[1], at[2]));
    e.rotation.y = side * options.turn;
    // A hard upper lid: the eye reads as a glare, not a wide, friendly stare.
    e.rotation.z = side * -0.25;
    e.scale.set(1, options.squint ?? 1, 0.85);
    s.bones.head!.add(e);
  }
}

export function trotLegs(s: Sculpted, phase: number, amount: number): void {
  for (const [leg, offset] of [
    ['armL', 0],
    ['armR', Math.PI],
    ['legL', Math.PI],
    ['legR', 0],
  ] as const) {
    const swing = Math.sin(phase + offset) * 0.5 * amount;
    const lift = Math.max(0, Math.cos(phase + offset)) * 0.8 * amount;
    const side = leg.slice(-1);
    const base = leg.slice(0, -1);
    pose(s, leg, swing);
    pose(s, `${base}Mid${side}`, base === 'arm' ? -lift * 0.3 : lift * 0.5);
    pose(s, `${base}Low${side}`, base === 'arm' ? lift * 0.9 : -lift * 0.4);
  }
}

/**
 * The eye material and its halo. Scenes and the game set `eyeshine.emissiveIntensity`; each
 * update copies it to the halo (`syncHalo`).
 */
export function glowingEyes(colour: number): THREE.MeshStandardMaterial {
  const shine = eyeshineMaterial(colour);
  shine.emissiveIntensity = RESTING_EYESHINE;
  const halo = eyeHalo(colour);
  shine.userData.halo = halo;
  return shine;
}

/** Keeps a creature's eye halo in step with its eyeshine; call from the creature's update. */
export function syncHalo(shine: THREE.MeshStandardMaterial): void {
  const halo = shine.userData.halo as THREE.SpriteMaterial;
  halo.opacity = Math.min(0.9, 0.12 + shine.emissiveIntensity * 0.045);
}

const RAT = 0x3a322c;
const RAT_BELLY = 0x6a5e52;
const RAT_SKIN = 0x9a6460;

function ratAnatomy(): { bones: BoneSpec[]; parts: Part[] } {
  const bones: BoneSpec[] = [
    { name: 'pelvis', at: [0, 0.15, -0.07] },
    { name: 'chest', parent: 'pelvis', at: [0, 0.11, 0.05] },
    { name: 'head', parent: 'chest', at: [0, 0.11, 0.12] },
    { name: 'jaw', parent: 'head', at: [0, 0.092, 0.16] },
  ];
  const parts: Part[] = [
    // Hunched: the rump rides high, the spine arches, the chest and head hang low.
    {
      shape: { kind: 'ellipsoid', c: [0, 0.155, -0.07], r: [0.09, 0.1, 0.11] },
      bone: 'pelvis',
      colour: RAT,
    },
    {
      shape: { kind: 'ellipsoid', c: [0, 0.205, -0.03], r: [0.035, 0.035, 0.11] },
      bone: 'pelvis',
      colour: RAT,
      blend: 0.05,
    },
    {
      shape: { kind: 'ellipsoid', c: [0, 0.105, 0.05], r: [0.062, 0.064, 0.085] },
      bone: 'chest',
      colour: RAT,
      blend: 0.06,
    },
    // A long wedge of a head ending in a sharp snout.
    {
      shape: { kind: 'cone', a: [0, 0.12, 0.11], b: [0, 0.084, 0.275], ra: 0.046, rb: 0.009 },
      bone: 'head',
      colour: RAT,
      blend: 0.035,
    },
    ...pair((s) => ({
      shape: { kind: 'ellipsoid', c: [s * 0.024, 0.104, 0.15], r: [0.03, 0.026, 0.038] },
      bone: 'head',
      colour: RAT,
      blend: 0.02,
    })),
    {
      shape: { kind: 'cone', a: [0, 0.088, 0.15], b: [0, 0.072, 0.245], ra: 0.02, rb: 0.007 },
      bone: 'jaw',
      colour: RAT,
      blend: 0.006,
    },
    // Small, torn-edged ears flattened back.
    ...pair((s) => ({
      shape: {
        kind: 'ellipsoid',
        c: [s * 0.04, 0.152, 0.115],
        r: [0.025, 0.027, 0.006],
        turn: [0, s * 0.75, s * -0.45],
      },
      bone: 'head',
      colour: RAT_SKIN,
      blend: 0.005,
      bare: true,
    })),
    paint([0, 0.06, 0.0], [0.065, 0.045, 0.15], RAT_BELLY, 0.02),
    { ...paint([0, 0.084, 0.27], [0.014, 0.014, 0.018], 0x7a4040, 0.005), bare: true },
  ];
  const front = legPair({
    name: 'arm',
    parent: 'chest',
    top: [0.04, 0.1, 0.08],
    middle: [0.045, 0.05, 0.1],
    low: [0.046, 0.022, 0.108],
    paw: [0.046, 0.008, 0.126],
    radii: [0.022, 0.014, 0.01, 0.009],
    pawSize: [0.015, 0.008, 0.022],
    colour: RAT,
  });
  const hind = legPair({
    name: 'leg',
    parent: 'pelvis',
    top: [0.058, 0.12, -0.08],
    middle: [0.064, 0.06, -0.04],
    low: [0.064, 0.026, -0.1],
    paw: [0.064, 0.008, -0.068],
    radii: [0.032, 0.016, 0.011, 0.01],
    pawSize: [0.016, 0.008, 0.03],
    colour: RAT,
    muscle: { centre: [0.054, 0.12, -0.08], r: [0.036, 0.055, 0.052] },
  });
  const paws = [
    ...pair((s) => ({
      ...paint([s * 0.046, 0.01, 0.124], [0.02, 0.016, 0.025], RAT_SKIN, 0.006),
      bare: true,
    })),
    ...pair((s) => ({
      ...paint([s * 0.064, 0.01, -0.068], [0.02, 0.016, 0.03], RAT_SKIN, 0.006),
      bare: true,
    })),
  ];
  return {
    bones: [...bones, ...front.bones, ...hind.bones],
    parts: [...parts, ...front.parts, ...hind.parts, ...paws],
  };
}

export function buildRat(): Creature {
  const s = sculpt({
    id: 'rat',
    ...ratAnatomy(),
    cell: 0.0045,
    roughness: 0.75,
    skinSoftness: 0.016,
    // Bristling: long, stiff, clumped hairs that stand up off the arched back.
    fur: {
      colour: 0xffffff,
      tipLift: 1.7,
      length: 0.028,
      density: 380,
      droop: 0.12,
      comb: [0, 0.2, -0.45],
      roughness: 0.6,
    },
  });
  s.root.add(contactShadow(0.11, 0.2));
  const shine = glowingEyes(0xff2a10);
  eyes(s, [0.03, 0.138, 0.165], 0.013, { iris: 0x501008, shine, turn: 0.6, squint: 0.8 });
  const head = s.bones.head!;
  // Long yellow incisors, top and bottom.
  for (const side of [1, -1]) {
    head.add(
      part(
        ellipsoid(0.005, 0.017, 0.004),
        YELLOW_TOOTH,
        onBone(s, 'head', side * 0.005, 0.07, 0.262),
      ),
    );
    s.bones.jaw!.add(
      part(
        ellipsoid(0.004, 0.013, 0.004),
        YELLOW_TOOTH,
        onBone(s, 'jaw', side * 0.004, 0.082, 0.245),
      ),
    );
  }
  const whiskers: THREE.Vector3[] = [];
  for (const side of [1, -1]) {
    for (let w = 0; w < 4; w += 1) {
      whiskers.push(
        new THREE.Vector3(...onBone(s, 'head', side * 0.012, 0.09, 0.25)),
        new THREE.Vector3(...onBone(s, 'head', side * 0.11, 0.09 - w * 0.018, 0.21 - w * 0.012)),
      );
    }
  }
  head.add(
    new THREE.LineSegments(
      new THREE.BufferGeometry().setFromPoints(whiskers),
      new THREE.LineBasicMaterial({ color: 0xb8b0a4, transparent: true, opacity: 0.7 }),
    ),
  );
  // The tail: long, naked and ringed, dragging in the dust. No fur, so it is not part of the sculpt.
  const tail = part(
    taperedTube(
      [
        new THREE.Vector3(...onBone(s, 'pelvis', 0, 0.13, -0.17)),
        new THREE.Vector3(...onBone(s, 'pelvis', 0.02, 0.06, -0.28)),
        new THREE.Vector3(...onBone(s, 'pelvis', -0.04, 0.02, -0.41)),
        new THREE.Vector3(...onBone(s, 'pelvis', 0.05, 0.01, -0.55)),
        new THREE.Vector3(...onBone(s, 'pelvis', 0.11, 0.012, -0.66)),
      ],
      (t) => 0.016 * (1 - t) + 0.003,
      40,
      8,
    ),
    surface({ colour: RAT_SKIN, roughness: 0.55, map: ringedTail() }),
  );
  s.bones.pelvis!.add(tail);

  const creature: Creature = {
    root: s.root,
    rim: s.rim,
    pose: restPose(),
    eyeshine: shine,
    update: () => undefined,
  };
  let phase = 0;
  creature.update = (time, dt, reduced) => {
    const p = creature.pose;
    phase += dt * 16 * p.walk;
    trotLegs(s, phase, p.walk);
    // Alert means a hiss: head thrust forward and up, jaw open on the incisors.
    pose(s, 'pelvis', -p.alert * 0.08);
    pose(
      s,
      'head',
      -p.alert * 0.25 - p.attack * 0.3,
      reduced ? 0 : Math.sin(time * 5.5) * 0.12 * (1 - p.alert),
    );
    pose(s, 'jaw', p.alert * 0.4 + p.attack * 0.3);
    tail.rotation.y = reduced ? 0 : Math.sin(time * 1.2) * 0.12;
    syncHalo(shine);
  };
  return creature;
}

const HOUND = 0x8a7458;
const SADDLE = 0x2e261e;
const HOUND_PALE = 0xb8a888;

function houndAnatomy(): { bones: BoneSpec[]; parts: Part[] } {
  const bones: BoneSpec[] = [
    { name: 'pelvis', at: [0, 0.42, -0.14] },
    { name: 'chest', parent: 'pelvis', at: [0, 0.41, 0.09] },
    { name: 'neck', parent: 'chest', at: [0, 0.45, 0.18] },
    { name: 'head', parent: 'neck', at: [0, 0.58, 0.28] },
    { name: 'jaw', parent: 'head', at: [0, 0.548, 0.33] },
    { name: 'earL', parent: 'head', at: [0.04, 0.62, 0.27] },
    { name: 'earR', parent: 'head', at: [-0.04, 0.62, 0.27] },
  ];
  const parts: Part[] = [
    // Lean and hungry: a deep, narrow chest, the ribs showing, a waist tucked right up.
    {
      shape: { kind: 'ellipsoid', c: [0, 0.4, 0.09], r: [0.072, 0.105, 0.125] },
      bone: 'chest',
      colour: HOUND,
    },
    ...[0.03, 0.065, 0.1].map((z): Part => ({
      shape: { kind: 'ellipsoid', c: [0, 0.37, z], r: [0.076, 0.07, 0.012] },
      bone: 'chest',
      colour: HOUND,
      blend: 0.02,
    })),
    {
      shape: { kind: 'cone', a: [0, 0.42, 0.02], b: [0, 0.435, -0.13], ra: 0.055, rb: 0.058 },
      bone: 'pelvis',
      colour: HOUND,
      blend: 0.05,
    },
    {
      shape: { kind: 'ellipsoid', c: [0, 0.435, -0.15], r: [0.064, 0.07, 0.078] },
      bone: 'pelvis',
      colour: HOUND,
      blend: 0.04,
    },
    // Hackles: a ridge of raised fur along the spine.
    {
      shape: { kind: 'ellipsoid', c: [0, 0.5, 0.02], r: [0.026, 0.045, 0.2] },
      bone: 'chest',
      colour: SADDLE,
      blend: 0.035,
    },
    {
      shape: { kind: 'cone', a: [0, 0.44, 0.16], b: [0, 0.57, 0.27], ra: 0.058, rb: 0.045 },
      bone: 'neck',
      colour: HOUND,
      blend: 0.05,
    },
    {
      shape: { kind: 'ellipsoid', c: [0, 0.59, 0.29], r: [0.056, 0.052, 0.064] },
      bone: 'head',
      colour: HOUND,
      blend: 0.035,
    },
    // A long, narrow muzzle and a heavy, low brow: it always looks as though it is glaring.
    {
      shape: { kind: 'cone', a: [0, 0.575, 0.33], b: [0, 0.552, 0.48], ra: 0.036, rb: 0.014 },
      bone: 'head',
      colour: 0x5a4a38,
      blend: 0.03,
    },
    {
      shape: { kind: 'cone', a: [0, 0.545, 0.33], b: [0, 0.53, 0.45], ra: 0.024, rb: 0.011 },
      bone: 'jaw',
      colour: 0x5a4a38,
      blend: 0.006,
    },
    ...pair((s) => ({
      shape: {
        kind: 'ellipsoid',
        c: [s * 0.028, 0.613, 0.335],
        r: [0.026, 0.012, 0.024],
        turn: [0, 0, s * 0.42],
      },
      bone: 'head',
      colour: SADDLE,
      blend: 0.014,
    })),
    // Tall, wide ears: the jackal's tell.
    ...pair((s, suffix) => ({
      shape: {
        kind: 'ellipsoid',
        c: [s * 0.055, 0.678, 0.27],
        r: [0.034, 0.068, 0.009],
        turn: [0.1, s * 0.3, s * -0.28],
      },
      bone: `ear${suffix}`,
      colour: HOUND,
      blend: 0.012,
    })),
    ...pair((s) => ({
      ...paint([s * 0.055, 0.678, 0.276], [0.024, 0.054, 0.004], 0x1e1210, 0.004, [
        0.1,
        s * 0.3,
        s * -0.28,
      ]),
      bare: true,
    })),
    paint([0, 0.47, -0.04], [0.07, 0.055, 0.22], SADDLE, 0.035),
    paint([0, 0.33, 0.04], [0.05, 0.05, 0.2], HOUND_PALE, 0.03),
    paint([0, 0.556, 0.44], [0.03, 0.03, 0.06], 0x241a14, 0.015),
  ];
  const front = legPair({
    name: 'arm',
    parent: 'chest',
    top: [0.05, 0.37, 0.14],
    middle: [0.052, 0.22, 0.15],
    low: [0.052, 0.075, 0.16],
    paw: [0.052, 0.02, 0.18],
    radii: [0.032, 0.019, 0.015, 0.015],
    pawSize: [0.021, 0.016, 0.032],
    colour: HOUND,
    muscle: { centre: [0.048, 0.35, 0.13], r: [0.03, 0.07, 0.05] },
  });
  const hind = legPair({
    name: 'leg',
    parent: 'pelvis',
    top: [0.055, 0.41, -0.16],
    middle: [0.06, 0.27, -0.1],
    low: [0.06, 0.11, -0.2],
    paw: [0.06, 0.02, -0.17],
    radii: [0.036, 0.021, 0.015, 0.015],
    pawSize: [0.021, 0.016, 0.032],
    colour: HOUND,
    muscle: { centre: [0.05, 0.38, -0.15], r: [0.04, 0.09, 0.07] },
  });
  const tail = chain(
    'tail',
    'pelvis',
    [
      [0, 0.45, -0.22],
      [0, 0.39, -0.31],
      [0, 0.31, -0.36],
      [0, 0.23, -0.37],
    ],
    (t) => 0.026 + t * 0.012,
    HOUND,
    0.015,
  );
  const marks = [paint([0, 0.23, -0.37], [0.04, 0.05, 0.04], SADDLE, 0.015)];
  return {
    bones: [...bones, ...front.bones, ...hind.bones, ...tail.bones],
    parts: [...parts, ...front.parts, ...hind.parts, ...tail.parts, ...marks],
  };
}

export function buildHound(): Creature {
  const s = sculpt({
    id: 'hound',
    ...houndAnatomy(),
    cell: 0.0065,
    roughness: 0.92,
    skinSoftness: 0.024,
    fur: {
      colour: 0xffffff,
      tipLift: 1.5,
      length: 0.028,
      density: 330,
      droop: 0.3,
      comb: [0, 0.1, -0.5],
    },
  });
  s.root.add(contactShadow(0.12, 0.32));
  const shine = glowingEyes(0xb8ff4a);
  eyes(s, [0.036, 0.6, 0.338], 0.02, { iris: 0x406010, shine, turn: 0.42, squint: 0.66 });
  const head = s.bones.head!;
  head.add(part(ellipsoid(0.017, 0.013, 0.014), NOSE, onBone(s, 'head', 0, 0.556, 0.488)));
  // Bared teeth: the upper lip lifts off long canines and a row of smaller teeth; dark gums.
  const snarl = new THREE.Group();
  for (const side of [1, -1]) {
    snarl.add(
      part(ellipsoid(0.006, 0.01, 0.05), GUM, onBone(s, 'head', side * 0.022, 0.545, 0.42)),
    );
    snarl.add(
      part(
        new THREE.ConeGeometry(0.0065, 0.034, 6).rotateX(Math.PI),
        TOOTH,
        onBone(s, 'head', side * 0.018, 0.526, 0.45),
      ),
    );
    for (let i = 0; i < 4; i += 1) {
      snarl.add(
        part(
          new THREE.ConeGeometry(0.0035, 0.013, 5).rotateX(Math.PI),
          TOOTH,
          onBone(s, 'head', side * (0.022 - i * 0.001), 0.534, 0.43 - i * 0.022),
        ),
      );
    }
    s.bones.jaw!.add(
      part(
        new THREE.ConeGeometry(0.0055, 0.026, 6),
        TOOTH,
        onBone(s, 'jaw', side * 0.014, 0.552, 0.425),
      ),
    );
  }
  head.add(snarl);

  const creature: Creature = {
    root: s.root,
    rim: s.rim,
    pose: restPose(),
    eyeshine: shine,
    update: () => undefined,
  };
  const pelvisRest = s.bones.pelvis!.position.y;
  let phase = 0;
  creature.update = (time, dt, reduced) => {
    const p = creature.pose;
    phase += dt * 10 * p.walk;
    trotLegs(s, phase, p.walk);
    const stalk = p.alert;
    // Stalking crouch: shoulders down, haunches bunched to spring, head level and low, ears
    // pinned forward, tail stiff and low. The feet stay planted.
    s.bones.pelvis!.position.y = pelvisRest - stalk * 0.075;
    pose(s, 'chest', stalk * 0.16);
    pose(s, 'armL', stalk * 0.25);
    pose(s, 'armR', stalk * 0.25);
    pose(s, 'armMidL', -stalk * 0.75);
    pose(s, 'armMidR', -stalk * 0.75);
    pose(s, 'armLowL', stalk * 0.45);
    pose(s, 'armLowR', stalk * 0.45);
    pose(s, 'legL', -stalk * 0.35);
    pose(s, 'legR', -stalk * 0.35);
    pose(s, 'legMidL', stalk * 0.55);
    pose(s, 'legMidR', stalk * 0.55);
    pose(s, 'neck', stalk * 0.55 + p.sniff * 0.6);
    pose(s, 'head', -stalk * 0.6 - p.attack * 0.2, reduced ? 0 : Math.sin(time * 0.8) * 0.05);
    pose(
      s,
      'jaw',
      stalk * 0.22 + p.attack * 0.5 + (reduced ? 0 : Math.sin(time * 3) * 0.02 * stalk),
    );
    pose(s, 'earL', -stalk * 0.2);
    pose(s, 'earR', -stalk * 0.2);
    snarl.visible = stalk > 0.3 || p.attack > 0.1;
    pose(s, 'tail1', -stalk * 0.45, 0, reduced ? 0 : Math.sin(time * 2) * 0.04);
    syncHalo(shine);
  };
  return creature;
}

const BAT = 0x231c19;

/**
 * Wing membrane between arm and finger bones: long fingers ending in hooked claws, and a deeply
 * scalloped trailing edge, so the wing reads as a blade, not a cape.
 */
function wing(
  side: number,
  membrane: THREE.Material,
  bone: THREE.Material,
  claw: THREE.Material,
): THREE.Group {
  const group = new THREE.Group();
  const s = side;
  const shoulder = new THREE.Vector3(0, 0, 0);
  const wrist = new THREE.Vector3(s * 0.16, 0.07, 0.02);
  const fingers = [
    new THREE.Vector3(s * 0.4, 0.13, 0.05),
    new THREE.Vector3(s * 0.44, 0.02, -0.06),
    new THREE.Vector3(s * 0.36, -0.06, -0.16),
    new THREE.Vector3(s * 0.2, -0.05, -0.2),
  ];
  const hip = new THREE.Vector3(s * 0.025, -0.02, -0.11);
  const edges: THREE.Vector3[] = [fingers[0]!];
  for (let i = 0; i < fingers.length - 1; i += 1) {
    const a = fingers[i]!;
    const b = fingers[i + 1]!;
    edges.push(a.clone().lerp(b, 0.5).lerp(wrist, 0.42), b);
  }
  edges.push(hip.clone().lerp(fingers[3]!, 0.5).lerp(wrist, 0.3), hip);
  const positions: number[] = [];
  for (let i = 0; i < edges.length - 1; i += 1) {
    const a = edges[i]!;
    const b = edges[i + 1]!;
    positions.push(wrist.x, wrist.y, wrist.z, a.x, a.y, a.z, b.x, b.y, b.z);
  }
  positions.push(
    shoulder.x,
    shoulder.y,
    shoulder.z,
    wrist.x,
    wrist.y,
    wrist.z,
    hip.x,
    hip.y,
    hip.z,
  );
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  group.add(part(geometry, membrane));
  const radius = (t: number) => 0.006 * (1 - t) + 0.002;
  group.add(
    part(
      taperedTube(
        [
          shoulder,
          shoulder
            .clone()
            .lerp(wrist, 0.5)
            .add(new THREE.Vector3(0, 0.02, 0)),
          wrist,
        ],
        radius,
        8,
        5,
      ),
      bone,
    ),
  );
  for (const tip of fingers) {
    group.add(
      part(
        taperedTube(
          [
            wrist,
            wrist
              .clone()
              .lerp(tip, 0.5)
              .add(new THREE.Vector3(0, 0.014, 0)),
            tip,
          ],
          (t) => 0.004 * (1 - t) + 0.0012,
          8,
          4,
        ),
        bone,
      ),
    );
    // A small hooked claw at every finger tip.
    const hook = part(new THREE.ConeGeometry(0.0028, 0.013, 5), claw, [tip.x, tip.y, tip.z]);
    hook.lookAt(tip.clone().multiplyScalar(2));
    hook.rotateX(Math.PI / 2);
    group.add(hook);
  }
  // The thumb at the wrist: a long hook pointing forward, for clinging to rafters.
  const thumb = part(new THREE.ConeGeometry(0.0045, 0.026, 6), claw, [
    wrist.x,
    wrist.y + 0.016,
    wrist.z + 0.01,
  ]);
  thumb.rotation.set(0.6, 0, -s * 0.9);
  group.add(thumb);
  return group;
}

function batAnatomy(): { bones: BoneSpec[]; parts: Part[] } {
  const bones: BoneSpec[] = [
    { name: 'body', at: [0, 0.95, 0] },
    { name: 'head', parent: 'body', at: [0, 0.955, 0.06] },
    { name: 'jaw', parent: 'head', at: [0, 0.94, 0.09] },
    { name: 'wingL', parent: 'body', at: [0.03, 0.975, 0.02] },
    { name: 'wingR', parent: 'body', at: [-0.03, 0.975, 0.02] },
  ];
  const parts: Part[] = [
    // Hunched: the shoulders hump up and the head hangs low between them.
    {
      shape: { kind: 'ellipsoid', c: [0, 0.945, -0.015], r: [0.044, 0.046, 0.08] },
      bone: 'body',
      colour: BAT,
    },
    {
      shape: { kind: 'ellipsoid', c: [0, 0.985, 0.015], r: [0.058, 0.03, 0.04] },
      bone: 'body',
      colour: BAT,
      blend: 0.03,
    },
    {
      shape: { kind: 'ellipsoid', c: [0, 0.955, 0.072], r: [0.033, 0.03, 0.034] },
      bone: 'head',
      colour: BAT,
      blend: 0.025,
    },
    // A short, flat snout with a leaf nose, and a lower jaw that hangs open.
    {
      shape: { kind: 'cone', a: [0, 0.953, 0.09], b: [0, 0.947, 0.112], ra: 0.017, rb: 0.011 },
      bone: 'head',
      colour: 0x3a2622,
      blend: 0.008,
      bare: true,
    },
    {
      shape: {
        kind: 'ellipsoid',
        c: [0, 0.966, 0.113],
        r: [0.01, 0.017, 0.004],
        turn: [-0.35, 0, 0],
      },
      bone: 'head',
      colour: 0x46282a,
      blend: 0.004,
      bare: true,
    },
    {
      shape: { kind: 'cone', a: [0, 0.938, 0.088], b: [0, 0.934, 0.108], ra: 0.012, rb: 0.007 },
      bone: 'jaw',
      colour: 0x3a2622,
      blend: 0.004,
      bare: true,
    },
    ...pair((s) => ({
      shape: {
        kind: 'cone',
        a: [s * 0.02, 0.915, -0.06],
        b: [s * 0.03, 0.885, -0.1],
        ra: 0.007,
        rb: 0.003,
      },
      bone: 'body',
      colour: 0x18110f,
      blend: 0.006,
      bare: true,
    })),
    paint([0, 0.93, 0.03], [0.035, 0.025, 0.05], 0x4a3a2e, 0.02),
  ];
  return { bones, parts };
}

/** Tall, blade-thin ears with a dark inner hollow: the bat's silhouette from above. */
function batEars(s: Sculpted): void {
  const skin = surface({ colour: 0x5a3a34, roughness: 0.55, side: THREE.DoubleSide });
  const hollow = surface({ colour: 0x1a0e0c, roughness: 0.8, side: THREE.DoubleSide });
  for (const side of [1, -1]) {
    const ear = new THREE.Group();
    ear.position.set(...onBone(s, 'head', side * 0.022, 0.975, 0.062));
    ear.rotation.set(-0.3, side * 0.35, side * -0.32);
    const outer = new THREE.ConeGeometry(0.03, 0.11, 4, 1);
    outer.scale(1, 1, 0.22);
    outer.translate(0, 0.055, 0);
    ear.add(part(outer, skin, [0, 0, 0], { cast: false }));
    const inner = new THREE.ConeGeometry(0.018, 0.08, 4, 1);
    inner.scale(1, 1, 0.1);
    inner.translate(0, 0.04, 0.005);
    ear.add(part(inner, hollow, [0, 0, 0], { cast: false }));
    s.bones.head!.add(ear);
  }
}

export function buildBat(): Creature {
  const s = sculpt({
    id: 'bat',
    ...batAnatomy(),
    cell: 0.0035,
    roughness: 0.9,
    skinSoftness: 0.012,
    // A shaggy ruff round the neck and shoulders, sleek elsewhere.
    fur: {
      colour: 0xffffff,
      tipLift: 1.5,
      length: 0.017,
      density: 520,
      droop: 0.25,
      comb: [0, 0.1, -0.35],
    },
  });
  s.root.add(contactShadow(0.2, 0.12, 0.25));
  const shine = glowingEyes(0xff4a12);
  eyes(s, [0.017, 0.962, 0.096], 0.0095, { iris: 0x501408, shine, turn: 0.45, squint: 0.7 });
  batEars(s);
  // Needle fangs in an open, screeching mouth.
  for (const side of [1, -1]) {
    s.bones.head!.add(
      part(
        new THREE.ConeGeometry(0.0035, 0.022, 6).rotateX(Math.PI),
        TOOTH,
        onBone(s, 'head', side * 0.007, 0.94, 0.105),
      ),
    );
    s.bones.jaw!.add(
      part(
        new THREE.ConeGeometry(0.0028, 0.013, 6),
        TOOTH,
        onBone(s, 'jaw', side * 0.006, 0.942, 0.103),
      ),
    );
  }
  const membrane = surface({
    colour: 0x24171a,
    roughness: 0.6,
    side: THREE.DoubleSide,
    emissive: 0x2a0806,
    emissiveIntensity: 0.3,
  });
  const bone = surface({ colour: 0x16100e, roughness: 0.7 });
  const claw = surface({ colour: 0x6a5c4c, roughness: 0.45 });
  const wings = (['wingL', 'wingR'] as const).map((name, i) => {
    s.bones[name]!.add(wing(i === 0 ? 1 : -1, membrane, bone, claw));
    return s.bones[name]!;
  });

  const creature: Creature = {
    root: s.root,
    rim: s.rim,
    pose: restPose(),
    eyeshine: shine,
    update: () => undefined,
  };
  let beat = 0;
  creature.update = (time, dt, reduced) => {
    const p = creature.pose;
    beat += dt * (reduced ? 0 : 16);
    const flap = reduced ? 0.5 : Math.sin(beat);
    // A ragged beat: the downstroke is fast and hard, the upstroke slower.
    const stroke = flap > 0 ? flap : flap * 0.7;
    wings[0]!.rotation.set(0, Math.cos(beat) * 0.18, stroke * 0.95 - 0.05);
    wings[1]!.rotation.set(0, -Math.cos(beat) * 0.18, -stroke * 0.95 + 0.05);
    s.bones.body!.position.y = 0.95 + (reduced ? 0 : -stroke * 0.035 + Math.sin(time * 1.3) * 0.05);
    // Hunched forward, head down and thrust out, mouth open.
    pose(s, 'body', -0.15 + p.attack * 0.6);
    pose(s, 'head', 0.25, reduced ? 0 : Math.sin(time * 2.3) * 0.25);
    pose(s, 'jaw', 0.4 + p.attack * 0.3);
    syncHalo(shine);
  };
  return creature;
}
