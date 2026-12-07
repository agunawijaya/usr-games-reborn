import { Group, Vector3 } from 'three';
import type { Rng } from '@usr-games/kit';
import { cut, handCut, rounded, v } from '../paper/cut';
import { rockFace } from '../paper/prints';
import type { PaperStock } from '../paper/materials';
import type { PaperColour } from '../paper/palette';
import { framing } from '../stage/camera';
import { buildSnake } from '../actors/snake';
import { lumpy, RoomBuilder, type PlanPoint } from './builder';
import { arch, dripstone, rock } from './props';
import type { RoomScene } from './room';

/**
 * Scene 4: the giant hall. Its arches are taller than the view, so they rise past the top of the
 * frame and the camera tilts up after them; the snake coils across the far way out and rises
 * last, swaying. The scale is the point: everything here is two to three times the first cave.
 */

interface HallArch {
  z: number;
  colour: PaperColour;
  height: number;
  mouthWidth: number;
  mouthHeight: number;
  offset?: number;
  delay: number;
}

const ARCHES: HallArch[] = [
  {
    z: -13,
    colour: 'archBack',
    height: 26,
    mouthWidth: 5.2,
    mouthHeight: 5.6,
    offset: 0.4,
    delay: 0.1,
  },
  {
    z: -9.4,
    colour: 'archFar',
    height: 30,
    mouthWidth: 8.6,
    mouthHeight: 17,
    offset: -0.5,
    delay: 0.16,
  },
  {
    z: -5.4,
    colour: 'archMid',
    height: 32,
    mouthWidth: 10,
    mouthHeight: 20,
    offset: 0.7,
    delay: 0.24,
  },
  {
    z: -1.2,
    colour: 'archNear',
    height: 34,
    mouthWidth: 11.2,
    mouthHeight: 22,
    offset: -0.5,
    delay: 0.32,
  },
  {
    z: 3.6,
    colour: 'archFrame',
    height: 36,
    mouthWidth: 12.4,
    mouthHeight: 23,
    offset: 0.6,
    delay: 0.4,
  },
];

export function buildHall(stock: PaperStock, rng: Rng): RoomScene {
  const b = new RoomBuilder(stock, rng.split('hall'));

  const floor = rounded(lumpy(b.rng, 0, -4, 15, 11, 14, 0.08)).map((p) => [p.x, p.y] as PlanPoint);
  b.flap('caveFloor', floor, {
    delay: 0,
    line: 0,
    face: rockFace('hall-floor', false),
    duration: 0.42,
  });
  for (let i = 0; i < 4; i++) {
    const [x, z] = [
      [-4.8, -3],
      [4.4, -6.4],
      [-1.2, 1.6],
      [3.2, 0.2],
    ][i]!;
    const patch = rounded(lumpy(b.rng, x!, z!, 2.8, 1.4, 9, 0.22)).map(
      (p) => [p.x, p.y] as PlanPoint,
    );
    b.flap('caveRockDeep', patch, {
      delay: 0.04 + i * 0.03,
      layer: 1,
      line: 0,
      face: rockFace(`hall-patch-${i}`, false),
    });
  }

  ARCHES.forEach((plan, i) => {
    const width = plan.mouthWidth + 16;
    const piece = new Group();
    piece.add(arch(b, plan.colour, { ...plan, width }, `hall-arch-${i}`));
    if (i === 0) {
      // Behind the far way out: deeper dark, so the snake's coils stand against black.
      const beyond = cut(
        b.stock,
        'ink',
        handCut(rounded([v(-2.4, 0), v(3.2, 0), v(3.1, 4.6), v(0.4, 6.2), v(-2.3, 4.6)]), b.rng),
        { shadows: false },
      );
      beyond.position.z = -0.4;
      piece.add(beyond);
    }
    // Big arches swing up slowly: the size should be felt in the time they take.
    b.stand(piece, {
      at: [0, plan.z],
      delay: plan.delay,
      duration: 0.62,
      line: i < 2 ? 0 : 1,
      crease: width,
    });
    hangHighDrips(b, plan, `hall-drips-${i}`);
  });

  [
    { at: [-6.4, -4.2] as PlanPoint, w: 3.4, h: 2.2, yaw: 0.4 },
    { at: [7.0, -7.4] as PlanPoint, w: 2.8, h: 1.8, yaw: -0.4 },
    { at: [5.2, 0.6] as PlanPoint, w: 1.8, h: 1.0, yaw: -0.3 },
    { at: [-3.6, -9.6] as PlanPoint, w: 2.2, h: 1.4 },
  ].forEach(({ at, w, h, yaw }, i) => {
    b.stand(rock(b, i % 2 ? 'caveRockDeep' : 'caveRock', 'dripstone', w, h, `hall-rock-${i}`), {
      at,
      yaw,
      delay: 0.48 + i * 0.04,
      duration: 0.4,
      line: 1,
      crease: w * 0.8,
    });
  });

  const snake = buildSnake(b.stock, b.rng.split('snake'), { delay: 0.62, duration: 0.85, line: 2 });
  snake.root.position.set(0.4, 0, -10.6);
  snake.root.scale.setScalar(1.3);
  b.group.add(snake.root);
  b.popup.add(snake);

  return {
    id: 'hall',
    page: 'cave',
    title: 'The Giant Hall',
    lines: [
      'The passage opens into a hall so vast that your lamp cannot find its roof.',
      'Arch beyond arch climbs away into the dark.',
      'A huge green snake lies coiled across the far way out, swaying, tasting the air.',
    ],
    group: b.group,
    popup: b.popup,
    framing: framing(new Vector3(0, 5.0, 17), new Vector3(0.2, 2.4, -6)),
    rising: framing(new Vector3(0, 3.4, 18), new Vector3(0.3, 6.6, -6)),
    // Inside the nearer arches, where the tilted-up view still sees the floor.
    spots: { 'hall-floor': { at: new Vector3(-3.0, 0, -2.6), yaw: 0.35 } },
    animate(now, reducedMotion) {
      snake.animate(now, reducedMotion);
    },
  };
}

/** Dripstones high in the vault: long and few, only seen once the camera looks up. */
function hangHighDrips(b: RoomBuilder, plan: HallArch, name: string): void {
  const rng = b.rng.split(name);
  const count = 5;
  for (let i = 0; i < count; i++) {
    const across = (i + 0.5) / count - 0.5;
    const x = (plan.offset ?? 0) + across * plan.mouthWidth * 0.8;
    const roof =
      Math.sin(Math.acos(Math.min(1, Math.abs(across) * 2 * 0.8))) * plan.mouthHeight - 0.1;
    b.hang(dripstone(b, 'dripstone', rng.float(1.2, 3.2), rng.float(0.5, 0.9), `${name}-${i}`), {
      at: [x, plan.z + 0.06],
      lift: roof,
      delay: plan.delay + 0.3 + i * 0.03,
      duration: 0.4,
      line: 1,
    });
  }
}
