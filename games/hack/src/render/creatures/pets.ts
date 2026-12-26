import * as THREE from 'three';
import { chain, legPair, pair, paint } from '../sculpt/anatomy';
import type { BoneSpec } from '../sculpt/body';
import { pose, sculpt, type Sculpted } from '../sculpt/sculpted';
import type { Part } from '../sculpt/sdf';
import { restPose, type Creature } from './creature';
import { contactShadow, ellipsoid, eye, eyeshineMaterial, part, surface } from './kit';

/**
 * The pets. Kopi the dog is a scruffy ginger mutt with a cream blaze and socks, one ear up and
 * one ear flopped, a red collar with a brass tag and a curled tail; the cat is a silver tabby
 * with white socks and a tail held high. Both are built to be loved at a glance: big eyes, soft
 * fur, and small motions (panting, ear flicks, tail) that keep them alive between turns.
 */

const NOSE = surface({ colour: 0x14100e, roughness: 0.22 });
const PINK = surface({ colour: 0xd98f88, roughness: 0.55 });

const GINGER = 0xb4672c;
const CREAM = 0xeed8b2;

function dogAnatomy(): { bones: BoneSpec[]; parts: Part[] } {
  const bones: BoneSpec[] = [
    { name: 'pelvis', at: [0, 0.36, -0.12] },
    { name: 'chest', parent: 'pelvis', at: [0, 0.37, 0.08] },
    { name: 'neck', parent: 'chest', at: [0, 0.42, 0.18] },
    { name: 'head', parent: 'neck', at: [0, 0.54, 0.25] },
    { name: 'jaw', parent: 'head', at: [0, 0.535, 0.3] },
    { name: 'earL', parent: 'head', at: [0.045, 0.62, 0.255] },
    { name: 'earR', parent: 'head', at: [-0.05, 0.615, 0.26] },
  ];
  const parts: Part[] = [
    {
      shape: { kind: 'ellipsoid', c: [0, 0.335, 0.07], r: [0.096, 0.124, 0.135] },
      bone: 'chest',
      colour: GINGER,
    },
    {
      shape: { kind: 'cone', a: [0, 0.37, 0.02], b: [0, 0.38, -0.12], ra: 0.085, rb: 0.08 },
      bone: 'pelvis',
      colour: GINGER,
      blend: 0.06,
    },
    {
      shape: { kind: 'ellipsoid', c: [0, 0.37, -0.13], r: [0.08, 0.085, 0.085] },
      bone: 'pelvis',
      colour: GINGER,
      blend: 0.04,
    },
    {
      shape: { kind: 'cone', a: [0, 0.39, 0.13], b: [0, 0.53, 0.25], ra: 0.072, rb: 0.056 },
      bone: 'neck',
      colour: GINGER,
      blend: 0.05,
    },
    // Head: a domed skull, full cheeks, a medium muzzle with a stop, and soft brows.
    {
      shape: { kind: 'ellipsoid', c: [0, 0.59, 0.265], r: [0.079, 0.072, 0.082] },
      bone: 'head',
      colour: GINGER,
      blend: 0.035,
    },
    ...pair((s) => ({
      shape: { kind: 'ellipsoid', c: [s * 0.04, 0.55, 0.3], r: [0.044, 0.04, 0.045] },
      bone: 'head',
      colour: GINGER,
      blend: 0.025,
    })),
    {
      shape: { kind: 'cone', a: [0, 0.56, 0.3], b: [0, 0.545, 0.39], ra: 0.043, rb: 0.028 },
      bone: 'head',
      colour: CREAM,
      blend: 0.025,
    },
    {
      shape: { kind: 'cone', a: [0, 0.528, 0.31], b: [0, 0.52, 0.37], ra: 0.029, rb: 0.02 },
      bone: 'jaw',
      colour: CREAM,
      blend: 0.008,
    },
    ...pair((s) => ({
      shape: { kind: 'ellipsoid', c: [s * 0.03, 0.607, 0.318], r: [0.02, 0.011, 0.014] },
      bone: 'head',
      colour: CREAM,
      blend: 0.015,
    })),
    // The standing ear, and the one that has given up.
    {
      shape: {
        kind: 'ellipsoid',
        c: [0.06, 0.665, 0.25],
        r: [0.03, 0.052, 0.011],
        turn: [0.15, 0.25, -0.35],
      },
      bone: 'earL',
      colour: GINGER,
      blend: 0.012,
    },
    {
      shape: {
        kind: 'ellipsoid',
        c: [-0.082, 0.585, 0.27],
        r: [0.03, 0.052, 0.011],
        turn: [0.25, -0.35, -2.75],
      },
      bone: 'earR',
      colour: GINGER,
      blend: 0.012,
    },
    paint([0, 0.33, 0.18], [0.058, 0.095, 0.06], CREAM, 0.02),
    paint([0, 0.26, 0.02], [0.05, 0.05, 0.14], CREAM, 0.02),
    paint([0, 0.535, 0.37], [0.04, 0.035, 0.07], CREAM, 0.012),
    ...pair((s) => paint([s * 0.03, 0.608, 0.32], [0.014, 0.01, 0.012], CREAM, 0.005)),
    {
      ...paint([0.06, 0.67, 0.257], [0.02, 0.04, 0.006], 0xc98a7a, 0.006, [0.15, 0.25, -0.35]),
      bare: true,
    },
  ];
  const front = legPair({
    name: 'arm',
    parent: 'chest',
    top: [0.062, 0.33, 0.12],
    middle: [0.064, 0.2, 0.13],
    low: [0.064, 0.07, 0.135],
    paw: [0.064, 0.022, 0.155],
    radii: [0.04, 0.028, 0.023, 0.021],
    pawSize: [0.029, 0.022, 0.037],
    colour: GINGER,
    muscle: { centre: [0.06, 0.31, 0.12], r: [0.036, 0.06, 0.05] },
  });
  const hind = legPair({
    name: 'leg',
    parent: 'pelvis',
    top: [0.066, 0.34, -0.14],
    middle: [0.07, 0.21, -0.1],
    low: [0.07, 0.1, -0.17],
    paw: [0.07, 0.022, -0.135],
    radii: [0.044, 0.029, 0.021, 0.02],
    pawSize: [0.029, 0.022, 0.037],
    colour: GINGER,
    muscle: { centre: [0.062, 0.3, -0.13], r: [0.042, 0.075, 0.062] },
  });
  const tail = chain(
    'tail',
    'pelvis',
    [
      [0, 0.405, -0.2],
      [0, 0.47, -0.27],
      [0.008, 0.545, -0.275],
      [0.02, 0.585, -0.225],
    ],
    (t) => 0.026 - t * 0.012,
    GINGER,
    0.012,
  );
  const socks = [
    ...pair((s) => paint([s * 0.064, 0.04, 0.15], [0.03, 0.05, 0.04], CREAM, 0.012)),
    ...pair((s) => paint([s * 0.07, 0.04, -0.14], [0.03, 0.055, 0.04], CREAM, 0.012)),
    paint([0.02, 0.585, -0.225], [0.025, 0.025, 0.025], CREAM, 0.01),
  ];
  return {
    bones: [...bones, ...front.bones, ...hind.bones, ...tail.bones],
    parts: [...parts, ...front.parts, ...hind.parts, ...tail.parts, ...socks],
  };
}

/** Puts a pair of eyes and a nose on a sculpted head bone. */
function face(
  s: Sculpted,
  options: {
    eyes: [number, number, number];
    spread: number;
    radius: number;
    iris: number;
    white: number;
    slit?: boolean;
    nose: [number, number, number];
    noseSize: [number, number, number];
    shine: THREE.MeshStandardMaterial;
    noseMaterial?: THREE.Material;
  },
): void {
  const head = s.bones.head!;
  const origin = new THREE.Vector3();
  head.getWorldPosition(origin);
  for (const side of [1, -1]) {
    const e = eye({
      radius: options.radius,
      iris: options.iris,
      white: options.white,
      irisSize: 0.95,
      slit: options.slit ?? false,
      shine: options.shine,
    });
    e.position.set(
      side * options.spread - origin.x,
      options.eyes[1] - origin.y,
      options.eyes[2] - origin.z,
    );
    e.rotation.y = side * 0.38;
    head.add(e);
  }
  head.add(
    part(ellipsoid(...options.noseSize), options.noseMaterial ?? NOSE, [
      options.nose[0] - origin.x,
      options.nose[1] - origin.y,
      options.nose[2] - origin.z,
    ]),
  );
}

function walkLegs(s: Sculpted, phase: number, amount: number): void {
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

export function buildDog(): Creature {
  const anatomy = dogAnatomy();
  const s = sculpt({
    id: 'dog',
    ...anatomy,
    cell: 0.0065,
    roughness: 0.9,
    skinSoftness: 0.025,
    fur: {
      colour: 0xffffff,
      tipLift: 1.35,
      length: 0.022,
      density: 380,
      droop: 0.35,
      comb: [0, -0.1, -0.45],
    },
  });
  s.root.add(contactShadow(0.13, 0.3));
  const shine = eyeshineMaterial(0x9fd06a);
  face(s, {
    eyes: [0, 0.59, 0.325],
    spread: 0.04,
    radius: 0.019,
    iris: 0x4a2a14,
    white: 0x2a1c14,
    nose: [0, 0.556, 0.392],
    noseSize: [0.022, 0.016, 0.017],
    shine,
  });
  const head = s.bones.head!;
  const tongue = part(ellipsoid(0.018, 0.006, 0.03), PINK, [0, -0.025, 0.105]);
  tongue.rotation.x = 0.45;
  s.bones.jaw!.add(tongue);
  // Collar and tag, riding on the neck bone.
  // The torus lies across the neck's axis, which rises forward at about 50 degrees.
  const collar = part(
    new THREE.TorusGeometry(0.07, 0.009, 10, 36),
    surface({ colour: 0xa8261e, roughness: 0.5 }),
    [0, 0.035, 0.025],
  );
  collar.rotation.x = -0.86;
  s.bones.neck!.add(collar);
  const tag = part(
    new THREE.CylinderGeometry(0.014, 0.014, 0.004, 18),
    surface({ colour: 0xd8b04a, roughness: 0.25, metalness: 0.9 }),
    [0, -0.025, 0.09],
  );
  tag.rotation.x = Math.PI / 2;
  s.bones.neck!.add(tag);
  void head;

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
    phase += dt * 11 * p.walk;
    walkLegs(s, phase, p.walk);
    const happy = 1 - p.alert;
    // Sniffing: head right down to the floor, nose working side to side.
    pose(s, 'chest', p.sniff * 0.12);
    pose(
      s,
      'neck',
      p.sniff * 0.95 - p.alert * 0.2,
      reduced ? 0 : Math.sin(time * 8) * 0.12 * p.sniff,
    );
    pose(
      s,
      'head',
      -p.sniff * 0.25 + p.alert * 0.15,
      reduced ? 0 : Math.sin(time * 0.7) * 0.1 * (1 - p.sniff),
    );
    pose(s, 'jaw', reduced ? 0.12 : (0.14 + Math.sin(time * 12) * 0.05) * happy);
    tongue.visible = happy > 0.4 && p.sniff < 0.5;
    pose(
      s,
      'earL',
      -p.alert * 0.3 + (reduced ? 0 : Math.max(0, Math.sin(time * 0.9 + 2) - 0.96) * 5),
    );
    pose(s, 'earR', -p.alert * 0.25);
    const wagging = reduced ? 0 : Math.sin(time * 13);
    pose(s, 'tail1', -p.alert * 0.3, 0, wagging * (0.35 * happy + 0.05));
    pose(s, 'tail2', 0, 0, wagging * 0.2 * happy);
  };
  return creature;
}

const SILVER = 0x9c978d;
const STRIPE = 0x4a4640;
const WHITE = 0xf2eee6;

function catAnatomy(): { bones: BoneSpec[]; parts: Part[] } {
  const bones: BoneSpec[] = [
    { name: 'pelvis', at: [0, 0.2, -0.09] },
    { name: 'chest', parent: 'pelvis', at: [0, 0.21, 0.06] },
    { name: 'neck', parent: 'chest', at: [0, 0.24, 0.12] },
    { name: 'head', parent: 'neck', at: [0, 0.31, 0.16] },
  ];
  const parts: Part[] = [
    {
      shape: { kind: 'ellipsoid', c: [0, 0.2, 0.05], r: [0.058, 0.068, 0.085] },
      bone: 'chest',
      colour: SILVER,
    },
    {
      shape: { kind: 'cone', a: [0, 0.21, 0.02], b: [0, 0.215, -0.09], ra: 0.056, rb: 0.058 },
      bone: 'pelvis',
      colour: SILVER,
      blend: 0.04,
    },
    {
      shape: { kind: 'ellipsoid', c: [0, 0.21, -0.1], r: [0.058, 0.064, 0.07] },
      bone: 'pelvis',
      colour: SILVER,
      blend: 0.03,
    },
    {
      shape: { kind: 'cone', a: [0, 0.22, 0.09], b: [0, 0.3, 0.155], ra: 0.042, rb: 0.036 },
      bone: 'neck',
      colour: SILVER,
      blend: 0.03,
    },
    // A round head with a short muzzle and whisker pads: unmistakably a cat.
    {
      shape: { kind: 'ellipsoid', c: [0, 0.325, 0.17], r: [0.052, 0.046, 0.048] },
      bone: 'head',
      colour: SILVER,
      blend: 0.02,
    },
    ...pair((s) => ({
      shape: { kind: 'ellipsoid', c: [s * 0.016, 0.307, 0.208], r: [0.02, 0.016, 0.017] },
      bone: 'head',
      colour: WHITE,
      blend: 0.01,
    })),
    ...pair((s) => ({
      shape: {
        kind: 'cone',
        a: [s * 0.03, 0.355, 0.165],
        b: [s * 0.045, 0.405, 0.16],
        ra: 0.022,
        rb: 0.003,
      },
      bone: 'head',
      colour: SILVER,
      blend: 0.008,
    })),
    paint([0, 0.18, 0.11], [0.04, 0.06, 0.04], WHITE, 0.015),
    paint([0, 0.3, 0.2], [0.035, 0.03, 0.03], WHITE, 0.01),
    ...[-0.06, -0.02, 0.02].map((z) => paint([0, 0.27, z], [0.07, 0.016, 0.012], STRIPE, 0.012)),
    paint([0, 0.27, -0.1], [0.07, 0.016, 0.012], STRIPE, 0.012),
    paint([0, 0.37, 0.17], [0.012, 0.02, 0.03], STRIPE, 0.008),
    ...pair((s) => paint([s * 0.03, 0.37, 0.16], [0.008, 0.016, 0.025], STRIPE, 0.006)),
  ];
  const front = legPair({
    name: 'arm',
    parent: 'chest',
    top: [0.036, 0.19, 0.08],
    middle: [0.038, 0.11, 0.085],
    low: [0.038, 0.04, 0.09],
    paw: [0.038, 0.014, 0.1],
    radii: [0.022, 0.015, 0.013, 0.012],
    pawSize: [0.017, 0.014, 0.022],
    colour: SILVER,
  });
  const hind = legPair({
    name: 'leg',
    parent: 'pelvis',
    top: [0.04, 0.2, -0.1],
    middle: [0.044, 0.12, -0.06],
    low: [0.044, 0.06, -0.12],
    paw: [0.044, 0.014, -0.1],
    radii: [0.028, 0.016, 0.012, 0.012],
    pawSize: [0.017, 0.014, 0.022],
    colour: SILVER,
    muscle: { centre: [0.04, 0.18, -0.1], r: [0.028, 0.05, 0.045] },
  });
  // The tail stands up and hooks over at the tip, the cat's greeting.
  const tail = chain(
    'tail',
    'pelvis',
    [
      [0, 0.23, -0.15],
      [0, 0.31, -0.2],
      [0, 0.42, -0.215],
      [0, 0.5, -0.2],
      [0.01, 0.535, -0.16],
    ],
    () => 0.016,
    SILVER,
    0.008,
  );
  const socks = [
    ...pair((s) => paint([s * 0.038, 0.02, 0.1], [0.02, 0.03, 0.028], WHITE, 0.008)),
    ...pair((s) => paint([s * 0.044, 0.02, -0.1], [0.02, 0.035, 0.028], WHITE, 0.008)),
    ...[0.3, 0.38, 0.46].map((y) => paint([0, y, -0.21], [0.03, 0.012, 0.03], STRIPE, 0.008)),
    paint([0.01, 0.535, -0.16], [0.02, 0.02, 0.02], STRIPE, 0.008),
  ];
  return {
    bones: [...bones, ...front.bones, ...hind.bones, ...tail.bones],
    parts: [...parts, ...front.parts, ...hind.parts, ...tail.parts, ...socks],
  };
}

export function buildCat(): Creature {
  const s = sculpt({
    id: 'cat',
    ...catAnatomy(),
    cell: 0.0045,
    roughness: 0.9,
    skinSoftness: 0.018,
    fur: {
      colour: 0xffffff,
      tipLift: 1.3,
      length: 0.013,
      density: 520,
      droop: 0.25,
      comb: [0, 0, -0.4],
    },
  });
  s.root.add(contactShadow(0.09, 0.2));
  const shine = eyeshineMaterial(0xb6f05a);
  face(s, {
    eyes: [0, 0.333, 0.203],
    spread: 0.024,
    radius: 0.0155,
    iris: 0x9fbf3a,
    white: 0x6a7a2a,
    slit: true,
    nose: [0, 0.318, 0.218],
    noseSize: [0.008, 0.006, 0.005],
    shine,
    noseMaterial: PINK,
  });
  // Whiskers fan from the pads.
  const head = s.bones.head!;
  const origin = new THREE.Vector3();
  head.getWorldPosition(origin);
  const whisker = new THREE.LineBasicMaterial({ color: 0xf4f0e8, transparent: true, opacity: 0.8 });
  const points: THREE.Vector3[] = [];
  for (const side of [1, -1]) {
    for (let w = 0; w < 3; w += 1) {
      points.push(
        new THREE.Vector3(side * 0.02, 0.305 - w * 0.004, 0.215).sub(origin),
        new THREE.Vector3(side * 0.1, 0.31 - w * 0.02, 0.2 - w * 0.01).sub(origin),
      );
    }
  }
  head.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(points), whisker));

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
    phase += dt * 10 * p.walk;
    walkLegs(s, phase, p.walk);
    pose(s, 'neck', p.sniff * 0.8 - p.alert * 0.2);
    pose(s, 'head', -p.sniff * 0.2, reduced ? 0 : Math.sin(time * 0.6) * 0.15);
    // A cat's tail sways slowly from the root and twitches at the tip; it never wags.
    pose(s, 'tail1', 0, 0, reduced ? 0 : Math.sin(time * 1.4) * 0.12);
    pose(s, 'tail4', reduced ? 0 : Math.sin(time * 3.1) * 0.15);
  };
  return creature;
}
