import { Vector3 } from 'three';
import type { Rng } from '@usr-games/kit';
import { rockFace } from '../paper/prints';
import type { PaperStock } from '../paper/materials';
import { framing } from '../stage/camera';
import { TREASURES, TREASURE_BUILDERS } from '../actors/treasures';
import { objects } from '../data';
import { lumpy, RoomBuilder } from './builder';
import { caveArch, hangDripstones } from './props';
import { cliffFace, patch, raisedFloor } from './terrain';
import type { RoomScene } from './room';

/**
 * The fifteen treasures on one page: three stepped ledges of rock in a lamp-lit alcove, five
 * treasures to a ledge, in the original's order. A plate for the owner's checkpoint; the same
 * cutouts lie in the rooms where the game puts them.
 */

/** Treasures are shown at the picture book's generous scale, a little larger than in the rooms. */
const PLATE_SCALE = 1.7;
/** Tall pieces stand at the back so nothing hides another; the text keeps the original order. */
const SHELF_ORDER = [57, 58, 55, 63, 62, 50, 52, 53, 56, 54, 51, 59, 60, 61, 64] as const;
const ROWS = [
  { z: -3.4, height: 1.7 },
  { z: -1.2, height: 0.85 },
  { z: 1.0, height: 0 },
];

export function buildHoard(stock: PaperStock, rng: Rng): RoomScene {
  const b = new RoomBuilder(stock, rng.split('hoard'));
  b.flap('caveFloor', patch(lumpy(b.rng, 0, 0, 12, 8, 12, 0.05)), {
    delay: 0,
    line: 0,
    face: rockFace('hoard-floor', false),
    core: 0,
  });
  ROWS.slice(0, 2).forEach((row, i) => {
    raisedFloor(b, {
      outline: [
        [-7, row.z - 2.2],
        [7, row.z - 2.2],
        [7, row.z + 0.9],
        [-7, row.z + 0.9],
      ],
      height: row.height,
      colour: 'caveRock',
      delay: 0.05 + i * 0.04,
      line: 0,
      name: `hoard-ledge-${i}`,
    });
    cliffFace(
      b,
      Array.from({ length: 8 }, (_, k) => [-7 + k * 2, row.z + 0.92] as [number, number]),
      row.height,
      ['caveRockDeep'],
      { delay: 0.08 + i * 0.04, line: 0 },
      `hoard-step-${i}`,
    );
  });
  [
    { z: -7, mouthWidth: 12, mouthHeight: 5.5 },
    { z: 5, mouthWidth: 15, mouthHeight: 7.5 },
  ].forEach((ring, i) => {
    const arch = caveArch(
      b,
      i ? 'archFrame' : 'archMid',
      { ...ring, width: ring.mouthWidth + 18, height: 20, offset: 0 },
      `hoard-ring-${i}`,
      {
        board: 0.08,
        fold: 0.4,
        teeth: 5,
      },
    );
    b.stand(arch.group, {
      at: [0, ring.z],
      delay: 0.1 + i * 0.05,
      duration: 0.5,
      line: 0,
      crease: ring.mouthWidth + 18,
    });
    hangDripstones(b, arch, 5, `hoard-drips-${i}`, { delay: 0.4, line: 0 });
  });

  SHELF_ORDER.forEach((number, i) => {
    const row = ROWS[Math.floor(i / 5)]!;
    const column = i % 5;
    const piece = TREASURE_BUILDERS[number](b.stock, b.rng.split(`treasure-${number}`));
    piece.scale.setScalar(PLATE_SCALE);
    b.stand(piece, {
      at: [-3.7 + column * 1.85, row.z + 0.2],
      lift: row.height,
      yaw: (column - 2) * -0.08,
      delay: 0.5 + i * 0.04,
      duration: 0.35,
      line: i,
    });
  });

  return {
    id: 'hoard',
    page: 'cave',
    title: 'The Fifteen Treasures',
    // The original's own inventory names, one to a line.
    lines: TREASURES.map((number) => `${objects[number]!.inventoryName}.`),
    group: b.group,
    popup: b.popup,
    framing: framing(new Vector3(0, 5.6, 11.2), new Vector3(0, 1.2, -1.4)),
    spots: {},
    anchors: b.anchors,
  };
}
