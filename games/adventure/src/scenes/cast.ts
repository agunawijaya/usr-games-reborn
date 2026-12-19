import { Vector3, type Object3D } from 'three';
import type { Rng } from '@usr-games/kit';
import { rockFace } from '../paper/prints';
import type { PaperStock } from '../paper/materials';
import type { PaperColour } from '../paper/palette';
import { framing } from '../stage/camera';
import { buildBear } from '../actors/bear';
import { buildBird } from '../actors/bird';
import { buildDragon, buildRug } from '../actors/dragon';
import { buildDwarf } from '../actors/dwarf';
import { buildPirate } from '../actors/pirate';
import { buildSnake } from '../actors/snake';
import { buildTroll } from '../actors/troll';
import { messageLine, objectLine, sentences } from '../story/text';
import { lumpy, RoomBuilder, type PlanPoint } from './builder';
import { caveArch, hangDripstones, rock } from './props';
import { patch } from './terrain';
import type { RoomScene } from './room';

/**
 * The cast: every creature of the cave on one lamp-lit page, at its true size beside the others
 * (the dwarf is the measure). A plate for the owner's checkpoint, built from the same puppets the
 * rooms use, and the frontispiece the book could open with.
 */

interface Player {
  piece: Object3D;
  at: PlanPoint;
  yaw: number;
  lift?: number;
  /** -1 turns a side-on puppet to face the other way. */
  facing?: 1 | -1;
  scale?: number;
}

const RINGS: {
  z: number;
  colour: PaperColour;
  mouthWidth: number;
  mouthHeight: number;
  offset: number;
}[] = [
  { z: -15, colour: 'archFar', mouthWidth: 16, mouthHeight: 9, offset: 0.5 },
  { z: -9, colour: 'archMid', mouthWidth: 24, mouthHeight: 12, offset: -0.6 },
  { z: 9, colour: 'archFrame', mouthWidth: 25, mouthHeight: 13, offset: 0 },
];

export function buildCast(stock: PaperStock, rng: Rng): RoomScene {
  const b = new RoomBuilder(stock, rng.split('cast'));
  b.flap('caveFloor', patch(lumpy(b.rng, 0, -2, 17, 13, 14, 0.05)), {
    delay: 0,
    line: 0,
    face: rockFace('cast-floor', false),
    core: 0,
  });
  RINGS.forEach((ring, i) => {
    const width = ring.mouthWidth + 20;
    const arch = caveArch(b, ring.colour, { ...ring, width, height: 26 }, `cast-ring-${i}`, {
      board: 0.08,
      fold: i === 2 ? 0.45 : 0.25,
      teeth: 5,
    });
    b.stand(arch.group, {
      at: [0, ring.z],
      delay: 0.1 + i * 0.05,
      duration: 0.5,
      line: 0,
      crease: width,
    });
    hangDripstones(b, arch, 6, `cast-drips-${i}`, { delay: 0.4, line: 0 });
  });
  b.stand(rock(b, 'caveRock', 'dripstone', 1.4, 0.8, 'bird-perch'), {
    at: [-5.6, 4.2],
    delay: 0.4,
    duration: 0.3,
    line: 0,
  });

  const dragon = buildDragon(b.stock, b.rng.split('dragon'));
  const snake = buildSnake(b.stock, b.rng.split('snake'), { delay: 0.6, duration: 0.8, line: 1 });
  snake.root.position.set(-8.6, 0, -6.4);
  snake.root.rotation.y = 0.5;
  snake.root.scale.setScalar(0.95);
  b.group.add(snake.root);
  b.popup.add(snake);

  const players: Player[] = [
    { piece: buildRug(b.stock, b.rng.split('rug')), at: [1.2, -6.8], yaw: 0.18 },
    { piece: dragon.root, at: [1.2, -6.8], yaw: 0.18, scale: 0.95 },
    { piece: buildTroll(b.stock, b.rng.split('troll')).root, at: [8.2, -3.6], yaw: -0.5 },
    { piece: buildBear(b.stock, b.rng.split('bear')).root, at: [6.6, 2.4], yaw: 0.45, facing: -1 },
    { piece: buildPirate(b.stock, b.rng.split('pirate')).root, at: [1.2, 3.2], yaw: -0.1 },
    { piece: buildDwarf(b.stock, b.rng.split('dwarf')).root, at: [-2.0, 3.4], yaw: 0.2 },
    { piece: buildBird(b.stock, b.rng.split('bird')).root, at: [-5.6, 4.2], yaw: 0.2, lift: 0.78 },
  ];
  players.forEach((player, i) => {
    if (player.facing === -1) player.piece.scale.x = -1;
    if (player.scale) player.piece.scale.multiplyScalar(player.scale);
    b.stand(player.piece, {
      at: player.at,
      yaw: player.yaw,
      lift: player.lift,
      delay: 0.55 + i * 0.07,
      duration: 0.45,
      line: 1,
    });
  });

  return {
    id: 'cast',
    page: 'cave',
    title: 'The Cast',
    lines: [
      messageLine(4),
      sentences(messageLine(128))[0]!,
      objectLine(8),
      objectLine(11),
      objectLine(31),
      objectLine(33),
      objectLine(35),
    ],
    group: b.group,
    popup: b.popup,
    framing: framing(new Vector3(0.2, 6.6, 19.5), new Vector3(0.2, 2.6, -3)),
    spots: {},
    haze: { near: 16, far: 70, colour: { light: 0x8c8e99, dark: 0x343346 } },
    anchors: b.anchors,
    animate(now, reducedMotion) {
      snake.animate(now, reducedMotion);
    },
  };
}
