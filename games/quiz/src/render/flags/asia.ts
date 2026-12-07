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
  type FlagRecipes,
  type SkippedFlags,
} from './art';

/**
 * Flags of the countries in capitals-asia, from their construction sheets. Each recipe's
 * comment names its source and the numbers it uses.
 */

const WHITE = '#ffffff';

/** Clockwise angle in degrees from "straight up" to the direction (dx, dy), as `star` expects. */
const bearing = (dx: number, dy: number): number => (Math.atan2(dx, -dy) * 180) / Math.PI;

/** A crescent: the disc, then a disc in the field colour shifted towards the opening. */
const crescent = (
  cx: number,
  cy: number,
  outer: number,
  innerCx: number,
  innerCy: number,
  inner: number,
  fill: string,
  field: string,
): string => circle(cx, cy, outer, fill) + circle(innerCx, innerCy, inner, field);

/** A thin bar from the centre outwards, turned `angle` degrees clockwise from straight up. */
const spoke = (
  cx: number,
  cy: number,
  length: number,
  width: number,
  angle: number,
  fill: string,
) => group(`rotate(${angle} ${cx} ${cy})`, rect(cx - width / 2, cy - length, width, length, fill));

/** A triangle ray with its apex `tip` from the centre and its base `base` out, half-width `half`. */
const ray = (
  cx: number,
  cy: number,
  base: number,
  tip: number,
  half: number,
  angle: number,
  fill: string,
) =>
  group(
    `rotate(${angle} ${cx} ${cy})`,
    polygon(
      [
        [cx - half, cy - base],
        [cx, cy - tip],
        [cx + half, cy - base],
      ],
      fill,
    ),
  );

/** A serrated hoist band with `teeth` triangles pointing to the fly; shared by Bahrain and Qatar. */
function serratedHoist(height: number, base: number, apex: number, teeth: number): string {
  const step = height / teeth;
  const points: [number, number][] = [[0, 0]];
  for (let i = 0; i < teeth; i++) {
    points.push([base, i * step], [apex, i * step + step / 2], [base, (i + 1) * step]);
  }
  points.push([0, height]);
  return polygon(points, WHITE);
}

export const ASIA: FlagRecipes = {
  // China, 1949 national flag law and its construction sheet: 2 × 3 drawn on a 20 × 30 grid. Large
  // star centre (5, 5), outer radius 3; four small stars of radius 1 centred (10, 2), (12, 4),
  // (12, 7), (10, 9), each with one point aimed at the large star's centre.
  cn: () => {
    const small: [number, number][] = [
      [10, 2],
      [12, 4],
      [12, 7],
      [10, 9],
    ];
    return flag(
      30,
      20,
      rect(0, 0, 30, 20, '#de2910'),
      star(5, 5, 3, '#ffde00'),
      ...small.map(([x, y]) => star(x, y, 1, '#ffde00', { rotation: bearing(5 - x, 5 - y) })),
    );
  },

  // Japan, 1999 law on the national flag: 2 × 3, white; red disc centred, diameter 3/5 of the height.
  jp: () => flag(3, 2, rect(0, 0, 3, 2, WHITE), circle(1.5, 1, 0.6, '#bc002d')),

  // North Korea, 1992 constitution art. 170 and the commonly published proportions: 1 × 2 on a
  // 36 × 72 grid. Blue 6, white 1, red 22, white 1, blue 6 from the top. White disc radius 8 centred
  // 24 from the hoist; red star of outer radius 7.5 inside it. The disc and star sizes are read from
  // the usual drawing, not from a quoted measure.
  kp: () =>
    flag(
      72,
      36,
      stripes(72, 36, [
        ['#024fa2', 6],
        [WHITE, 1],
        ['#ed1c27', 22],
        [WHITE, 1],
        ['#024fa2', 6],
      ]),
      circle(24, 18, 8, WHITE),
      star(24, 18, 7.5, '#ed1c27'),
    ),

  // South Korea, flag law enforcement decree: 2 × 3 on a 24 × 36 grid. Taegeuk radius 6 at the
  // centre, tilted 33.69 degrees (the angle of the 2:3 diagonal) so its axis follows the diagonal; a
  // trigram on each diagonal 10.5 across and 7 down from the centre. Trigram bars are 6 long and 1
  // thick with 1 between bars, stacked outwards: heaven (three solid) top left, fire (solid, broken,
  // solid) top right, water (broken, solid, broken) bottom left, earth (three broken) bottom right.
  // Trigram distance and bar sizes are read from the published sheet's proportions, so check first.
  kr: () => {
    const cx = 18;
    const cy = 12;
    const bar = (y: number, broken: boolean): string =>
      broken
        ? rect(-3, y, 2.5, 1, '#000000') + rect(0.5, y, 2.5, 1, '#000000')
        : rect(-3, y, 6, 1, '#000000');
    const trigram = (dx: number, dy: number, lines: readonly boolean[]): string =>
      group(
        `translate(${cx + dx} ${cy + dy}) rotate(${bearing(dx, dy)})`,
        ...lines.map((broken, i) => bar(-2.5 + i * 2, broken)),
      );
    return flag(
      36,
      24,
      rect(0, 0, 36, 24, WHITE),
      group(
        `rotate(-33.69 ${cx} ${cy})`,
        circle(cx, cy, 6, '#cd2e3a'),
        path(
          `M ${cx - 6} ${cy} A 3 3 0 0 0 ${cx} ${cy} A 3 3 0 0 1 ${cx + 6} ${cy} ` +
            `A 6 6 0 0 1 ${cx - 6} ${cy} Z`,
          '#0047a0',
        ),
      ),
      trigram(-10.5, -7, [false, false, false]),
      trigram(10.5, -7, [false, true, false]),
      trigram(-10.5, 7, [true, false, true]),
      trigram(10.5, 7, [true, true, true]),
    );
  },

  // Indonesia, 1958 Government Regulation 40 and 1945 constitution art. 35: 2 × 3, two equal
  // horizontal bands, red over white.
  id: () => horizontal(3, 2, ['#ce1126', WHITE]),

  // Laos, 1991 constitution art. 88: 2 × 3, red-blue-red with the blue band twice the height of each
  // red band; white disc of diameter 4/5 of the blue band, centred.
  la: () =>
    flag(
      3,
      2,
      stripes(3, 2, [
        ['#ce1126', 0.5],
        ['#002868', 1],
        ['#ce1126', 0.5],
      ]),
      circle(1.5, 1, 0.4, WHITE),
    ),

  // Malaysia, Federal Constitution art. 160 and the Jalur Gemilang sheet: 1 × 2 on a 14 × 28 grid,
  // fourteen stripes of 1, red first. Blue canton 14 wide and eight stripes (8) tall. Yellow
  // crescent: outer circle radius 3 centred (5, 4), inner circle radius 2.4 centred (5.7, 4) in
  // canton blue; fourteen-pointed star outer radius 3 centred (9.2, 4). Crescent and star sizes are
  // read from the usual drawing and are the least certain numbers here.
  my: () => {
    const bands: string[] = [];
    for (let i = 0; i < 14; i++) bands.push(rect(0, i, 28, 1, i % 2 === 0 ? '#cc0001' : WHITE));
    return flag(
      28,
      14,
      ...bands,
      rect(0, 0, 14, 8, '#010066'),
      crescent(5, 4, 3, 5.7, 4, 2.4, '#ffcc00', '#010066'),
      star(9.2, 4, 3, '#ffcc00', { points: 14, inner: 1.4 }),
    );
  },

  // Myanmar, 2008 constitution Schedule 1: 2 × 3, equal bands yellow-green-red; white five-pointed
  // star pointing up, centred, its circumscribed circle radius about a third of the height (0.66).
  mm: () =>
    flag(
      3,
      2,
      ...['#fecb00', '#34b233', '#ea2839'].map((c, i) => rect(0, (i * 2) / 3, 3, 2 / 3, c)),
      star(1.5, 1, 0.66, WHITE),
    ),

  // Philippines, Republic Act 8491 (1998): 1 × 2 on a 1 × 2 grid. Blue over red; white equilateral
  // triangle at the hoist with side = the height (0.866 long). Golden sun at the triangle's centre
  // (0.2887, 0.5): disc radius 0.09 and eight rays each made of a long ray (tip 0.24) with two
  // shorter ones (tip 0.19) at plus and minus 7 degrees. Three golden stars of radius 0.065, one
  // point aimed at each vertex, centred 0.17 from the vertex on its bisector. Ray and star sizes
  // are read from the usual drawing.
  ph: () => {
    const sunX = Math.sqrt(3) / 6;
    const sunY = 0.5;
    const gold = '#fcd116';
    const rays: string[] = [];
    for (let i = 0; i < 8; i++) {
      rays.push(
        ray(sunX, sunY, 0.08, 0.24, 0.018, i * 45, gold),
        ray(sunX, sunY, 0.08, 0.19, 0.012, i * 45 - 7, gold),
        ray(sunX, sunY, 0.08, 0.19, 0.012, i * 45 + 7, gold),
      );
    }
    const vertexStar = (vx: number, vy: number): string => {
      const dx = sunX - vx;
      const dy = sunY - vy;
      const length = Math.hypot(dx, dy);
      return star(vx + (dx / length) * 0.17, vy + (dy / length) * 0.17, 0.065, gold, {
        rotation: bearing(-dx, -dy),
      });
    };
    return flag(
      2,
      1,
      rect(0, 0, 2, 0.5, '#0038a8'),
      rect(0, 0.5, 2, 0.5, '#ce1126'),
      polygon(
        [
          [0, 0],
          [Math.sqrt(3) / 2, 0.5],
          [0, 1],
        ],
        WHITE,
      ),
      circle(sunX, sunY, 0.09, gold),
      ...rays,
      vertexStar(0, 0),
      vertexStar(0, 1),
      vertexStar(Math.sqrt(3) / 2, 0.5),
    );
  },

  // Singapore, 1959 flag and arms act: 2 × 3, red over white, equal halves. White crescent in the
  // upper hoist: outer circle radius 0.36 centred (0.78, 0.5), inner red circle radius 0.30 centred
  // (0.92, 0.5); five stars of radius 0.085 on a ring of radius 0.17 round (0.93, 0.5), points
  // outwards. Crescent and star sizes are read from the usual drawing, so check them first.
  sg: () => {
    const stars: string[] = [];
    for (let i = 0; i < 5; i++) {
      const angle = i * 72;
      const x = 0.93 + 0.17 * Math.sin((angle * Math.PI) / 180);
      const y = 0.5 - 0.17 * Math.cos((angle * Math.PI) / 180);
      stars.push(star(x, y, 0.085, WHITE, { rotation: angle }));
    }
    return flag(
      3,
      2,
      rect(0, 0, 3, 1, '#ee2536'),
      rect(0, 1, 3, 1, WHITE),
      crescent(0.78, 0.5, 0.36, 0.92, 0.5, 0.3, WHITE, '#ee2536'),
      ...stars,
    );
  },

  // Thailand, 1979 flag act (B.E. 2522): 2 × 3 on a 6 × 9 grid, bands red 1, white 1, blue 2,
  // white 1, red 1.
  th: () =>
    flag(
      9,
      6,
      stripes(9, 6, [
        ['#a51931', 1],
        ['#f4f5f8', 1],
        ['#2d2a4a', 2],
        ['#f4f5f8', 1],
        ['#a51931', 1],
      ]),
    ),

  // Timor-Leste, 2002 constitution art. 1 and its flag annex: 1 × 2 on a 1 × 2 grid. Red field;
  // yellow triangle from the hoist with its apex at half the length (x = 1), black triangle on it
  // with its apex at a third of the length (x = 2/3); white star pointing to the hoist, centred
  // (0.26, 0.5), radius 0.17. Star size and position are read from the usual drawing.
  tl: () =>
    flag(
      2,
      1,
      rect(0, 0, 2, 1, '#dc241f'),
      polygon(
        [
          [0, 0],
          [1, 0.5],
          [0, 1],
        ],
        '#ffc726',
      ),
      polygon(
        [
          [0, 0],
          [2 / 3, 0.5],
          [0, 1],
        ],
        '#000000',
      ),
      star(0.26, 0.5, 0.17, WHITE, { rotation: 270 }),
    ),

  // Vietnam, 1992 constitution art. 141: 2 × 3, red field; yellow five-pointed star centred, its
  // circumscribed circle diameter 2/3 of the height (radius 2/3).
  vn: () => flag(3, 2, rect(0, 0, 3, 2, '#da251d'), star(1.5, 1, 2 / 3, '#ffff00')),

  // Bangladesh, 1972 flag rules: 3 × 5 on a 12 × 20 grid. Bottle green field; red disc of radius
  // 1/5 of the length (4) centred 9 from the hoist, shifted a twentieth of the length towards the
  // hoist so it looks centred when flying.
  bd: () => flag(20, 12, rect(0, 0, 20, 12, '#006a4e'), circle(9, 6, 4, '#f42a41')),

  // India, Flag Code of India 2002: 2 × 3, saffron-white-green equal bands; navy Ashoka Chakra in
  // the white band, diameter 3/4 of its height (0.25 radius) with 24 spokes and a small hub.
  in: () => {
    const spokes: string[] = [];
    for (let i = 0; i < 24; i++) spokes.push(spoke(1.5, 1, 0.215, 0.014, i * 15, '#000080'));
    return flag(
      3,
      2,
      ...['#ff9933', WHITE, '#138808'].map((c, i) => rect(0, (i * 2) / 3, 3, 2 / 3, c)),
      circle(1.5, 1, 0.25, '#000080'),
      circle(1.5, 1, 0.22, WHITE),
      ...spokes,
      circle(1.5, 1, 0.035, '#000080'),
    );
  },

  // Pakistan, Wikipedia construction sheet: 2 × 3 on a 2 × 3 grid. White hoist band a quarter of the
  // length (0.75); green field #00401a. Crescent: circle C1 radius 0.6 at the field's centre
  // (1.875, 1), minus circle C2 radius 0.55 centred where the field's diagonal meets an arc of
  // radius 1.3 from the top fly corner. Star radius 0.2, one point at the diagonal's meeting with C1.
  pk: () => {
    const green = '#00401a';
    const ux = -2.25 / Math.hypot(2.25, 2);
    const uy = 2 / Math.hypot(2.25, 2);
    const p2x = 3 + 1.3 * ux;
    const p2y = 1.3 * uy;
    const tipX = 1.875 - 0.6 * ux;
    const tipY = 1 - 0.6 * uy;
    return flag(
      3,
      2,
      rect(0, 0, 3, 2, green),
      rect(0, 0, 0.75, 2, WHITE),
      crescent(1.875, 1, 0.6, p2x, p2y, 0.55, WHITE, green),
      star(tipX - 0.2 * -ux, tipY - 0.2 * -uy, 0.2, WHITE, { rotation: bearing(-ux, -uy) }),
    );
  },

  // Maldives, 1965 flag as built today: 2 × 3, red field with a green rectangle inset 0.5 on every
  // side (2 × 1); white crescent open towards the fly: outer radius 0.35 centred, inner circle radius
  // 0.29 shifted 0.12 towards the fly. The inset and crescent sizes are read from the usual drawing.
  mv: () =>
    flag(
      3,
      2,
      rect(0, 0, 3, 2, '#d21034'),
      rect(0.5, 0.5, 2, 1, '#007e3a'),
      crescent(1.5, 1, 0.35, 1.62, 1, 0.29, WHITE, '#007e3a'),
    ),

  // Armenia, constitution art. 14: 1 × 2, three equal horizontal bands red-blue-orange.
  am: () => horizontal(2, 1, ['#d90012', '#0033a0', '#f2a800']),

  // Azerbaijan, 1991 flag law: 1 × 2, three equal bands blue-red-green; white crescent open to the
  // fly and an eight-pointed star on the red band. Crescent outer radius 0.125 centred (0.96, 0.5),
  // inner red circle radius 0.10 centred (0.99, 0.5); star radius 0.07 centred (1.09, 0.5).
  // Crescent and star sizes are read from the usual drawing, so check them first.
  az: () =>
    flag(
      2,
      1,
      ...['#00b5e2', '#ef3340', '#509e2f'].map((c, i) => rect(0, i / 3, 2, 1 / 3, c)),
      crescent(0.96, 0.5, 0.125, 0.99, 0.5, 0.1, WHITE, '#ef3340'),
      star(1.09, 0.5, 0.07, WHITE, { points: 8, inner: 0.038 }),
    ),

  // Bahrain, 2002 constitution: 3 × 5 on a 3 × 5 grid. Red field; white hoist band 1 wide with five
  // triangles pointing to the fly, apex at 1.5, each 0.6 tall at the base. The band and tooth
  // sizes are read from the usual drawing.
  bh: () => flag(5, 3, rect(0, 0, 5, 3, '#ce1126'), serratedHoist(3, 1, 1.5, 5)),

  // Israel, Flag and Emblem Law 1949 sheet: 8 × 11 on a 16 × 22 grid. White field; blue #0038b8
  // stripes 2.5 wide starting 1.5 from the top and bottom edges. Blue hexagram of two equilateral
  // triangles on a circle of radius 3.3 centred (11, 8), each side drawn 0.4 thick. The star size is
  // read from the usual drawing.
  il: () => {
    const blue = '#0038b8';
    const triangle = (offset: number): [number, number][] =>
      [0, 120, 240].map((a) => {
        const t = ((a + offset) * Math.PI) / 180;
        return [11 + 3.3 * Math.sin(t), 8 - 3.3 * Math.cos(t)];
      });
    const inner = (offset: number): [number, number][] =>
      [0, 120, 240].map((a) => {
        const t = ((a + offset) * Math.PI) / 180;
        return [11 + 2.4 * Math.sin(t), 8 - 2.4 * Math.cos(t)];
      });
    return flag(
      22,
      16,
      rect(0, 0, 22, 16, WHITE),
      rect(0, 1.5, 22, 2.5, blue),
      rect(0, 12, 22, 2.5, blue),
      polygon(triangle(0), blue),
      polygon(triangle(180), blue),
      polygon(inner(0), WHITE),
      polygon(inner(180), WHITE),
    );
  },

  // Jordan, Flag law 1928 and later: 1 × 2, bands black-white-green with a red triangle from the hoist
  // reaching half the length; white seven-pointed star centred (0.3, 0.5), radius 0.14, one point up.
  // Star size is read from the usual drawing.
  jo: () =>
    flag(
      2,
      1,
      ...['#000000', WHITE, '#007a3d'].map((c, i) => rect(0, i / 3, 2, 1 / 3, c)),
      polygon(
        [
          [0, 0],
          [1, 0.5],
          [0, 1],
        ],
        '#ce1126',
      ),
      star(0.3, 0.5, 0.14, WHITE, { points: 7, inner: 0.14 * 0.692 }),
    ),

  // Kuwait, 1961 flag decree: 1 × 2, bands green-white-red; black trapezoid on the hoist a quarter of
  // the length wide (0.5), its short side the height of the white band (1/3).
  kw: () =>
    flag(
      2,
      1,
      ...['#007a3d', WHITE, '#ce1126'].map((c, i) => rect(0, i / 3, 2, 1 / 3, c)),
      polygon(
        [
          [0, 0],
          [0.5, 1 / 3],
          [0.5, 2 / 3],
          [0, 1],
        ],
        '#000000',
      ),
    ),

  // Lebanon, 1943 constitution art. 5: 2 × 3, red-white-red in 1:2:1; green cedar centred on the white
  // band, 0.9 tall: four stacked triangular tiers 0.22 deep, 0.17 apart, with half-widths 0.12, 0.2,
  // 0.28 and 0.34, over a trunk 0.07 wide. The cedar's tiers are a simplified construction.
  lb: () => {
    const green = '#00a651';
    const tiers = [0.12, 0.2, 0.28, 0.34].map((half, i) => {
      const top = 0.56 + i * 0.17;
      return polygon(
        [
          [1.5, top],
          [1.5 + half, top + 0.22],
          [1.5 - half, top + 0.22],
        ],
        green,
      );
    });
    return flag(
      3,
      2,
      stripes(3, 2, [
        ['#ee161f', 0.5],
        [WHITE, 1],
        ['#ee161f', 0.5],
      ]),
      rect(1.465, 1.2, 0.07, 0.24, green),
      ...tiers,
    );
  },

  // Qatar, 1971 flag with the nine-point border: 11 × 28 on an 11 × 28 grid. Maroon field; white hoist
  // band 7 wide with nine triangles pointing to the fly, apex at 10. Band and tooth sizes are read
  // from the usual drawing.
  qa: () => flag(28, 11, rect(0, 0, 28, 11, '#8a1538'), serratedHoist(11, 7, 10, 9)),

  // Syria, 2025 flag: approximate 2 × 3 on a 2 × 3 grid, equal bands green #007a3d, white, black;
  // three red five-pointed stars of radius 0.2 in a row on the white band, centred (1.0, 1), (1.5, 1)
  // and (2.0, 1). The star size and spacing are not from a published sheet.
  sy: () =>
    flag(
      3,
      2,
      ...['#007a3d', WHITE, '#000000'].map((c, i) => rect(0, (i * 2) / 3, 3, 2 / 3, c)),
      ...[1.0, 1.5, 2.0].map((x) => star(x, 1, 0.2, '#ce1126')),
    ),

  // Uzbekistan, 1991 law, standard 125 × 250 cm flag drawn in centimetres: bands blue 0-40, red
  // fimbriation 40-42.5, white 42.5-82.5, red 82.5-85, green 85-125. Crescent in a 30 cm circle
  // starting 20 from the hoist, open to the fly: outer radius 15 centred (35, 20), inner blue
  // circle radius 12.5 centred (40, 20). Twelve stars in 6 cm circles (radius 3), 6 apart in rows
  // of 3, 4 and 5 at y = 8, 20 and 32, centred on the bottom row, whose first star sits 3.5 cm from
  // the crescent's lower tip. Row heights and the inner circle are approximate.
  uz: () => {
    const rows: [number, number, number][] = [
      [3, 8, 56.9],
      [4, 20, 53.9],
      [5, 32, 50.9],
    ];
    const stars = rows.flatMap(([count, y, x0]) =>
      Array.from({ length: count }, (_, i) => star(x0 + 6 * i, y, 3, WHITE)),
    );
    return flag(
      250,
      125,
      stripes(250, 125, [
        ['#0099b5', 40],
        ['#ce1126', 2.5],
        [WHITE, 40],
        ['#ce1126', 2.5],
        ['#1eb53a', 40],
      ]),
      crescent(35, 20, 15, 40, 20, 12.5, WHITE, '#0099b5'),
      ...stars,
    );
  },

  // Kyrgyzstan, 2023 flag law: 3 × 5 on a 3 × 5 grid, red #ff0000. Yellow #ffff00 sun centred
  // (2.5, 1.5) with forty straight rays, tips at radius 1.0 and bases at 0.62; yellow disc radius
  // 0.62 holding a red disc of radius 0.5 and the tunduk: yellow ring radius 0.46 to 0.42 and two
  // sets of four crossing lines. Every size here is approximate; the law gives no figures I could read.
  kg: () => {
    const yellow = '#ffff00';
    const red = '#ff0000';
    const lines: string[] = [];
    for (let i = 0; i < 8; i++) lines.push(spoke(2.5, 1.5, 0.42, 0.03, i * 22.5, yellow));
    return flag(
      5,
      3,
      rect(0, 0, 5, 3, red),
      star(2.5, 1.5, 1.0, yellow, { points: 40, inner: 0.62 }),
      circle(2.5, 1.5, 0.62, yellow),
      circle(2.5, 1.5, 0.5, red),
      circle(2.5, 1.5, 0.46, yellow),
      circle(2.5, 1.5, 0.42, red),
      ...lines,
      ...lines.map((_, i) => spoke(2.5, 1.5, 0.42, 0.03, i * 22.5 + 180, yellow)),
    );
  },

  // Georgia, five-cross flag: 2 × 3 on a 2 × 3 grid, red #ff0000 on white. Great cross bars 0.4
  // wide; a bolnur-katskhuri cross centred in each quadrant at (0.65, 0.4), (2.35, 0.4), (0.65, 1.6),
  // (2.35, 1.6), each arm 0.25 long, 0.07 wide at the centre and flaring to 0.16 at its end.
  // The flare is approximate.
  ge: () => {
    const red = '#ff0000';
    const arm = (x: number, y: number, angle: number): string =>
      group(
        `rotate(${angle} ${x} ${y})`,
        polygon(
          [
            [x - 0.035, y],
            [x + 0.035, y],
            [x + 0.08, y - 0.25],
            [x - 0.08, y - 0.25],
          ],
          red,
        ),
      );
    const cross = (x: number, y: number): string =>
      [0, 90, 180, 270].map((angle) => arm(x, y, angle)).join('') +
      rect(x - 0.035, y - 0.035, 0.07, 0.07, red);
    return flag(
      3,
      2,
      rect(0, 0, 3, 2, WHITE),
      rect(1.3, 0, 0.4, 2, red),
      rect(0, 0.8, 3, 0.4, red),
      cross(0.65, 0.4),
      cross(2.35, 0.4),
      cross(0.65, 1.6),
      cross(2.35, 1.6),
    );
  },

  // United Arab Emirates, 1971 constitution: 1 × 2, red vertical band a quarter of the length (0.5)
  // at the hoist; green-white-black bands across the rest.
  ae: () =>
    flag(
      2,
      1,
      ...['#00732f', WHITE, '#000000'].map((c, i) => rect(0.5, i / 3, 1.5, 1 / 3, c)),
      rect(0, 0, 0.5, 1, '#ff0000'),
    ),

  // Yemen, 1990 unity flag: 2 × 3, equal bands red-white-black.
  ye: () => horizontal(3, 2, ['#ce1126', WHITE, '#000000']),

  // Türkiye, Turkish Flag Law 1936 (Wikipedia construction sheet): 2 × 3 on a 2 × 3 grid, red
  // #e30a17. Outer crescent circle radius 0.5 centred 1 from the hoist; inner circle radius 0.4
  // centred 1/8 further to the fly; star circumscribed radius 0.25, centred (1.703, 1) with a point
  // to the hoist, its left tip just past the line through the crescent's points. The star's centre
  // is worked out from that sheet line, not quoted.
  tr: () =>
    flag(
      3,
      2,
      rect(0, 0, 3, 2, '#e30a17'),
      crescent(1, 1, 0.5, 1.125, 1, 0.4, WHITE, '#e30a17'),
      star(1.703, 1, 0.25, WHITE, { rotation: 270 }),
    ),
};

export const ASIA_SKIPPED: SkippedFlags = {
  kz: 'The sun with a soaring eagle and the ornamental hoist pattern are detailed figures.',
  tj: 'The crown and its arc of seven stars lack a numeric construction I could verify.',
  tm: 'The carpet guls and crescent-and-stars emblem are detailed ornament.',
  mn: 'The Soyombo symbol is a detailed emblem.',
  bn: 'The state crest with a crescent, hands, parasol and wings is a detailed emblem.',
  kh: 'The temple of Angkor Wat is a building.',
  af: 'The emblem with a mosque, wheat and Arabic script is a detailed coat of arms.',
  bt: 'The dragon is an animal figure.',
  ir: 'The emblem and the Arabic takbir script around the bands cannot be drawn faithfully.',
  np: 'The flag is portrait (about 4:3 tall), so it does not fit the landscape grid.',
  lk: 'The lion with a sword is an animal figure.',
  cy: 'The copper island map silhouette cannot be drawn from numbers.',
  iq: 'The takbir script in the centre is writing in a non-Latin script.',
  om: 'The national emblem with crossed swords and khanjar is a detailed weapon emblem.',
  sa: 'The shahada script and sword cannot be drawn faithfully.',
};
