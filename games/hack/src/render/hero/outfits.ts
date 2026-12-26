import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  ellipsoid,
  joint,
  lathe,
  limb,
  part,
  sculpt,
  surface,
  taperedTube,
} from '../creatures/kit';
import { knit, leather } from '../textures/surfaces';
import type { Part } from '../sculpt/sdf';
import { clothMaterial, HEAD_RADIUS, type BodyColours, type HeroBody } from './body';
import type { HeroLook, RoleId } from './look';

/**
 * The six roles' clothes and kit. Each role must read from above at gameplay distance by its
 * silhouette alone: the Tourist's sun hat, the Caver's hard hat and pick, the Brawler's broad
 * shoulders and great sword, the Knight's plume and shield, the Hunter's bow and fur collar, the
 * Mage's tall bent hat and long robe.
 */

export interface Outfit {
  colours: BodyColours;
  dress(body: HeroBody, look: HeroLook): void;
}

const leatherMaps = () => leather();
function leatherMaterial(colour: number): THREE.MeshStandardMaterial {
  const maps = leatherMaps();
  return surface({ colour, roughness: 0.6, map: maps.map, normalMap: maps.normalMap });
}
const metal = (colour: number, roughness = 0.35) => surface({ colour, roughness, metalness: 0.85 });
const wood = surface({ colour: 0x6a4a2e, roughness: 0.75 });

/** A belt with a buckle at the waist. */
function belt(body: HeroBody, colour = 0x3a2616, y = 0.03): void {
  const strap = part(
    new THREE.TorusGeometry(0.117 * body.width, 0.014, 8, 40),
    leatherMaterial(colour),
    [0, y, 0],
  );
  strap.rotation.x = Math.PI / 2;
  strap.scale.y = 0.8;
  body.torso.add(strap);
  body.torso.add(
    part(new RoundedBoxGeometry(0.038, 0.03, 0.012, 2, 0.004), metal(0xb39250, 0.3), [
      0,
      y,
      0.096 * body.width,
    ]),
  );
}

/** A backpack with a flap, two straps and a bedroll on top: everybody carries one. */
function backpack(body: HeroBody, colour: number): THREE.Group {
  const pack = joint([0, 0.16, -0.12 * body.width]);
  const canvas = clothMaterial(colour, 0.95);
  pack.add(part(new RoundedBoxGeometry(0.2, 0.22, 0.11, 4, 0.03), canvas, [0, 0, -0.04]));
  const flap = part(
    new RoundedBoxGeometry(0.205, 0.1, 0.03, 3, 0.012),
    leatherMaterial(0x5a3a22),
    [0, 0.07, 0.0],
  );
  flap.position.z = -0.0;
  flap.position.y = 0.065;
  flap.translateZ(-0.09 + 0.02);
  pack.add(flap);
  pack.add(part(new RoundedBoxGeometry(0.12, 0.08, 0.04, 2, 0.012), canvas, [0, -0.05, -0.105]));
  const roll = part(
    new THREE.CylinderGeometry(0.042, 0.042, 0.24, 18),
    clothMaterial(0xb7a27a),
    [0, 0.135, -0.04],
  );
  roll.rotation.z = Math.PI / 2;
  pack.add(roll);
  for (const side of [1, -1]) {
    const tie = part(new THREE.TorusGeometry(0.044, 0.006, 6, 18), leatherMaterial(0x3e2818), [
      side * 0.07,
      0.135,
      -0.04,
    ]);
    tie.rotation.y = Math.PI / 2;
    pack.add(tie);
    const strap = part(
      taperedTube(
        [
          new THREE.Vector3(side * 0.07, 0.11, 0.02),
          new THREE.Vector3(side * 0.075, 0.14, 0.1),
          new THREE.Vector3(side * 0.08, 0.07, 0.2 * body.width),
          new THREE.Vector3(side * 0.085, -0.08, 0.205 * body.width),
        ],
        () => 0.011,
        16,
        6,
      ),
      leatherMaterial(0x4a3020),
    );
    strap.scale.set(1, 1, 1);
    pack.add(strap);
  }
  body.torso.add(pack);
  return pack;
}

function scarf(body: HeroBody, colour: number): void {
  const maps = knit();
  const wool = surface({ colour, roughness: 0.95, map: maps.map, normalMap: maps.normalMap });
  const wrap = part(new THREE.TorusGeometry(0.075, 0.034, 12, 32), wool, [
    0,
    body.neckTop - 0.025,
    0.005,
  ]);
  wrap.rotation.x = Math.PI / 2;
  wrap.scale.set(1.05, 1, 1);
  body.torso.add(wrap);
  body.torso.add(
    part(
      taperedTube(
        [
          new THREE.Vector3(0.04, body.neckTop - 0.03, 0.07),
          new THREE.Vector3(0.06, body.neckTop - 0.1, 0.1),
          new THREE.Vector3(0.055, body.neckTop - 0.2, 0.105),
        ],
        () => 0.02,
        10,
        8,
      ),
      wool,
    ),
  );
}

function hardHat(body: HeroBody): void {
  // A faint self-light keeps the hat yellow from above, where the lantern below never reaches.
  const shell = surface({
    colour: 0xc99a2c,
    roughness: 0.42,
    emissive: 0x6a4a10,
    emissiveIntensity: 0.35,
  });
  // Sits high on the crown: the brim must clear the eyebrows or the camera loses the face.
  const hat = joint([0, 0.055, -0.02]);
  hat.scale.setScalar(0.92);
  const dome = part(
    lathe(
      [
        [0.0, 0.215],
        [0.06, 0.208],
        [0.12, 0.175],
        [0.162, 0.115],
        [0.176, 0.05],
        [0.178, 0.03],
      ],
      36,
    ),
    shell,
  );
  hat.add(dome);
  hat.add(part(new THREE.CylinderGeometry(0.2, 0.205, 0.014, 36), shell, [0, 0.032, 0.012]));
  // The headlamp died years ago; it stays as a detail, never as a light.
  const lampBody = part(
    new THREE.CylinderGeometry(0.022, 0.025, 0.026, 18),
    metal(0x3a3a38),
    [0, 0.1, 0.165],
  );
  lampBody.rotation.x = Math.PI / 2;
  hat.add(lampBody);
  const lens = part(
    new THREE.CircleGeometry(0.019, 18),
    surface({ colour: 0x6a7480, roughness: 0.1, metalness: 0.6 }),
    [0, 0.1, 0.179],
    { cast: false },
  );
  hat.add(lens);
  body.head.add(hat);
}

function sunHat(body: HeroBody): void {
  const straw = surface({ colour: 0xd8bf82, roughness: 0.85, normalMap: knit().normalMap });
  const hat = joint([0, 0.06, -0.01]);
  hat.add(
    part(
      lathe(
        [
          [0.0, 0.13],
          [0.07, 0.128],
          [0.12, 0.1],
          [0.135, 0.04],
          [0.14, 0.0],
        ],
        36,
      ),
      straw,
    ),
  );
  const brim = part(
    sculpt(
      lathe(
        [
          [0.13, 0.0],
          [0.2, -0.012],
          [0.27, -0.04],
          [0.275, -0.05],
          [0.13, -0.006],
        ],
        48,
      ),
      (p) => {
        p.y += Math.sin(Math.atan2(p.z, p.x) * 2) * 0.012;
      },
    ),
    surface({ colour: 0xd8bf82, roughness: 0.85, side: THREE.DoubleSide }),
  );
  hat.add(brim);
  const band = part(
    new THREE.CylinderGeometry(0.137, 0.14, 0.03, 36, 1, true),
    surface({ colour: 0x2b6a6e, roughness: 0.7, side: THREE.DoubleSide }),
    [0, 0.018, 0],
  );
  hat.add(band);
  body.head.add(hat);
}

function knightHelm(body: HeroBody, plume: number): void {
  const steel = metal(0x9aa0a6, 0.3);
  const helm = joint([0, 0.035, -0.01]);
  helm.add(
    part(
      new THREE.SphereGeometry(HEAD_RADIUS * 1.14, 36, 24, 0, Math.PI * 2, 0, Math.PI * 0.55),
      steel,
      [0, 0.0, 0],
    ),
  );
  const rim = part(
    new THREE.TorusGeometry(HEAD_RADIUS * 1.12, 0.012, 8, 40),
    metal(0xb08a3e, 0.3),
    [0, 0.02, 0],
  );
  rim.rotation.x = Math.PI / 2;
  helm.add(rim);
  // Cheek guards: open face, because the face is how players recognise their hero.
  for (const side of [1, -1]) {
    const guard = part(ellipsoid(0.012, 0.062, 0.055), steel, [
      side * HEAD_RADIUS * 1.06,
      -0.035,
      0.015,
    ]);
    guard.rotation.y = side * 0.25;
    helm.add(guard);
  }
  helm.add(
    part(new THREE.CylinderGeometry(0.014, 0.02, 0.06, 12), metal(0xb08a3e, 0.3), [
      0,
      HEAD_RADIUS * 1.16,
      0,
    ]),
  );
  for (let i = 0; i < 5; i += 1) {
    const spread = (i - 2) * 0.012;
    helm.add(
      part(
        taperedTube(
          [
            new THREE.Vector3(spread, HEAD_RADIUS * 1.2, 0.0),
            new THREE.Vector3(spread * 1.5, HEAD_RADIUS * 1.55, -0.06),
            new THREE.Vector3(spread * 2, HEAD_RADIUS * 1.5, -0.2),
            new THREE.Vector3(spread * 2.4, HEAD_RADIUS * 1.15, -0.3),
          ],
          (t) => 0.026 * Math.sin(Math.PI * (0.15 + t * 0.85)) + 0.003,
          18,
          8,
        ),
        surface({ colour: plume, roughness: 0.9 }),
      ),
    );
  }
  body.head.add(helm);
}

/** The Mage's staff: a knotted shaft with a pale stone caught in its crown. */
function staff(): THREE.Group {
  const group = new THREE.Group();
  const timber = surface({ colour: 0x4a3420, roughness: 0.8 });
  group.add(
    part(
      taperedTube(
        [
          new THREE.Vector3(0, -0.36, 0),
          new THREE.Vector3(0.01, 0.1, 0),
          new THREE.Vector3(-0.008, 0.5, 0),
          new THREE.Vector3(0, 0.7, 0),
        ],
        (t) => 0.013 - t * 0.003,
        24,
        8,
      ),
      timber,
    ),
  );
  for (const side of [1, -1]) {
    group.add(
      part(
        taperedTube(
          [
            new THREE.Vector3(0, 0.66, 0),
            new THREE.Vector3(side * 0.035, 0.73, 0.01),
            new THREE.Vector3(side * 0.02, 0.79, 0),
          ],
          () => 0.007,
          10,
          6,
        ),
        timber,
      ),
    );
  }
  group.add(
    part(
      new THREE.IcosahedronGeometry(0.024, 0),
      surface({ colour: 0xbfe6ff, roughness: 0.1, emissive: 0x5aa8d8, emissiveIntensity: 0.9 }),
      [0, 0.765, 0],
      { cast: false },
    ),
  );
  return group;
}

/** A coil of rope strapped to the side of a pack. */
function ropeOnPack(): THREE.Group {
  const group = new THREE.Group();
  const rope = surface({ colour: 0x9a8458, roughness: 0.95 });
  for (let i = 0; i < 3; i += 1) {
    const loop = part(new THREE.TorusGeometry(0.055 - i * 0.004, 0.011, 8, 24), rope, [
      0,
      0,
      i * 0.018,
    ]);
    group.add(loop);
  }
  return group;
}

function mageHat(body: HeroBody, colour: number): void {
  const felt = clothMaterial(colour, 0.95);
  const hat = joint([0, 0.07, -0.01]);
  hat.add(
    part(
      sculpt(
        lathe(
          [
            [0.16, 0.0],
            [0.27, -0.025],
            [0.29, -0.035],
            [0.16, -0.012],
          ],
          48,
        ),
        (p) => {
          p.y += Math.sin(Math.atan2(p.z, p.x) * 3 + 1) * 0.01;
        },
      ),
      clothMaterial(colour, 0.95),
    ),
  );
  // A tall cone that bends back near the tip, the Mage's silhouette from any angle.
  hat.add(
    part(
      taperedTube(
        [
          new THREE.Vector3(0, -0.01, 0),
          new THREE.Vector3(0, 0.12, -0.01),
          new THREE.Vector3(0.0, 0.25, -0.04),
          new THREE.Vector3(0.02, 0.33, -0.12),
          new THREE.Vector3(0.03, 0.31, -0.2),
        ],
        (t) => 0.152 * Math.pow(1 - t, 1.35) + 0.008,
        28,
        28,
      ),
      felt,
    ),
  );
  const band = part(
    new THREE.TorusGeometry(0.15, 0.012, 8, 40),
    surface({ colour: 0xc6a24a, roughness: 0.35, metalness: 0.7 }),
    [0, 0.02, 0],
  );
  band.rotation.x = Math.PI / 2;
  hat.add(band);
  hat.add(
    part(
      star(0.03),
      surface({
        colour: 0xf0d27a,
        roughness: 0.3,
        metalness: 0.6,
        emissive: 0x6a5010,
        emissiveIntensity: 0.4,
      }),
      [0, 0.07, 0.13],
    ),
  );
  body.head.add(hat);
}

/** A five-pointed star plate, for clasps and badges. */
function star(radius: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  for (let i = 0; i <= 10; i += 1) {
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const r = i % 2 === 0 ? radius : radius * 0.45;
    if (i === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  return new THREE.ExtrudeGeometry(shape, {
    depth: 0.006,
    bevelEnabled: true,
    bevelSize: 0.002,
    bevelThickness: 0.002,
    bevelSegments: 1,
  });
}

/**
 * The Hunter's hooded leather cloak: a hood up around the face, open at the front, and a cloak
 * that hangs from the shoulders to the knees, open down the front so the jerkin shows.
 */
function hoodedCloak(body: HeroBody, colour: number): void {
  const hide = leatherMaterial(colour);
  const inside = surface({ colour: 0x3a2618, roughness: 0.9, side: THREE.BackSide });
  // The cloak: a lathe round the back only, flaring from the collar to the knees.
  const profile = [
    [0.08, 0.31],
    [0.13, 0.27],
    [0.15, 0.18],
    [0.17, 0.0],
    [0.19, -0.16],
  ].map(([r, y]) => new THREE.Vector2(r! * body.width, y!));
  const opening = Math.PI * 0.55;
  // A lathe's angle 0 faces the front (+z): start past half the opening and stop short of it.
  const cloak = new THREE.LatheGeometry(profile, 36, opening / 2, Math.PI * 2 - opening);
  body.torso.add(part(cloak, hide));
  body.torso.add(part(cloak, inside, [0, 0, 0], { cast: false }));
  // A clasp at the collar.
  body.torso.add(
    part(
      new THREE.CylinderGeometry(0.016, 0.016, 0.008, 16),
      metal(0xa8863e, 0.3),
      [0, 0.29, 0.082],
    ).rotateX(Math.PI / 2),
  );
  // The hood: a deep, soft shell round the head, open at the face, falling onto the shoulders,
  // with a loose point at the back. One double-sided shell, so there is no inner layer to flicker.
  const hoodCloth = surface({ colour, roughness: 0.8, side: THREE.DoubleSide });
  const hood = part(
    sculpt(
      new THREE.SphereGeometry(
        HEAD_RADIUS * 1.26,
        40,
        28,
        Math.PI * 0.72,
        Math.PI * 1.56,
        0,
        Math.PI * 0.86,
      ),
      (p) => {
        // Widen towards the shoulders and pull a point out at the back of the crown.
        if (p.y < 0) p.multiplyScalar(1 + -p.y * 0.9);
        if (p.z < 0 && p.y > 0.02) p.z -= (p.y - 0.02) * 0.55;
      },
    ),
    hoodCloth,
    [0, 0.012, -0.012],
  );
  body.head.add(hood);
  // The hood's rolled edge framing the face.
  const rim = part(
    new THREE.TorusGeometry(HEAD_RADIUS * 1.12, 0.016, 8, 36, Math.PI * 1.25),
    hide,
    [0, -0.005, 0.07],
  );
  rim.rotation.set(0, 0, -Math.PI * 0.125);
  body.head.add(rim);
}

/** A steel collar over the mail, for the Knight. */
function gorget(body: HeroBody): void {
  const collar = part(
    lathe(
      [
        [0.07, 0.25],
        [0.105, 0.272],
        [0.095, 0.3],
        [0.06, 0.31],
      ],
      32,
    ),
    metal(0x9aa0a6, 0.3),
  );
  collar.scale.z = 0.88;
  body.torso.add(collar);
}

/** Leather bracers on both forearms. */
function bracers(body: HeroBody, colour: number): void {
  for (const elbow of [body.elbows.left, body.elbows.right]) {
    elbow.add(
      part(
        new THREE.CylinderGeometry(0.034, 0.038, 0.075, 16),
        leatherMaterial(colour),
        [0, -0.095, 0.002],
      ),
    );
    for (const y of [-0.075, -0.115])
      elbow.add(
        part(new THREE.TorusGeometry(0.037, 0.004, 6, 20), metal(0x8a7a5a, 0.4), [
          0,
          y,
          0.002,
        ]).rotateX(Math.PI / 2),
      );
  }
}

/** Pouches on a belt: the small things an explorer carries. */
function pouches(body: HeroBody, colour: number, count: number): void {
  for (let i = 0; i < count; i += 1) {
    const angle = 0.5 + i * 0.55;
    const pouch = part(
      new RoundedBoxGeometry(0.05, 0.055, 0.03, 2, 0.01),
      leatherMaterial(colour),
      [Math.sin(angle) * 0.108 * body.width, 0.0, Math.cos(angle) * 0.09],
    );
    pouch.rotation.y = angle;
    body.torso.add(pouch);
  }
}

export function pickAxe(): THREE.Group {
  const tool = new THREE.Group();
  tool.add(part(limb(0.46, 0.012, 0.011, 10), wood, [0, 0.23, 0]));
  tool.add(
    part(
      taperedTube(
        [
          new THREE.Vector3(-0.15, -0.03, 0),
          new THREE.Vector3(-0.06, 0.012, 0),
          new THREE.Vector3(0.0, 0.02, 0),
          new THREE.Vector3(0.06, 0.012, 0),
          new THREE.Vector3(0.15, -0.03, 0),
        ],
        (t) => 0.018 * (1 - Math.abs(t - 0.5) * 1.6) + 0.003,
        20,
        8,
      ),
      metal(0x5d5a55, 0.5),
      [0, 0.225, 0],
    ),
  );
  return tool;
}

function iceBox(): THREE.Group {
  const box = new THREE.Group();
  box.add(
    part(
      new RoundedBoxGeometry(0.11, 0.075, 0.07, 3, 0.014),
      surface({ colour: 0xb9c2c4, roughness: 0.55 }),
      [0, 0, 0],
    ),
  );
  box.add(
    part(
      new RoundedBoxGeometry(0.115, 0.022, 0.075, 3, 0.008),
      surface({ colour: 0x2f6e9a, roughness: 0.45 }),
      [0, 0.046, 0],
    ),
  );
  const handle = part(
    new THREE.TorusGeometry(0.032, 0.005, 6, 16, Math.PI),
    surface({ colour: 0x2f6e9a, roughness: 0.45 }),
    [0, 0.056, 0],
  );
  box.add(handle);
  return box;
}

export function camera(): THREE.Group {
  const cam = new THREE.Group();
  cam.add(
    part(
      new RoundedBoxGeometry(0.1, 0.06, 0.04, 3, 0.01),
      surface({ colour: 0x24272b, roughness: 0.45 }),
      [0, 0, 0],
    ),
  );
  cam.add(
    part(
      new RoundedBoxGeometry(0.03, 0.012, 0.03, 2, 0.004),
      surface({ colour: 0x2f3338, roughness: 0.4 }),
      [-0.03, 0.035, 0],
    ),
  );
  const lens = part(
    new THREE.CylinderGeometry(0.022, 0.024, 0.04, 20),
    metal(0x3a3c40, 0.3),
    [0.01, 0, 0.035],
  );
  lens.rotation.x = Math.PI / 2;
  cam.add(lens);
  cam.add(
    part(
      new THREE.CircleGeometry(0.017, 20),
      surface({ colour: 0x1a2a3a, roughness: 0.05, metalness: 0.5 }),
      [0.01, 0, 0.056],
      { cast: false },
    ),
  );
  cam.add(
    part(
      new RoundedBoxGeometry(0.026, 0.016, 0.006, 2, 0.003),
      surface({ colour: 0xeef2f5, roughness: 0.2, emissive: 0x334455, emissiveIntensity: 0.3 }),
      [-0.03, 0.017, 0.022],
    ),
  );
  return cam;
}

function greatSword(): THREE.Group {
  const sword = new THREE.Group();
  const blade = part(
    sculpt(new THREE.BoxGeometry(0.045, 0.5, 0.012, 1, 8, 1), (p) => {
      const t = (p.y + 0.25) / 0.5;
      if (t > 0.85) p.x *= 1 - ((t - 0.85) / 0.15) * 0.95;
    }),
    metal(0xb8bec4, 0.25),
    [0, 0.25, 0],
  );
  sword.add(blade);
  sword.add(
    part(new RoundedBoxGeometry(0.16, 0.022, 0.03, 2, 0.008), metal(0x8a6a2a, 0.35), [0, 0, 0]),
  );
  sword.add(part(limb(0.13, 0.014, 0.014, 10), leatherMaterial(0x3a2218), [0, 0, 0]));
  sword.add(part(new THREE.SphereGeometry(0.02, 12, 10), metal(0x8a6a2a, 0.35), [0, -0.14, 0]));
  return sword;
}

function roundShield(colour: number): THREE.Group {
  const shield = new THREE.Group();
  const face = part(
    sculpt(new THREE.CylinderGeometry(0.15, 0.15, 0.03, 40, 1), (p) => {
      if (p.y > 0) p.y += 0.02 * (1 - (p.x * p.x + p.z * p.z) / 0.0225);
    }),
    clothMaterial(colour, 0.7),
  );
  shield.add(face);
  const rim = part(new THREE.TorusGeometry(0.15, 0.012, 8, 40), metal(0x8a8f94, 0.35));
  rim.rotation.x = Math.PI / 2;
  shield.add(rim);
  shield.add(
    part(
      new THREE.SphereGeometry(0.04, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      metal(0xb08a3e, 0.3),
      [0, 0.03, 0],
    ),
  );
  return shield;
}

function bow(): THREE.Group {
  const group = new THREE.Group();
  const limbCurve = [
    new THREE.Vector3(0, -0.36, -0.04),
    new THREE.Vector3(0, -0.2, 0.03),
    new THREE.Vector3(0, 0, 0.05),
    new THREE.Vector3(0, 0.2, 0.03),
    new THREE.Vector3(0, 0.36, -0.04),
  ];
  group.add(
    part(
      taperedTube(limbCurve, (t) => 0.015 + Math.sin(t * Math.PI) * 0.008, 30, 8),
      surface({ colour: 0x5a3a20, roughness: 0.7 }),
    ),
  );
  const stringGeometry = new THREE.BufferGeometry().setFromPoints([limbCurve[0]!, limbCurve[4]!]);
  group.add(new THREE.Line(stringGeometry, new THREE.LineBasicMaterial({ color: 0x8a8070 })));
  return group;
}

function quiver(): THREE.Group {
  const group = new THREE.Group();
  group.add(part(limb(0.26, 0.038, 0.034, 16), leatherMaterial(0x6a3e22), [0, 0.13, 0]));
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    const x = Math.cos(a) * 0.018;
    const z = Math.sin(a) * 0.018;
    group.add(part(new THREE.CylinderGeometry(0.004, 0.004, 0.1, 6), wood, [x, 0.17, z]));
    const fletch = part(
      new THREE.ConeGeometry(0.012, 0.05, 3),
      surface({ colour: i % 2 ? 0xc9c1ad : 0x9a3a2a, roughness: 0.8 }),
      [x, 0.23, z],
    );
    fletch.rotation.x = Math.PI;
    group.add(fletch);
  }
  return group;
}

function wands(): THREE.Group {
  const group = new THREE.Group();
  const kinds = [0xd9d0b8, 0x2a2a2a, 0x7a5a3a];
  kinds.forEach((colour, i) => {
    const wand = part(
      limb(0.16, 0.007, 0.005, 8),
      surface({ colour, roughness: 0.4, metalness: i === 1 ? 0.3 : 0 }),
      [i * 0.016 - 0.016, 0.12, 0],
    );
    wand.rotation.z = (i - 1) * 0.12;
    group.add(wand);
  });
  group.add(
    part(new RoundedBoxGeometry(0.07, 0.06, 0.03, 2, 0.01), leatherMaterial(0x4a2e1c), [0, 0.0, 0]),
  );
  return group;
}

/** A robe from chest to ankles, wide at the hem: sculpted, so it flows out of the body. */
function robeVolume(colour: number, trim: number): (w: number) => Part[] {
  return (w) => [
    {
      shape: {
        kind: 'frustum',
        a: [0, 0.03, 0],
        b: [0, 0.52, 0],
        ra: 0.2 * w,
        rb: 0.112 * w,
        round: 0.01,
      },
      bone: 'hips',
      colour,
      blend: 0.03,
    },
    {
      shape: {
        kind: 'frustum',
        a: [0, 0.03, 0],
        b: [0, 0.06, 0],
        ra: 0.207 * w,
        rb: 0.2 * w,
        round: 0.008,
      },
      bone: 'hips',
      colour: trim,
      blend: 0.004,
    },
  ];
}

/** A tunic that flares over the hips to mid-thigh. */
function tunicVolume(colour: number): (w: number) => Part[] {
  return (w) => [
    {
      shape: {
        kind: 'frustum',
        // Ends at the top of the thigh: below it the legs must read as trousers, not a dress.
        a: [0, 0.335, 0],
        b: [0, 0.5, 0],
        ra: 0.126 * w,
        rb: 0.108 * w,
        round: 0.01,
      },
      bone: 'hips',
      colour,
      blend: 0.015,
    },
  ];
}

/** A few big flowers dotted over the Tourist's shirt, painted into the sculpt. */
function flowerPaint(colour: number): (w: number) => Part[] {
  const spots: [number, number, number][] = [
    [0.06, 0.6, 0.08],
    [-0.07, 0.52, 0.08],
    [0.0, 0.47, 0.1],
    [0.1, 0.5, 0.02],
    [-0.09, 0.62, 0.0],
    [0.04, 0.55, -0.08],
    [-0.05, 0.6, -0.08],
    [0.11, 0.62, -0.02],
  ];
  return (w) =>
    spots.map(
      ([x, y, z]) =>
        ({
          shape: { kind: 'ellipsoid', c: [x * w, y, z], r: [0.024, 0.024, 0.024] },
          bone: '',
          colour,
          paint: true,
          soft: 0.006,
        }) satisfies Part,
    );
}

/**
 * A sleeveless jerkin or vest over the shirt, a little proud of it, with the layer underneath
 * (`under`) showing down the front opening.
 */
function vestVolume(
  colour: number,
  opening: number,
  under: number,
  widen = 1,
): (w: number) => Part[] {
  return (w) => [
    {
      shape: { kind: 'ellipsoid', c: [0, 0.585, 0.012], r: [0.128 * w * widen, 0.1, 0.091] },
      bone: 'torso',
      colour,
      blend: 0.012,
    },
    {
      shape: {
        kind: 'frustum',
        a: [0, 0.43, 0],
        b: [0, 0.56, 0.004],
        ra: 0.106 * w,
        rb: 0.113 * w,
        round: 0.008,
      },
      bone: 'torso',
      colour,
      blend: 0.01,
    },
    {
      shape: { kind: 'ellipsoid', c: [0, 0.52, 0.11], r: [0.012 + opening, 0.12, 0.03] },
      bone: '',
      colour: under,
      paint: true,
      soft: 0.004,
    },
  ];
}

const combine =
  (...layers: ((w: number) => Part[])[]) =>
  (w: number) =>
    layers.flatMap((layer) => layer(w));

/** A short cape over the shoulders, for the Mage. */
function capeletVolume(colour: number): (w: number) => Part[] {
  return (w) => [
    {
      shape: {
        kind: 'frustum',
        a: [0, 0.58, -0.006],
        b: [0, 0.695, -0.006],
        ra: 0.17 * w,
        rb: 0.075,
        round: 0.012,
      },
      bone: 'torso',
      colour,
      blend: 0.006,
    },
  ];
}

export const OUTFITS: Record<RoleId, (look: HeroLook) => Outfit> = {
  caver: (look) => ({
    colours: {
      shirt: look.coat,
      sleeve: look.coat,
      trousers: look.coat,
      boots: 0x4a2e1a,
      cuffs: 0x8a8a6a,
      // Tan work gloves: the hands read against the dark from the gameplay camera.
      gloves: 0x9a7a52,
      build: { hands: 1.12, forearms: 1.06 },
      extra: vestVolume(0x6b5a3a, 0.028, 0x8a7a5a),
    },
    dress(body) {
      belt(body, 0x2e2016);
      pouches(body, 0x4a3420, 3);
      scarf(body, 0xa83c2c);
      hardHat(body);
      for (const knee of [body.knees.left, body.knees.right]) {
        knee.add(
          part(ellipsoid(0.034, 0.03, 0.014), leatherMaterial(0x2a2a26), [0, -0.005, 0.038]),
        );
      }
      const pack = backpack(body, 0x6b6a48);
      const pick = pickAxe();
      pick.position.set(0.02, -0.2, -0.12);
      pick.rotation.set(0, 0, 0.55);
      pick.scale.setScalar(1.3);
      pack.add(pick);
      const rope = ropeOnPack();
      rope.position.set(0.12, -0.03, -0.04);
      rope.rotation.y = Math.PI / 2;
      pack.add(rope);
      const box = iceBox();
      box.position.set(-0.15 * body.width, 0.02, 0.02);
      box.rotation.y = Math.PI / 2;
      body.torso.add(box);
    },
  }),
  tourist: (look) => ({
    colours: {
      shirt: look.coat,
      sleeve: look.coat,
      trousers: 0x8a6f44,
      boots: 0xb0402e,
      bareForearms: true,
      bareShins: true,
      cuffs: 0x25686e,
      // An open holiday shirt over a white tee: the tee shows down the front.
      extra: combine(flowerPaint(0xf4a7b0), (w) => [
        {
          shape: { kind: 'ellipsoid', c: [0, 0.55, 0.1 * w], r: [0.04, 0.13, 0.03] },
          bone: '',
          colour: 0xf2efe8,
          paint: true,
          soft: 0.004,
        },
      ]),
    },
    dress(body) {
      sunHat(body);
      for (const knee of [body.knees.left, body.knees.right]) {
        knee.add(
          part(
            new THREE.CylinderGeometry(0.035, 0.033, 0.04, 14),
            surface({ colour: 0xf2efe6, roughness: 0.9 }),
            [0, -0.12, 0],
          ),
        );
      }
      const cam = camera();
      cam.position.set(0.0, 0.15, 0.1 * body.width);
      body.torso.add(cam);
      body.torso.add(
        part(
          taperedTube(
            [
              new THREE.Vector3(-0.04, 0.17, 0.1),
              new THREE.Vector3(-0.08, 0.27, 0.06),
              new THREE.Vector3(0.0, 0.29, -0.02),
              new THREE.Vector3(0.08, 0.27, 0.06),
              new THREE.Vector3(0.04, 0.17, 0.1),
            ],
            () => 0.006,
            20,
            6,
          ),
          surface({ colour: 0x1a1a1a, roughness: 0.6 }),
        ),
      );
      body.torso.add(
        part(new RoundedBoxGeometry(0.13, 0.06, 0.05, 3, 0.02), clothMaterial(0xd9573a), [
          0.02,
          0.0,
          0.09 * body.width,
        ]),
      );
      backpack(body, 0x3f6f8a);
    },
  }),
  brawler: (look) => ({
    colours: {
      shirt: look.coat,
      sleeve: look.coat,
      trousers: 0x3a3432,
      boots: 0x3a2418,
      bareForearms: true,
      bareUpperArms: true,
      // Pale wraps on big hands, heavy forearms and broad shoulders: strength reads first.
      gloves: 0xd8ccb0,
      build: { shoulders: 1.38, forearms: 1.28, hands: 1.22 },
      extra: combine(tunicVolume(0x4a2e1c), vestVolume(0x4a2e1c, 0.006, 0x2a1a10, 1.04)),
    },
    dress(body) {
      belt(body, 0x2a1a10, 0.02);
      bracers(body, 0x5a3a22);
      // One heavy pauldron, on the sword side: an asymmetric silhouette, a fighter's.
      body.shoulders.right.add(
        part(
          new THREE.SphereGeometry(0.074 * body.width, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
          leatherMaterial(0x4a2e1c),
          [0, 0.012, 0],
        ),
      );
      body.shoulders.right.add(
        part(
          new THREE.TorusGeometry(0.07 * body.width, 0.006, 6, 24),
          metal(0x8a7a5a, 0.4),
          [0, -0.012, 0],
        ).rotateX(Math.PI / 2),
      );
      // Slung across the back: the hilt over the right shoulder, the blade down to the left hip.
      const sword = greatSword();
      sword.position.set(-0.11 * body.width, 0.33, -0.125 * body.width);
      sword.rotation.set(0, 0, Math.PI + 0.62);
      sword.scale.setScalar(1.3);
      body.torso.add(sword);
      body.torso.add(
        part(
          taperedTube(
            [
              new THREE.Vector3(0.1, 0.25, 0.07),
              new THREE.Vector3(0.0, 0.12, 0.112),
              new THREE.Vector3(-0.12, -0.02, 0.07),
            ],
            () => 0.01,
            12,
            6,
          ),
          leatherMaterial(0x2a1a10),
        ),
      );
    },
  }),
  knight: (look) => {
    const tabard = clothMaterial(look.coat);
    return {
      colours: {
        shirt: look.coat,
        sleeve: 0x5f666d,
        trousers: 0x4a4f55,
        boots: 0x3a2418,
        gloves: 0x5a3a22,
        cuffs: 0x5a3a22,
        build: { shoulders: 1.22, hands: 1.15 },
        extra: tunicVolume(look.coat),
      },
      dress(body) {
        for (const side of [1, -1]) {
          body.torso.add(
            part(new RoundedBoxGeometry(0.15 * body.width, 0.3, 0.014, 3, 0.006), tabard, [
              0,
              0.1,
              side * 0.094,
            ]),
          );
        }
        body.torso.add(
          part(
            star(0.035),
            surface({ colour: 0xe2c26a, roughness: 0.35, metalness: 0.6 }),
            [0, 0.16, 0.104],
          ),
        );
        belt(body, 0x2e1e12, 0.02);
        gorget(body);
        knightHelm(body, 0xb0302a);
        for (const shoulder of [body.shoulders.left, body.shoulders.right]) {
          shoulder.add(
            part(
              new THREE.SphereGeometry(
                0.066 * body.width,
                18,
                12,
                0,
                Math.PI * 2,
                0,
                Math.PI * 0.5,
              ),
              metal(0x9aa0a6, 0.3),
              [0, 0.014, 0],
            ),
          );
          shoulder.add(
            part(
              new THREE.SphereGeometry(
                0.06 * body.width,
                18,
                10,
                0,
                Math.PI * 2,
                0,
                Math.PI * 0.42,
              ),
              metal(0x8a9096, 0.35),
              [0, -0.012, 0],
            ),
          );
        }
        const shield = roundShield(look.coat);
        shield.position.set(0, 0.14, -0.13 * body.width);
        shield.rotation.x = Math.PI / 2;
        shield.scale.setScalar(1.3);
        body.torso.add(shield);
        const scabbard = part(limb(0.32, 0.016, 0.012, 10), leatherMaterial(0x3a2218), [
          0.12 * body.width,
          0.02,
          -0.02,
        ]);
        scabbard.rotation.set(0.5, 0, 0.12);
        body.torso.add(scabbard);
      },
    };
  },
  hunter: (look) => ({
    colours: {
      shirt: look.coat,
      sleeve: 0x6a5238,
      trousers: 0x4a3a2a,
      boots: 0x4a2c18,
      build: { forearms: 1.1, hands: 1.08 },
      extra: combine(tunicVolume(0x5a3e28), vestVolume(0x6a4428, 0.02, look.coat)),
    },
    dress(body) {
      belt(body, 0x3a2414, 0.04);
      pouches(body, 0x4a3020, 2);
      hoodedCloak(body, 0x5a4030);
      bracers(body, 0x4a3020);
      const quiverGroup = quiver();
      quiverGroup.position.set(-0.07, 0.06, -0.15 * body.width);
      quiverGroup.rotation.set(-0.2, 0, -0.45);
      body.torso.add(quiverGroup);
      // The bow is carried in the free hand: the Hunter's silhouette at any distance.
      const bowGroup = bow();
      bowGroup.position.set(0, -0.07, 0.01);
      bowGroup.rotation.set(0, Math.PI / 2, 0);
      bowGroup.scale.setScalar(1.25);
      body.hands.right.add(bowGroup);
    },
  }),
  mage: (look) => ({
    colours: {
      shirt: look.coat,
      sleeve: look.coat,
      trousers: 0x2a2430,
      boots: 0x2a1c18,
      extra: combine(robeVolume(look.coat, 0xc6a24a), capeletVolume(0x3a2438), (w) => [
        {
          shape: { kind: 'ellipsoid', c: [0, 0.46, 0.0], r: [0.13 * w, 0.02, 0.12] },
          bone: '',
          colour: 0xc6a24a,
          paint: true,
          soft: 0.004,
        },
      ]),
    },
    dress(body, look) {
      mageHat(body, look.coat);
      // The staff in the free hand: the Mage's outline from any distance.
      const stick = staff();
      stick.position.set(0, -0.05, 0.012);
      body.hands.right.add(stick);
      const wandSet = wands();
      wandSet.position.set(0.1 * body.width, 0.06, 0.07);
      body.torso.add(wandSet);
      body.torso.add(
        part(
          star(0.022),
          surface({ colour: 0xf0d27a, roughness: 0.3, metalness: 0.6 }),
          [0, 0.27, 0.07],
        ),
      );
      // Wide sleeves that end in a bell, so the arms read as a robe and not a jumper.
      for (const elbow of [body.elbows.left, body.elbows.right]) {
        elbow.add(
          part(
            lathe(
              [
                [0.036, 0.0],
                [0.05, -0.08],
                [0.062, -0.13],
                [0.058, -0.135],
              ],
              20,
            ),
            surface({ colour: look.coat, roughness: 0.9, side: THREE.DoubleSide }),
            [0, 0, 0],
          ),
        );
      }
    },
  }),
};
