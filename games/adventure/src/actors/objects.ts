import { Group } from 'three';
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
import { foilFace, hatchFace, plankFace } from '../paper/prints';
import type { PaperStock } from '../paper/materials';
import { place } from '../scenes/builder';

/**
 * The everyday things of the cave as paper cutouts: the brass lamp, the keys, the food and the
 * bottle that wait in the well house. Each is built upright in its own plane, base on y = 0, about
 * the size it would be beside the dwarf (2.7 units to the tip of its hood).
 */

/** Layers of one cutout sit this far apart, so each catches its own edge of light. */
const LAYER = 0.02;

/**
 * The brass lamp: a carrying ring, a domed cap, a glass chimney between four brass ribs, a round
 * font below. The flame shows only when it is lit.
 */
export function buildLamp(stock: PaperStock, rng: Rng, lit = false): Group {
  const lamp = new Group();
  const ring = [
    ...Array.from({ length: 13 }, (_, i) => {
      const a = Math.PI * (i / 12);
      return v(Math.cos(a) * 0.09, 0.62 + Math.sin(a) * 0.09);
    }),
    ...Array.from({ length: 13 }, (_, i) => {
      const a = Math.PI * (1 - i / 12);
      return v(Math.cos(a) * 0.055, 0.62 + Math.sin(a) * 0.055);
    }),
  ];
  lamp.add(cut(stock, 'brass', ring, { thickness: FOLIO }));
  const cap: Outline = rounded(
    [v(-0.16, 0.48), v(0.16, 0.48), v(0.1, 0.58), v(0, 0.63), v(-0.1, 0.58)],
    3,
  );
  lamp.add(place(printed(stock, 'brass', cap, foilFace('lamp-cap'), { foil: true }), 0, 0, LAYER));
  // The glass: pale and faintly lit from inside when the lamp burns.
  lamp.add(
    place(
      cut(stock, 'windowPane', rect(-0.11, 0.2, 0.22, 0.28), {
        thickness: FOLIO,
        glow: { colour: 'windowPane', light: lit ? 0.9 : 0, dark: lit ? 1.4 : 0 },
      }),
      0,
      0,
      0,
    ),
  );
  if (lit) {
    const flame: Outline = rounded(
      [v(-0.035, 0.26), v(0.035, 0.26), v(0.02, 0.36), v(0, 0.42), v(-0.02, 0.36)],
      3,
    );
    lamp.add(
      place(
        cut(stock, 'sash', flame, {
          thickness: FOLIO,
          glow: { colour: 'sash', light: 1.2, dark: 2 },
        }),
        0,
        0,
        LAYER * 0.6,
      ),
    );
  }
  for (const x of [-0.12, -0.04, 0.04, 0.12]) {
    lamp.add(
      place(
        cut(stock, 'brass', rect(x - 0.012, 0.19, 0.024, 0.3), { thickness: FOLIO }),
        0,
        0,
        LAYER * 1.5,
      ),
    );
  }
  const font: Outline = rounded(
    [v(-0.17, 0), v(0.17, 0), v(0.19, 0.1), v(0.13, 0.2), v(-0.13, 0.2), v(-0.19, 0.1)],
    3,
  );
  lamp.add(
    place(
      printed(stock, 'brass', handCut(font, rng, 0.003, 0.05), hatchFace('lamp-font', 6, 0.6), {
        foil: true,
      }),
      0,
      0,
      LAYER * 2,
    ),
  );
  lamp.add(
    place(
      cut(stock, 'goldShade', rect(-0.19, 0.085, 0.38, 0.025), { thickness: FOLIO }),
      0,
      0,
      LAYER * 2.6,
    ),
  );
  return lamp;
}

/** A ring of three keys of different shapes, hung from a nail. Origin at the ring's top. */
export function buildKeys(stock: PaperStock, rng: Rng, lying = false): Group {
  const keys = new Group();
  const ring: Outline = [...ellipse(0, -0.07, 0.07, 0.07, 18)];
  keys.add(
    cut(stock, 'steel', ring, { thickness: FOLIO, holes: [ellipse(0, -0.07, 0.05, 0.05, 16)] }),
  );
  const shapes: { tilt: number; bow: Outline; length: number; bits: number }[] = [
    { tilt: 0.35, bow: ellipse(0, 0, 0.05, 0.05, 12), length: 0.3, bits: 2 },
    { tilt: 0, bow: rect(-0.045, -0.045, 0.09, 0.09), length: 0.36, bits: 3 },
    { tilt: -0.4, bow: ellipse(0, 0, 0.06, 0.04, 12), length: 0.26, bits: 1 },
  ];
  shapes.forEach((shape, i) => {
    const key = new Group();
    const shaft: Outline = [
      v(-0.013, -0.05),
      v(0.013, -0.05),
      v(0.013, -shape.length),
      v(-0.013, -shape.length),
    ];
    key.add(
      cut(stock, i === 1 ? 'brass' : 'steelLight', handCut(shaft, rng, 0.002, 0.04), {
        thickness: FOLIO,
      }),
    );
    key.add(
      cut(stock, i === 1 ? 'brass' : 'steelLight', shape.bow, {
        thickness: FOLIO,
        holes: [ellipse(0, 0, 0.02, 0.02, 8)],
      }),
    );
    for (let b = 0; b < shape.bits; b++) {
      const y = -shape.length + 0.02 + b * 0.04;
      key.add(
        cut(stock, i === 1 ? 'brass' : 'steelLight', rect(0.013, y, 0.04, 0.025), {
          thickness: FOLIO,
        }),
      );
    }
    key.position.set(Math.sin(shape.tilt) * 0.05, -0.12, LAYER * (i + 1));
    key.rotation.z = shape.tilt;
    keys.add(key);
  });
  return lying ? layDown(keys, 0.08) : keys;
}

/**
 * A hanging cutout put down on the ground: turned so it lies along x, lifted clear of the floor,
 * then tipped back most of the way, so from the reader's eye it reads as lying there.
 */
function layDown(piece: Group, lift: number): Group {
  const lying = new Group();
  piece.rotation.z = Math.PI / 2;
  piece.position.y = lift;
  lying.add(piece);
  lying.rotation.x = -1.05;
  return lying;
}

/**
 * The food: a round wooden bowl holding a scored loaf, two red apples and a pear, so it reads as
 * food at a glance from across the room.
 */
export function buildFood(stock: PaperStock, rng: Rng): Group {
  const food = new Group();
  // The loaf sits at the back, its domed top above the rim.
  const loaf: Outline = rounded(
    [
      v(-0.2, 0.1),
      v(0.16, 0.1),
      v(0.2, 0.2),
      v(0.14, 0.31),
      v(0.0, 0.35),
      v(-0.14, 0.32),
      v(-0.22, 0.21),
    ],
    4,
  );
  food.add(
    printed(stock, 'bread', handCut(loaf, rng, 0.004, 0.05), hatchFace('loaf-crust', 5, 0.7)),
  );
  for (const [x, lean] of [
    [-0.1, 0.35],
    [0.0, 0.25],
    [0.1, 0.1],
  ] as const) {
    const score: Outline = [
      v(x - 0.02, 0.24),
      v(x + 0.0, 0.25),
      v(x + 0.05 + lean * 0.05, 0.31),
      v(x + 0.03 + lean * 0.05, 0.31),
    ];
    food.add(place(cut(stock, 'breadScore', score, { thickness: FOLIO }), 0, 0, LAYER * 0.5));
  }
  // Fruit in front of the loaf: a pear on the right, two apples, each with a shine and a stalk.
  const pear: Outline = rounded(
    [
      v(0.12, 0.1),
      v(0.26, 0.1),
      v(0.27, 0.17),
      v(0.23, 0.22),
      v(0.22, 0.29),
      v(0.19, 0.31),
      v(0.16, 0.28),
      v(0.15, 0.21),
      v(0.11, 0.17),
    ],
    3,
  );
  food.add(
    place(cut(stock, 'pear', handCut(pear, rng, 0.003, 0.04), { thickness: FOLIO }), 0, 0, LAYER),
  );
  food.add(
    place(cut(stock, 'trunk', rect(0.185, 0.3, 0.012, 0.05), { thickness: FOLIO }), 0, 0, LAYER),
  );
  for (const [x, r] of [
    [-0.13, 0.085],
    [0.03, 0.095],
  ] as const) {
    food.add(
      place(
        cut(stock, 'apple', ellipse(x, 0.12 + r * 0.8, r, r * 0.92, 18), { thickness: FOLIO }),
        0,
        0,
        LAYER * 1.4,
      ),
    );
    food.add(
      place(
        cut(stock, 'appleShine', ellipse(x - r * 0.4, 0.12 + r * 1.15, r * 0.22, r * 0.14, 10), {
          thickness: FOLIO,
          shadows: false,
        }),
        0,
        0,
        LAYER * 1.7,
      ),
    );
    food.add(
      place(
        cut(stock, 'trunk', rect(x - 0.006, 0.12 + r * 1.6, 0.012, 0.045), { thickness: FOLIO }),
        0,
        0,
        LAYER * 1.5,
      ),
    );
    const leaf: Outline = [
      v(x + 0.006, 0.12 + r * 1.75),
      v(x + 0.05, 0.12 + r * 1.95),
      v(x + 0.09, 0.12 + r * 1.8),
      v(x + 0.04, 0.12 + r * 1.68),
    ];
    food.add(place(cut(stock, 'fruitLeaf', leaf, { thickness: FOLIO }), 0, 0, LAYER * 1.5));
  }
  // The bowl in front of it all: a shallow round bowl with a lighter turned rim.
  const bowl: Outline = rounded(
    [v(-0.3, 0.16), v(0.3, 0.16), v(0.24, 0.06), v(0.12, 0.015), v(-0.12, 0.015), v(-0.24, 0.06)],
    4,
  );
  food.add(
    place(
      printed(stock, 'bowl', handCut(bowl, rng, 0.003, 0.05), plankFace('bowl-grain', 4, false)),
      0,
      0,
      LAYER * 2.2,
    ),
  );
  food.add(
    place(
      cut(stock, 'bowlRim', rect(-0.31, 0.145, 0.62, 0.035), { thickness: FOLIO }),
      0,
      0,
      LAYER * 2.6,
    ),
  );
  food.add(
    place(
      cut(stock, 'bowlRim', rect(-0.08, 0, 0.16, 0.022), { thickness: FOLIO }),
      0,
      0,
      LAYER * 2.4,
    ),
  );
  return food;
}

/** What the bottle holds, by the original's states: 0 water, 1 empty, 2 oil. */
export type BottleContents = 'water' | 'empty' | 'oil';

export function buildBottle(
  stock: PaperStock,
  rng: Rng,
  contents: BottleContents = 'water',
): Group {
  const bottle = new Group();
  const body: Outline = rounded(
    [
      v(-0.11, 0),
      v(0.11, 0),
      v(0.12, 0.22),
      v(0.06, 0.3),
      v(0.045, 0.42),
      v(-0.045, 0.42),
      v(-0.06, 0.3),
      v(-0.12, 0.22),
    ],
    4,
  );
  bottle.add(printed(stock, 'glass', handCut(body, rng, 0.003, 0.05), foilFace('bottle-glass')));
  if (contents !== 'empty') {
    bottle.add(
      place(
        cut(stock, contents === 'oil' ? 'oil' : 'stream', rect(-0.095, 0.02, 0.19, 0.14), {
          thickness: FOLIO,
        }),
        0,
        0,
        LAYER,
      ),
    );
  }
  // A long highlight down one shoulder: the glass catching the light.
  bottle.add(
    place(
      cut(stock, 'glint', [v(-0.075, 0.05), v(-0.055, 0.05), v(-0.05, 0.24), v(-0.07, 0.22)], {
        thickness: FOLIO,
        shadows: false,
      }),
      0,
      0,
      LAYER * 1.5,
    ),
  );
  bottle.add(
    place(cut(stock, 'haft', rect(-0.035, 0.42, 0.07, 0.07), { thickness: FOLIO }), 0, 0, 0),
  );
  return bottle;
}

/**
 * The small wicker cage: a domed top with a carrying loop, upright withies woven through three
 * bands, a little door with its latch, and a perch inside (named, so a caught bird can sit on it).
 */
export function buildCage(stock: PaperStock, rng: Rng): Group {
  const cage = new Group();
  const shape: Outline = rounded(
    [v(-0.2, 0), v(0.2, 0), v(0.2, 0.34), v(0.14, 0.44), v(0, 0.48), v(-0.14, 0.44), v(-0.2, 0.34)],
    4,
  );
  // The far side of the cage, seen between the near withies.
  cage.add(
    cut(stock, 'wickerDeep', handCut(shape, rng, 0.003, 0.04), {
      thickness: FOLIO,
      holes: cageGaps(0.02),
    }),
  );
  const perch = new Group();
  perch.name = 'perch';
  perch.position.set(0, 0.12, LAYER * 0.6);
  cage.add(perch);
  cage.add(
    place(
      cut(stock, 'wicker', rect(-0.16, 0.115, 0.32, 0.018), { thickness: FOLIO }),
      0,
      0,
      LAYER * 0.4,
    ),
  );
  // The near side: upright withies and woven bands.
  for (let i = 0; i < 9; i++) {
    const x = -0.18 + i * 0.045;
    const top = 0.34 + 0.13 * Math.cos((x / 0.2) * (Math.PI / 2));
    cage.add(
      place(
        cut(
          stock,
          'wicker',
          handCut(
            [v(x - 0.008, 0), v(x + 0.008, 0), v(x + 0.006, top), v(x - 0.006, top)],
            rng,
            0.002,
            0.03,
          ),
          { thickness: FOLIO },
        ),
        0,
        0,
        LAYER * 2,
      ),
    );
  }
  for (const y of [0.02, 0.2, 0.34]) {
    cage.add(
      place(
        printed(
          stock,
          'wicker',
          rect(-0.205, y, 0.41, 0.035),
          hatchFace(`cage-band-${y}`, 9, 0.5),
          { thickness: FOLIO },
        ),
        0,
        0,
        LAYER * 2.5,
      ),
    );
  }
  // The door, a little proud of the side, and its latch.
  cage.add(
    place(
      cut(stock, 'wickerDeep', rect(-0.07, 0.07, 0.14, 0.2), {
        thickness: FOLIO,
        holes: [rect(-0.055, 0.085, 0.11, 0.17)],
      }),
      0,
      0,
      LAYER * 3,
    ),
  );
  cage.add(
    place(
      cut(stock, 'string', rect(0.05, 0.16, 0.04, 0.02), { thickness: FOLIO }),
      0,
      0,
      LAYER * 3.3,
    ),
  );
  const loop: Outline = [...ellipse(0, 0.53, 0.05, 0.05, 14)];
  cage.add(
    place(
      cut(stock, 'wickerDeep', loop, {
        thickness: FOLIO,
        holes: [ellipse(0, 0.53, 0.032, 0.032, 12)],
      }),
      0,
      0,
      LAYER,
    ),
  );
  return cage;
}

/** Small windows through the cage's far side, so it reads as open weave rather than a board. */
function cageGaps(inset: number): Outline[] {
  const gaps: Outline[] = [];
  for (let i = 0; i < 8; i++) {
    const x = -0.16 + i * 0.045;
    for (const [y0, y1] of [
      [0.06, 0.19],
      [0.24, 0.32],
    ] as const) {
      gaps.push(rect(x + inset * 0.3, y0, 0.028, y1 - y0));
    }
  }
  return gaps;
}

/**
 * The black rod: three feet of iron lying on the ground, the rusty star on its end propped up so
 * it catches the eye.
 */
export function buildRod(stock: PaperStock, rng: Rng): Group {
  const rod = new Group();
  rod.add(
    cut(
      stock,
      'rod',
      handCut([v(-0.62, 0.02), v(0.5, 0.02), v(0.5, 0.06), v(-0.62, 0.06)], rng, 0.002, 0.05),
      { thickness: 0.03 },
    ),
  );
  rod.add(
    place(
      cut(stock, 'steelLight', rect(-0.6, 0.048, 1.08, 0.008), {
        thickness: FOLIO,
        shadows: false,
      }),
      0,
      0,
      LAYER,
    ),
  );
  const star: Outline = Array.from({ length: 10 }, (_, i) => {
    const a = Math.PI / 2 + (i / 10) * Math.PI * 2;
    const r = i % 2 === 0 ? 0.13 : 0.055;
    return v(0.56 + Math.cos(a) * r, 0.12 + Math.sin(a) * r);
  });
  rod.add(
    place(
      printed(stock, 'rust', handCut(star, rng, 0.003, 0.05), hatchFace('rod-star-rust', 4, 0.55)),
      0,
      0,
      LAYER * 1.2,
    ),
  );
  rod.add(
    place(
      cut(stock, 'rod', ellipse(0.56, 0.12, 0.03, 0.03, 10), { thickness: FOLIO }),
      0,
      0,
      LAYER * 1.6,
    ),
  );
  // Seen lying down from above, a little tipped towards the reader.
  rod.rotation.x = -0.55;
  return rod;
}
