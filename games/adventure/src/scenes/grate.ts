import { Group, Vector3 } from 'three';
import type { Rng } from '@usr-games/kit';
import {
  cut,
  ellipse,
  handCut,
  printed,
  rect,
  rounded,
  v,
  FOLIO,
  type Outline,
} from '../paper/cut';
import { hatchFace, meadowFace, pebbleBedFace, rockFace } from '../paper/prints';
import type { PaperStock } from '../paper/materials';
import { framing } from '../stage/camera';
import { lumpy, place, RoomBuilder, type PlanPoint } from './builder';
import { GROUND_WORDS, STONE_WORDS, TREE_WORDS } from './click-words';
import { backdrop, rock, tree } from './props';
import type { RoomScene } from './room';

/**
 * Scene 2: a shallow hollow of bare rock in the forest, where a dry stream bed ends at a steel
 * grate set into the stone. The grate is the way down: it is the piece that must read best, so it
 * gets a bolted frame, real bars, hinge knuckles and a padlock hanging from its hasp.
 */

const GRATE_AT: PlanPoint = [0.6, -0.6];
/** The grate lies tilted with the slope of the hollow, so the reader sees down onto its bars. */
const GRATE_TILT = -1.05;

export function buildGrate(stock: PaperStock, rng: Rng): RoomScene {
  const b = new RoomBuilder(stock, rng.split('grate'));

  const meadow = meadowFace('grate-meadow');
  b.labelAs(GROUND_WORDS);
  b.flap(
    'grass',
    rounded(
      [
        [-12, -9],
        [0, -9.6],
        [12, -9],
        [12.8, 0],
        [11.5, 8.4],
        [0, 8.8],
        [-11.5, 8.4],
        [-12.8, 0],
      ].map(([x, z]) => v(x!, z!)),
      2,
    ).map((p) => [p.x, p.y] as PlanPoint),
    {
      delay: 0,
      line: 0,
      face: meadow,
      duration: 0.45,
    },
  );
  // The hollow: bare stone sunk into the meadow, ringed by darker shade at its rim.
  const hollow = rounded(lumpy(b.rng, GRATE_AT[0], GRATE_AT[1], 6.2, 4.2, 12, 0.12)).map(
    (p) => [p.x, p.y] as PlanPoint,
  );
  b.labelAs(['hollow', 'depression', 'rock', 'stone']);
  b.flap('stoneOutDeep', hollow, {
    delay: 0.08,
    line: 0,
    layer: 1,
    face: rockFace('hollow-rim', false),
  });
  const floor = rounded(lumpy(b.rng, GRATE_AT[0], GRATE_AT[1] + 0.2, 5.0, 3.3, 11, 0.1)).map(
    (p) => [p.x, p.y] as PlanPoint,
  );
  b.flap('stoneOut', floor, {
    delay: 0.14,
    line: 0,
    layer: 2,
    face: rockFace('hollow-floor', false),
  });

  // The dry stream bed winds in from the back left and ends at the grate.
  const bed: PlanPoint[] = [
    [-9.5, -8.4],
    [-7.6, -8.6],
    [-4.6, -5.6],
    [-1.2, -2.6],
    [0.2, -1.2],
    [-0.4, -0.6],
    [-2.2, -2.0],
    [-5.6, -4.8],
    [-8.4, -7.2],
  ];
  b.labelAs(['streambed', 'stream', 'bed']);
  b.flap('pebble', bed, { delay: 0.2, line: 1, layer: 3, face: pebbleBedFace('dry-bed') });

  b.labelAs(null);
  const sky = backdrop(b, 14, 8, 'grate-sky');
  b.stand(sky.left, { at: [0, -9.4], yaw: 0.2, delay: 0.05, duration: 0.55, line: 0 });
  b.stand(sky.right, { at: [0, -9.4], yaw: -0.2, delay: 0.05, duration: 0.55, line: 0 });

  b.labelAs(STONE_WORDS);
  buildRimRocks(b);
  b.labelAs(null);
  const grate = buildGrateAndLock(b);

  const trees: { at: PlanPoint; kind: 'broad' | 'pine'; height: number; yaw?: number }[] = [
    { at: [-8.6, -6.4], kind: 'broad', height: 6.6 },
    { at: [-4.2, -8.0], kind: 'pine', height: 7.4 },
    { at: [4.6, -7.6], kind: 'pine', height: 7.0 },
    { at: [8.4, -5.6], kind: 'broad', height: 6.2, yaw: -0.3 },
    { at: [-10.2, 0.6], kind: 'pine', height: 5.4, yaw: 0.5 },
    { at: [10.2, 1.4], kind: 'broad', height: 5.2, yaw: -0.5 },
  ];
  b.labelAs(TREE_WORDS);
  trees.forEach(({ at, kind, height, yaw }, i) => {
    b.stand(tree(b, kind, height, `grate-tree-${i}`), {
      at,
      yaw,
      delay: 0.48 + i * 0.05,
      duration: 0.42,
      line: 0,
      crease: height * 0.25,
    });
  });

  return {
    id: 'grate',
    page: 'surface',
    title: 'The Hollow',
    lines: [
      'The trees open on a shallow hollow of bare rock.',
      'A dry stream bed runs down into it and ends at a steel grate set in the stone, its padlock hanging loose.',
    ],
    group: b.group,
    popup: b.popup,
    framing: framing(new Vector3(0.6, 12.6, 16.8), new Vector3(0.4, 1.0, -1.6)),
    spots: { 'by-the-grate': { at: new Vector3(-2.6, 0, 1.6), yaw: 0.3 } },
    fixedObjects: { 3: grate },
    setAppearance: sky.setAppearance,
  };
}

function buildRimRocks(b: RoomBuilder): void {
  const rocks: { at: PlanPoint; w: number; h: number; yaw?: number }[] = [
    { at: [-4.8, -3.6], w: 2.6, h: 1.6, yaw: 0.5 },
    { at: [-1.4, -4.4], w: 1.6, h: 1.0 },
    { at: [3.4, -4.2], w: 2.9, h: 1.9, yaw: -0.2 },
    { at: [6.0, -1.8], w: 2.0, h: 1.3, yaw: -0.8 },
    { at: [5.4, 2.0], w: 1.7, h: 0.9, yaw: -0.4 },
    { at: [-5.6, 0.8], w: 1.9, h: 1.1, yaw: 0.7 },
    { at: [2.2, 3.0], w: 1.2, h: 0.6, yaw: -0.2 },
  ];
  rocks.forEach(({ at, w, h, yaw }, i) => {
    b.stand(
      rock(
        b,
        i % 2 ? 'stoneOut' : 'stoneOutDeep',
        i % 2 ? 'pebble' : 'stoneOut',
        w,
        h,
        `rim-rock-${i}`,
      ),
      {
        at,
        yaw,
        delay: 0.26 + i * 0.035,
        duration: 0.36,
        line: 0,
        crease: w * 0.8,
      },
    );
  });
}

/** Builds the grate in its slab and the padlock; returns the grate, the original's object 3. */
function buildGrateAndLock(b: RoomBuilder): Group {
  const width = 3.0;
  const depth = 2.2;
  const grate = new Group();
  // The rock slab the grate is set in.
  const slab = rounded(lumpy(b.rng, 0, depth / 2, width * 0.82, depth * 0.85, 10, 0.08));
  grate.add(
    place(
      printed(b.stock, 'stoneOutDeep', handCut(slab, b.rng, 0.02), rockFace('grate-slab')),
      0,
      0,
      -0.05,
    ),
  );

  // The frame and its bars: one piece of steel card with the gaps cut through.
  const gaps: Outline[] = [];
  const columns = 7;
  const rows = 4;
  const inner = { x: -width / 2 + 0.2, y: 0.2, w: width - 0.4, h: depth - 0.4 };
  const bar = 0.07;
  const gapW = (inner.w - bar * (columns - 1)) / columns;
  const gapH = (inner.h - bar * (rows - 1)) / rows;
  for (let c = 0; c < columns; c++) {
    for (let r = 0; r < rows; r++) {
      gaps.push(rect(inner.x + c * (gapW + bar), inner.y + r * (gapH + bar), gapW, gapH));
    }
  }
  grate.add(cut(b.stock, 'steel', rect(-width / 2, 0, width, depth), { holes: gaps }));
  // The dark beneath the bars: what the reader is about to go down into.
  grate.add(
    place(
      cut(b.stock, 'ink', rect(-width / 2 + 0.15, 0.15, width - 0.3, depth - 0.3), {
        thickness: FOLIO,
        shadows: false,
      }),
      0,
      0,
      -0.04,
    ),
  );
  // A lighter rim on the frame, and a bolt at each corner.
  grate.add(
    place(
      cut(b.stock, 'steelLight', rect(-width / 2, depth - 0.07, width, 0.07), { thickness: FOLIO }),
      0,
      0,
      0.03,
    ),
  );
  for (const [x, y] of [
    [-1, 0],
    [1, 0],
    [-1, 1],
    [1, 1],
  ] as const) {
    grate.add(
      place(
        cut(
          b.stock,
          'steelLight',
          ellipse((x * width) / 2 - x * 0.1, y * depth - (y ? 0.1 : -0.1), 0.05, 0.05, 10),
          { thickness: FOLIO, shadows: false },
        ),
        0,
        0,
        0.04,
      ),
    );
  }
  // Hinge knuckles along the back edge.
  for (const x of [-0.9, 0.9]) {
    grate.add(
      place(
        cut(b.stock, 'steelLight', rect(x - 0.18, depth - 0.02, 0.36, 0.14), { thickness: FOLIO }),
        0,
        0,
        0.02,
      ),
    );
  }
  // The hasp at the front edge, with the padlock hanging from it, unlocked: its shackle swung open.
  grate.add(
    place(
      cut(b.stock, 'steelLight', rect(-0.12, -0.12, 0.24, 0.36), {
        thickness: FOLIO,
        holes: [rect(-0.05, -0.05, 0.1, 0.12)],
      }),
      0,
      0,
      0.04,
    ),
  );
  b.stand(grate, {
    at: GRATE_AT,
    to: GRATE_TILT,
    delay: 0.36,
    duration: 0.45,
    line: 1,
    crease: width,
  });

  const lock = new Group();
  const body: Outline = rounded(
    [v(-0.26, 0), v(0.26, 0), v(0.3, 0.28), v(0.24, 0.46), v(-0.24, 0.46), v(-0.3, 0.28)],
    3,
  );
  lock.add(
    printed(b.stock, 'brass', handCut(body, b.rng, 0.004, 0.06), hatchFace('padlock', 6, 0.55)),
  );
  lock.add(
    place(
      cut(
        b.stock,
        'ink',
        [
          v(-0.04, 0.12),
          v(0.04, 0.12),
          v(0.03, 0.22),
          v(0.06, 0.28),
          v(0, 0.33),
          v(-0.06, 0.28),
          v(-0.03, 0.22),
        ],
        { thickness: FOLIO, shadows: false },
      ),
      0,
      0,
      0.03,
    ),
  );
  // The shackle: an inverted U of steel, one leg lifted free of the body.
  const shackle: Outline = [
    ...Array.from({ length: 11 }, (_, i) => {
      const a = Math.PI * (i / 10);
      return v(Math.cos(a) * 0.19, 0.62 + Math.sin(a) * 0.19);
    }),
    v(-0.19, 0.44),
    v(-0.12, 0.44),
    ...Array.from({ length: 11 }, (_, i) => {
      const a = Math.PI * (1 - i / 10);
      return v(Math.cos(a) * 0.12, 0.62 + Math.sin(a) * 0.12);
    }),
    v(0.12, 0.54),
    v(0.19, 0.54),
  ];
  lock.add(
    place(cut(b.stock, 'steelLight', shackle, { thickness: FOLIO }), 0.02, 0.04, -0.02, 0.18),
  );
  b.stand(lock, {
    at: [GRATE_AT[0], GRATE_AT[1] + 0.14],
    delay: 0.5,
    duration: 0.35,
    line: 1,
    to: -0.15,
  });
  return grate;
}
