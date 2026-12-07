import { circle, flag, polygon, rect, star, type FlagRecipes, type SkippedFlags } from './art';
import { unionFlag } from './europe';

/**
 * Flags of the countries in capitals-oceania, from their construction sheets. Each recipe's
 * comment names its source and the numbers it uses.
 */

// A seven-pointed star of the Australian flag: inner radius 4/9 of the outer.
const sevenPointStar = (cx: number, cy: number, outer: number): string =>
  star(cx, cy, outer, '#ffffff', { points: 7, inner: (outer * 4) / 9 });

// A New Zealand star: a red five-pointed star with a white border 1/120 of the hoist wide. The
// border moves each tip out by d / sin 18° and each inner corner out by d / sin 54°.
function borderedStar(cx: number, cy: number, outer: number): string {
  const border = 0.5;
  const inner = outer * 0.381966;
  return (
    star(cx, cy, outer + border / Math.sin(Math.PI / 10), '#ffffff', {
      inner: inner + border / Math.sin((3 * Math.PI) / 10),
    }) + star(cx, cy, outer, '#c8102e')
  );
}

// A five-pointed star described by its width (tip to the next-but-one tip), as the Samoan Act does.
const starFromChord = (cx: number, cy: number, chord: number): string =>
  star(cx, cy, chord / (2 * Math.sin((2 * Math.PI) / 5)), '#ffffff');

export const OCEANIA: FlagRecipes = {
  // Australia, Flags Act 1953 and the Australian Government flag guide: 1:2, drawn on 72 × 36
  // (hoist 36). The Union Flag fills the upper hoist quarter (36 × 18). Commonwealth Star: seven
  // points, outer diameter 3/10 of the hoist, centred under the canton at (18, 27). Southern
  // Cross in the fly (centre (54, 18)), seven-pointed stars of outer diameter 1/7 of the hoist
  // and a five-pointed one of 1/12: Alpha 1/6 up from the bottom, Gamma 1/6 down from the top,
  // Beta 1/4 left and 1/16 up, Delta 2/9 right and 31/240 up, Epsilon 1/10 right and 1/24 down.
  // Colours are the government's RGB blue and red; the Pantone-based table differs slightly.
  au: () => {
    const hoist = 36;
    const colours = { blue: '#00008b', red: '#ff0000' };
    return flag(
      72,
      36,
      rect(0, 0, 72, 36, colours.blue),
      unionFlag(0, 0, 36, 18, colours),
      sevenPointStar(18, 27, 0.15 * hoist),
      sevenPointStar(54, hoist * (1 - 1 / 6), hoist / 14),
      sevenPointStar(54, hoist / 6, hoist / 14),
      sevenPointStar(54 - hoist / 4, hoist * (0.5 - 1 / 16), hoist / 14),
      sevenPointStar(54 + (hoist * 2) / 9, hoist * (0.5 - 31 / 240), hoist / 14),
      star(54 + hoist / 10, hoist * (0.5 + 1 / 24), hoist / 24, '#ffffff'),
    );
  },
  // New Zealand, Flags, Emblems, and Names Protection Act 1981 and the 1902 Gazette sketch: 1:2,
  // drawn on 120 × 60 (hoist 60), Union Flag in the upper hoist quarter (60 × 30), Pantone 280
  // blue and 186 red. Crux stars on a long limb x = 90 (the centre of the fly: approximate, the
  // Gazette gives no x), at y = 12 (red tip-to-tip 6) and y = 48 (7); the short limb crosses it
  // at y = 24, 82° from the vertical, with the fly-edge star 12 along it (tip-to-tip 5) and the
  // hoist-side star 14 along it (6). Red stars carry a white border 0.5 wide.
  nz: () => {
    const limbAngle = ((82 - 90) * Math.PI) / 180;
    return flag(
      120,
      60,
      rect(0, 0, 120, 60, '#012169'),
      unionFlag(0, 0, 60, 30),
      borderedStar(90, 12, 3),
      borderedStar(90, 48, 3.5),
      borderedStar(90 + 12 * Math.cos(limbAngle), 24 + 12 * Math.sin(limbAngle), 2.5),
      borderedStar(90 - 14 * Math.cos(limbAngle), 24 - 14 * Math.sin(limbAngle), 3),
    );
  },
  // Samoa, Flag Act 1994 schedule: 1:2, drawn on 288 × 144 with a 144 × 72 blue canton. Five
  // white upright stars sized by their width (one point to the next-but-one): the Act gives
  // 16, 20, 16, 15 and 10 and the distances of tips from the canton edges, converted to centres
  // here: top (72, 11.4) 16, bottom (72, 60.5) 20, hoist side (50, 29.4) 16, fly side
  // (94.5, 25.9) 15, small one (83, 41.8) 10.
  ws: () => {
    const up = (chord: number) => chord / (2 * Math.sin((2 * Math.PI) / 5));
    const sideReach = (chord: number) => up(chord) * Math.cos(Math.PI / 10);
    const lowReach = (chord: number) => up(chord) * Math.cos(Math.PI / 5);
    return flag(
      288,
      144,
      rect(0, 0, 288, 144, '#ce1126'),
      rect(0, 0, 144, 72, '#002b7f'),
      starFromChord(72, 3 + up(16), 16),
      starFromChord(72, 69 - lowReach(20), 20),
      starFromChord(42 + sideReach(16), 21 + up(16), 16),
      starFromChord(102 - sideReach(15), 18 + up(15), 15),
      starFromChord(88 - sideReach(10), 46 - lowReach(10), 10),
    );
  },
  // Palau, Wikipedia construction text: 5:8, light blue field, golden-yellow disc of diameter
  // 3/5 of the height, centred on the height (2.5) and 7/10 of the height (3.5) from the hoist.
  pw: () => flag(8, 5, rect(0, 0, 8, 5, '#4aadd6'), circle(3.5, 2.5, 1.5, '#ffde00')),
  // Nauru, 1968 specification and Album des Pavillons 2000: 2:1, drawn on 48 × 24 (hoist 24).
  // Gold stripe 1/12 of the hoist (2) across the middle. White twelve-pointed star, outer
  // diameter 1/3 of the hoist (8), inscribed circle diameter 4, centre 1/4 of the fly from the
  // hoist (x = 12) with its top point touching the stripe (y = 13 + 4 = 17).
  nr: () =>
    flag(
      48,
      24,
      rect(0, 0, 48, 24, '#002b7f'),
      rect(0, 11, 48, 2, '#ffc61e'),
      star(12, 17, 4, '#ffffff', { points: 12, inner: 2 }),
    ),
  // Federated States of Micronesia, Title 1 section 501: 10:19, light blue, four white upright
  // stars each 1/5 of the hoist wide, set like the points of the compass about the centre.
  // Approximate: the law gives no distance from the centre, so the star centres are placed 2.4
  // from it.
  fm: () => {
    const radius = 1 / Math.sin((2 * Math.PI) / 5);
    const reach = 2.4;
    return flag(
      19,
      10,
      rect(0, 0, 19, 10, '#75b2dd'),
      star(9.5, 5 - reach, radius, '#ffffff'),
      star(9.5, 5 + reach, radius, '#ffffff'),
      star(9.5 - reach, 5, radius, '#ffffff'),
      star(9.5 + reach, 5, radius, '#ffffff'),
    );
  },
  // Tonga, Flag Institute grid (no official sheet): 1:2, drawn on 32 × 16, red. White canton 12
  // × 8 (margins 3-6-3 across, 1-6-1 down) holding a red couped Greek cross of five 2 × 2
  // squares, centred at (6, 4).
  to: () =>
    flag(
      32,
      16,
      rect(0, 0, 32, 16, '#c10000'),
      rect(0, 0, 12, 8, '#ffffff'),
      rect(5, 1, 2, 6, '#c10000'),
      rect(3, 3, 6, 2, '#c10000'),
    ),
  // Solomon Islands, 1:2, drawn on 20 × 10 (hoist 10). Blue upper triangle, green lower triangle,
  // yellow diagonal stripe 1/10 of the hoist wide (Heimer's estimate) from the lower hoist to
  // the upper fly corner. Five upright white stars of diameter 2/10 of the hoist in a 2-1-2
  // arrangement in the blue triangle. Approximate: the star centres are chosen to sit clear of
  // the stripe, since no sheet gives them.
  sb: () => {
    const stripeHalfRise = (1 * Math.hypot(20, 10)) / 20 / 2;
    return flag(
      20,
      10,
      rect(0, 0, 20, 10, '#215b33'),
      polygon(
        [
          [0, 0],
          [20, 0],
          [0, 10],
        ],
        '#0051ba',
      ),
      polygon(
        [
          [0, 10 - stripeHalfRise],
          [20 - 2 * stripeHalfRise, 0],
          [20, 0],
          [20, stripeHalfRise],
          [2 * stripeHalfRise, 10],
          [0, 10],
        ],
        '#fcd116',
      ),
      ...(
        [
          [1.7, 1.7],
          [5.5, 1.7],
          [3.6, 3.6],
          [1.7, 5.5],
          [5.5, 5.5],
        ] as const
      ).map(([x, y]) => star(x, y, 1, '#ffffff')),
    );
  },
};

export const OCEANIA_SKIPPED: SkippedFlags = {
  fj: 'The coat of arms (lion, cane, palm, dove, cacao) is detailed heraldry.',
  pg: 'The bird of paradise is an animal figure.',
  vu: 'The boar tusk and namele fronds are a detailed emblem.',
  ki: 'The frigatebird over the rising sun and waves is an animal figure.',
  mh: 'The published stripe measurements contradict each other, so no faithful geometry exists.',
  tv: 'The nine-island star layout is described only in words, with no coordinates.',
};
