import { Vector3 } from 'three';
import type { Rng } from '@usr-games/kit';
import { rockFace } from '../paper/prints';
import type { PaperStock } from '../paper/materials';
import type { PaperColour } from '../paper/palette';
import { framing } from '../stage/camera';
import { buildDwarf } from '../actors/dwarf';
import { buildSnake } from '../actors/snake';
import { lumpy, RoomBuilder, type PlanPoint } from './builder';
import { FLOOR_WORDS, STONE_WORDS, WALL_WORDS } from './click-words';
import { caveArch, stalagmite, hangDripstones, rock } from './props';
import { patch } from './terrain';
import { objectLine, roomSentences } from '../story/text';
import type { RoomScene } from './room';

/**
 * The Hall of the Mountain King, location 19: a hall of warm grey granite so tall the lamp cannot
 * find its roof, with passages off in every direction and a huge green snake coiled across the
 * floor. Everything is measured against the dwarf (2.7 units to the tip of his hood): the arches
 * stand more than thirteen dwarfs high, and the passages at their feet are barely two.
 */

interface HallRing {
  z: number;
  colour: PaperColour;
  height: number;
  mouthWidth: number;
  mouthHeight: number;
  offset: number;
  delay: number;
  /** Passages off the hall, cut into this ring's folded wings. */
  doors?: { x: number; width: number; height: number }[];
}

/** The original's object number for the snake. */
const SNAKE = 11;

/**
 * Ring after ring of the vault, each a little smaller on screen than the one in front, the
 * furthest a closed wall. Passages are cut at the foot of the wings at every depth, on both sides
 * and at the back, so the ways off read in every direction; each is a fraction of the wall it is
 * cut in, which is what makes the hall giant.
 */
const RINGS: HallRing[] = [
  {
    z: -36,
    colour: 'kingBack',
    height: 56,
    mouthWidth: 0.02,
    mouthHeight: 0.02,
    offset: 0,
    delay: 0.08,
    doors: [
      { x: -9.5, width: 6.4, height: 10.5 },
      { x: 8.8, width: 5.2, height: 8.4 },
    ],
  },
  {
    z: -27,
    colour: 'kingFar',
    height: 56,
    mouthWidth: 16,
    mouthHeight: 30,
    offset: -0.6,
    delay: 0.14,
    doors: [{ x: 13.4, width: 5.4, height: 9.2 }],
  },
  {
    z: -18,
    colour: 'kingFar',
    height: 56,
    mouthWidth: 18,
    mouthHeight: 34,
    offset: 0.7,
    delay: 0.2,
    doors: [{ x: -13.6, width: 5.0, height: 8.8 }],
  },
  {
    z: -9,
    colour: 'kingMid',
    height: 56,
    mouthWidth: 20,
    mouthHeight: 37,
    offset: -0.5,
    delay: 0.26,
    doors: [{ x: 13.0, width: 3.8, height: 7.0 }],
  },
  {
    z: 1,
    colour: 'kingNear',
    height: 56,
    mouthWidth: 24,
    mouthHeight: 40,
    offset: 0.4,
    delay: 0.32,
    doors: [{ x: -15.4, width: 3.6, height: 6.6 }],
  },
  {
    z: 9,
    colour: 'kingFrame',
    height: 56,
    mouthWidth: 28,
    mouthHeight: 42,
    offset: 0,
    delay: 0.38,
  },
];

export interface MountainKingOptions {
  /**
   * The far dwarf standing as a measure of the hall: for the hero plate only. In the game a dwarf
   * appears only when the engine says one is here.
   */
  watcher?: boolean;
}

export function buildMountainKing(
  stock: PaperStock,
  rng: Rng,
  options: MountainKingOptions = {},
): RoomScene {
  const b = new RoomBuilder(stock, rng.split('mountain-king'));

  b.labelAs(FLOOR_WORDS);
  b.flap('caveFloor', patch(lumpy(b.rng, 0, -12, 24, 30, 16, 0.06)), {
    delay: 0,
    line: 0,
    face: rockFace('king-floor', false),
    duration: 0.45,
    core: 0,
  });
  for (let i = 0; i < 6; i++) {
    const [x, z] = [
      [-5, -4],
      [4.5, -9],
      [-2, 4],
      [4, 1],
      [-6, -15],
      [6, -18],
    ][i]!;
    b.flap(
      'caveRockDeep',
      patch(lumpy(b.rng, x!, z!, b.rng.float(2, 3.4), b.rng.float(1, 1.8), 10, 0.3)),
      {
        delay: 0.04 + i * 0.03,
        layer: 1,
        line: 0,
        face: rockFace(`king-patch-${i}`, false),
        core: 0,
      },
    );
  }

  b.labelAs(WALL_WORDS);
  RINGS.forEach((ring, i) => {
    const width = Math.max(ring.mouthWidth + 30, 60);
    const nearest = i === RINGS.length - 1;
    const arch = caveArch(b, ring.colour, { ...ring, width }, `king-ring-${i}`, {
      board: nearest ? 0.12 : 0.09,
      fold: nearest ? 0.5 : 0.24,
      teeth: i === 0 ? 0 : 5 + (i % 2),
      lip: i === 0 ? null : undefined,
      ragged: 0.9,
      doors: ring.doors,
    });
    // Big arches swing up slowly: the size should be felt in the time they take.
    b.stand(arch.group, {
      at: [0, ring.z],
      delay: ring.delay,
      duration: 0.7,
      line: 0,
      crease: width,
    });
    if (i > 0) hangDripstones(b, arch, 7, `king-drips-${i}`, { delay: ring.delay + 0.5, line: 0 });
  });

  b.labelAs(STONE_WORDS);
  // Boulders and stalagmites shrink with distance across a floor longer than a street: the eye
  // measures the hall by them.
  [
    { at: [-9, -2] as PlanPoint, w: 4.2, h: 2.6, yaw: 0.5 },
    { at: [9.4, -7] as PlanPoint, w: 3.2, h: 2.0, yaw: -0.4 },
    { at: [6.8, 4.2] as PlanPoint, w: 2.0, h: 1.1, yaw: -0.3 },
    { at: [-5.6, -20] as PlanPoint, w: 2.0, h: 1.2 },
    { at: [10.6, -24] as PlanPoint, w: 1.6, h: 0.9, yaw: -0.2 },
    { at: [-3.6, 5.6] as PlanPoint, w: 1.3, h: 0.6, yaw: 0.2 },
    { at: [-12, -14] as PlanPoint, w: 2.4, h: 1.5, yaw: 0.6 },
  ].forEach(({ at, w, h, yaw }, i) => {
    b.stand(rock(b, i % 2 ? 'caveRockDeep' : 'caveRock', 'dripstone', w, h, `king-rock-${i}`), {
      at,
      yaw,
      delay: 0.5 + i * 0.04,
      duration: 0.4,
      line: 0,
      crease: w * 0.8,
    });
  });
  [
    [-10.5, 0, 6.2],
    [11, -3, 4.6],
    [-8.6, -15, 5.4],
    [8.2, -19, 4.4],
    [-4.4, -29, 3.6],
    [12.5, -30, 3.0],
    [3.8, 3.5, 2.2],
  ].forEach(([x, z, h], i) => {
    const mite = stalagmite(b, 'dripstone', h!, h! * 0.4, `king-mite-${i}`);
    b.stand(mite, { at: [x!, z!], delay: 0.55 + i * 0.04, duration: 0.4, line: 0 });
  });
  // Loose stones and cracks over the floor, so it reads as rock underfoot all the way back.
  for (let i = 0; i < 22; i++) {
    const z = b.rng.float(-32, 8);
    const x = b.rng.float(-1, 1) * (12 + (z + 32) * 0.15);
    const size = b.rng.float(0.2, 0.7) * (1 + (z + 32) / 40);
    b.flap(
      i % 3 ? 'caveRockDeep' : 'dripstone',
      patch(lumpy(b.rng, x, z, size, size * 0.65, 7, 0.3)),
      {
        delay: 0.1,
        layer: 2,
        line: 0,
        core: 0,
      },
    );
  }

  b.labelAs(null);
  // The one dwarf, small at the foot of a far passage: the measure of the whole hall.
  if (options.watcher) {
    const watcher = buildDwarf(b.stock, b.rng.split('watcher'));
    b.stand(watcher.root, { at: [-14.2, -17.0], yaw: 0.6, delay: 0.75, duration: 0.4, line: 0 });
  }

  const snake = buildSnake(b.stock, b.rng.split('snake'), { delay: 0.7, duration: 0.9, line: 1 });
  // The snake lies across the middle of the floor, well in front of the closed back wall: huge
  // beside a dwarf, small beside the hall.
  snake.root.position.set(1.6, 0, -14);
  snake.root.rotation.y = 0.25;
  snake.root.scale.setScalar(1.35);
  b.group.add(snake.root);
  b.popup.add(snake);

  return {
    id: 'mountain-king',
    page: 'cave',
    title: 'The Hall of the Mountain King',
    lines: roomSentences(19),
    extraLines: [{ text: objectLine(11), at: 0.7 }],
    group: b.group,
    popup: b.popup,
    // Low on the floor and looking a little up, so the walls tower and the snake stays in sight.
    framing: framing(new Vector3(0.4, 3.2, 26), new Vector3(0.4, 6.0, -14)),
    rising: framing(new Vector3(0.4, 2.6, 26.5), new Vector3(0.4, 7.6, -14)),
    spots: { 'king-floor': { at: new Vector3(-2.4, 0, 2.6), yaw: 0.3 } },
    haze: { near: 30, far: 150, colour: { light: 0xb0a698, dark: 0x2e2620 } },
    // Far too big for the lamp: a warm lift to the cave's fill keeps the granite reading as stone.
    fill: { scale: 2.8, colour: { light: 0xd9d0c2, dark: 0x9a826c } },
    fixedObjects: { [SNAKE]: snake.root },
    anchors: b.anchors,
    animate(now, reducedMotion) {
      snake.animate(now, reducedMotion);
    },
  };
}
