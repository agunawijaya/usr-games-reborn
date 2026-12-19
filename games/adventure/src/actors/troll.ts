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
import { furFace, hatchFace } from '../paper/prints';
import type { PaperStock } from '../paper/materials';
import { place } from '../scenes/builder';
import {
  Beat,
  blinking,
  giveIdle,
  innerBody,
  lid,
  outAndBack,
  swinging,
  taps,
  type Idle,
  type Lid,
} from './idle';

/**
 * The troll of the bridge: a jointed paper puppet about one and a half dwarfs tall, broad as a
 * door, with a small head on big shoulders. Gruff rather than cruel: a long drooping nose, little
 * eyes under a shelf of brow, an underbite with two stubby tusks. One great hand is held out palm
 * up for the toll. Built facing the reader, feet on y = 0.
 */

export interface Troll {
  root: Group;
  /** The toll arm, pinned at the shoulder; it lifts and beckons. */
  arm: Group;
  /** The lower jaw, hinged under the ears. */
  jaw: Group;
}

const LAYER = 0.04;

export function buildTroll(stock: PaperStock, rng: Rng): Troll {
  const root = new Group();
  const at = (z: number) => z * LAYER;

  // Feet: big, bare, toes spread.
  for (const side of [-1, 1]) {
    const foot: Outline = rounded(
      [
        v(side * 0.2, 0),
        v(side * 1.0, 0),
        v(side * 1.08, 0.16),
        v(side * 0.86, 0.3),
        v(side * 0.32, 0.34),
        v(side * 0.16, 0.2),
      ],
      3,
    );
    root.add(place(cut(stock, 'trollSkin', handCut(foot, rng, 0.01, 0.08)), 0, 0, at(1)));
    for (let t = 0; t < 4; t++) {
      root.add(
        place(
          cut(stock, 'nail', ellipse(side * (0.62 + t * 0.12), 0.08, 0.045, 0.035, 8), {
            thickness: FOLIO,
            shadows: false,
          }),
          0,
          0,
          at(1.4),
        ),
      );
    }
  }
  // Legs: short and thick, in rolled-up breeches.
  for (const side of [-1, 1]) {
    const leg: Outline = [
      v(side * 0.22, 0.26),
      v(side * 0.78, 0.26),
      v(side * 0.84, 1.3),
      v(side * 0.16, 1.3),
    ];
    root.add(
      place(
        printed(
          stock,
          'trollShade',
          handCut(leg, rng, 0.012, 0.1),
          hatchFace(`troll-leg-${side}`, 9, 0.5),
        ),
        0,
        0,
        at(0),
      ),
    );
    root.add(
      place(
        cut(stock, 'trollCloth', rect(side > 0 ? 0.12 : -0.88, 1.05, 0.76, 0.36), {
          thickness: FOLIO,
        }),
        0,
        0,
        at(0.5),
      ),
    );
  }

  // The body: a great barrel of a tunic, patched, with a rope belt.
  const body: Outline = rounded(
    [
      v(-1.15, 1.2),
      v(1.15, 1.2),
      v(1.32, 2.1),
      v(1.25, 3.0),
      v(0.75, 3.45),
      v(-0.75, 3.45),
      v(-1.25, 3.0),
      v(-1.32, 2.1),
    ],
    4,
  );
  root.add(
    place(
      printed(stock, 'trollCloth', handCut(body, rng, 0.012, 0.1), furFace('troll-tunic', 0.5)),
      0,
      0,
      at(2),
    ),
  );
  const patches: [number, number, number][] = [
    [-0.55, 2.4, 0.1],
    [0.6, 1.6, -0.15],
  ];
  for (const [x, y, tilt] of patches) {
    const patch = place(
      cut(stock, 'trollPatch', handCut(rect(x - 0.22, y - 0.2, 0.44, 0.4), rng, 0.01, 0.06), {
        thickness: FOLIO,
      }),
      0,
      0,
      at(2.6),
      tilt,
    );
    root.add(patch);
    // Stitches round the patch.
    for (let s = 0; s < 6; s++) {
      const a = (s / 6) * Math.PI * 2;
      root.add(
        place(
          cut(
            stock,
            'ink',
            rect(x + Math.cos(a) * 0.24 - 0.012, y + Math.sin(a) * 0.22 - 0.03, 0.024, 0.06),
            { thickness: FOLIO, shadows: false },
          ),
          0,
          0,
          at(2.8),
        ),
      );
    }
  }
  root.add(
    place(
      cut(stock, 'rope', handCut(rect(-1.28, 1.52, 2.56, 0.16), rng, 0.01, 0.1), {
        thickness: FOLIO,
      }),
      0,
      0,
      at(3),
    ),
  );
  root.add(
    place(
      cut(stock, 'rope', rounded([v(0.3, 1.52), v(0.46, 1.52), v(0.5, 1.15), v(0.38, 1.1)], 2), {
        thickness: FOLIO,
      }),
      0,
      0,
      at(3.1),
    ),
  );

  // The far arm hangs, its fist by the knee.
  const hanging: Outline = rounded(
    [v(1.05, 3.1), v(1.42, 2.9), v(1.6, 1.9), v(1.5, 1.2), v(1.2, 1.25), v(1.2, 2.0), v(0.95, 2.7)],
    3,
  );
  root.add(
    place(
      printed(
        stock,
        'trollSkin',
        handCut(hanging, rng, 0.01, 0.08),
        hatchFace('troll-far-arm', 8, 0.4),
      ),
      0,
      0,
      at(1.5),
    ),
  );
  root.add(
    place(
      cut(stock, 'trollSkin', ellipse(1.42, 1.08, 0.32, 0.28, 16), { thickness: FOLIO }),
      0,
      0,
      at(1.7),
    ),
  );

  // The head: small, sunk between the shoulders, with a shelf of brow and great ears.
  const head = new Group();
  head.position.set(0, 3.2, at(3.5));
  for (const side of [-1, 1]) {
    const ear: Outline = rounded(
      [v(side * 0.45, 0.45), v(side * 0.95, 0.75), v(side * 1.05, 0.55), v(side * 0.6, 0.25)],
      3,
    );
    head.add(place(cut(stock, 'trollShade', handCut(ear, rng, 0.006, 0.05)), 0, 0, -LAYER));
  }
  const skull: Outline = rounded(
    [v(-0.55, 0.05), v(0.55, 0.05), v(0.62, 0.6), v(0.4, 1.02), v(-0.4, 1.02), v(-0.62, 0.6)],
    4,
  );
  head.add(
    printed(stock, 'trollSkin', handCut(skull, rng, 0.008, 0.06), hatchFace('troll-face', 7, 0.55)),
  );
  // Mossy hair: tufts standing up off the crown.
  for (let t = 0; t < 7; t++) {
    const x = -0.42 + t * 0.14;
    const tuft: Outline = [
      v(x - 0.1, 0.9),
      v(x + 0.1, 0.9),
      v(x + rng.float(-0.06, 0.12), 1.15 + rng.float(0, 0.18)),
    ];
    head.add(place(cut(stock, 'trollHair', tuft, { thickness: FOLIO }), 0, 0, LAYER * 0.5));
  }
  // The brow shelf, and small deep eyes under it.
  head.add(
    place(
      cut(
        stock,
        'trollShade',
        rounded([v(-0.5, 0.66), v(0.5, 0.66), v(0.44, 0.8), v(-0.44, 0.8)], 2),
        { thickness: FOLIO },
      ),
      0,
      0,
      LAYER * 1.2,
    ),
  );
  for (const side of [-1, 1]) {
    head.add(
      place(
        cut(stock, 'nail', ellipse(side * 0.22, 0.58, 0.075, 0.06, 12), { thickness: FOLIO }),
        0,
        0,
        LAYER,
      ),
    );
    head.add(
      place(
        cut(stock, 'ink', ellipse(side * 0.2, 0.57, 0.035, 0.04, 10), {
          thickness: FOLIO,
          shadows: false,
        }),
        0,
        0,
        LAYER * 1.3,
      ),
    );
  }
  // A long nose drooping over the mouth.
  const nose: Outline = rounded(
    [v(-0.1, 0.62), v(0.1, 0.62), v(0.16, 0.3), v(0.08, 0.16), v(-0.06, 0.2), v(-0.14, 0.34)],
    3,
  );
  head.add(
    place(
      printed(
        stock,
        'trollShade',
        handCut(nose, rng, 0.004, 0.04),
        hatchFace('troll-nose', 6, 0.5),
      ),
      0,
      0,
      LAYER * 2,
    ),
  );
  // The jaw: an underbite, two stubby tusks, hinged so the troll can grumble.
  const jaw = new Group();
  jaw.position.set(0, 0.3, LAYER * 1.5);
  const chin: Outline = rounded(
    [v(-0.48, 0), v(0.48, 0), v(0.42, -0.3), v(0, -0.38), v(-0.42, -0.3)],
    3,
  );
  jaw.add(cut(stock, 'trollSkin', handCut(chin, rng, 0.006, 0.05)));
  jaw.add(
    place(
      cut(
        stock,
        'ink',
        rounded([v(-0.32, 0.0), v(0.32, 0.0), v(0.24, -0.08), v(-0.24, -0.08)], 2),
        { thickness: FOLIO, shadows: false },
      ),
      0,
      0,
      LAYER * 0.5,
    ),
  );
  for (const side of [-1, 1]) {
    jaw.add(
      place(
        cut(stock, 'tooth', [v(side * 0.2, -0.02), v(side * 0.3, -0.02), v(side * 0.25, 0.14)], {
          thickness: FOLIO,
        }),
        0,
        0,
        LAYER,
      ),
    );
  }
  head.add(jaw);
  root.add(head);

  // The toll arm: pinned at the shoulder, the great hand held out palm up.
  const arm = new Group();
  arm.position.set(-1.05, 2.95, at(4));
  const upper: Outline = rounded([v(-0.28, 0.1), v(0.24, 0.1), v(0.1, -1.0), v(-0.34, -0.96)], 3);
  arm.add(
    printed(stock, 'trollSkin', handCut(upper, rng, 0.008, 0.06), hatchFace('troll-arm', 8, 0.45)),
  );
  const forearm = new Group();
  forearm.position.set(-0.12, -0.95, LAYER);
  forearm.rotation.z = -1.25;
  forearm.add(
    cut(
      stock,
      'trollSkin',
      handCut(
        rounded([v(-0.22, 0.05), v(0.22, 0.05), v(0.2, -0.95), v(-0.2, -0.95)], 2),
        rng,
        0.008,
        0.06,
      ),
    ),
  );
  // The hand, cupped: a broad palm and four thick fingers curling up.
  const hand = new Group();
  hand.position.set(0, -1.0, LAYER);
  hand.rotation.z = 1.25;
  hand.add(
    cut(
      stock,
      'trollSkin',
      handCut(
        rounded([v(-0.42, 0), v(0.42, 0), v(0.46, -0.32), v(0, -0.42), v(-0.46, -0.32)], 3),
        rng,
        0.006,
        0.05,
      ),
    ),
  );
  for (let f = 0; f < 4; f++) {
    const x = -0.33 + f * 0.22;
    hand.add(
      place(
        cut(
          stock,
          'trollShade',
          rounded(
            [
              v(x - 0.09, -0.02),
              v(x + 0.09, -0.02),
              v(x + 0.08, 0.26),
              v(x, 0.3),
              v(x - 0.08, 0.26),
            ],
            2,
          ),
          { thickness: FOLIO },
        ),
        0,
        0,
        LAYER * 0.6,
      ),
    );
  }
  hand.add(
    place(
      cut(
        stock,
        'trollShade',
        rounded([v(0.36, -0.15), v(0.62, -0.02), v(0.58, 0.12), v(0.34, 0.02)], 2),
        { thickness: FOLIO },
      ),
      0,
      0,
      LAYER * 0.6,
    ),
  );
  forearm.add(hand);
  arm.add(forearm);
  arm.add(
    place(
      cut(stock, 'brass', ellipse(0, 0, 0.06, 0.06, 10), { thickness: FOLIO, shadows: false }),
      0,
      0,
      LAYER * 1.2,
    ),
  );
  arm.rotation.z = -0.55;
  root.add(arm);

  const lids = [-1, 1].map((side) =>
    lid(stock, 'trollSkin', { x: side * 0.22, y: 0.58, rx: 0.075, ry: 0.06 }, LAYER * 1.45),
  );
  lids.forEach((one) => head.add(one.group));
  const stance = innerBody(root);
  giveIdle(root, ...trollLife(rng.split('life'), { stance, hand, lids }));
  return { root, arm, jaw };
}

/**
 * The troll waits for his toll: he blinks his little eyes, shifts his weight from one big foot to
 * the other, and taps his fingers in his outstretched palm.
 */
function trollLife(rng: Rng, parts: { stance: Group; hand: Group; lids: Lid[] }): Idle[] {
  const { stance, hand, lids } = parts;
  const shifting = new Beat(rng.split('shift'), [2.5, 5.5], 2.4);
  let side = 1;
  let last = -1;
  const shift: Idle = {
    run({ now }) {
      const u = shifting.at(now);
      if (u >= 0 && last < 0) side = -side;
      last = u;
      // Rocking on the outer edge of one foot: the whole troll tips about that foot, and holds.
      const lean = outAndBack(u, 0.3);
      stance.rotation.z = side * 0.035 * lean;
      stance.position.x = -side * 0.06 * lean;
    },
    rest() {
      stance.rotation.z = 0;
      stance.position.x = 0;
    },
  };
  const tapping = swinging(rng.split('tap'), hand, 'z', 0.28, [2, 5], 1.1, (u) => taps(u, 3));
  return [blinking(rng.split('blink'), lids, [2, 5]), shift, tapping];
}
