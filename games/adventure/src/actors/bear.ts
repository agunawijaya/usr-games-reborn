import { Group } from 'three';
import type { Rng } from '@usr-games/kit';
import { cut, ellipse, handCut, printed, rounded, v, FOLIO, type Outline } from '../paper/cut';
import { foilFace, furFace } from '../paper/prints';
import type { PaperStock } from '../paper/materials';
import { giveIdle, swinging, taps, type Idle } from './idle';
import { place } from '../scenes/builder';

/**
 * The cave bear on all fours, side on and facing +x: a great hump of shoulder, small round ears,
 * a pale muzzle with a hinged jaw, heavy paws with claws, and a golden chain at its collar. About
 * as tall at the shoulder as the dwarf, half as long again as it is tall.
 */

export interface Bear {
  root: Group;
  jaw: Group;
  head: Group;
}

const LAYER = 0.05;
const EAR_ROOT = 0.42;

/**
 * The bear lifts its nose to sniff the air in short snuffles, and twitches one ear, then the
 * other, each on its own time.
 */
function bearLife(rng: Rng, head: Group, ears: Group[]): Idle[] {
  const sniff = swinging(rng.split('sniff'), head, 'z', 0.07, [2, 5], 0.9, (u) => taps(u, 3));
  const twitches = ears.map((ear, i) => {
    const flicks = rng.chance(0.5) ? 2 : 1;
    return swinging(
      rng.split(`ear-${i}`),
      ear,
      'z',
      () => rng.float(0.25, 0.45) * (i ? -1 : 1),
      [1.8, 5],
      0.3,
      (u) => taps(u, flicks),
    );
  });
  return [sniff, ...twitches];
}

export function buildBear(stock: PaperStock, rng: Rng, chained = true): Bear {
  const root = new Group();
  const fur = furFace('bear-fur');

  const leg = (x: number, front: boolean, near: boolean): Group => {
    const group = new Group();
    const width = front ? 0.62 : 0.72;
    const outline: Outline = rounded(
      [
        v(x - width / 2, 0.18),
        v(x + width / 2, 0.18),
        v(x + width * 0.45, 1.3),
        v(x - width * 0.55, 1.4),
      ],
      3,
    );
    group.add(printed(stock, near ? 'fur' : 'furDeep', handCut(outline, rng, 0.012, 0.08), fur));
    group.add(
      place(
        cut(
          stock,
          near ? 'fur' : 'furDeep',
          handCut(ellipse(x + 0.08, 0.16, width * 0.58, 0.17, 14), rng, 0.008),
        ),
        0,
        0,
        LAYER * 0.2,
      ),
    );
    if (near) {
      for (let c = 0; c < 4; c++) {
        group.add(
          place(
            cut(
              stock,
              'nail',
              [
                v(x + 0.12 + c * 0.1, 0.06),
                v(x + 0.17 + c * 0.1, 0.06),
                v(x + 0.26 + c * 0.1, -0.02),
              ],
              { thickness: FOLIO },
            ),
            0,
            0,
            LAYER * 0.4,
          ),
        );
      }
    }
    return group;
  };
  root.add(place(leg(-1.4, false, false), 0, 0, -LAYER * 2));
  root.add(place(leg(1.0, true, false), 0, 0, -LAYER * 2));

  // The body: a hump at the shoulders sloping to the rump, darker beneath.
  const body: Outline = rounded(
    [
      v(-2.0, 0.9),
      v(-2.1, 1.6),
      v(-1.5, 2.15),
      v(-0.2, 2.25),
      v(0.9, 2.65),
      v(1.6, 2.4),
      v(1.9, 1.7),
      v(1.6, 1.0),
      v(0.4, 0.8),
      v(-1.2, 0.85),
    ],
    4,
  );
  root.add(printed(stock, 'fur', handCut(body, rng, 0.012, 0.1), fur));
  root.add(
    place(
      cut(stock, 'furLight', rounded([v(-0.6, 2.18), v(0.9, 2.58), v(1.4, 2.4), v(0.4, 2.3)], 3), {
        thickness: FOLIO,
      }),
      0,
      0,
      LAYER * 0.4,
    ),
  );
  root.add(
    place(
      cut(
        stock,
        'furDeep',
        rounded([v(-2.08, 1.5), v(-2.3, 1.55), v(-2.25, 1.35), v(-2.05, 1.3)], 2),
        { thickness: FOLIO },
      ),
      0,
      0,
      -LAYER * 0.2,
    ),
  );

  // The head, low and forward: round ears, small eye, pale muzzle and a jaw that can open.
  const head = new Group();
  head.position.set(2.0, 2.0, LAYER * 1.2);
  head.add(
    printed(
      stock,
      'fur',
      handCut(
        rounded(
          [v(-0.5, -0.35), v(-0.55, 0.3), v(-0.1, 0.6), v(0.45, 0.45), v(0.7, 0.05), v(0.4, -0.35)],
          4,
        ),
        rng,
        0.008,
        0.06,
      ),
      fur,
    ),
  );
  // Each ear is pinned at its root on the crown, so it can twitch.
  const ears: Group[] = [];
  for (const [x, z] of [
    [-0.32, -0.3],
    [-0.05, 0.6],
  ] as const) {
    const ear = new Group();
    ear.position.set(x, EAR_ROOT, LAYER * z);
    ear.add(
      cut(stock, z > 0 ? 'fur' : 'furDeep', ellipse(0, 0.55 - EAR_ROOT, 0.16, 0.15, 14), {
        thickness: FOLIO,
      }),
    );
    if (z > 0)
      ear.add(
        place(
          cut(stock, 'muzzle', ellipse(0, 0.55 - EAR_ROOT, 0.08, 0.08, 10), { thickness: FOLIO }),
          0,
          0,
          LAYER * 0.3,
        ),
      );
    head.add(ear);
    ears.push(ear);
  }
  head.add(
    place(
      cut(
        stock,
        'muzzle',
        rounded([v(0.25, -0.1), v(0.95, -0.05), v(1.0, 0.18), v(0.4, 0.25)], 3),
        { thickness: FOLIO },
      ),
      0,
      0,
      LAYER * 0.5,
    ),
  );
  head.add(
    place(
      cut(stock, 'ink', ellipse(0.98, 0.14, 0.09, 0.07, 10), { thickness: FOLIO, shadows: false }),
      0,
      0,
      LAYER * 0.8,
    ),
  );
  head.add(
    place(
      cut(stock, 'ink', ellipse(0.2, 0.22, 0.05, 0.05, 10), { thickness: FOLIO, shadows: false }),
      0,
      0,
      LAYER * 0.8,
    ),
  );
  head.add(
    place(
      cut(stock, 'glint', ellipse(0.21, 0.24, 0.015, 0.015, 6), {
        thickness: FOLIO,
        shadows: false,
      }),
      0,
      0,
      LAYER,
    ),
  );
  const jaw = new Group();
  jaw.position.set(0.3, -0.12, LAYER * 0.3);
  jaw.add(cut(stock, 'muzzle', rounded([v(0, 0), v(0.6, -0.04), v(0.5, -0.2), v(0.05, -0.18)], 2)));
  jaw.rotation.z = -0.05;
  head.add(jaw);
  root.add(head);
  giveIdle(root, ...bearLife(rng.split('life'), head, ears));

  if (chained) {
    // A golden collar and the first links of its chain, hanging from the neck.
    root.add(
      place(
        printed(
          stock,
          'gold',
          rounded([v(1.45, 1.5), v(1.75, 1.5), v(1.95, 2.45), v(1.65, 2.5)], 2),
          foilFace('bear-collar'),
          { thickness: FOLIO, foil: true },
        ),
        0,
        0,
        LAYER * 1.6,
      ),
    );
    for (let k = 0; k < 5; k++) {
      const x = 1.55 - k * 0.22;
      const y = 1.55 - k * 0.24 + (k % 2) * 0.04;
      const link = cut(stock, 'gold', ellipse(x, y, k % 2 ? 0.06 : 0.12, k % 2 ? 0.12 : 0.07, 14), {
        thickness: FOLIO,
        holes: [ellipse(x, y, k % 2 ? 0.025 : 0.07, k % 2 ? 0.07 : 0.03, 12)],
        foil: true,
      });
      root.add(place(link, 0, 0, LAYER * 1.8));
    }
  }

  root.add(place(leg(-1.25, false, true), 0, 0, LAYER * 2));
  root.add(place(leg(1.15, true, true), 0, 0, LAYER * 2));
  return { root, jaw, head };
}
