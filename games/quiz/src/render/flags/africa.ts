import {
  circle,
  flag,
  group,
  horizontal,
  path,
  polygon,
  rect,
  star,
  stripes,
  vertical,
  type FlagRecipes,
  type SkippedFlags,
} from './art';

/**
 * Flags of the countries in capitals-africa, from their construction sheets. Each recipe's
 * comment names its source and the numbers it uses.
 */

type Point = readonly [number, number];

/** A crescent opening towards +x (turn it with `rotation`): the outer disc minus an offset disc. */
function crescent(
  cx: number,
  cy: number,
  outer: number,
  offset: number,
  inner: number,
  fill: string,
  rotation = 0,
): string {
  const x = (outer * outer - inner * inner + offset * offset) / (2 * offset);
  const y = Math.sqrt(outer * outer - x * x);
  const outerLarge = x > 0 ? 1 : 0;
  const innerLarge = x > offset ? 1 : 0;
  const d =
    `M${cx + x},${cy - y}A${outer},${outer} 0 ${outerLarge} 0 ${cx + x},${cy + y}` +
    `A${inner},${inner} 0 ${innerLarge} 1 ${cx + x},${cy - y}Z`;
  const shape = path(d, fill);
  return rotation === 0 ? shape : group(`rotate(${rotation} ${cx} ${cy})`, shape);
}

/** A thin straight line as a quadrilateral of the given thickness. */
function line(a: Point, b: Point, thickness: number, fill: string): string {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const nx = ((b[1] - a[1]) / length) * (thickness / 2);
  const ny = ((a[0] - b[0]) / length) * (thickness / 2);
  return polygon(
    [
      [a[0] + nx, a[1] + ny],
      [b[0] + nx, b[1] + ny],
      [b[0] - nx, b[1] - ny],
      [a[0] - nx, a[1] - ny],
    ],
    fill,
  );
}

/** Point on a circle; 0 degrees is straight up, clockwise. */
const onCircle = (cx: number, cy: number, radius: number, degrees: number): Point => {
  const angle = (degrees * Math.PI) / 180;
  return [cx + radius * Math.sin(angle), cy - radius * Math.cos(angle)];
};

/** An open pentagram: five strokes joining every second vertex of a regular pentagon. */
function pentagramOutline(
  cx: number,
  cy: number,
  radius: number,
  thickness: number,
  fill: string,
): string {
  const corners = [0, 1, 2, 3, 4].map((i) => onCircle(cx, cy, radius, i * 72));
  return [0, 1, 2, 3, 4]
    .map((i) => line(corners[i]!, corners[(i + 2) % 5]!, thickness, fill))
    .join('');
}

/** Thin triangular rays from radius r1 to a tip at r2; `halfBase` is half the width at r1. */
function rays(
  cx: number,
  cy: number,
  r1: number,
  r2: number,
  count: number,
  halfBase: number,
  fill: string,
  startDegrees: number,
  stepDegrees: number,
): string {
  const shapes: string[] = [];
  for (let i = 0; i < count; i++) {
    const degrees = startDegrees + i * stepDegrees;
    const tip = onCircle(cx, cy, r2, degrees);
    const foot = onCircle(cx, cy, r1, degrees);
    const side = onCircle(0, 0, halfBase, degrees + 90);
    shapes.push(
      polygon(
        [[foot[0] + side[0], foot[1] + side[1]], tip, [foot[0] - side[0], foot[1] - side[1]]],
        fill,
      ),
    );
  }
  return shapes.join('');
}

/** A band from the bottom-left to the top-right corner, `t` thick measured vertically. */
function diagonalBand(w: number, h: number, t: number, fill: string): string {
  const run = (w * t) / (2 * h);
  return polygon(
    [
      [0, h - t / 2],
      [w - run, 0],
      [w, 0],
      [w, t / 2],
      [run, h],
      [0, h],
    ],
    fill,
  );
}

/** The two corner triangles left over by `diagonalBand`: top-left and bottom-right. */
function diagonalCorners(w: number, h: number, t: number, topLeft: string, bottomRight: string) {
  const run = (w * t) / (2 * h);
  return (
    polygon(
      [
        [0, 0],
        [w - run, 0],
        [0, h - t / 2],
      ],
      topLeft,
    ) +
    polygon(
      [
        [w, h],
        [w, t / 2],
        [run, h],
      ],
      bottomRight,
    )
  );
}

export const AFRICA: FlagRecipes = {
  // Angola is skipped, see AFRICA_SKIPPED.

  // Benin, 2 x 3 as drawn on the official flag page: green hoist band 2/5 of the length, yellow
  // over red on the fly side. Grid 3 x 2, hoist band 1.2 wide.
  bj: () =>
    flag(
      3,
      2,
      rect(0, 0, 1.2, 2, '#008751'),
      rect(1.2, 0, 1.8, 1, '#fcd116'),
      rect(1.2, 1, 1.8, 1, '#e8112d'),
    ),

  // Botswana, flag specification (1966) and Wikipedia construction sheet: 2 x 3, light blue field
  // with a black band edged in white. Heights 9 : 1 : 4 : 1 : 9 on a 24-unit hoist, grid 36 x 24.
  bw: () =>
    flag(
      36,
      24,
      rect(0, 0, 36, 24, '#75aadb'),
      rect(0, 9, 36, 6, '#ffffff'),
      rect(0, 10, 36, 4, '#000000'),
    ),

  // Burkina Faso, constitution art. 34 and Wikipedia: 2 x 3, red over green, yellow five-pointed
  // star centred, outer radius 0.5 on the 3 x 2 grid (half the hoist; the sheet gives it only
  // as a proportion of the flag, so this is approximate).
  bf: () =>
    flag(3, 2, ...[horizontal(3, 2, ['#ef2b2d', '#009e49']).body], star(1.5, 1, 0.5, '#fcd116')),

  // Burundi, constitution art. 1 and Wikipedia: 3 x 5, white saltire (0.6 thick measured
  // vertically on the 5 x 3 grid), red triangles top and bottom, green triangles hoist and fly,
  // a white disc of diameter 3/5 of the hoist at the centre, three red stars edged in green,
  // one up and two down (circumradius 0.45, star outer radius 0.22, green edge 0.27).
  bi: () => {
    const d = 0.3;
    const slope = 0.6;
    const red = '#ce1126';
    const green = '#1eb53a';
    const corner = d / slope;
    const stars = ([0, 120, 240] as const).map((deg) => onCircle(2.5, 1.5, 0.45, deg));
    return flag(
      5,
      3,
      rect(0, 0, 5, 3, '#ffffff'),
      polygon(
        [
          [corner, 0],
          [5 - corner, 0],
          [2.5, 1.5 - d],
        ],
        red,
      ),
      polygon(
        [
          [corner, 3],
          [5 - corner, 3],
          [2.5, 1.5 + d],
        ],
        red,
      ),
      polygon(
        [
          [0, d],
          [0, 3 - d],
          [2.5 - corner, 1.5],
        ],
        green,
      ),
      polygon(
        [
          [5, d],
          [5, 3 - d],
          [2.5 + corner, 1.5],
        ],
        green,
      ),
      circle(2.5, 1.5, 0.9, '#ffffff'),
      ...stars.map(([x, y]) => star(x, y, 0.27, green)),
      ...stars.map(([x, y]) => star(x, y, 0.2, red)),
    );
  },

  // Cape Verde, constitution art. 8 and the 2009 government guide: 2 x 3, grid 18 x 12. Heights
  // 6 : 1 : 1 : 1 : 3 (blue, white, red, white, blue). Ten yellow stars in a ring centred on the
  // red band at 3/8 of the length (6.75, 7.5); the ring radius 3 and star radius 0.45 are read
  // off the drawing, as the guide's text does not state them.
  cv: () =>
    flag(
      18,
      12,
      rect(0, 0, 18, 12, '#003893'),
      stripes(18, 12, [
        ['#003893', 6],
        ['#ffffff', 1],
        ['#cf2027', 1],
        ['#ffffff', 1],
        ['#003893', 3],
      ]),
      ...Array.from({ length: 10 }, (_, i) => {
        const [x, y] = onCircle(6.75, 7.5, 3, i * 36);
        return star(x, y, 0.45, '#f7d116');
      }),
    ),

  // Cameroon, constitution art. 1 and Wikipedia: 2 x 3, vertical green, red, yellow, with a
  // yellow star centred on the red band; FOTW notes the size is not prescribed, so the star is
  // approximate: diameter 7/8 of the band width, outer radius 0.44.
  cm: () =>
    flag(
      3,
      2,
      vertical(3, 2, ['#007a5e', '#ce1126', '#fcd116']).body,
      star(1.5, 1, 0.44, '#fcd116'),
    ),

  // Central African Republic, constitution art. 1 and Wikipedia: 3 x 5, grid 5 x 3. Four equal
  // horizontal bands blue, white, green, yellow; a red vertical band one fifth of the length
  // (x 2 to 3) across the middle; a yellow star in the blue band, centred on the hoist half
  // at (1, 0.375), outer radius 0.28.
  cf: () =>
    flag(
      5,
      3,
      stripes(5, 3, [
        ['#003082', 0.75],
        ['#ffffff', 0.75],
        ['#289728', 0.75],
        ['#ffce00', 0.75],
      ]),
      rect(2, 0, 1, 3, '#d21034'),
      star(1, 0.375, 0.28, '#ffce00'),
    ),

  // Chad, constitution art. 1 and Wikipedia: 2 x 3, vertical blue, yellow, red.
  td: () => vertical(3, 2, ['#002664', '#fecb00', '#c60c30']),

  // Comoros, constitution art. 1 and Wikipedia: 3 x 5, grid 5 x 3. Four equal bands yellow,
  // white, red, blue. Green isosceles triangle on the hoist, apex at (1.5, 1.5), holding a white
  // crescent opening towards the fly (outer disc radius 0.58 at x 0.55, inner disc radius 0.48
  // at x 0.72) and four white stars in a vertical row at x 0.78, 0.33 apart, radius 0.11.
  km: () =>
    flag(
      5,
      3,
      stripes(5, 3, [
        ['#ffc61e', 0.75],
        ['#ffffff', 0.75],
        ['#ce1126', 0.75],
        ['#3a75c4', 0.75],
      ]),
      polygon(
        [
          [0, 0],
          [1.5, 1.5],
          [0, 3],
        ],
        '#3d8e33',
      ),
      crescent(0.55, 1.5, 0.58, 0.17, 0.48, '#ffffff'),
      ...[1.005, 1.335, 1.665, 1.995].map((y) => star(0.78, y, 0.11, '#ffffff')),
    ),

  // Congo (Brazzaville), constitution art. 5 and Wikipedia: 2 x 3, grid 3 x 2. Green hoist
  // triangle (0,0) (2,0) (0,4/3), red fly triangle mirrored, yellow diagonal between them, one
  // third of the length wide.
  cg: () =>
    flag(
      3,
      2,
      rect(0, 0, 3, 2, '#fbde4a'),
      polygon(
        [
          [0, 0],
          [2, 0],
          [0, 4 / 3],
        ],
        '#009543',
      ),
      polygon(
        [
          [3, 2],
          [1, 2],
          [3, 2 / 3],
        ],
        '#dc241f',
      ),
    ),

  // DR Congo, 2006 constitution art. 1 and Wikipedia: 3 x 4, grid 4 x 3. Sky-blue field, a red
  // diagonal from bottom-left to top-right with yellow edges (red 0.75 and yellow 1.05 thick
  // measured vertically, approximate), a yellow star at (0.75, 0.75), outer radius 0.5.
  cd: () =>
    flag(
      4,
      3,
      rect(0, 0, 4, 3, '#007fff'),
      diagonalBand(4, 3, 1.05, '#f7d618'),
      diagonalBand(4, 3, 0.75, '#ce1021'),
      star(0.75, 0.75, 0.5, '#f7d618'),
    ),

  // Ivory Coast, constitution art. 29 and Wikipedia: 2 x 3, vertical orange, white, green.
  ci: () => vertical(3, 2, ['#f77f00', '#ffffff', '#009e60']),

  // Djibouti, constitution art. 1 and Wikipedia: 2 x 3, grid 3 x 2. Light blue over green, white
  // equilateral triangle on the hoist (base the full hoist, apex at x = sqrt(3)), red star
  // centred at (0.6, 1), outer radius 0.3.
  dj: () =>
    flag(
      3,
      2,
      horizontal(3, 2, ['#6ab2e7', '#12ad2b']).body,
      polygon(
        [
          [0, 0],
          [Math.sqrt(3), 1],
          [0, 2],
        ],
        '#ffffff',
      ),
      star(0.6, 1, 0.3, '#d7141a', { rotation: 90 }),
    ),

  // Algeria, constitution art. 5 and Wikipedia: 2 x 3, grid 3 x 2. Green hoist half, white fly
  // half. Red crescent opening towards the fly: outer circle radius 0.6 at the centre
  // (1.5, 1), inner circle radius 0.5 centred 0.15 further right, and a red five-pointed star
  // at (1.72, 1), outer radius 0.27, one point towards the fly. The star position is read off
  // the drawing.
  dz: () =>
    flag(
      3,
      2,
      rect(0, 0, 3, 2, '#ffffff'),
      rect(0, 0, 1.5, 2, '#006233'),
      crescent(1.5, 1, 0.6, 0.15, 0.5, '#d21034'),
      star(1.72, 1, 0.27, '#d21034', { rotation: 90 }),
    ),

  // Ethiopia, constitution art. 3 and Wikipedia: 1 : 2, grid 8 x 4. Green, yellow, red bands of
  // 4/3 each; blue disc radius 1 at the centre with a yellow open pentagram of circumradius 0.72
  // and five short rays from its inner vertices. The emblem's sizes are approximate,
  // not from a sheet; check this one first.
  et: () => {
    const rayShapes = [0, 1, 2, 3, 4].map((i) => {
      const from = onCircle(4, 2, 0.28, 36 + i * 72);
      const to = onCircle(4, 2, 0.9, 36 + i * 72);
      return line(from, to, 0.05, '#fcdd09');
    });
    return flag(
      8,
      4,
      horizontal(8, 4, ['#078930', '#fcdd09', '#da121a']).body,
      circle(4, 2, 1, '#0f47af'),
      pentagramOutline(4, 2, 0.72, 0.07, '#fcdd09'),
      ...rayShapes,
    );
  },

  // Gabon, constitution art. 2 and Wikipedia: 3 x 4, grid 4 x 3, horizontal green, yellow, blue.
  ga: () => horizontal(4, 3, ['#009e60', '#fcd116', '#3a75c4']),

  // Ghana, constitution 1992 art. 4 and Wikipedia construction sheet: 2 x 3, three equal bands
  // red-gold-green; black star centred, its points on a circle of diameter = the band height.
  gh: () =>
    flag(
      3,
      2,
      horizontal(3, 2, ['#ce1126', '#fcd116', '#006b3f']).body,
      star(1.5, 1, 1 / 3, '#000000'),
    ),

  // The Gambia, 1965 flag design and Wikipedia: 2 x 3, grid 27 x 18. Heights 6 : 1 : 4 : 1 : 6
  // red, white, blue, white, green.
  gm: () =>
    flag(
      27,
      18,
      stripes(27, 18, [
        ['#ce1126', 6],
        ['#ffffff', 1],
        ['#0c1c8c', 4],
        ['#ffffff', 1],
        ['#3a7728', 6],
      ]),
    ),

  // Guinea, constitution art. 1 and Wikipedia: 2 x 3, vertical red, yellow, green.
  gn: () => vertical(3, 2, ['#ce1126', '#fcd116', '#009460']),

  // Guinea-Bissau, Wikipedia: 1 : 2, grid 6 x 3. Red hoist band one third of the length, yellow
  // over green on the fly side, black star centred on the red band at (1, 1.5), outer radius 0.7.
  gw: () =>
    flag(
      6,
      3,
      rect(2, 0, 4, 1.5, '#fcd116'),
      rect(2, 1.5, 4, 1.5, '#009e49'),
      rect(0, 0, 2, 3, '#ce1126'),
      star(1, 1.5, 0.7, '#000000'),
    ),

  // Liberia, constitution art. 1 and Wikipedia: 10 : 19, grid 19 x 10. Eleven stripes, red
  // first and last, each 10/11 high; blue square canton five stripes high (50/11) with a white
  // star centred in it, outer radius 0.3 of the canton side (approximate).
  lr: () => {
    const stripeHeight = 10 / 11;
    const side = 5 * stripeHeight;
    return flag(
      19,
      10,
      ...Array.from({ length: 11 }, (_, i) =>
        rect(0, i * stripeHeight, 19, stripeHeight, i % 2 === 0 ? '#bf0a30' : '#ffffff'),
      ),
      rect(0, 0, side, side, '#002868'),
      star(side / 2, side / 2, side * 0.3, '#ffffff'),
    );
  },

  // Libya, 2011 flag (constitutional declaration art. 1) and Wikipedia: 1 : 2, grid 8 x 4.
  // Red, black, green in the ratio 1 : 2 : 1. White crescent opening towards the fly, outer
  // radius 0.8 at (3.8, 2), inner radius 0.65 centred 0.2 right, and a white star at (4.25, 2),
  // outer radius 0.3. Crescent and star sizes are approximate.
  ly: () =>
    flag(
      8,
      4,
      stripes(8, 4, [
        ['#e70013', 1],
        ['#000000', 2],
        ['#239e46', 1],
      ]),
      crescent(3.8, 2, 0.8, 0.2, 0.65, '#ffffff'),
      star(4.25, 2, 0.3, '#ffffff', { rotation: 90 }),
    ),

  // Morocco, dahir of 1915 and Wikipedia: 2 x 3, grid 3 x 2. Red field with a green open
  // pentagram (the Seal of Solomon) centred, circumradius 0.5, strokes 0.06 wide; both read off
  // the drawing.
  ma: () => flag(3, 2, rect(0, 0, 3, 2, '#c1272d'), pentagramOutline(1.5, 1, 0.5, 0.06, '#006233')),

  // Madagascar, constitution art. 3 and Wikipedia: 2 x 3, grid 3 x 2. White hoist band one
  // third of the length, red over green on the fly side.
  mg: () =>
    flag(
      3,
      2,
      rect(1, 0, 2, 1, '#fc3d32'),
      rect(1, 1, 2, 1, '#007e3a'),
      rect(0, 0, 1, 2, '#ffffff'),
    ),

  // Mali, constitution art. 25 and Wikipedia: 2 x 3, vertical green, yellow, red.
  ml: () => vertical(3, 2, ['#14b53a', '#fcd116', '#ce1126']),

  // Mauritania, 2017 constitutional amendment and Wikipedia: 2 x 3, grid 3 x 2. Green field with
  // a red band 1/6 of the hoist at the top and the bottom, a yellow crescent opening upward
  // (outer radius 0.6 at (1.5, 1), inner radius 0.5 centred 0.18 higher) and a yellow star in
  // the hollow at (1.5, 0.78), outer radius 0.17. The band width and the crescent sizes are read
  // off the drawing.
  mr: () =>
    flag(
      3,
      2,
      rect(0, 0, 3, 2, '#006233'),
      rect(0, 0, 3, 1 / 3, '#d01c1f'),
      rect(0, 2 - 1 / 3, 3, 1 / 3, '#d01c1f'),
      crescent(1.5, 1, 0.6, 0.18, 0.5, '#ffc400', -90),
      star(1.5, 0.78, 0.17, '#ffc400'),
    ),

  // Mauritius, constitution art. 1 and Wikipedia: 2 x 3, four equal bands red, blue, yellow,
  // green.
  mu: () => horizontal(3, 2, ['#ea2839', '#00209f', '#ffd500', '#00a551']),

  // Malawi, 2012 flag restored by the 2012 Flags Act and Wikipedia: 2 x 3, grid 3 x 2. Black,
  // red, green bands. Red half disc of radius 0.22 on the lower edge of the black band at
  // (1.5, 2/3) with 31 rays (angles every 5.8 degrees, from radius 0.26 to 0.6). The disc and
  // ray sizes are approximate.
  mw: () =>
    flag(
      3,
      2,
      horizontal(3, 2, ['#000000', '#ce1126', '#339e35']).body,
      rays(1.5, 2 / 3, 0.26, 0.6, 31, 0.011, '#ce1126', -87, 5.8),
      path('M1.28,0.667A0.22,0.22 0 0 1 1.72,0.667Z', '#ce1126'),
    ),

  // Namibia, constitution art. 1 and Wikipedia: 2 x 3, grid 3 x 2. Blue upper triangle, green
  // lower triangle, a white band 0.9 thick (vertically) from the lower hoist corner to the upper
  // fly corner holding a red band 0.66 thick. Gold sun with 12 triangular rays centred at
  // (0.55, 0.55): ray tips at 0.42, bases at 0.2, gold disc 0.22 holding a blue ring of 0.17
  // and a gold core of 0.12. Band and sun sizes are approximate, not the sheet.
  na: () =>
    flag(
      3,
      2,
      diagonalCorners(3, 2, 0.9, '#002f6c', '#009a44'),
      diagonalBand(3, 2, 0.9, '#ffffff'),
      diagonalBand(3, 2, 0.66, '#c8102e'),
      star(0.55, 0.55, 0.42, '#ffcd00', { points: 12, inner: 0.2 }),
      circle(0.55, 0.55, 0.22, '#ffcd00'),
      circle(0.55, 0.55, 0.17, '#002f6c'),
      circle(0.55, 0.55, 0.12, '#ffcd00'),
    ),

  // Niger, constitution art. 1 and Wikipedia: 6 : 7, grid 7 x 6. Orange, white, green bands of
  // 2 each; an orange disc at the centre of the white band, diameter 1/5 of the length (radius
  // 0.7).
  ne: () =>
    flag(
      7,
      6,
      horizontal(7, 6, ['#e05206', '#ffffff', '#0db02b']).body,
      circle(3.5, 3, 0.7, '#e05206'),
    ),

  // Nigeria, 1959 design and Wikipedia: 1 : 2, vertical green, white, green.
  ng: () => vertical(6, 3, ['#008751', '#ffffff', '#008751']),

  // Rwanda, 2001 law and Wikipedia: 2 x 3, grid 3 x 2. Blue upper half, yellow quarter, green
  // quarter. Sun at (2.4, 0.5) in the blue: disc radius 0.14, 24 rays from 0.2 to 0.37. The sun's
  // sizes are approximate.
  rw: () =>
    flag(
      3,
      2,
      stripes(3, 2, [
        ['#00a1de', 1],
        ['#fad201', 0.5],
        ['#20603d', 0.5],
      ]),
      circle(2.4, 0.5, 0.14, '#e5be01'),
      rays(2.4, 0.5, 0.2, 0.37, 24, 0.02, '#e5be01', 0, 15),
    ),

  // Seychelles, 1996 constitution art. 1 and Wikipedia: 1 : 2, grid 6 x 3. Five bands radiate
  // from the lower hoist corner (0, 3): blue to (0,0)-(2,0), yellow to (2,0)-(6,0), red to
  // (6,0)-(6,1), white to (6,1)-(6,2), green to (6,2)-(6,3).
  sc: () => {
    const origin: Point = [0, 3];
    const fan = (a: Point, b: Point, fill: string) => polygon([origin, a, b], fill);
    return flag(
      6,
      3,
      fan([0, 0], [2, 0], '#002f6c'),
      fan([2, 0], [6, 0], '#fed141'),
      fan([6, 0], [6, 1], '#d92323'),
      fan([6, 1], [6, 2], '#ffffff'),
      fan([6, 2], [6, 3], '#007a33'),
    );
  },

  // Sudan, 1970 flag and Wikipedia: 1 : 2, grid 28 x 14. Red, white, black bands, green
  // isosceles triangle on the hoist with its apex at 1/3 of the length (approximate).
  sd: () =>
    flag(
      28,
      14,
      horizontal(28, 14, ['#d21034', '#ffffff', '#000000']).body,
      polygon(
        [
          [0, 0],
          [28 / 3, 7],
          [0, 14],
        ],
        '#007229',
      ),
    ),

  // Sierra Leone, constitution art. 1 and Wikipedia: 2 x 3, horizontal green, white, blue.
  sl: () => horizontal(3, 2, ['#1eb53a', '#ffffff', '#0072c6']),

  // Senegal, constitution art. 1 and Wikipedia: 2 x 3, grid 3 x 2. Vertical green, yellow, red
  // with a green star centred on the yellow band, outer radius 0.3.
  sn: () =>
    flag(
      3,
      2,
      vertical(3, 2, ['#00853f', '#fdef42', '#e31b23']).body,
      star(1.5, 1, 0.3, '#00853f'),
    ),

  // Somalia, 1954 flag and Wikipedia: 2 x 3, grid 3 x 2. Light blue field, a white star centred
  // with its points on a circle of diameter 1/3 of the length (radius 0.5).
  so: () => flag(3, 2, rect(0, 0, 3, 2, '#4189dd'), star(1.5, 1, 0.5, '#ffffff')),

  // South Sudan, constitution art. 1 and Wikipedia: 1 : 2, grid 28 x 14. Black, red, green bands
  // of 4 separated by white strips of 1; a blue triangle on the hoist, equilateral (apex at
  // 7 x sqrt(3)) with a yellow star at (2.4, 7), outer radius 2. Band and star sizes are read
  // off the drawing.
  ss: () =>
    flag(
      28,
      14,
      stripes(28, 14, [
        ['#000000', 4],
        ['#ffffff', 1],
        ['#da121a', 4],
        ['#ffffff', 1],
        ['#078930', 4],
      ]),
      polygon(
        [
          [0, 0],
          [7 * Math.sqrt(3), 7],
          [0, 14],
        ],
        '#0f47af',
      ),
      star(2.4, 7, 2, '#fcdd09'),
    ),

  // Sao Tome and Principe, constitution art. 14 and Wikipedia: 1 : 2, grid 8 x 4. Green, yellow,
  // green in the ratio 1 : 2 : 1; red triangle on the hoist with its apex at x = 3; two black
  // stars on the yellow band at x 3.4 and 5.4, outer radius 0.6. The triangle and star positions
  // are approximate.
  st: () =>
    flag(
      8,
      4,
      stripes(8, 4, [
        ['#12ad2b', 1],
        ['#ffce00', 2],
        ['#12ad2b', 1],
      ]),
      polygon(
        [
          [0, 0],
          [3, 2],
          [0, 4],
        ],
        '#d21034',
      ),
      star(3.9, 2, 0.6, '#000000'),
      star(5.9, 2, 0.6, '#000000'),
    ),

  // Tanzania, 1964 flag and Wikipedia: 2 x 3, grid 3 x 2. Green upper triangle, blue lower
  // triangle, a yellow-edged black diagonal from the lower hoist corner to the upper fly corner
  // (black 0.6 and yellow 1.0 thick, measured vertically, approximate).
  tz: () =>
    flag(
      3,
      2,
      diagonalCorners(3, 2, 1, '#1eb53a', '#00a3dd'),
      diagonalBand(3, 2, 1, '#fcd116'),
      diagonalBand(3, 2, 0.6, '#000000'),
    ),

  // Togo, constitution art. 2 and Wikipedia: 1 : 1.618, grid 1.618 x 1. Five equal stripes
  // green, yellow, green, yellow, green; red square of three stripes (0.6) in the corner with a
  // white star at its centre, outer radius 0.2 (approximate).
  tg: () =>
    flag(
      1.618,
      1,
      ...Array.from({ length: 5 }, (_, i) =>
        rect(0, i * 0.2, 1.618, 0.2, i % 2 === 0 ? '#006a4e' : '#ffce00'),
      ),
      rect(0, 0, 0.6, 0.6, '#d21034'),
      star(0.3, 0.3, 0.2, '#ffffff'),
    ),

  // Tunisia, decree of 1999 and FOTW (Neubecker's 7 x 10 drawing): 2 x 3 on the current flag,
  // grid 10 x 7. Red field, white disc radius 2 centred (5, 3.5); red crescent opening towards
  // the fly, outer radius 1.5 at (4.9, 3.5), inner radius 1.25 at (5.3, 3.5); red star in a
  // circle of diameter 1.8 at (5.5, 3.5). Dimensions are approximate (from Heimer's reading of
  // that drawing), and so is the star's turn.
  tn: () =>
    flag(
      10,
      7,
      rect(0, 0, 10, 7, '#e70013'),
      circle(5, 3.5, 2, '#ffffff'),
      crescent(4.9, 3.5, 1.5, 0.4, 1.25, '#e70013'),
      star(5.5, 3.5, 0.9, '#e70013', { rotation: 90 }),
    ),

  // South Africa, 1994 flag specification and Wikipedia: 2 x 3, grid 22.5 x 15 (1 unit = 1/15 of
  // the hoist). Red and blue halves; at the fly end the strip reads 5 : 1 : 3 : 1 : 5
  // (red, white, green, white, blue). The Y has arms from the hoist corners to a junction on
  // the centre line at x = 10, a white outer edge, a green band 3 wide and a gold inner edge
  // 1 wide, around a black triangle. The junction x is approximate, since the
  // published sheet gives it only in pictures.
  za: () =>
    flag(
      22.5,
      15,
      rect(0, 0, 22.5, 7.5, '#de3831'),
      rect(0, 7.5, 22.5, 7.5, '#002395'),
      polygon(
        [
          [0, 0],
          [4.1667, 0],
          [10.8333, 5],
          [22.5, 5],
          [22.5, 10],
          [10.8333, 10],
          [4.1667, 15],
          [0, 15],
          [0, 11.875],
          [5.8333, 7.5],
          [0, 3.125],
        ],
        '#ffffff',
      ),
      polygon(
        [
          [0, 0],
          [2.5, 0],
          [10.5, 6],
          [22.5, 6],
          [22.5, 9],
          [10.5, 9],
          [2.5, 15],
          [0, 15],
          [0, 13.125],
          [7.5, 7.5],
          [0, 1.875],
        ],
        '#007a4d',
      ),
      polygon(
        [
          [0, 1.875],
          [7.5, 7.5],
          [0, 13.125],
        ],
        '#ffb612',
      ),
      polygon(
        [
          [0, 3.125],
          [5.8333, 7.5],
          [0, 11.875],
        ],
        '#000000',
      ),
    ),
};

export const AFRICA_SKIPPED: SkippedFlags = {
  ao: 'The half cogwheel, machete and star emblem is a detailed drawn emblem.',
  eg: 'The Eagle of Saladin in the centre is a detailed heraldic figure.',
  er: 'The olive wreath emblem has too many small leaves to draw from numbers.',
  gq: 'The coat of arms with its silk-cotton tree and shield is detailed heraldry.',
  ke: 'The Maasai shield and two crossed spears form a detailed emblem.',
  ls: 'The black mokorotlo hat is a drawn emblem with no sheet geometry.',
  mz: 'The AK-47, hoe and open book emblem is a detailed weapon and tool drawing.',
  sz: 'The Nguni shield with spears and staff is a detailed emblem.',
  ug: 'The grey crowned crane in the white disc is an animal figure.',
  zm: 'The African fish eagle above the bands is an animal figure.',
  zw: 'The Zimbabwe Bird on a red star is an animal figure.',
};
