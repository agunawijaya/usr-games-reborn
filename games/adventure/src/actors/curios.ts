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
import { foilFace, hatchFace, leafFace, plankFace, rockFace } from '../paper/prints';
import { printedFace } from '../paper/textures';
import type { PaperStock } from '../paper/materials';
import type { PaperColour } from '../paper/palette';
import { place } from '../scenes/builder';

/**
 * The cave's curios as paper cutouts: the things the original leaves in the deeper rooms. Each is
 * built upright in its own plane, base on y = 0, at the dwarf's scale (2.7 to the tip of his
 * hood). Those the reader can carry are about knee-high on him; the fixtures (the tablet, the
 * door, the vending machine) are drawn at the size the text gives them.
 */

const LAYER = 0.02;

/** "A small velvet pillow lies on the floor": a plump cushion, its seams piped, a tassel at each corner. */
export function buildPillow(stock: PaperStock, rng: Rng): Group {
  const pillow = new Group();
  const body: Outline = rounded(
    [v(-0.3, 0.02), v(0.3, 0.02), v(0.34, 0.12), v(0.3, 0.24), v(-0.3, 0.24), v(-0.34, 0.12)],
    5,
  );
  pillow.add(
    printed(stock, 'velvet', handCut(body, rng, 0.004, 0.05), hatchFace('pillow-nap', 3, 0.85)),
  );
  // The plump middle catches the light; the seam runs round it.
  pillow.add(
    place(
      cut(stock, 'rugRed', ellipse(-0.04, 0.15, 0.17, 0.05, 16), {
        thickness: FOLIO,
        shadows: false,
      }),
      0,
      0,
      LAYER,
    ),
  );
  pillow.add(
    place(
      cut(stock, 'gold', rect(-0.29, 0.125, 0.58, 0.012), { thickness: FOLIO }),
      0,
      0,
      LAYER * 1.4,
    ),
  );
  for (const [x, y] of [
    [-0.33, 0.04],
    [0.33, 0.04],
    [-0.31, 0.23],
    [0.31, 0.23],
  ] as const) {
    const side = Math.sign(x);
    pillow.add(
      place(
        cut(
          stock,
          'gold',
          [
            v(x, y),
            v(x + side * 0.05, y - 0.02),
            v(x + side * 0.07, y - 0.07),
            v(x + side * 0.03, y - 0.06),
          ],
          { thickness: FOLIO },
        ),
        0,
        0,
        LAYER * 1.6,
      ),
    );
  }
  return pillow;
}

/** A few recent issues of the magazine: a fanned stack, each cover with a masthead band and a cave picture. */
export function buildMagazines(stock: PaperStock, rng: Rng): Group {
  const stack = new Group();
  const covers = ['rugBlue', 'rugRed', 'emerald'] as const;
  covers.forEach((colour, i) => {
    const issue = new Group();
    issue.add(cut(stock, 'porcelain', rect(-0.16, 0, 0.32, 0.42), { thickness: FOLIO }));
    issue.add(
      place(
        cut(stock, colour, rect(-0.15, 0.33, 0.3, 0.07), { thickness: FOLIO }),
        0,
        0,
        LAYER * 0.5,
      ),
    );
    // The cover picture: a cave mouth with a lamp in it.
    const mouth: Outline = [
      v(-0.1, 0.05),
      v(-0.1, 0.18),
      v(-0.05, 0.27),
      v(0.05, 0.27),
      v(0.1, 0.18),
      v(0.1, 0.05),
    ];
    issue.add(place(cut(stock, 'caveRock', mouth, { thickness: FOLIO }), 0, 0, LAYER * 0.5));
    issue.add(
      place(
        cut(
          stock,
          'abyss',
          [v(-0.05, 0.05), v(-0.05, 0.15), v(0, 0.21), v(0.05, 0.15), v(0.05, 0.05)],
          { thickness: FOLIO },
        ),
        0,
        0,
        LAYER * 0.7,
      ),
    );
    issue.add(
      place(
        cut(stock, 'saffron', ellipse(0, 0.1, 0.018, 0.026, 8), {
          thickness: FOLIO,
          glow: { colour: 'saffron', light: 0.6, dark: 1 },
        }),
        0,
        0,
        LAYER * 0.9,
      ),
    );
    issue.rotation.z = (i - 1) * 0.16 + rng.float(-0.04, 0.04);
    issue.position.set((i - 1) * 0.09, 0, i * LAYER * 2.2);
    stack.add(issue);
  });
  return stack;
}

/**
 * The enormous clam (or, once it has given up its pearl, the oyster): two ribbed fan-shaped
 * valves shut tight, growth lines across the ribs and a pearly lip where they meet.
 */
export function buildBivalve(stock: PaperStock, rng: Rng, kind: 'clam' | 'oyster'): Group {
  const shell = new Group();
  const ribs = kind === 'clam' ? 11 : 8;
  const width = 0.62;
  const height = 0.46;
  // The back valve, a shade darker, peeping above the front one.
  const valve = (rise: number): Outline =>
    Array.from({ length: 25 }, (_, i) => {
      const a = Math.PI * (i / 24);
      const scallop = 1 + 0.03 * Math.cos(a * ribs * 2);
      return v(Math.cos(a) * width * scallop, Math.sin(a) * height * rise * scallop);
    }).concat([v(-width, 0), v(width, 0)].reverse());
  shell.add(
    cut(
      stock,
      kind === 'clam' ? 'pebble' : 'caveRockDeep',
      handCut(valve(1.08), rng, 0.006, 0.05),
      { thickness: FOLIO },
    ),
  );
  shell.add(
    place(
      printed(
        stock,
        kind === 'clam' ? 'dripstone' : 'caveRock',
        handCut(valve(1), rng, 0.006, 0.05),
        hatchFace(`${kind}-shell`, 6, 0.7),
      ),
      0,
      0,
      LAYER,
    ),
  );
  // Ribs radiating from the hinge, and growth lines crossing them.
  for (let r = 1; r < ribs; r++) {
    const a = Math.PI * (r / ribs);
    shell.add(
      place(
        cut(
          stock,
          'pearl',
          [
            v(0, 0.02),
            v(Math.cos(a) * width * 0.96, Math.sin(a) * height * 0.96),
            v(Math.cos(a) * width * 0.96 + 0.012, Math.sin(a) * height * 0.96),
            v(0.012, 0.02),
          ],
          { thickness: FOLIO, shadows: false },
        ),
        0,
        0,
        LAYER * 1.5,
      ),
    );
  }
  for (const k of [0.45, 0.7]) {
    const arc: Outline = Array.from({ length: 13 }, (_, i) => {
      const a = Math.PI * (i / 12);
      return v(Math.cos(a) * width * k, Math.sin(a) * height * k);
    });
    const inner = arc.map((p) => v(p.x * 0.97, p.y * 0.97)).reverse();
    shell.add(
      place(
        cut(stock, 'caveRockDeep', [...arc, ...inner], { thickness: FOLIO, shadows: false }),
        0,
        0,
        LAYER * 1.7,
      ),
    );
  }
  // The pearly lip where the valves close.
  shell.add(
    place(
      cut(stock, 'pearl', rect(-width * 0.98, 0, width * 1.96, 0.04), {
        thickness: FOLIO,
        glow: { colour: 'pearl', light: 0.15, dark: 0.3 },
      }),
      0,
      0,
      LAYER * 2,
    ),
  );
  shell.add(
    place(
      cut(stock, 'caveRockDeep', ellipse(0, 0.03, 0.09, 0.05, 12), { thickness: FOLIO }),
      0,
      0,
      LAYER * 2.2,
    ),
  );
  return shell;
}

/** Carved letters: cut into the stone, dark in the groove with a pale lip below each stroke. */
function carvedFace(name: string, lines: readonly string[]) {
  return printedFace(name, 768, 384, (c, rng, w, h) => {
    for (let i = 0; i < 40; i++) {
      c.fillStyle = `rgba(${rng.chance(0.5) ? '255,250,240' : '50,40,30'},${rng.float(0.04, 0.1)})`;
      c.beginPath();
      c.ellipse(
        rng.float(0, w),
        rng.float(0, h),
        rng.float(10, 60),
        rng.float(4, 18),
        rng.float(0, 3),
        0,
        Math.PI * 2,
      );
      c.fill();
    }
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const size = Math.min(64, (h * 0.72) / lines.length);
    c.font = `600 ${size}px "Fraunces Variable", Georgia, serif`;
    lines.forEach((line, i) => {
      const y = h / 2 + (i - (lines.length - 1) / 2) * size * 1.2;
      c.fillStyle = 'rgba(255,248,235,0.5)';
      c.fillText(line, w / 2 + 1.5, y + 2.5, w * 0.88);
      c.fillStyle = 'rgba(30,22,16,0.8)';
      c.fillText(line, w / 2, y, w * 0.88);
    });
  });
}

/**
 * The massive stone tablet embedded in the wall, its words carved in: "Congratulations on bringing
 * light into the Dark-Room!" (the original's text, laid out in four lines). A frame of rougher
 * rock holds it.
 */
export function buildTablet(stock: PaperStock, rng: Rng): Group {
  const tablet = new Group();
  const frame: Outline = rounded(
    [v(-1.2, 0.4), v(1.2, 0.4), v(1.28, 1.2), v(1.18, 2.1), v(-1.16, 2.14), v(-1.27, 1.2)],
    3,
  );
  tablet.add(
    printed(
      stock,
      'caveRockDeep',
      handCut(frame, rng, 0.02, 0.2),
      rockFace('tablet-frame', false),
      { thickness: 0.1 },
    ),
  );
  tablet.add(
    place(
      printed(
        stock,
        'flagstone',
        handCut(rect(-1.02, 0.56, 2.04, 1.4), rng, 0.008, 0.1),
        carvedFace('tablet-words', [
          'Congratulations',
          'on bringing light',
          'into the',
          'Dark-Room!',
        ]),
      ),
      0,
      0,
      0.06,
    ),
  );
  return tablet;
}

/** The massive, rusty, iron door: riveted plates, strap hinges and rust bleeding from every rivet. */
export function buildRustyDoor(stock: PaperStock, rng: Rng, open: boolean): Group {
  const door = new Group();
  const frame = new Group();
  frame.add(
    printed(
      stock,
      'caveRockDeep',
      handCut(rect(-1.45, 0, 2.9, 3.6), rng, 0.02, 0.2),
      rockFace('door-frame', false),
      {
        thickness: 0.12,
        holes: [rounded([v(-1.1, 0), v(1.1, 0), v(1.1, 2.9), v(0, 3.3), v(-1.1, 2.9)], 4)],
      },
    ),
  );
  frame.add(
    place(
      cut(
        stock,
        'abyss',
        rounded([v(-1.1, 0), v(1.1, 0), v(1.1, 2.9), v(0, 3.3), v(-1.1, 2.9)], 4),
        { shadows: false },
      ),
      0,
      0,
      -0.4,
    ),
  );
  door.add(frame);
  const leaf = new Group();
  const plate: Outline = rounded(
    [v(0, 0), v(2.16, 0), v(2.16, 2.88), v(1.08, 3.26), v(0, 2.88)],
    4,
  );
  leaf.add(printed(stock, 'steel', handCut(plate, rng, 0.006, 0.08), foilFace('door-iron')));
  // Rust: blooms of orange-brown, heaviest along the foot.
  for (let i = 0; i < 9; i++) {
    const x = rng.float(0.15, 2);
    const y = i < 4 ? rng.float(0.05, 0.6) : rng.float(0.6, 2.8);
    leaf.add(
      place(
        cut(
          stock,
          'rust',
          handCut(ellipse(x, y, rng.float(0.1, 0.28), rng.float(0.06, 0.16), 10), rng, 0.02, 0.2),
          { thickness: FOLIO, shadows: false },
        ),
        0,
        0,
        LAYER * 0.5,
      ),
    );
  }
  // Strap hinges and rows of rivets.
  for (const y of [0.55, 2.35]) {
    leaf.add(place(cut(stock, 'rod', rect(0.02, y, 1.5, 0.16), { thickness: FOLIO }), 0, 0, LAYER));
    for (let k = 0; k < 6; k++)
      leaf.add(
        place(
          cut(stock, 'steelLight', ellipse(0.15 + k * 0.25, y + 0.08, 0.03, 0.03, 8), {
            thickness: FOLIO,
          }),
          0,
          0,
          LAYER * 1.4,
        ),
      );
  }
  for (let k = 0; k < 8; k++)
    leaf.add(
      place(
        cut(stock, 'steelLight', ellipse(1.95, 0.25 + k * 0.34, 0.03, 0.03, 8), {
          thickness: FOLIO,
        }),
        0,
        0,
        LAYER * 1.4,
      ),
    );
  leaf.add(
    place(
      cut(stock, 'rod', ellipse(1.8, 1.45, 0.09, 0.09, 12), {
        thickness: FOLIO,
        holes: [ellipse(1.8, 1.45, 0.05, 0.05, 10)],
      }),
      0,
      0,
      LAYER * 1.6,
    ),
  );
  // Hinged at its left edge: shut, it fills the doorway; open, it swings back into the dark.
  leaf.position.set(-1.08, 0, 0.02);
  leaf.rotation.y = open ? 1.25 : 0;
  door.add(leaf);
  return door;
}

/**
 * The massive vending machine at the dead end: a tall cabinet with a glass window full of
 * battery packs, a coin slot, a tray, and the plaque with the original's instructions.
 */
export function buildVendingMachine(stock: PaperStock, rng: Rng): Group {
  const machine = new Group();
  const cabinet: Outline = rounded(
    [v(-0.75, 0), v(0.75, 0), v(0.78, 2.5), v(0.6, 2.7), v(-0.6, 2.7), v(-0.78, 2.5)],
    3,
  );
  // The cabinet's depth runs back from its face, so the glass, slot and plaque sit on the front.
  const depth = 0.14;
  machine.add(
    place(
      printed(stock, 'rugRed', handCut(cabinet, rng, 0.006, 0.08), foilFace('vending-paint'), {
        thickness: depth,
      }),
      0,
      0,
      -depth / 2,
    ),
  );
  machine.add(
    place(cut(stock, 'porcelain', rect(-0.6, 1.1, 0.9, 1.3), { thickness: FOLIO }), 0, 0, LAYER),
  );
  // Rows of battery packs behind the glass.
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 4; col++) {
      const x = -0.52 + col * 0.21;
      const y = 1.2 + row * 0.4;
      machine.add(
        place(
          cut(stock, 'sapphire', rect(x, y, 0.14, 0.26), { thickness: FOLIO }),
          0,
          0,
          LAYER * 1.4,
        ),
      );
      machine.add(
        place(
          cut(stock, 'gold', rect(x + 0.04, y + 0.26, 0.06, 0.03), { thickness: FOLIO }),
          0,
          0,
          LAYER * 1.4,
        ),
      );
      machine.add(
        place(
          cut(stock, 'gold', rect(x, y + 0.1, 0.14, 0.04), { thickness: FOLIO }),
          0,
          0,
          LAYER * 1.6,
        ),
      );
    }
    machine.add(
      place(
        cut(stock, 'steelLight', rect(-0.6, 1.17 + row * 0.4, 0.9, 0.02), { thickness: FOLIO }),
        0,
        0,
        LAYER * 1.2,
      ),
    );
  }
  machine.add(
    place(
      cut(stock, 'glint', [v(-0.55, 1.15), v(-0.45, 1.15), v(-0.25, 2.35), v(-0.35, 2.35)], {
        thickness: FOLIO,
        shadows: false,
        glow: { colour: 'glint', light: 0.3, dark: 0.5 },
      }),
      0,
      0,
      LAYER * 2,
    ),
  );
  // The coin slot and buttons on the right, the tray below.
  machine.add(
    place(cut(stock, 'steel', rect(0.38, 1.6, 0.28, 0.7), { thickness: FOLIO }), 0, 0, LAYER),
  );
  machine.add(
    place(
      cut(stock, 'abyss', rect(0.49, 2.05, 0.06, 0.16), { thickness: FOLIO }),
      0,
      0,
      LAYER * 1.4,
    ),
  );
  for (let k = 0; k < 3; k++)
    machine.add(
      place(
        cut(stock, 'saffron', ellipse(0.52, 1.72 + k * 0.1, 0.035, 0.035, 10), {
          thickness: FOLIO,
          glow: { colour: 'saffron', light: 0.4, dark: 0.9 },
        }),
        0,
        0,
        LAYER * 1.4,
      ),
    );
  machine.add(
    place(cut(stock, 'abyss', rect(-0.45, 0.35, 0.9, 0.3), { thickness: FOLIO }), 0, 0, LAYER),
  );
  machine.add(
    place(
      cut(stock, 'steelLight', rect(-0.5, 0.3, 1.0, 0.06), { thickness: FOLIO }),
      0,
      0,
      LAYER * 1.3,
    ),
  );
  // The plaque: the original's instructions.
  machine.add(
    place(
      printed(
        stock,
        'signBoard',
        rect(-0.6, 0.75, 1.2, 0.28),
        carvedFace('vending-plaque', ['Drop coins here to', 'receive fresh batteries.']),
      ),
      0,
      0,
      LAYER * 1.2,
    ),
  );
  return machine;
}

/** Fresh batteries (a pack of cells banded in blue and gold) or the worn-out pair, dented and dull. */
export function buildBatteries(stock: PaperStock, rng: Rng, worn: boolean): Group {
  const pack = new Group();
  const cells = worn ? 2 : 4;
  for (let i = 0; i < cells; i++) {
    const cell = new Group();
    cell.add(
      cut(
        stock,
        worn ? 'caveRockDeep' : 'sapphire',
        handCut(rect(-0.05, 0, 0.1, 0.26), rng, 0.002, 0.04),
        { thickness: FOLIO },
      ),
    );
    cell.add(
      place(
        cut(stock, worn ? 'steel' : 'gold', rect(-0.05, 0.08, 0.1, 0.05), { thickness: FOLIO }),
        0,
        0,
        LAYER,
      ),
    );
    cell.add(
      place(
        cut(stock, 'steelLight', rect(-0.02, 0.26, 0.04, 0.025), { thickness: FOLIO }),
        0,
        0,
        0,
      ),
    );
    cell.position.x = (i - (cells - 1) / 2) * 0.11;
    cell.rotation.z = worn ? (i ? 1.2 : -0.3) : 0;
    pack.add(cell);
  }
  return pack;
}

/**
 * The shadowy figure seen through the window: a dark paper silhouette of someone with a lamp,
 * one arm raised as if waving. (It is, as the reader may work out, their own reflection.)
 */
export function buildShadowyFigure(stock: PaperStock, rng: Rng): Group {
  const figure = new Group();
  const body: Outline = rounded(
    [
      v(-0.32, 0),
      v(0.32, 0),
      v(0.38, 1.1),
      v(0.3, 1.45),
      v(0.62, 1.95),
      v(0.7, 2.25),
      v(0.58, 2.28),
      v(0.42, 1.95),
      v(0.22, 1.62),
      v(0.14, 1.78),
      v(0.18, 2.05),
      v(0, 2.22),
      v(-0.18, 2.05),
      v(-0.14, 1.78),
      v(-0.3, 1.5),
      v(-0.4, 1.1),
    ],
    3,
  );
  figure.add(
    cut(stock, 'abyss', handCut(body, rng, 0.006, 0.08), { thickness: FOLIO, shadows: false }),
  );
  // The lamp it holds glows faintly at its side.
  figure.add(
    place(
      cut(stock, 'saffron', ellipse(-0.42, 0.95, 0.06, 0.09, 12), {
        thickness: FOLIO,
        glow: { colour: 'saffron', light: 0.6, dark: 1.2 },
      }),
      0,
      0,
      LAYER,
    ),
  );
  return figure;
}

/**
 * The plant in the west pit, as it grows when watered: a tiny shoot murmuring for water (state
 * 0), a twelve-foot beanstalk bellowing for more (2), and a gigantic one climbing out of sight
 * (4). The odd states are the moments of growth; they show the next size up.
 *
 * A grown beanstalk is three strands twisted round one another, hung with broad heart-shaped
 * leaves, curling tendrils and a few pods. It is cut in stages like a concertina: each stage is
 * hinged on the top of the one below (listed in `userData.stages`), so it can unfold upwards
 * stage by stage as the plant grows.
 */
export function buildPlant(stock: PaperStock, rng: Rng, state: number): Group {
  if (state < 2) return tinyPlant(stock, rng);
  const giant = state >= 4;
  const height = giant ? 9 : 4.4;
  const width = giant ? 0.5 : 0.3;
  const stages = giant ? 8 : 6;
  const stageHeight = height / stages;
  const leafPrint = leafFace('bean-leaf');
  const plant = new Group();
  const hinged: Group[] = [];
  let parent: Group = plant;
  for (let k = 0; k < stages; k++) {
    const stage = new Group();
    if (k > 0) stage.position.y = stageHeight;
    parent.add(stage);
    hinged.push(stage);
    parent = stage;
    const from = k / stages;
    const to = (k + 1) / stages;
    // Three strands, each wound round the others a little out of step, darkest at the back.
    STRANDS.forEach((strand, i) => {
      const left: ReturnType<typeof v>[] = [];
      const right: ReturnType<typeof v>[] = [];
      for (let j = 0; j <= 6; j++) {
        const t = from + ((to - from) * j) / 6;
        const x = strandX(t, i, width);
        const w = width * strand.width * (1.15 - t * 0.6);
        // A hair of overlap at each end, so the stages meet without a gap.
        const y = (t - from) * height + (j === 0 ? -0.03 : j === 6 ? 0.03 : 0);
        left.push(v(x - w, y));
        right.push(v(x + w, y));
      }
      stage.add(
        place(
          printed(stock, strand.colour, [...left, ...right.reverse()], plankFace('beanstalk', 3), {
            thickness: 0.03,
          }),
          0,
          0,
          strand.z,
        ),
      );
    });
    // Leaves at each stage, alternating sides, broadest low down; some in front of the stalk,
    // some behind it, so the plant has body.
    const leaves = giant ? 3 : 2;
    for (let n = 0; n < leaves; n++) {
      const t = from + ((to - from) * (n + 0.5)) / leaves;
      const side = (k * leaves + n) % 2 ? 1 : -1;
      const size = height * (giant ? 0.06 : 0.09) * (1.15 - t * 0.55) * rng.float(0.85, 1.1);
      const leaf = beanLeaf(stock, leafPrint, size, side, rng, `${k}-${n}`);
      leaf.rotation.z = side * rng.float(0.05, 0.35);
      stage.add(
        place(
          leaf,
          strandX(t, 0, width) + side * width * 0.6,
          (t - from) * height,
          n % 2 ? -0.06 : 0.07,
        ),
      );
    }
    // A tendril curling off every other stage, and a pod or two on the bigger plant.
    if (k % 2 === 1)
      stage.add(
        place(
          tendril(stock, height * 0.05, k % 4 === 1 ? 1 : -1),
          strandX(to, 1, width),
          stageHeight * 0.6,
          0.05,
        ),
      );
    if (k % 3 === 1)
      stage.add(
        place(pod(stock, height * 0.06), strandX(from, 2, width) - width, stageHeight * 0.4, 0.08),
      );
  }
  // A topknot of young leaves where the plant goes on growing.
  const top = hinged[hinged.length - 1]!;
  for (let n = 0; n < 3; n++)
    top.add(
      place(
        beanLeaf(stock, leafPrint, height * 0.05, n % 2 ? 1 : -1, rng, `top-${n}`),
        strandX(1, 0, width),
        stageHeight + n * 0.08,
        0.06,
      ),
    );
  plant.userData.stages = hinged;
  return plant;
}

const STRANDS: { colour: PaperColour; width: number; z: number }[] = [
  { colour: 'leafB', width: 0.55, z: -0.03 },
  { colour: 'leafA', width: 0.5, z: 0 },
  { colour: 'leafB', width: 0.42, z: 0.03 },
];

/** Where strand `i` runs at height `t` (0 to 1): three strands winding round a lazy S. */
function strandX(t: number, i: number, width: number): number {
  const sway = Math.sin(t * Math.PI * 1.3 + 0.4) * width * 2.2 * t;
  return sway + Math.sin(t * Math.PI * 7 + (i * Math.PI * 2) / 3) * width * 0.45;
}

/** A broad bean leaf, heart-shaped, on a short stem, with a darker midrib. */
function beanLeaf(
  stock: PaperStock,
  print: ReturnType<typeof leafFace>,
  size: number,
  side: number,
  rng: Rng,
  name: string,
): Group {
  const leaf = new Group();
  const outline: Outline = rounded(
    [
      v(0, 0),
      v(0.3, 0.3),
      v(0.72, 0.44),
      v(1.1, 0.34),
      v(1.42, 0.06),
      v(1.08, -0.2),
      v(0.66, -0.26),
      v(0.26, -0.14),
    ].map((p) => v(side * p.x * size, p.y * size)),
    4,
  );
  leaf.add(
    printed(
      stock,
      rng.chance(0.55) ? 'leafB' : 'leafA',
      handCut(outline, rng.split(name), 0.004, 0.06),
      print,
      { thickness: FOLIO },
    ),
  );
  const rib = [
    v(0, 0.012 * size),
    v(side * 1.3 * size, 0.07 * size),
    v(side * 1.3 * size, 0.04 * size),
    v(0, -0.012 * size),
  ];
  leaf.add(place(cut(stock, 'leafB', rib, { thickness: FOLIO, shadows: false }), 0, 0, 0.012));
  return leaf;
}

/** A tendril: a thin strip winding into a spiral. */
function tendril(stock: PaperStock, size: number, side: number): Group {
  const outer: ReturnType<typeof v>[] = [];
  const inner: ReturnType<typeof v>[] = [];
  for (let i = 0; i <= 28; i++) {
    const a = (i / 28) * Math.PI * 3.2;
    const r = size * (1 - i / 34);
    const x = side * (size * 0.4 + Math.cos(a) * r);
    const y = size * 0.6 + Math.sin(a) * r;
    const w = size * 0.07 * (1 - i / 34);
    outer.push(v(x, y + w));
    inner.push(v(x, y - w));
  }
  const group = new Group();
  group.add(
    cut(stock, 'leafA', [v(0, 0.02), ...outer, ...inner.reverse(), v(0, -0.02)], {
      thickness: FOLIO,
    }),
  );
  return group;
}

/** A bean pod hanging from the stalk. */
function pod(stock: PaperStock, length: number): Group {
  const group = new Group();
  group.add(
    cut(
      stock,
      'leafC',
      rounded(
        [
          v(0, 0),
          v(length * 0.18, -length * 0.3),
          v(length * 0.12, -length),
          v(-length * 0.06, -length * 0.85),
          v(-length * 0.1, -length * 0.3),
        ],
        4,
      ),
      { thickness: FOLIO },
    ),
  );
  return group;
}

/** The tiny plant, murmuring "Water, water": a shoot with two leaves and an open mouth. */
function tinyPlant(stock: PaperStock, rng: Rng): Group {
  const plant = new Group();
  const height = 0.55;
  const left: ReturnType<typeof v>[] = [];
  const right: ReturnType<typeof v>[] = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const x = Math.sin(t * Math.PI * 2.5 + 0.4) * height * 0.06 * t;
    const w = 0.035 * (1.2 - t * 0.8);
    left.push(v(x - w, t * height));
    right.push(v(x + w, t * height));
  }
  plant.add(
    printed(
      stock,
      'leafB',
      handCut([...left, ...right.reverse()], rng, 0.003, 0.05),
      plankFace('beanstalk', 3),
    ),
  );
  for (const side of [-1, 1]) {
    const leaf: Outline = rounded(
      [v(0, 0), v(side * 0.11, 0.04), v(side * 0.19, 0.012), v(side * 0.1, -0.03)],
      3,
    );
    plant.add(
      place(
        cut(stock, 'leafA', leaf, { thickness: FOLIO }),
        0,
        height * (side < 0 ? 0.4 : 0.62),
        LAYER,
      ),
    );
  }
  plant.add(
    place(
      cut(stock, 'rugRed', ellipse(0, height * 0.92, 0.03, 0.018, 8), { thickness: FOLIO }),
      0,
      0,
      LAYER * 1.5,
    ),
  );
  return plant;
}
