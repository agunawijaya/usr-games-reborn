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
import { hatchFace, plankFace } from '../paper/prints';
import type { PaperStock } from '../paper/materials';
import { blinking, giveIdle, glancing, lid } from './idle';
import { place, scalloped } from '../scenes/builder';

/**
 * The pirate: a grinning thief in a long coat and a three-cornered hat, a black beard of curls,
 * a patch over one eye and a gold ring in his ear. One arm is pinned at the shoulder to snatch;
 * the other carries his sack over his shoulder. Built facing the reader, feet on y = 0, a little
 * taller than the dwarf.
 */

export interface Pirate {
  root: Group;
  /** The snatching arm, pinned at the shoulder. */
  arm: Group;
}

const LAYER = 0.035;

export function buildPirate(stock: PaperStock, rng: Rng): Pirate {
  const root = new Group();
  const at = (z: number) => z * LAYER;

  // Boots with turned-down cuffs, and the trousers above them.
  for (const side of [-1, 1]) {
    const boot: Outline = rounded(
      [
        v(side * 0.06, 0),
        v(side * 0.5, 0),
        v(side * 0.52, 0.12),
        v(side * 0.34, 0.2),
        v(side * 0.32, 0.62),
        v(side * 0.08, 0.62),
      ],
      3,
    );
    root.add(place(cut(stock, 'boot', handCut(boot, rng, 0.005, 0.06)), 0, 0, at(1)));
    root.add(
      place(
        cut(stock, 'belt', rect(side > 0 ? 0.04 : -0.38, 0.56, 0.34, 0.12), { thickness: FOLIO }),
        0,
        0,
        at(1.3),
      ),
    );
    root.add(
      place(
        cut(stock, 'trouser', [
          v(side * 0.06, 0.6),
          v(side * 0.34, 0.6),
          v(side * 0.38, 1.35),
          v(side * 0.02, 1.35),
        ]),
        0,
        0,
        at(0),
      ),
    );
  }

  // The long coat, open at the front over a striped shirt.
  const coat: Outline = rounded(
    [
      v(-0.62, 0.7),
      v(-0.2, 0.78),
      v(-0.16, 2.1),
      v(0.16, 2.1),
      v(0.2, 0.78),
      v(0.62, 0.7),
      v(0.56, 1.6),
      v(0.48, 2.38),
      v(-0.48, 2.38),
      v(-0.56, 1.6),
    ],
    2,
  );
  root.add(
    place(
      printed(
        stock,
        'pirateCoat',
        handCut(coat, rng, 0.006, 0.08),
        hatchFace('pirate-coat', 10, 0.62),
      ),
      0,
      0,
      at(2),
    ),
  );
  const shirt = new Group();
  for (let i = 0; i < 6; i++) {
    shirt.add(
      cut(stock, i % 2 ? 'stripeRed' : 'stripeLight', rect(-0.2, 1.3 + i * 0.14, 0.4, 0.14), {
        thickness: FOLIO,
        shadows: false,
      }),
    );
  }
  root.add(place(shirt, 0, 0, at(1.6)));
  // Lapels, a row of brass buttons each side, and the sash knotted at the hip.
  for (const side of [-1, 1]) {
    root.add(
      place(
        cut(
          stock,
          'pirateCoatShade',
          [v(side * 0.16, 2.1), v(side * 0.42, 2.32), v(side * 0.28, 1.72), v(side * 0.18, 1.6)],
          { thickness: FOLIO },
        ),
        0,
        0,
        at(2.6),
      ),
    );
    for (let b = 0; b < 3; b++) {
      root.add(
        place(
          cut(stock, 'brass', ellipse(side * 0.3, 1.0 + b * 0.24, 0.04, 0.04, 10), {
            thickness: FOLIO,
            shadows: false,
          }),
          0,
          0,
          at(2.8),
        ),
      );
    }
  }
  root.add(
    place(
      cut(stock, 'sash', handCut(rect(-0.58, 1.12, 1.16, 0.18), rng, 0.008, 0.08), {
        thickness: FOLIO,
      }),
      0,
      0,
      at(3),
    ),
  );
  root.add(
    place(
      cut(stock, 'sash', [v(0.36, 1.12), v(0.52, 1.1), v(0.6, 0.72), v(0.48, 0.74)], {
        thickness: FOLIO,
      }),
      0,
      0,
      at(3.1),
    ),
  );

  // The sack over the far shoulder, with the far hand gripping its neck.
  const sack: Outline = rounded(
    [v(0.3, 2.3), v(0.66, 2.55), v(1.05, 2.4), v(1.12, 1.95), v(0.86, 1.62), v(0.52, 1.74)],
    4,
  );
  root.add(
    place(
      printed(stock, 'sack', handCut(sack, rng, 0.006, 0.06), hatchFace('pirate-sack', 7, 0.55)),
      0,
      0,
      at(-0.5),
    ),
  );
  root.add(
    place(
      cut(stock, 'string', rect(0.4, 2.22, 0.24, 0.05), { thickness: FOLIO }),
      0,
      0,
      at(-0.3),
      0.5,
    ),
  );
  root.add(
    place(
      cut(stock, 'skin', ellipse(0.44, 2.32, 0.09, 0.08, 12), { thickness: FOLIO }),
      0,
      0,
      at(2.4),
    ),
  );

  // The head: a grinning face in a great black beard, patch over the left eye, ring in the ear.
  const head = new Group();
  head.position.set(0, 2.36, at(3.4));
  head.add(cut(stock, 'skin', handCut(ellipse(0, 0.32, 0.26, 0.3, 22), rng, 0.004, 0.05)));
  const beard = scalloped(rng, 0, 0.08, 0.36, 0.3, 9, 0.18);
  head.add(
    place(
      cut(
        stock,
        'pirateBeard',
        beard.map((p) => p.clone().setY(Math.min(p.y, 0.24))),
        { thickness: FOLIO },
      ),
      0,
      0,
      LAYER,
    ),
  );
  // The grin: a crescent of teeth cut into the beard.
  const grin: Outline = [
    ...Array.from({ length: 9 }, (_, i) => {
      const a = Math.PI * (1.1 + (i / 8) * 0.8);
      return v(Math.cos(a) * 0.15, 0.2 + Math.sin(a) * 0.08);
    }),
    v(0.12, 0.2),
    v(-0.12, 0.2),
  ];
  head.add(
    place(cut(stock, 'tooth', grin, { thickness: FOLIO, shadows: false }), 0, 0, LAYER * 1.6),
  );
  head.add(
    place(
      cut(stock, 'pirateBeard', rect(-0.14, 0.24, 0.28, 0.06), { thickness: FOLIO }),
      0,
      0,
      LAYER * 1.7,
    ),
  );
  head.add(
    place(
      cut(stock, 'skin', handCut(ellipse(0.02, 0.3, 0.06, 0.06, 10), rng, 0.003), {
        thickness: FOLIO,
      }),
      0,
      0,
      LAYER * 2,
    ),
  );
  // His one good eye, on a card of its own so it can roll aside, with a lid to blink.
  const eye = new Group();
  eye.add(
    place(
      cut(stock, 'ink', ellipse(0.1, 0.4, 0.035, 0.04, 10), { thickness: FOLIO, shadows: false }),
      0,
      0,
      LAYER * 1.5,
    ),
  );
  const eyelid = lid(stock, 'skin', { x: 0.1, y: 0.4, rx: 0.035, ry: 0.04 }, LAYER * 1.55);
  eye.add(eyelid.group);
  head.add(eye);
  head.add(
    place(
      cut(stock, 'ink', ellipse(-0.11, 0.4, 0.075, 0.065, 14), { thickness: FOLIO }),
      0,
      0,
      LAYER * 1.5,
    ),
  );
  head.add(
    place(
      cut(stock, 'ink', [v(-0.27, 0.5), v(0.2, 0.42), v(0.2, 0.46), v(-0.26, 0.54)], {
        thickness: FOLIO,
        shadows: false,
      }),
      0,
      0,
      LAYER * 1.6,
    ),
  );
  head.add(
    place(
      cut(stock, 'gold', ellipse(0.27, 0.22, 0.05, 0.05, 12), {
        thickness: FOLIO,
        holes: [ellipse(0.27, 0.22, 0.03, 0.03, 10)],
        foil: true,
      }),
      0,
      0,
      LAYER,
    ),
  );
  // The three-cornered hat, with a gold edge.
  const hat: Outline = rounded(
    [
      v(-0.46, 0.5),
      v(0.46, 0.5),
      v(0.36, 0.66),
      v(0.18, 0.84),
      v(0, 0.9),
      v(-0.18, 0.84),
      v(-0.36, 0.66),
    ],
    3,
  );
  head.add(
    place(
      printed(stock, 'pirateHat', handCut(hat, rng, 0.004, 0.05), plankFace('pirate-hat', 1)),
      0,
      0,
      LAYER * 2.2,
    ),
  );
  head.add(
    place(
      cut(stock, 'gold', [v(-0.46, 0.5), v(0.46, 0.5), v(0.42, 0.55), v(-0.42, 0.55)], {
        thickness: FOLIO,
        foil: true,
      }),
      0,
      0,
      LAYER * 2.4,
    ),
  );
  root.add(head);
  giveIdle(
    root,
    blinking(rng.split('blink'), [eyelid], [2, 4.5]),
    glancing(rng.split('glance'), eye, 0.035, head, [1.4, 3.5]),
  );

  // The snatching arm: pinned at the shoulder, an open hand reaching.
  const arm = new Group();
  arm.position.set(-0.46, 2.22, at(3.6));
  arm.add(
    cut(
      stock,
      'pirateCoat',
      handCut([v(-0.12, 0.06), v(0.13, 0.06), v(0.1, -0.72), v(-0.12, -0.72)], rng, 0.004, 0.05),
    ),
  );
  arm.add(
    place(
      cut(stock, 'pirateCoatShade', rect(-0.15, -0.78, 0.3, 0.14), { thickness: FOLIO }),
      0,
      0,
      LAYER * 0.5,
    ),
  );
  const hand = new Group();
  hand.position.set(0, -0.86, LAYER * 0.8);
  hand.add(cut(stock, 'skin', handCut(ellipse(0, 0, 0.1, 0.09, 12), rng, 0.003)));
  for (let f = 0; f < 4; f++) {
    hand.add(
      place(
        cut(stock, 'skin', rect(-0.09 + f * 0.055, -0.2, 0.04, 0.14), { thickness: FOLIO }),
        0,
        0,
        LAYER * 0.3,
        (f - 1.5) * 0.12,
      ),
    );
  }
  arm.add(hand);
  arm.add(
    place(
      cut(stock, 'brass', ellipse(0, 0, 0.04, 0.04, 10), { thickness: FOLIO, shadows: false }),
      0,
      0,
      LAYER,
    ),
  );
  arm.rotation.z = -0.9;
  root.add(arm);

  return { root, arm };
}

/** The chest the pirate holds up to be filled: a body, a domed lid on a hinge, and its dark mouth. */
export interface PirateChest {
  root: Group;
  /** Swings about the top front edge of the body; 0 shut. */
  lid: Group;
  /** The dark inside, seen only while the lid is up. */
  mouth: Group;
  /** Where treasure drops in, on the chest's own axes. */
  opening: { x: number; y: number; z: number };
}

const CHEST_WIDTH = 1.5;
const CHEST_BODY = 0.8;
const LID_OPEN = -1.45;

export function buildPirateChest(stock: PaperStock, rng: Rng): PirateChest {
  const root = new Group();
  const half = CHEST_WIDTH / 2;
  root.add(
    printed(
      stock,
      'plankDark',
      handCut(rect(-half, 0, CHEST_WIDTH, CHEST_BODY), rng, 0.005, 0.1),
      plankFace('pirate-chest', 6, false),
      { thickness: 0.06 },
    ),
  );
  // Brass corner straps, a hasp and a lock: the details that make it a pirate's chest.
  for (const x of [-half + 0.14, half - 0.14]) {
    root.add(
      place(
        cut(stock, 'brass', rect(x - 0.07, 0, 0.14, CHEST_BODY), { thickness: FOLIO, foil: true }),
        0,
        0,
        0.045,
      ),
    );
  }
  root.add(
    place(
      cut(
        stock,
        'brass',
        rounded([v(-0.11, 0.42), v(0.11, 0.42), v(0.11, 0.66), v(-0.11, 0.66)], 3),
        {
          thickness: FOLIO,
          foil: true,
        },
      ),
      0,
      0,
      0.06,
    ),
  );
  root.add(
    place(cut(stock, 'ink', ellipse(0, 0.5, 0.025, 0.04, 8), { thickness: FOLIO }), 0, 0, 0.075),
  );

  const mouth = new Group();
  mouth.add(
    place(
      cut(stock, 'ink', rect(-half + 0.1, CHEST_BODY - 0.24, CHEST_WIDTH - 0.2, 0.24), {
        thickness: FOLIO,
        shadows: false,
      }),
      0,
      0,
      0.05,
    ),
  );
  root.add(mouth);

  const lid = new Group();
  lid.position.set(0, CHEST_BODY, 0.03);
  const dome: Outline = rounded(
    [
      v(-half, 0),
      v(half, 0),
      v(half - 0.06, 0.32),
      v(half * 0.55, 0.5),
      v(-half * 0.55, 0.5),
      v(-half + 0.06, 0.32),
    ],
    4,
  );
  lid.add(
    printed(
      stock,
      'plank',
      handCut(dome, rng, 0.005, 0.1),
      plankFace('pirate-chest-lid', 5, false),
      {
        thickness: 0.06,
      },
    ),
  );
  for (const x of [-half + 0.14, half - 0.14]) {
    lid.add(
      place(
        cut(stock, 'brass', rect(x - 0.07, 0, 0.14, 0.4), { thickness: FOLIO, foil: true }),
        0,
        0,
        0.045,
      ),
    );
  }
  root.add(lid);
  const chest: PirateChest = {
    root,
    lid,
    mouth,
    opening: { x: 0, y: CHEST_BODY - 0.05, z: 0.1 },
  };
  openChest(chest, 0);
  return chest;
}

/** Sets the lid: 0 shut, 1 thrown back. The dark mouth shows only while it is open. */
export function openChest(chest: PirateChest, amount: number): void {
  chest.lid.rotation.x = LID_OPEN * amount;
  chest.mouth.visible = amount > 0.02;
}
