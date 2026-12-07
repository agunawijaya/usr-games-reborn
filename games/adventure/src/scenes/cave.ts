import { Group, Vector3 } from 'three';
import type { Rng } from '@usr-games/kit';
import { cut, handCut, rounded, v } from '../paper/cut';
import { rockFace } from '../paper/prints';
import type { PaperStock } from '../paper/materials';
import type { PaperColour } from '../paper/palette';
import { framing } from '../stage/camera';
import { lumpy, RoomBuilder, type PlanPoint } from './builder';
import { arch, dripstone, rock } from './props';
import type { RoomScene } from './room';

/**
 * Scene 3: the first room below the grate. Dark paper, arches layered one behind another so the
 * reader feels inside the rock, dripstones hanging from every arch, boulders on the floor. The
 * nearest arch frames the left of the view: the dwarf's axe strikes it.
 */

interface ArchPlan {
  z: number;
  colour: PaperColour;
  width: number;
  height: number;
  mouthWidth: number;
  mouthHeight: number;
  offset?: number;
  delay: number;
  drips: number;
}

const ARCHES: ArchPlan[] = [
  {
    z: -4.4,
    colour: 'archFar',
    width: 22,
    height: 9,
    mouthWidth: 12.5,
    mouthHeight: 6.6,
    delay: 0.14,
    drips: 5,
  },
  {
    z: -1.8,
    colour: 'archMid',
    width: 22,
    height: 9.5,
    mouthWidth: 11.5,
    mouthHeight: 6.4,
    offset: -0.4,
    delay: 0.2,
    drips: 6,
  },
  {
    z: 1.2,
    colour: 'archNear',
    width: 22,
    height: 10,
    mouthWidth: 11,
    mouthHeight: 6.2,
    offset: 0.3,
    delay: 0.26,
    drips: 5,
  },
  {
    z: 4.2,
    colour: 'archFrame',
    width: 24,
    height: 11,
    mouthWidth: 7.4,
    mouthHeight: 6.0,
    offset: 1.0,
    delay: 0.32,
    drips: 4,
  },
];

export function buildCave(stock: PaperStock, rng: Rng): RoomScene {
  const b = new RoomBuilder(stock, rng.split('cave'));

  const floor = rounded(lumpy(b.rng, 0, -0.5, 11.5, 7.5, 12, 0.1)).map(
    (p) => [p.x, p.y] as PlanPoint,
  );
  b.flap('caveFloor', floor, {
    delay: 0,
    line: 0,
    face: rockFace('cave-floor', false),
    duration: 0.4,
  });
  for (let i = 0; i < 3; i++) {
    const [x, z] = [
      [-3.5, -1],
      [2.5, 2.4],
      [0.6, -3.4],
    ][i]!;
    const patch = rounded(lumpy(b.rng, x!, z!, 2.2, 1.1, 9, 0.2)).map(
      (p) => [p.x, p.y] as PlanPoint,
    );
    b.flap('caveRockDeep', patch, {
      delay: 0.05 + i * 0.03,
      layer: 1,
      line: 0,
      face: rockFace(`cave-patch-${i}`, false),
    });
  }

  // The back wall, with the dark mouth of the passage leading west.
  const wall = arch(
    b,
    'archBack',
    { width: 24, height: 9, mouthWidth: 3.0, mouthHeight: 3.6, offset: -5.6 },
    'cave-back',
  );
  const back = new Group();
  back.add(wall);
  const passage = cut(
    b.stock,
    'ink',
    handCut(rounded([v(-7.4, 0), v(-3.8, 0), v(-3.9, 2.8), v(-5.6, 4.0), v(-7.3, 2.8)]), b.rng),
    { shadows: false },
  );
  passage.position.z = -0.3;
  back.add(passage);
  b.stand(back, { at: [0, -7], delay: 0.08, duration: 0.5, line: 0 });

  ARCHES.forEach((plan, i) => {
    b.stand(arch(b, plan.colour, plan, `cave-arch-${i}`), {
      at: [0, plan.z],
      delay: plan.delay,
      duration: 0.5,
      line: 0,
      crease: 22,
    });
    hangDrips(b, plan, `cave-drips-${i}`);
  });

  const rocks: { at: PlanPoint; w: number; h: number; yaw?: number }[] = [
    { at: [2.7, -0.3], w: 2.5, h: 1.3, yaw: -0.15 },
    { at: [-4.6, -2.8], w: 2.2, h: 1.3, yaw: 0.4 },
    { at: [-1.2, -3.6], w: 1.3, h: 0.75 },
    { at: [5.6, -3.4], w: 1.7, h: 1.1, yaw: -0.5 },
    { at: [-3.4, 1.2], w: 1.1, h: 0.6, yaw: 0.3 },
  ];
  rocks.forEach(({ at, w, h, yaw }, i) => {
    b.stand(rock(b, i % 2 ? 'caveRockDeep' : 'caveRock', 'dripstone', w, h, `cave-rock-${i}`), {
      at,
      yaw,
      delay: 0.42 + i * 0.04,
      duration: 0.36,
      line: 1,
      crease: w * 0.8,
    });
  });
  // Stubby stalagmites rising to meet the drips: a dripstone turned upside down.
  [
    [-6.2, -0.4, 1.4],
    [6.4, 0.4, 1.1],
    [-2.2, -4.2, 0.9],
  ].forEach(([x, z, h], i) => {
    const mite = dripstone(b, 'dripstone', h!, h! * 0.55, `cave-mite-${i}`);
    mite.rotation.z = Math.PI;
    b.stand(mite, { at: [x!, z!], delay: 0.5 + i * 0.04, duration: 0.32, line: 1, crease: 0.4 });
  });

  return {
    id: 'cave',
    page: 'cave',
    title: 'The Arched Cave',
    lines: [
      'Rock closes in on every side, arch behind arch, and stone teeth hang from the roof.',
      'Boulders lie tumbled across the floor.',
    ],
    group: b.group,
    popup: b.popup,
    framing: framing(new Vector3(0, 5.6, 12.8), new Vector3(0.3, 2.0, -2.2)),
    spots: {
      'axe-landing': { at: new Vector3(-1.7, 0, 2.7), yaw: 0.5 },
      'by-the-rocks': { at: new Vector3(1.2, 0, 0.9), yaw: -0.2 },
    },
    marks: {
      // Just right of the boulder's peak, so the reader sees its belt and one boot when it stands.
      dwarf: new Vector3(3.75, 0, -1.0),
      axeStrike: new Vector3(
        ARCHES[3]!.offset! - ARCHES[3]!.mouthWidth / 2 - 0.15,
        3.6,
        ARCHES[3]!.z + 0.06,
      ),
    },
  };
}

/** Dripstones hanging from the inside of an arch's mouth, longest near the middle. */
function hangDrips(b: RoomBuilder, plan: ArchPlan, name: string): void {
  const rng = b.rng.split(name);
  const centre = plan.offset ?? 0;
  for (let i = 0; i < plan.drips; i++) {
    const across = (i + 0.5) / plan.drips - 0.5 + rng.float(-0.05, 0.05);
    const x = centre + across * plan.mouthWidth * 0.85;
    // The mouth's roof follows a half-sine; hang each dripstone from just inside it.
    const roof =
      Math.sin(Math.acos(Math.min(1, Math.abs(across) * 2 * 0.85))) * plan.mouthHeight - 0.08;
    const length = rng.float(0.5, 1.3) * (1 - Math.abs(across));
    b.hang(dripstone(b, 'dripstone', length + 0.3, rng.float(0.25, 0.42), `${name}-${i}`), {
      at: [x, plan.z + 0.05],
      lift: roof,
      delay: plan.delay + 0.18 + i * 0.03,
      duration: 0.34,
      line: 0,
    });
  }
}
