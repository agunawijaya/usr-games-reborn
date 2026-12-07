import { Group } from 'three';
import type { Rng } from '@usr-games/kit';
import { cut, ellipse, handCut, printed, rounded, v, FOLIO, type Outline } from '../paper/cut';
import { hatchFace, plankFace } from '../paper/prints';
import type { PaperStock } from '../paper/materials';
import { place } from '../scenes/builder';

/**
 * The dwarf's axe as a paper cutout: a printed wooden haft with a leather grip, a bearded steel
 * head with a bright ground edge, two rivets. Built upright in its own plane with the origin at
 * the foot of the haft, so it can stand on a drop spot like any other piece.
 */

const AXE_LENGTH = 1.55;

export function buildAxe(stock: PaperStock, rng: Rng): Group {
  const axe = new Group();
  const haft: Outline = [
    v(-0.05, 0),
    v(0.06, 0),
    v(0.085, 0.7),
    v(0.07, AXE_LENGTH),
    v(-0.06, AXE_LENGTH),
    v(-0.075, 0.7),
  ];
  axe.add(printed(stock, 'haft', handCut(haft, rng, 0.004, 0.08), plankFace('haft', 1, false)));
  // The grip: three leather wraps near the foot.
  for (let i = 0; i < 3; i++) {
    const y = 0.12 + i * 0.1;
    axe.add(
      place(
        cut(stock, 'belt', [v(-0.1, y), v(0.1, y + 0.02), v(0.1, y + 0.07), v(-0.1, y + 0.05)], {
          thickness: FOLIO,
        }),
        0,
        0,
        0.03,
      ),
    );
  }
  // The bearded head: a flat top, a curved cutting edge, and a beard sweeping back to the haft.
  const head: Outline = [
    v(-0.2, 1.47),
    v(0.22, 1.5),
    v(0.46, 1.6),
    v(0.6, 1.58),
    ...rounded([v(0.66, 1.46), v(0.69, 1.25), v(0.64, 1.04), v(0.55, 0.94)], 3).slice(0, 9),
    v(0.44, 1.02),
    v(0.3, 1.16),
    v(0.12, 1.22),
    v(-0.2, 1.24),
  ];
  axe.add(
    place(
      printed(stock, 'blade', handCut(head, rng, 0.004, 0.06), hatchFace('axe-head', 7, 0.55)),
      0,
      0,
      0.05,
    ),
  );
  const edge: Outline = [
    v(0.56, 1.6),
    v(0.62, 1.58),
    v(0.7, 1.43),
    v(0.72, 1.24),
    v(0.66, 1.04),
    v(0.55, 0.93),
    v(0.53, 1.02),
    v(0.6, 1.22),
    v(0.6, 1.44),
  ];
  axe.add(place(cut(stock, 'bladeEdge', edge, { thickness: FOLIO }), 0, 0, 0.08));
  for (const y of [1.3, 1.42]) {
    axe.add(
      place(
        cut(stock, 'brass', ellipse(0, y, 0.035, 0.035, 10), { thickness: FOLIO, shadows: false }),
        0,
        0,
        0.09,
      ),
    );
  }
  return axe;
}
