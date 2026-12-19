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
import { hatchFace } from '../paper/prints';
import type { PaperStock } from '../paper/materials';
import { place } from '../scenes/builder';
import { blinking, giveIdle, glancing, lid } from './idle';

/**
 * The dwarf: a jointed paper puppet. Hooded, bearded in layered strips, belted, booted, with a
 * throwing arm pinned at the shoulder by a brass split pin like a real card puppet. The face is
 * cross-hatched and its brows are cut to slant down to the nose, so it reads as cross from across
 * the room. Built facing the reader with its feet on y = 0.
 */

export interface Dwarf {
  root: Group;
  /** The throwing arm, pinned at the shoulder; turn it about z. */
  arm: Group;
  /** Where the axe sits in the hand. */
  grip: Group;
}

/** Arm angles about the shoulder pin: hanging down, wound back over the head, and thrown through. */
export const ARM = { rest: -0.35, wound: -2.55, thrown: -4.1 };

const SHOULDER = { x: -0.4, y: 1.42 };

export function buildDwarf(stock: PaperStock, rng: Rng): Dwarf {
  const root = new Group();
  const layer = (z: number) => z * 0.035;

  // Boots, toes turned out.
  const boot = (side: 1 | -1): Outline =>
    rounded(
      [
        v(side * 0.06, 0),
        v(side * 0.42, 0),
        v(side * 0.46, 0.1),
        v(side * 0.3, 0.16),
        v(side * 0.26, 0.34),
        v(side * 0.06, 0.34),
      ],
      3,
    );
  root.add(cut(stock, 'boot', handCut(boot(-1), rng, 0.006, 0.06)));
  root.add(cut(stock, 'boot', handCut(boot(1), rng, 0.006, 0.06)));
  root.add(
    place(
      cut(stock, 'umberDeep', rect(-0.28, 0.3, 0.56, 0.42), { thickness: FOLIO }),
      0,
      0,
      layer(-1),
    ),
  );

  // The tunic, flaring at the hem, with a hatched shadow on one side.
  const tunic: Outline = [
    v(-0.52, 0.6),
    v(0.52, 0.6),
    v(0.4, 1.36),
    v(0.24, 1.5),
    v(-0.24, 1.5),
    v(-0.4, 1.36),
  ];
  root.add(
    place(
      printed(stock, 'tunic', handCut(tunic, rng, 0.006, 0.08), hatchFace('dwarf-tunic', 9, 0.62)),
      0,
      0,
      layer(1),
    ),
  );
  root.add(
    place(
      cut(stock, 'belt', [v(-0.49, 0.84), v(0.49, 0.84), v(0.47, 0.98), v(-0.47, 0.98)], {
        thickness: FOLIO,
      }),
      0,
      0,
      layer(2),
    ),
  );
  root.add(
    place(
      cut(stock, 'brass', rect(-0.1, 0.82, 0.2, 0.18), {
        thickness: FOLIO,
        holes: [rect(-0.05, 0.86, 0.1, 0.1)],
      }),
      0,
      0,
      layer(3),
    ),
  );

  // The far arm, fist on hip.
  const hipArm: Outline = [
    v(0.36, 1.42),
    v(0.5, 1.36),
    v(0.64, 1.1),
    v(0.52, 0.92),
    v(0.4, 0.95),
    v(0.5, 1.12),
    v(0.36, 1.26),
  ];
  root.add(place(cut(stock, 'tunic', handCut(hipArm, rng, 0.005, 0.06)), 0, 0, layer(0.5)));
  root.add(
    place(
      cut(stock, 'skin', ellipse(0.47, 0.94, 0.09, 0.08, 12), { thickness: FOLIO }),
      0,
      0,
      layer(0.6),
    ),
  );

  // The hood: a pointed cowl whose tip flops over to one side, with a darker lining round the face.
  const hood: Outline = rounded(
    [
      v(-0.5, 1.4),
      v(-0.46, 1.95),
      v(-0.28, 2.32),
      v(0.05, 2.62),
      v(0.42, 2.7),
      v(0.5, 2.55),
      v(0.34, 2.36),
      v(0.46, 1.95),
      v(0.5, 1.4),
    ],
    3,
  );
  root.add(place(cut(stock, 'hood', handCut(hood, rng, 0.008, 0.08)), 0, 0, layer(-0.5)));
  root.add(
    place(
      cut(stock, 'hoodLining', handCut(ellipse(0, 1.86, 0.38, 0.44, 22), rng, 0.006), {
        thickness: FOLIO,
      }),
      0,
      0,
      layer(0),
    ),
  );

  // The face: hatched on the shadow side, with a bulb of a nose.
  root.add(
    place(
      printed(stock, 'skin', ellipse(0, 1.86, 0.3, 0.36, 24), hatchFace('dwarf-face', 6, 0.5), {
        thickness: FOLIO,
      }),
      0,
      0,
      layer(1),
    ),
  );
  root.add(
    place(
      cut(stock, 'skin', handCut(ellipse(0.02, 1.8, 0.09, 0.1, 14), rng, 0.004), {
        thickness: FOLIO,
      }),
      0,
      0,
      layer(3.5),
    ),
  );
  // The eyes sit on their own card, so they can slide to glance aside.
  const eyes = new Group();
  root.add(eyes);
  for (const side of [-1, 1]) {
    // Eyes small and narrowed; brows thick and slanting down to the nose: cross.
    eyes.add(
      place(
        cut(stock, 'ink', ellipse(side * 0.12, 1.93, 0.045, 0.03, 10), {
          thickness: FOLIO,
          shadows: false,
        }),
        0,
        0,
        layer(2),
      ),
    );
    const brow: Outline = [
      v(side * 0.03, 1.96),
      v(side * 0.24, 2.06),
      v(side * 0.25, 2.11),
      v(side * 0.02, 2.02),
    ];
    root.add(place(cut(stock, 'ink', brow, { thickness: FOLIO }), 0, 0, layer(2.5)));
  }

  // The beard: tapering strips laid over one another, alternating two shades, the longest in the middle.
  const strips = [-0.22, -0.13, -0.04, 0.05, 0.14, 0.23];
  strips.forEach((x, i) => {
    const length = 0.75 - Math.abs(x) * 1.4 + rng.float(-0.04, 0.04);
    const top = 1.74;
    const strip: Outline = [
      v(x - 0.07, top),
      v(x + 0.07, top),
      v(x + 0.03 + x * 0.25, top - length),
      v(x + x * 0.3, top - length - 0.06),
    ];
    const piece = cut(stock, i % 2 ? 'beard' : 'beardShade', handCut(strip, rng, 0.004, 0.05), {
      thickness: FOLIO,
    });
    root.add(place(piece, 0, 0, layer(4 + (i % 3) * 0.4), x * -0.15));
  });
  // Moustache over all of it.
  for (const side of [-1, 1]) {
    const tache: Outline = [
      v(0, 1.73),
      v(side * 0.2, 1.7),
      v(side * 0.3, 1.6),
      v(side * 0.22, 1.64),
      v(0, 1.67),
    ];
    root.add(place(cut(stock, 'beard', tache, { thickness: FOLIO }), 0, 0, layer(6)));
  }

  // The throwing arm, pinned at the shoulder.
  const arm = new Group();
  arm.position.set(SHOULDER.x, SHOULDER.y, layer(5));
  const sleeve: Outline = [v(-0.12, 0.06), v(0.12, 0.06), v(0.1, -0.5), v(-0.1, -0.5)];
  arm.add(cut(stock, 'tunic', handCut(sleeve, rng, 0.005, 0.05)));
  arm.add(
    place(
      cut(stock, 'hoodLining', rect(-0.11, -0.56, 0.22, 0.1), { thickness: FOLIO }),
      0,
      0,
      0.03,
    ),
  );
  arm.add(
    place(cut(stock, 'skin', ellipse(0, -0.64, 0.1, 0.1, 14), { thickness: FOLIO }), 0, 0, 0.04),
  );
  arm.add(
    place(
      cut(stock, 'brass', ellipse(0, 0, 0.045, 0.045, 10), { thickness: FOLIO, shadows: false }),
      0,
      0,
      0.05,
    ),
  );
  const grip = new Group();
  grip.position.set(0, -0.64, 0.02);
  arm.add(grip);
  arm.rotation.z = ARM.rest;
  root.add(arm);

  const lids = [-1, 1].map((side) =>
    lid(stock, 'skin', { x: side * 0.12, y: 1.93, rx: 0.045, ry: 0.03 }, layer(2.2)),
  );
  lids.forEach((one) => eyes.add(one.group));
  // Cross and watchful: he blinks, and his eyes dart aside and back.
  giveIdle(
    root,
    blinking(rng.split('blink'), lids, [2, 5]),
    glancing(rng.split('glance'), eyes, 0.045, undefined, [1.5, 4]),
  );
  return { root, arm, grip };
}
