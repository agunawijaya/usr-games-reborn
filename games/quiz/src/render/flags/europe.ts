import {
  circle,
  type FlagRecipes,
  flag,
  group,
  horizontal,
  nordic,
  polygon,
  rect,
  type SkippedFlags,
  stripes,
  vertical,
} from './art';

type Point = [number, number];

// Keeps the part of a convex polygon on one side of a line: n·p <= c.
function clipHalfPlane(points: Point[], nx: number, ny: number, c: number): Point[] {
  const kept: Point[] = [];
  points.forEach((a, i) => {
    const b = points[(i + 1) % points.length] as Point;
    const da = nx * a[0] + ny * a[1] - c;
    const db = nx * b[0] + ny * b[1] - c;
    if (da <= 0) kept.push(a);
    if (da * db < 0) {
      const t = da / (da - db);
      kept.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
    }
  });
  return kept;
}

function clipToBox(points: Point[], x0: number, y0: number, x1: number, y1: number): Point[] {
  let clipped = clipHalfPlane(points, -1, 0, -x0);
  clipped = clipHalfPlane(clipped, 1, 0, x1);
  clipped = clipHalfPlane(clipped, 0, -1, -y0);
  return clipHalfPlane(clipped, 0, 1, y1);
}

const UNION_WIDTH = 60;
const UNION_HEIGHT = 30;

// A strip along a corner-to-corner diagonal of the 60 × 30 Union Flag grid, between perpendicular
// offsets from the diagonal's centre line. Offsets are positive towards the upper right for the
// hoist-top to fly-bottom diagonal and, mirrored, towards the upper left for the other one.
function diagonalStrip(from: number, to: number, mirrored: boolean): Point[] {
  const slope = UNION_WIDTH / UNION_HEIGHT;
  const perpendicularToHorizontal = Math.hypot(UNION_WIDTH, UNION_HEIGHT) / UNION_HEIGHT;
  const kFrom = from * perpendicularToHorizontal;
  const kTo = to * perpendicularToHorizontal;
  const top = -UNION_HEIGHT;
  const bottom = 2 * UNION_HEIGHT;
  const corners: Point[] = [
    [kFrom + slope * top, top],
    [kTo + slope * top, top],
    [kTo + slope * bottom, bottom],
    [kFrom + slope * bottom, bottom],
  ];
  return mirrored ? corners.map(([x, y]): Point => [UNION_WIDTH - x, y]).reverse() : corners;
}

/**
 * The Union Flag from the official construction (Royal Navy BR20, 1:2, drawn on 60 × 30): white
 * saltire 6 wide, red St Patrick's saltire 2 wide offset 1 from the diagonal and counterchanged
 * (the broad white lies above the red in the hoist-top quarter), white cross 10 wide, red cross 6
 * wide. Placed at (x, y) and stretched to width × height, which is how the canton of Australia,
 * New Zealand and Tuvalu is made.
 */
export function unionFlag(
  x: number,
  y: number,
  width: number,
  height: number,
  colours: { blue: string; red: string } = { blue: '#012169', red: '#c8102e' },
): string {
  const white = '#ffffff';
  const whole = (strip: Point[]) => clipToBox(strip, 0, 0, UNION_WIDTH, UNION_HEIGHT);
  const halfW = UNION_WIDTH / 2;
  const halfH = UNION_HEIGHT / 2;
  const redPieces: [Point[], number, number, number, number][] = [
    [diagonalStrip(-2, 0, false), 0, 0, halfW, halfH],
    [diagonalStrip(0, 2, false), halfW, halfH, UNION_WIDTH, UNION_HEIGHT],
    [diagonalStrip(0, 2, true), halfW, 0, UNION_WIDTH, halfH],
    [diagonalStrip(-2, 0, true), 0, halfH, halfW, UNION_HEIGHT],
  ];
  const sx = Math.round((width / UNION_WIDTH) * 10000) / 10000;
  const sy = Math.round((height / UNION_HEIGHT) * 10000) / 10000;
  return group(
    `translate(${x} ${y}) scale(${sx} ${sy})`,
    rect(0, 0, UNION_WIDTH, UNION_HEIGHT, colours.blue),
    polygon(whole(diagonalStrip(-3, 3, false)), white),
    polygon(whole(diagonalStrip(-3, 3, true)), white),
    ...redPieces.map(([strip, x0, y0, x1, y1]) =>
      polygon(clipToBox(strip, x0, y0, x1, y1), colours.red),
    ),
    rect(0, 10, UNION_WIDTH, 10, white),
    rect(25, 0, 10, UNION_HEIGHT, white),
    rect(0, 12, UNION_WIDTH, 6, colours.red),
    rect(27, 0, 6, UNION_HEIGHT, colours.red),
  );
}

/**
 * Flags of the countries in capitals-europe, from their construction sheets. Each recipe's comment
 * names its source and the numbers it uses.
 */

export const EUROPE: FlagRecipes = {
  // Iceland, Law No. 34/1944: 18 × 25, blue 7-1-2-1-14 across, 7-1-2-1-7 down.
  is: () => nordic(25, 18, '#02529c', '#ffffff', 7, 4, { colour: '#dc1e35', inset: 1 }),
  // Denmark: 28 × 37, white cross 4 wide, vertical bar 12 from the hoist.
  dk: () => nordic(37, 28, '#c8102e', '#ffffff', 12, 4),
  // Sweden: 10 × 16, cross 2 wide, vertical bar 5 from the hoist.
  se: () => nordic(16, 10, '#006aa7', '#fecc02', 5, 2),
  // Finland: 11 × 18, cross 3 wide, vertical bar 5 from the hoist.
  fi: () => nordic(18, 11, '#ffffff', '#002f6c', 5, 3),
  // Norway: 16 × 22, white cross 4 with the blue 2 inside, vertical bar 6 from the hoist.
  no: () => nordic(22, 16, '#ba0c2f', '#ffffff', 6, 4, { colour: '#00205b', inset: 1 }),
  // Estonia: 7 × 11, three equal bands.
  ee: () => horizontal(11, 7, ['#0072ce', '#000000', '#ffffff']),
  // France: 2 × 3, three equal vertical bands.
  fr: () => vertical(3, 2, ['#002654', '#ffffff', '#ce1126']),
  // Germany: 3 × 5, three equal bands.
  de: () => horizontal(5, 3, ['#000000', '#dd0000', '#ffce00']),
  // Italy: 2 × 3.
  it: () => vertical(3, 2, ['#009246', '#ffffff', '#ce2b37']),
  // Ireland: 1 × 2.
  ie: () => vertical(2, 1, ['#169b62', '#ffffff', '#ff883e']),
  // Austria: 2 × 3, red-white-red equal bands.
  at: () => horizontal(3, 2, ['#c8102e', '#ffffff', '#c8102e']),
  // Belgium: the law gives 13 × 15 (portrait); the commonly flown 2 × 3 is drawn so the grid is
  // landscape. Three equal vertical bands black-yellow-red.
  be: () => vertical(3, 2, ['#000000', '#fae042', '#ed2939']),
  // Bulgaria: 3 × 5, three equal bands white-green-red.
  bg: () => horizontal(5, 3, ['#ffffff', '#00966e', '#d62612']),
  // Czechia, Act 3/1993: 2 × 3. White over red, equal; the blue triangle stands on the hoist and
  // its apex reaches one third of the length, at (1, 1) on the 3 × 2 grid.
  cz: () =>
    flag(
      3,
      2,
      rect(0, 0, 3, 1, '#ffffff'),
      rect(0, 1, 3, 1, '#d7141a'),
      polygon(
        [
          [0, 0],
          [1, 1],
          [0, 2],
        ],
        '#11457e',
      ),
    ),
  // Latvia, 1:2: carmine, a white stripe one fifth of the height across the middle (2-1-2).
  lv: () =>
    flag(
      10,
      5,
      stripes(10, 5, [
        ['#9e3039', 2],
        ['#ffffff', 1],
        ['#9e3039', 2],
      ]),
    ),
  // Lithuania: 3 × 5, three equal bands yellow-green-red.
  lt: () => horizontal(5, 3, ['#fdb913', '#006a44', '#c1272d']),
  // Luxembourg: 3 × 5, three equal bands red-white-light blue.
  lu: () => horizontal(5, 3, ['#ed2939', '#ffffff', '#00a1de']),
  // Monaco: 4 × 5, two equal bands red over white.
  mc: () => horizontal(5, 4, ['#ce1126', '#ffffff']),
  // Netherlands: 2 × 3, three equal bands red-white-blue.
  nl: () => horizontal(3, 2, ['#ae1c28', '#ffffff', '#21468b']),
  // Poland: 5 × 8, two equal bands white over red.
  pl: () => horizontal(8, 5, ['#ffffff', '#dc143c']),
  // Romania, constitution art. 12: 2 × 3, three equal vertical bands blue-yellow-red.
  ro: () => vertical(3, 2, ['#002b7f', '#fcd116', '#ce1126']),
  // Russia, 2 × 3: three equal bands white-blue-red.
  ru: () => horizontal(3, 2, ['#ffffff', '#0039a6', '#d52b1e']),
  // Ukraine, constitution art. 20: 2 × 3, two equal bands blue over yellow.
  ua: () => horizontal(3, 2, ['#0057b7', '#ffd700']),
  // Hungary, constitution art. I(2): 1:2, three equal bands red-white-green.
  hu: () => horizontal(2, 1, ['#ce2939', '#ffffff', '#477050']),
  // Switzerland, federal decree of 12 December 1889: square, 32 × 32. White cross whose bars are
  // 6 wide and 20 long, so each arm is 7 long and 6 wide, leaving 6 to the edge.
  ch: () =>
    flag(
      32,
      32,
      rect(0, 0, 32, 32, '#da291c'),
      rect(13, 6, 6, 20, '#ffffff'),
      rect(6, 13, 20, 6, '#ffffff'),
    ),
  // Greece, law 851/1978: 2 × 3 drawn on 27 × 18, nine stripes of 2 (blue first and last); the
  // canton is a 10 × 10 square over the top five stripes with a white cross whose arms are one
  // stripe (2) wide and span the canton.
  gr: () =>
    flag(
      27,
      18,
      ...Array.from({ length: 9 }, (_, i) =>
        rect(0, i * 2, 27, 2, i % 2 === 0 ? '#0d5eaf' : '#ffffff'),
      ),
      rect(0, 0, 10, 10, '#0d5eaf'),
      rect(4, 0, 2, 10, '#ffffff'),
      rect(0, 4, 10, 2, '#ffffff'),
    ),
  // North Macedonia, Act on the Flag art. 2: 1:2, drawn on 28 × 14. Sun centred on the diagonals;
  // disc diameter 1/7 of the length (4) with a red ring of outer diameter 5. Eight rays that widen
  // outwards. Ray sizes follow Heimer's reconstruction, not the Act, so they are approximate:
  // horizontal rays 2.8 wide at the edge reaching the centre, vertical rays 2.8 wide reaching 1
  // from the centre, diagonal rays 4.2 wide at the edge with one side on the flag's diagonal.
  mk: () => {
    const sun = '#f9d616';
    const red = '#ce2028';
    const cornerRay = (cornerX: number, cornerY: number): string => {
      const towardCentreX = cornerX === 0 ? 1 : -1;
      const alongDiagonal = 0.25 / Math.sqrt(5);
      return polygon(
        [
          [
            14 + (cornerX === 0 ? -2 : 2) * alongDiagonal,
            7 + (cornerY === 0 ? -1 : 1) * alongDiagonal,
          ],
          [cornerX, cornerY],
          [cornerX + towardCentreX * 4.2, cornerY],
        ],
        sun,
      );
    };
    return flag(
      28,
      14,
      rect(0, 0, 28, 14, red),
      polygon(
        [
          [14, 7],
          [0, 5.6],
          [0, 8.4],
        ],
        sun,
      ),
      polygon(
        [
          [14, 7],
          [28, 5.6],
          [28, 8.4],
        ],
        sun,
      ),
      polygon(
        [
          [14, 6],
          [12.6, 0],
          [15.4, 0],
        ],
        sun,
      ),
      polygon(
        [
          [14, 8],
          [12.6, 14],
          [15.4, 14],
        ],
        sun,
      ),
      cornerRay(0, 0),
      cornerRay(28, 0),
      cornerRay(0, 14),
      cornerRay(28, 14),
      circle(14, 7, 2.5, red),
      circle(14, 7, 2, sun),
    );
  },
  // United Kingdom, 1:2 (Royal Navy ratio): the Union Flag on 60 × 30, see unionFlag.
  gb: () => flag(60, 30, unionFlag(0, 0, 60, 30)),
};

export const EUROPE_SKIPPED: SkippedFlags = {
  va: 'The papal tiara and crossed keys are a detailed heraldic emblem.',
  al: 'The double-headed eagle is a detailed heraldic figure.',
  ad: 'The coat of arms with its cows and bars is detailed heraldry.',
  by: 'The red-and-white ornamental pattern at the hoist is a woven embroidery motif.',
  hr: 'The coat of arms with its crown of five shields is detailed heraldry.',
  li: 'The golden crown is a detailed emblem with no construction sheet at hand.',
  mt: 'The George Cross in the canton is a detailed decoration.',
  md: 'The coat of arms with its eagle is a detailed heraldic figure.',
  me: 'The double-headed eagle coat of arms is a detailed heraldic figure.',
  pt: 'The armillary sphere and shield are a detailed coat of arms.',
  sm: 'The coat of arms with its towers and crown is detailed heraldry.',
  rs: 'The coat of arms with its eagle and shield is detailed heraldry.',
  sk: 'The coat of arms with its double cross on three hills is detailed heraldry.',
  si: 'The coat of arms with Triglav and waves is detailed heraldry.',
  es: 'The coat of arms with its pillars, crown and shields is detailed heraldry.',
  ba: 'The model drawing does not define the star positions or the triangle coordinates.',
};
