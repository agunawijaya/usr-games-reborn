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
import { foilFace, hatchFace, plankFace, porcelainFace, rugFace } from '../paper/prints';
import type { PaperStock } from '../paper/materials';
import type { PaperColour } from '../paper/palette';
import { place, scalloped } from '../scenes/builder';

/**
 * The fifteen treasures as paper cutouts: foil for the metals, faceted card for the gems,
 * printed porcelain and a knotted rug. Each is built upright in its own plane, base on y = 0,
 * facing +z, at object scale beside the dwarf (2.7 units). Shiny things carry a glint: a little
 * four-pointed star of glowing paper that the lamp seems to catch.
 */

/** The original's object numbers for the treasures (glorkz section 5, 50 to 64). */
export const TREASURES = [50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61, 62, 63, 64] as const;
export type TreasureNumber = (typeof TREASURES)[number];

const LAYER = 0.02;

type Builder = (stock: PaperStock, rng: Rng) => Group;

export const TREASURE_BUILDERS: Record<TreasureNumber, Builder> = {
  50: nugget,
  51: diamonds,
  52: silverBars,
  53: jewelry,
  54: coins,
  55: chest,
  56: goldenEggs,
  57: trident,
  58: vase,
  59: emerald,
  60: pyramid,
  61: pearl,
  62: rolledRug,
  63: spices,
  64: chain,
};

/** A four-pointed star of light, glowing a little by itself so it reads even in shadow. */
export function glint(stock: PaperStock, size: number): Group {
  const star: Outline = Array.from({ length: 8 }, (_, k) => {
    const a = (k / 8) * Math.PI * 2 + Math.PI / 2;
    const r = (k % 2 ? size * 0.2 : size) * 0.6;
    return v(Math.cos(a) * r, Math.sin(a) * r);
  });
  const group = new Group();
  group.add(
    cut(stock, 'glint', star, {
      thickness: FOLIO,
      shadows: false,
      glow: { colour: 'glint', light: 0.6, dark: 1.1 },
    }),
  );
  return group;
}

function foil(
  stock: PaperStock,
  colour: PaperColour,
  outline: Outline,
  name: string,
): ReturnType<typeof printed> {
  return printed(stock, colour, outline, foilFace(name), { foil: true });
}

/**
 * The large gold nugget: three lumps fused together, each with its own bright facets, dark
 * crevices where they meet, and glints, so it reads as raw gold and never as a loaf.
 */
function nugget(stock: PaperStock, rng: Rng): Group {
  const group = new Group();
  const lumps: [number, number, number, number][] = [
    [-0.14, 0.13, 0.24, 0.15],
    [0.14, 0.11, 0.22, 0.13],
    [0.0, 0.26, 0.17, 0.12],
  ];
  lumps.forEach(([x, y, rx, ry], i) => {
    const outline = Array.from({ length: 11 }, (_, k) => {
      const a = (k / 11) * Math.PI * 2;
      const r = 0.82 + rng.float(0, 0.3);
      return v(x + Math.cos(a) * rx * r, Math.max(0, y + Math.sin(a) * ry * r));
    });
    group.add(
      place(
        foil(stock, i === 2 ? 'saffron' : 'gold', handCut(outline, rng, 0.01, 0.06), `nugget-${i}`),
        0,
        0,
        LAYER * i * 0.6,
      ),
    );
    // Bright facets on each lump's upper left, where the light falls.
    const facet = [
      v(x - rx * 0.55, y + ry * 0.1),
      v(x - rx * 0.1, y + ry * 0.75),
      v(x + rx * 0.15, y + ry * 0.3),
      v(x - rx * 0.25, y - ry * 0.05),
    ];
    group.add(
      place(
        cut(stock, 'glint', facet, { thickness: FOLIO, shadows: false }),
        0,
        0,
        LAYER * (i * 0.6 + 0.3),
      ),
    );
    group.add(
      place(
        cut(
          stock,
          'goldShade',
          [
            v(x + rx * 0.2, y - ry * 0.7),
            v(x + rx * 0.85, y - ry * 0.2),
            v(x + rx * 0.6, y - ry * 0.75),
          ],
          { thickness: FOLIO },
        ),
        0,
        0,
        LAYER * (i * 0.6 + 0.3),
      ),
    );
  });
  // Crevices between the lumps.
  for (const crease of [
    [v(-0.02, 0.04), v(0.01, 0.04), v(0.03, 0.2), v(0.0, 0.2)],
    [v(-0.12, 0.22), v(-0.08, 0.2), v(0.05, 0.19), v(0.02, 0.22)],
  ]) {
    group.add(
      place(
        cut(stock, 'umberDeep', crease, { thickness: FOLIO, shadows: false }),
        0,
        0,
        LAYER * 1.6,
      ),
    );
  }
  group.add(place(glint(stock, 0.13), -0.12, 0.26, LAYER * 2.4));
  group.add(place(glint(stock, 0.08), 0.2, 0.18, LAYER * 2.4));
  return group;
}

/** A brilliant-cut gem seen from the side: a crown above the girdle, a pavilion to the point. */
function gem(stock: PaperStock, colour: PaperColour, light: PaperColour, size: number): Group {
  const group = new Group();
  const body: Outline = [
    v(-size, size * 0.9),
    v(-size * 0.6, size * 1.3),
    v(size * 0.6, size * 1.3),
    v(size, size * 0.9),
    v(0, 0),
  ];
  group.add(cut(stock, colour, body, { foil: true }));
  group.add(
    place(
      cut(
        stock,
        light,
        [
          v(-size * 0.6, size * 1.3),
          v(-size * 0.2, size * 0.9),
          v(size * 0.2, size * 0.9),
          v(size * 0.6, size * 1.3),
        ],
        { thickness: FOLIO },
      ),
      0,
      0,
      LAYER,
    ),
  );
  group.add(
    place(
      cut(stock, light, [v(-size * 0.2, size * 0.9), v(0, 0.02), v(-size * 0.45, size * 0.9)], {
        thickness: FOLIO,
      }),
      0,
      0,
      LAYER,
    ),
  );
  group.add(
    place(
      cut(
        stock,
        'glint',
        [v(size * 0.25, size * 0.9), v(size * 0.45, size * 0.9), v(size * 0.05, size * 0.15)],
        { thickness: FOLIO, shadows: false },
      ),
      0,
      0,
      LAYER * 1.2,
    ),
  );
  return group;
}

function diamonds(stock: PaperStock): Group {
  const group = new Group();
  for (const [x, size, tilt] of [
    [-0.22, 0.16, 0.2],
    [0.18, 0.2, -0.1],
    [0.0, 0.13, 0.05],
  ] as const) {
    const stone = gem(stock, 'diamond', 'glint', size);
    stone.position.set(x, 0, x === 0 ? LAYER * 3 : 0);
    stone.rotation.z = tilt;
    group.add(stone);
  }
  group.add(place(glint(stock, 0.14), 0.24, 0.42, LAYER * 4));
  return group;
}

/** One bar of silver, its front and its top folded from one strip. */
function ingot(stock: PaperStock, metal: PaperColour, shade: PaperColour, name: string): Group {
  const group = new Group();
  group.add(foil(stock, shade, [v(-0.3, 0), v(0.3, 0), v(0.24, 0.14), v(-0.24, 0.14)], name));
  const top = foil(
    stock,
    metal,
    [v(-0.24, 0), v(0.24, 0), v(0.2, 0.16), v(-0.2, 0.16)],
    `${name}-top`,
  );
  top.rotation.x = -Math.PI / 2 + 0.25;
  top.position.y = 0.14;
  group.add(top);
  group.add(
    place(
      cut(stock, 'ink', rect(-0.08, 0.05, 0.16, 0.03), { thickness: FOLIO, shadows: false }),
      0,
      0,
      LAYER,
    ),
  );
  return group;
}

function silverBars(stock: PaperStock): Group {
  const group = new Group();
  [
    [-0.32, 0, 0],
    [0.32, 0, 0],
    [0, 0.15, -0.08],
  ].forEach(([x, y, z], i) => {
    const bar = ingot(stock, 'silver', 'silverShade', `silver-${i}`);
    bar.position.set(x!, y!, z!);
    group.add(bar);
  });
  group.add(place(glint(stock, 0.1), 0.12, 0.38, LAYER * 3));
  return group;
}

function jewelry(stock: PaperStock): Group {
  const group = new Group();
  // A little velvet cushion, and a necklace draped over it with a ruby drop.
  group.add(
    printed(
      stock,
      'velvet',
      rounded(
        [v(-0.4, 0), v(0.4, 0), v(0.44, 0.14), v(0.3, 0.22), v(-0.3, 0.22), v(-0.44, 0.14)],
        3,
      ),
      hatchFace('cushion', 6, 0.55),
    ),
  );
  for (let i = 0; i <= 12; i++) {
    const a = Math.PI * (0.1 + (i / 12) * 0.8);
    const bead = cut(
      stock,
      'gold',
      ellipse(Math.cos(a) * 0.3, 0.32 - Math.sin(a) * 0.14, 0.03, 0.03, 8),
      { thickness: FOLIO, foil: true },
    );
    group.add(place(bead, 0, 0, LAYER));
  }
  group.add(place(gem(stock, 'ruby', 'stripeRed', 0.07), 0, 0.06, LAYER * 1.5));
  // A ring with a sapphire, stood on its edge.
  const ring = new Group();
  ring.add(
    cut(stock, 'gold', ellipse(0, 0.12, 0.1, 0.11, 18), {
      thickness: FOLIO,
      holes: [ellipse(0, 0.12, 0.07, 0.08, 16)],
      foil: true,
    }),
  );
  ring.add(place(gem(stock, 'sapphire', 'cobalt', 0.05), 0, 0.2, LAYER));
  ring.position.set(0.34, 0.2, LAYER * 2);
  group.add(ring);
  group.add(place(glint(stock, 0.1), -0.2, 0.36, LAYER * 3));
  return group;
}

function coins(stock: PaperStock, rng: Rng): Group {
  const group = new Group();
  // A stack seen edge on, then coins leaning against it face out.
  for (let i = 0; i < 7; i++) {
    group.add(
      place(
        cut(
          stock,
          i % 2 ? 'goldShade' : 'gold',
          rect(-0.22 + rng.float(-0.02, 0.02), i * 0.05, 0.44, 0.05),
          { thickness: FOLIO, foil: true },
        ),
        0,
        0,
        0,
      ),
    );
  }
  for (const [x, y, r] of [
    [-0.3, 0.13, 0.13],
    [0.28, 0.12, 0.12],
    [0.06, 0.1, 0.1],
  ] as const) {
    const coin = new Group();
    coin.add(foil(stock, 'gold', ellipse(0, 0, r, r, 20), `coin-${x}`));
    coin.add(
      place(
        cut(stock, 'goldShade', ellipse(0, 0, r * 0.78, r * 0.78, 20), {
          thickness: FOLIO,
          holes: [ellipse(0, 0, r * 0.68, r * 0.68, 20)],
        }),
        0,
        0,
        LAYER,
      ),
    );
    // A crowned head struck in the middle: our own little emblem, not any real coin.
    coin.add(
      place(
        cut(
          stock,
          'goldShade',
          [
            v(-r * 0.35, -r * 0.2),
            v(r * 0.35, -r * 0.2),
            v(r * 0.35, r * 0.15),
            v(r * 0.18, r * 0.02),
            v(0, r * 0.32),
            v(-r * 0.18, r * 0.02),
            v(-r * 0.35, r * 0.15),
          ],
          { thickness: FOLIO },
        ),
        0,
        0,
        LAYER * 1.4,
      ),
    );
    coin.position.set(x, y, LAYER * 3);
    coin.rotation.z = x * 0.6;
    group.add(coin);
  }
  group.add(place(glint(stock, 0.1), 0.3, 0.32, LAYER * 5));
  return group;
}

function chest(stock: PaperStock, rng: Rng): Group {
  const group = new Group();
  const wood = plankFace('chest-wood', 4, false);
  group.add(printed(stock, 'plank', handCut(rect(-0.5, 0, 1.0, 0.5), rng, 0.004, 0.06), wood));
  // Gold heaped inside, showing over the rim under the lifted lid.
  group.add(
    place(
      foil(stock, 'gold', scalloped(rng, 0, 0.52, 0.42, 0.08, 7, 0.4), 'chest-gold'),
      0,
      0,
      -LAYER,
    ),
  );
  const lid = new Group();
  lid.position.set(0, 0.5, -0.02);
  lid.rotation.x = -0.55;
  lid.add(
    printed(
      stock,
      'plankDark',
      [v(-0.52, 0), v(0.52, 0), v(0.52, 0.18), v(0.3, 0.3), v(-0.3, 0.3), v(-0.52, 0.18)],
      wood,
    ),
  );
  group.add(lid);
  for (const x of [-0.36, 0.36]) {
    group.add(
      place(foil(stock, 'brass', rect(x - 0.05, 0, 0.1, 0.5), `chest-band-${x}`), 0, 0, LAYER),
    );
  }
  group.add(
    place(foil(stock, 'brass', rect(-0.08, 0.3, 0.16, 0.16), 'chest-lock'), 0, 0, LAYER * 1.2),
  );
  group.add(
    place(
      cut(stock, 'ink', [v(-0.015, 0.34), v(0.015, 0.34), v(0.015, 0.4), v(-0.015, 0.4)], {
        thickness: FOLIO,
        shadows: false,
      }),
      0,
      0,
      LAYER * 1.5,
    ),
  );
  group.add(place(glint(stock, 0.12), 0.2, 0.62, LAYER * 2));
  return group;
}

/**
 * The golden eggs in their nest: a woven bowl of twigs seen from the front, its back rim behind
 * the eggs and its front rim across their lower halves, so three big gold eggs sit up in it.
 */
function goldenEggs(stock: PaperStock, rng: Rng): Group {
  const group = new Group();
  // The back of the nest, behind the eggs.
  const back: Outline = Array.from({ length: 13 }, (_, k) => {
    const a = Math.PI * (k / 12);
    return v(Math.cos(a) * 0.42, 0.2 + Math.sin(a) * 0.09);
  }).concat([v(-0.42, 0.14), v(0.42, 0.14)].reverse());
  group.add(
    printed(stock, 'trunk', handCut(back, rng, 0.006, 0.06), hatchFace('nest-back', 6, 0.8)),
  );
  for (const [x, y, s] of [
    [-0.17, 0.25, 1],
    [0.15, 0.24, 1.05],
    [-0.01, 0.31, 1.1],
  ] as const) {
    const egg = new Group();
    egg.add(foil(stock, 'gold', ellipse(x, y, 0.105 * s, 0.14 * s, 22), `egg-${x}`));
    egg.add(
      place(
        cut(stock, 'glint', ellipse(x - 0.035 * s, y + 0.05 * s, 0.02 * s, 0.04 * s, 10), {
          thickness: FOLIO,
          shadows: false,
        }),
        0,
        0,
        LAYER * 0.5,
      ),
    );
    egg.add(
      place(
        cut(
          stock,
          'goldShade',
          [
            v(x + 0.06 * s, y - 0.1 * s),
            v(x + 0.1 * s, y - 0.02 * s),
            v(x + 0.09 * s, y + 0.05 * s),
            v(x + 0.05 * s, y - 0.06 * s),
          ],
          { thickness: FOLIO },
        ),
        0,
        0,
        LAYER * 0.4,
      ),
    );
    egg.position.z = y > 0.28 ? LAYER : LAYER * 2;
    group.add(egg);
  }
  // The front of the nest: a deep woven bowl, twigs crossing it and poking out at the rim.
  const bowl: Outline = rounded(
    [v(-0.46, 0.24), v(0.46, 0.24), v(0.38, 0.08), v(0.2, 0.0), v(-0.2, 0.0), v(-0.38, 0.08)],
    4,
  );
  group.add(
    place(
      printed(stock, 'straw', handCut(bowl, rng, 0.008, 0.05), hatchFace('nest-weave', 5, 0.9)),
      0,
      0,
      LAYER * 3,
    ),
  );
  for (let i = 0; i < 14; i++) {
    const y0 = rng.float(0.02, 0.22);
    const x0 = rng.float(-0.44, 0.2);
    const length = rng.float(0.18, 0.4);
    const tilt = rng.float(-0.08, 0.08);
    group.add(
      place(
        cut(
          stock,
          i % 3 ? 'trunk' : 'straw',
          [
            v(x0, y0),
            v(x0 + length, y0 + tilt),
            v(x0 + length, y0 + tilt + 0.014),
            v(x0, y0 + 0.014),
          ],
          { thickness: FOLIO, shadows: false },
        ),
        0,
        0,
        LAYER * 3.4,
      ),
    );
  }
  for (let i = 0; i < 6; i++) {
    const x = rng.float(-0.42, 0.42);
    group.add(
      place(
        cut(
          stock,
          'trunk',
          [
            v(x, 0.22),
            v(x + 0.012, 0.22),
            v(x + rng.float(-0.1, 0.1), 0.3),
            v(x + rng.float(-0.1, 0.1) - 0.01, 0.3),
          ],
          { thickness: FOLIO, shadows: false },
        ),
        0,
        0,
        LAYER * 3.6,
      ),
    );
  }
  group.add(place(glint(stock, 0.11), 0.02, 0.46, LAYER * 4));
  return group;
}

function trident(stock: PaperStock): Group {
  const group = new Group();
  group.add(foil(stock, 'gold', rect(-0.025, 0, 0.05, 1.2), 'trident-shaft'));
  const head: Outline = [
    v(-0.24, 1.2),
    v(0.24, 1.2),
    v(0.24, 1.5),
    v(0.3, 1.62),
    v(0.2, 1.52),
    v(0.2, 1.28),
    v(0.04, 1.28),
    v(0.04, 1.62),
    v(0.1, 1.62),
    v(0, 1.78),
    v(-0.1, 1.62),
    v(-0.04, 1.62),
    v(-0.04, 1.28),
    v(-0.2, 1.28),
    v(-0.2, 1.52),
    v(-0.3, 1.62),
    v(-0.24, 1.5),
  ];
  group.add(foil(stock, 'gold', head, 'trident-head'));
  for (const [y, colour] of [
    [1.1, 'emerald'],
    [0.95, 'ruby'],
    [0.8, 'sapphire'],
  ] as const) {
    group.add(place(gem(stock, colour, 'glint', 0.045), 0, y - 0.05, LAYER));
  }
  group.add(place(glint(stock, 0.12), 0.18, 1.7, LAYER * 2));
  return group;
}

function vase(stock: PaperStock, rng: Rng): Group {
  const group = new Group();
  const outline: Outline = rounded(
    [
      v(-0.14, 0),
      v(0.14, 0),
      v(0.2, 0.08),
      v(0.3, 0.36),
      v(0.26, 0.6),
      v(0.12, 0.74),
      v(0.11, 0.86),
      v(0.16, 0.92),
      v(-0.16, 0.92),
      v(-0.11, 0.86),
      v(-0.12, 0.74),
      v(-0.26, 0.6),
      v(-0.3, 0.36),
      v(-0.2, 0.08),
    ],
    3,
  );
  group.add(printed(stock, 'porcelain', handCut(outline, rng, 0.002, 0.04), porcelainFace('vase')));
  group.add(
    place(
      cut(stock, 'glint', [v(-0.2, 0.36), v(-0.16, 0.36), v(-0.12, 0.62), v(-0.15, 0.6)], {
        thickness: FOLIO,
        shadows: false,
      }),
      0,
      0,
      LAYER,
    ),
  );
  return group;
}

function emerald(stock: PaperStock): Group {
  const group = gem(stock, 'emerald', 'emeraldLight', 0.26);
  group.add(place(glint(stock, 0.13), 0.16, 0.36, LAYER * 2));
  return group;
}

/**
 * The platinum pyramid. Polished metal reads as metal by contrast, not by colour: each face
 * carries a dark mirrored band of the cave and a near-white streak of light, the faces are a
 * cool blue-grey, and they give off a little cool light of their own, so a warm lamp cannot
 * turn the pyramid to cream or brass.
 */
function pyramid(stock: PaperStock): Group {
  const group = new Group();
  const cool = (light: number, dark: number) => ({
    thickness: FOLIO,
    glow: { colour: 'platinumSheen' as const, light, dark },
  });
  const apex = v(-0.04, 0.5);
  // The lit face, then the shaded one.
  // A strong warm lamp clips any pale face to cream. So both faces are cut from dark blue-grey,
  // which the lamp cannot push past a mid grey, and lifted by their own cool light. The bright
  // edges and streaks do the shining.
  group.add(cut(stock, 'platinumDeep', [v(-0.34, 0), v(0.06, 0), apex], cool(0.6, 0.45)));
  group.add(
    cut(stock, 'coolSlateDeep', [v(0.06, 0), v(0.36, 0.06), apex], {
      thickness: FOLIO,
      glow: { colour: 'platinumLit' as const, light: 0.18, dark: 0.22 },
    }),
  );
  // Mirrored cave: a dark band across each face, as polished metal shows its surroundings.
  group.add(
    place(
      cut(stock, 'coolSlateDeep', [v(-0.3, 0.07), v(0.04, 0.07), v(0.03, 0.15), v(-0.25, 0.15)], {
        thickness: FOLIO,
        shadows: false,
      }),
      0,
      0,
      LAYER * 0.4,
    ),
  );
  group.add(
    place(
      cut(stock, 'coolSlateDeep', [v(0.07, 0.05), v(0.31, 0.09), v(0.24, 0.17), v(0.05, 0.14)], {
        thickness: FOLIO,
        shadows: false,
      }),
      0,
      0,
      LAYER * 0.4,
    ),
  );
  // Light: a broad soft sheen on the lit face, bright edges, a hard streak on the shaded face.
  const shine = {
    thickness: FOLIO,
    shadows: false,
    glow: { colour: 'glint' as const, light: 0.7, dark: 1 },
  };
  group.add(
    place(
      cut(
        stock,
        'steelLight',
        [v(-0.2, 0.2), v(-0.06, 0.2), v(-0.05, 0.42), v(-0.1, 0.42)],
        cool(0.4, 0.5),
      ),
      0,
      0,
      LAYER * 0.5,
    ),
  );
  group.add(
    place(
      cut(stock, 'glint', [v(0.045, 0), v(0.085, 0), v(-0.025, 0.5), v(-0.05, 0.5)], shine),
      0,
      0,
      LAYER,
    ),
  );
  group.add(
    place(
      cut(stock, 'glint', [v(-0.34, 0), v(-0.3, 0), v(-0.045, 0.47), v(-0.05, 0.5)], shine),
      0,
      0,
      LAYER,
    ),
  );
  group.add(
    place(
      cut(stock, 'glint', [v(0.16, 0.2), v(0.19, 0.21), v(0.02, 0.44), v(0.0, 0.43)], shine),
      0,
      0,
      LAYER * 0.6,
    ),
  );
  group.add(place(glint(stock, 0.13), -0.04, 0.5, LAYER * 2));
  return group;
}

function pearl(stock: PaperStock, rng: Rng): Group {
  const group = new Group();
  // The open shell it came from, and the pearl sitting in its lower half.
  group.add(
    printed(
      stock,
      'pebble',
      scalloped(rng, 0, 0.32, 0.34, 0.24, 9, 0.08).map((p) => p.clone().setY(Math.max(p.y, 0.26))),
      hatchFace('shell-top', 5, 0.3),
    ),
  );
  group.add(
    place(
      printed(
        stock,
        'pebble',
        [v(-0.36, 0.12), v(0.36, 0.12), v(0.3, 0.02), v(-0.3, 0.02)],
        hatchFace('shell-bottom', 5, 0.3),
      ),
      0,
      0,
      LAYER,
    ),
  );
  group.add(
    place(cut(stock, 'pearl', ellipse(0, 0.2, 0.12, 0.12, 22), { foil: true }), 0, 0, LAYER * 2),
  );
  group.add(
    place(
      cut(stock, 'glint', ellipse(-0.04, 0.24, 0.035, 0.03, 10), {
        thickness: FOLIO,
        shadows: false,
      }),
      0,
      0,
      LAYER * 3,
    ),
  );
  return group;
}

function rolledRug(stock: PaperStock): Group {
  const group = new Group();
  const flat = printed(stock, 'rugRed', rect(-0.5, 0, 1.0, 0.7), rugFace('rolled-rug'), {
    thickness: FOLIO,
  });
  flat.rotation.x = -Math.PI / 2;
  flat.position.set(0, 0.01, 0.05);
  group.add(flat);
  // The roll at its far end, seen end-on as a spiral of rug.
  const roll = new Group();
  roll.add(cut(stock, 'rugBlue', rect(-0.5, 0, 1.0, 0.28), { thickness: 0.04 }));
  for (let r = 0; r < 3; r++) {
    roll.add(
      place(
        cut(stock, r % 2 ? 'rugGold' : 'rugRed', rect(-0.5, 0.06 + r * 0.06, 1.0, 0.03), {
          thickness: FOLIO,
          shadows: false,
        }),
        0,
        0,
        0.03,
      ),
    );
  }
  roll.position.set(0, 0, -0.66);
  group.add(roll);
  return group;
}

function spices(stock: PaperStock, rng: Rng): Group {
  const group = new Group();
  for (const [x, colour, tall] of [
    [-0.2, 'spice', 0.4],
    [0.22, 'saffron', 0.32],
  ] as const) {
    const sack: Outline = rounded(
      [
        v(x - 0.18, 0),
        v(x + 0.18, 0),
        v(x + 0.2, tall * 0.7),
        v(x + 0.1, tall),
        v(x - 0.1, tall),
        v(x - 0.2, tall * 0.7),
      ],
      3,
    );
    group.add(
      printed(
        stock,
        'sack',
        handCut(sack, rng, 0.004, 0.04),
        hatchFace(`spice-sack-${x}`, 6, 0.55),
      ),
    );
    group.add(
      place(
        cut(stock, colour, scalloped(rng, x, tall - 0.02, 0.1, 0.04, 6, 0.3), { thickness: FOLIO }),
        0,
        0,
        LAYER,
      ),
    );
    group.add(
      place(
        cut(stock, 'string', rect(x - 0.12, tall * 0.74, 0.24, 0.03), { thickness: FOLIO }),
        0,
        0,
        LAYER,
      ),
    );
    // A little heap spilled at its foot.
    group.add(
      place(
        cut(
          stock,
          colour,
          scalloped(rng, x + 0.16, 0.03, 0.14, 0.04, 6, 0.4).map((p) =>
            p.clone().setY(Math.max(0, p.y)),
          ),
          { thickness: FOLIO },
        ),
        0,
        0,
        LAYER * 2,
      ),
    );
  }
  return group;
}

function chain(stock: PaperStock): Group {
  const group = new Group();
  // Heavy links coiled in a heap: alternate links face on and edge on, as a real chain lies.
  let k = 0;
  for (let ring = 0; ring < 3; ring++) {
    const count = 8 - ring * 2;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const x = Math.cos(a) * (0.34 - ring * 0.1);
      const y = 0.08 + ring * 0.09 + Math.sin(a) * 0.04;
      const faceOn = k++ % 2 === 0;
      const link = cut(
        stock,
        faceOn ? 'gold' : 'goldShade',
        ellipse(x, y, faceOn ? 0.08 : 0.03, 0.055, 14),
        {
          thickness: FOLIO,
          holes: faceOn ? [ellipse(x, y, 0.045, 0.025, 12)] : [],
          foil: true,
        },
      );
      group.add(place(link, 0, 0, Math.sin(a) * 0.06 + LAYER * ring));
    }
  }
  group.add(place(glint(stock, 0.1), 0.1, 0.36, LAYER * 6));
  return group;
}
