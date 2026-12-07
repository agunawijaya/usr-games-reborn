import {
  flag,
  horizontal,
  polygon,
  rect,
  star,
  stripes,
  vertical,
  type FlagRecipes,
  type SkippedFlags,
} from './art';

/**
 * Flags of the countries in capitals-americas, from their construction sheets. Each recipe's
 * comment names its source and the numbers it uses.
 */

/**
 * A diagonal band from corner to corner, clipped to the field. `halfThickness` is the vertical
 * half-thickness of the band; `rising` runs from the lower hoist corner to the upper fly corner.
 */
function cornerBand(
  width: number,
  height: number,
  halfThickness: number,
  fill: string,
  rising: boolean,
): string {
  const t = halfThickness;
  const far = ((height - t) * width) / height;
  const near = (t * width) / height;
  const points: [number, number][] = rising
    ? [
        [0, height],
        [0, height - t],
        [far, 0],
        [width, 0],
        [width, t],
        [near, height],
      ]
    : [
        [0, 0],
        [0, t],
        [far, height],
        [width, height],
        [width, height - t],
        [near, 0],
      ];
  return polygon(points, fill);
}

/** The gold-on-black saltire of Jamaica: both diagonal bands. */
function saltire(width: number, height: number, halfThickness: number, fill: string): string {
  return (
    cornerBand(width, height, halfThickness, fill, false) +
    cornerBand(width, height, halfThickness, fill, true)
  );
}

/**
 * Where a triangle based on the hoist (edges to the apex (apexX, height / 2)) ends up when its
 * slanted edges are moved inwards by `inset`, measured at right angles to the edge.
 */
function insetApexX(height: number, apexX: number, inset: number): number {
  const slope = height / 2 / apexX;
  const verticalShift = inset * Math.sqrt(1 + slope * slope);
  return (height / 2 - verticalShift) / slope;
}

/** The 50 stars of the United States union: nine rows of 6 and 5 on an 11 by 9 lattice. */
function unionStars(unitE: number, unitG: number, radius: number): string {
  let stars = '';
  for (let row = 1; row <= 9; row++) {
    const columns = row % 2 === 1 ? [1, 3, 5, 7, 9, 11] : [2, 4, 6, 8, 10];
    for (const column of columns) {
      stars += star(column * unitG, row * unitE, radius, '#ffffff');
    }
  }
  return stars;
}

/** A triangle on the hoist of a flag of the given height, apex on the middle line. */
function hoistTriangle(height: number, apexX: number, offset: number, fill: string): string {
  return polygon(
    [
      [0, offset],
      [apexX, height / 2],
      [0, height - offset],
    ],
    fill,
  );
}

/** The upper half of a star with `points` outer points, a point straight up at angle 0. */
function halfStar(
  cx: number,
  cy: number,
  outer: number,
  inner: number,
  points: number,
  fill: string,
): string {
  const corners: [number, number][] = [];
  for (let i = 0; i <= points; i++) {
    const angle = (-90 + (i * 180) / points) * (Math.PI / 180);
    const radius = i % 2 === 0 ? outer : inner;
    corners.push([cx + radius * Math.sin(angle), cy - radius * Math.cos(angle)]);
  }
  return polygon(corners, fill);
}

export const AMERICAS: FlagRecipes = {
  // Antigua and Barbuda, Flags of the World construction sheet (Album des Pavillons 2000): drawn
  // on 46 × 69 (2:3). Red field; an inverted triangle with its base on the top edge and its apex
  // at the middle of the bottom edge, in bands black 18, blue 10, white 18 top to bottom. The sun
  // is the upper half of a 16-pointed star, outer radius 15 and inner radius 7.5, centred on the
  // black/blue line (y = 18); the sun's size is the sheet author's own approximation. Colours are
  // approximate (Pantone 186, 300 lightened, 116).
  ag: () =>
    flag(
      69,
      46,
      rect(0, 0, 69, 46, '#c8102e'),
      polygon(
        [
          [0, 0],
          [69, 0],
          [55.5, 18],
          [13.5, 18],
        ],
        '#000000',
      ),
      polygon(
        [
          [13.5, 18],
          [55.5, 18],
          [48, 28],
          [21, 28],
        ],
        '#0072c6',
      ),
      polygon(
        [
          [21, 28],
          [48, 28],
          [34.5, 46],
        ],
        '#ffffff',
      ),
      halfStar(34.5, 18, 15, 7.5, 16, '#ffcc00'),
    ),

  // Bahamas, Flags of the World (the 40% rule from the 2016 report on Flying the Pride) and the
  // government colour specification (Pantone 3145, 123, black): 1 × 2, three equal bands
  // aquamarine-gold-aquamarine; black triangle on the hoist with its base the full height and its
  // apex 40% of the length in, i.e. 0.8 on this grid.
  bs: () =>
    flag(
      2,
      1,
      rect(0, 0, 2, 1 / 3, '#00778b'),
      rect(0, 1 / 3, 2, 1 / 3, '#ffc72c'),
      rect(0, 2 / 3, 2, 1 / 3, '#00778b'),
      polygon(
        [
          [0, 0],
          [0.8, 0.5],
          [0, 1],
        ],
        '#000000',
      ),
    ),

  // Bolivia, civil flag (bandera civil), Decreto Supremo of 1851 and later: 15 × 22, three equal
  // horizontal bands red-yellow-green, 5 units each. The state flag adds the coat of arms; this is
  // the plain tricolour, which is official in its own right.
  bo: () => horizontal(22, 15, ['#d52b1e', '#f9e300', '#007934']),

  // Chile, Decreto Supremo 1 of 1967 and the Wikipedia construction sheet: 2 × 3. White upper
  // half, red lower half (1 each); blue square canton 1 × 1 at the upper hoist, with a white star
  // whose points touch a circle of diameter 0.5 centred in the canton at (0.5, 0.5).
  cl: () =>
    flag(
      3,
      2,
      rect(0, 0, 3, 1, '#ffffff'),
      rect(0, 1, 3, 1, '#d52b1e'),
      rect(0, 0, 1, 1, '#0039a6'),
      star(0.5, 0.5, 0.25, '#ffffff'),
    ),

  // Colombia, Decreto 1967 of 1991 art. 1: 2 × 3. Yellow upper half (1), blue quarter (0.5) and
  // red quarter (0.5) below it.
  co: () =>
    flag(
      3,
      2,
      rect(0, 0, 3, 1, '#fcd116'),
      rect(0, 1, 3, 0.5, '#003893'),
      rect(0, 1.5, 3, 0.5, '#ce1126'),
    ),

  // Costa Rica, civil flag (Ley 7 of 1998, without the arms): 3 × 5. Five bands blue-white-red-
  // white-blue in the ratio 1:1:2:1:1, so 0.5, 0.5, 1, 0.5, 0.5 on a height of 3. The state flag
  // adds the coat of arms on the red band; this plain version is official too.
  cr: () =>
    flag(
      5,
      3,
      stripes(5, 3, [
        ['#002b7f', 0.5],
        ['#ffffff', 0.5],
        ['#ce1126', 1],
        ['#ffffff', 0.5],
        ['#002b7f', 0.5],
      ]),
    ),

  // Cuba, 1983 description of the flag (Symbols of the Cuban nation) and the Album 2000 sheet:
  // 1:2, drawn on 10 × 20. Five stripes of 2, blue-white alternating; red equilateral triangle on
  // the hoist, side 10 (the full height), apex 8.66 from the hoist; white star with a point
  // upwards in a circle of diameter 3 (3/10 of the height, per the Album) centred on the
  // triangle's centroid (2.887, 5).
  cu: () =>
    flag(
      20,
      10,
      stripes(20, 10, [
        ['#002a8f', 2],
        ['#ffffff', 2],
        ['#002a8f', 2],
        ['#ffffff', 2],
        ['#002a8f', 2],
      ]),
      polygon(
        [
          [0, 0],
          [8.66, 5],
          [0, 10],
        ],
        '#cb1515',
      ),
      star(2.887, 5, 1.5, '#ffffff'),
    ),

  // Guyana, Flags of the World (Crampton's specification from the 1966 independence brochure,
  // 3:5), drawn on 30 × 50. Green field; the white triangle on the hoist reaches the fly edge at
  // mid-height, the gold triangle sits inside it; the black triangle reaches the centre of the
  // flag, the red one inside it. Both fimbriations are 3/50 of the hoist (1.8), measured at right
  // angles to the slanted edges. Colours from the Flag Color Codes list on FOTW.
  gy: () => {
    const whiteApex = 50;
    const blackApex = 25;
    const fimbriation = 1.8;
    const goldOffset = fimbriation * Math.sqrt(1 + (15 / whiteApex) ** 2);
    const redOffset = fimbriation * Math.sqrt(1 + (15 / blackApex) ** 2);
    return flag(
      50,
      30,
      rect(0, 0, 50, 30, '#009739'),
      hoistTriangle(30, whiteApex, 0, '#ffffff'),
      hoistTriangle(30, insetApexX(30, whiteApex, fimbriation), goldOffset, '#ffd100'),
      hoistTriangle(30, blackApex, 0, '#000000'),
      hoistTriangle(30, insetApexX(30, blackApex, fimbriation), redOffset, '#ef3340'),
    );
  },

  // Haiti, civil flag (pavillon civil): 3 × 5, two equal horizontal bands blue over red. The
  // national flag adds the arms in a white panel; the plain bicolour is official in its own right.
  ht: () => horizontal(5, 3, ['#00209f', '#d21034']),

  // Honduras, decree of 18 January 1949 as reported on Flags of the World: 1 × 2, three equal
  // bands blue-white-blue. The five stars lie in a rectangle one third of the flag length wide,
  // centred on the flag (x from 2/3 to 4/3), the fifth star in the middle; each star is in a
  // circle of diameter 1/18 of the length (radius 0.0556). The rectangle's height is not given;
  // 0.2 is approximate. Blue is the commonly cited sRGB value.
  hn: () => {
    const blue = '#0073cf';
    const radius = 1 / 18;
    return flag(
      2,
      1,
      rect(0, 0, 2, 1 / 3, blue),
      rect(0, 2 / 3, 2, 1 / 3, blue),
      star(2 / 3, 0.4, radius, blue),
      star(4 / 3, 0.4, radius, blue),
      star(1, 0.5, radius, blue),
      star(2 / 3, 0.6, radius, blue),
      star(4 / 3, 0.6, radius, blue),
    );
  },

  // Jamaica, Flags of the World (colour list; the saltire is "1/6 of the hoist"): 1 × 2. Gold
  // saltire of width 1/6 measured at right angles to the band (vertical half-thickness 0.093),
  // green triangles at top and bottom, black triangles at hoist and fly.
  jm: () =>
    flag(
      2,
      1,
      rect(0, 0, 2, 1, '#009b3a'),
      polygon(
        [
          [0, 0],
          [1, 0.5],
          [0, 1],
        ],
        '#000000',
      ),
      polygon(
        [
          [2, 0],
          [1, 0.5],
          [2, 1],
        ],
        '#000000',
      ),
      saltire(2, 1, 0.093, '#fed100'),
    ),

  // Saint Kitts and Nevis, Crampton's note on Flags of the World: a flag of 100 × 150 units (2:3). Green field, red lower-fly triangle, and a black bend rising from the lower hoist
  // corner to the upper fly corner, 30 wide with 6-wide yellow fimbriations (42 in all, measured
  // at right angles to the bend, so vertical half-thicknesses of 18.03 and 25.24). The stars have
  // a point at right angles to the bend (rotated 33.69 degrees anticlockwise) in circles of
  // diameter 28, centred on the bend at 48 and 105 units from the hoist, (48, 68) and (105, 30).
  kn: () => {
    const bendAngle = Math.atan2(100, 150);
    const toVertical = (across: number) => across / 2 / Math.cos(bendAngle);
    const rotation = -(bendAngle * 180) / Math.PI;
    return flag(
      150,
      100,
      rect(0, 0, 150, 100, '#009739'),
      polygon(
        [
          [0, 100],
          [150, 100],
          [150, 0],
        ],
        '#c8102e',
      ),
      cornerBand(150, 100, toVertical(42), '#ffd100', true),
      cornerBand(150, 100, toVertical(30), '#000000', true),
      star(48, 68, 14, '#ffffff', { rotation }),
      star(105, 30, 14, '#ffffff', { rotation }),
    );
  },

  // Saint Lucia, Flags of the World construction (government description by the designer, Dunstan
  // St Omer): 1:2, drawn on 36 × 72 (inches of the 3 × 6 ft flag). Cerulean blue field; white
  // isosceles triangle with base 24 (one third of the length) and height 30, centred on the flag
  // (apex at y = 3, base at y = 33); black triangle inside it with the white showing 1.5 on each
  // side (base 21, apex 4 lower, at y = 7); gold triangle on the black's base with its apex at the
  // flag's centre (36, 18). The gold's base is taken equal to the black's: approximate.
  lc: () =>
    flag(
      72,
      36,
      rect(0, 0, 72, 36, '#66ccff'),
      polygon(
        [
          [24, 33],
          [48, 33],
          [36, 3],
        ],
        '#ffffff',
      ),
      polygon(
        [
          [25.5, 33],
          [46.5, 33],
          [36, 7],
        ],
        '#000000',
      ),
      polygon(
        [
          [25.5, 33],
          [46.5, 33],
          [36, 18],
        ],
        '#ffd100',
      ),
    ),

  // Panama, Ley 2 of 1925 and the 2006 national symbols manual (stars 0.5 m on a 2 × 3 m flag):
  // 2 × 3. Four equal quarters (1.5 × 1): white with a blue star top hoist, red top fly, blue
  // bottom hoist, white with a red star bottom fly. Each star is centred in its quarter, in a
  // circle of diameter 0.5 (radius 0.25).
  pa: () =>
    flag(
      3,
      2,
      rect(0, 0, 1.5, 1, '#ffffff'),
      rect(1.5, 0, 1.5, 1, '#da121a'),
      rect(0, 1, 1.5, 1, '#072357'),
      rect(1.5, 1, 1.5, 1, '#ffffff'),
      star(0.75, 0.5, 0.25, '#072357'),
      star(2.25, 1.5, 0.25, '#da121a'),
    ),

  // Peru, national flag without the arms (Ley 8 of 1825 and later): 2 × 3, three equal vertical
  // bands red-white-red. The state flag carries the coat of arms; this plain flag is official.
  pe: () => vertical(3, 2, ['#d91023', '#ffffff', '#d91023']),

  // Suriname, 1975 flag act as quoted on Flags of the World: 10 × 15 (2:3). Bands green 2, white
  // 1, red 4, white 1, green 2. The star's circle has radius 2 (equal to a green band) and a point
  // straight up; the star is centred in the red band by its extremities (top gap equals the gap
  // under its two lowest points), which puts the circle's centre at y = 5.19. Colours from the act.
  sr: () => {
    const radius = 2;
    const lowest = radius * Math.cos((36 * Math.PI) / 180);
    const centreY = 3 + (4 + radius - lowest) / 2;
    return flag(
      15,
      10,
      stripes(15, 10, [
        ['#377e3f', 2],
        ['#ffffff', 1],
        ['#b40a2d', 4],
        ['#ffffff', 1],
        ['#377e3f', 2],
      ]),
      star(7.5, centreY, radius, '#ecc81d'),
    );
  },

  // Trinidad and Tobago, Independence Constitution 1962 (the flag's description): 3 × 5. Red
  // field with a black bend bordered white. The three bands together are 1/5 of the length
  // (one unit on this grid), white 1/6 of that on each side and black 4/6. Following the Flags of
  // the World reading, the band meets the top edge from x = 0 to 1 and the bottom edge from x = 4
  // to 5, so it touches only the upper hoist and lower fly corners. The red is the government's
  // identity-guideline value.
  tt: () => {
    const edge = 1 / 6;
    const white = '#ffffff';
    return flag(
      5,
      3,
      rect(0, 0, 5, 3, '#c8102e'),
      polygon(
        [
          [0, 0],
          [1, 0],
          [5, 3],
          [4, 3],
        ],
        white,
      ),
      polygon(
        [
          [edge, 0],
          [1 - edge, 0],
          [5 - edge, 3],
          [4 + edge, 3],
        ],
        '#000000',
      ),
    );
  },

  // United States, Executive Order 10834 of 1959, scaled by 10 so the hoist A = 10 and the fly
  // B = 19. Thirteen stripes of 10/13 each, red first and last. Union: hoist C = 7 stripes =
  // 5.385, fly D = 0.76 A = 7.6. Stars sit on a lattice with E = F = C/10 = 0.5385 vertically and
  // G = H = D/12 = 0.6333 horizontally, six per odd row and five per even row, each star's
  // circle having diameter K = 0.0616 A = 0.616.
  us: () => {
    const stripeHeight = 10 / 13;
    const unionHeight = 7 * stripeHeight;
    const bands: string[] = [];
    for (let i = 0; i < 13; i++) {
      bands.push(rect(0, i * stripeHeight, 19, stripeHeight, i % 2 === 0 ? '#b22234' : '#ffffff'));
    }
    return flag(
      19,
      10,
      ...bands,
      rect(0, 0, 7.6, unionHeight, '#3c3b6e'),
      unionStars(unionHeight / 10, 7.6 / 12, 0.308),
    );
  },

  // Saint Vincent and the Grenadines, Flags of the World (2:3, vertical bands blue-gold-green in
  // the ratio 1:2:1), drawn on 8 × 12 (bands 3, 6, 3). Three green diamonds in a V, two above and
  // one below on the centre line. No sheet gives the diamonds' size or spacing: half-width 0.55,
  // half-height 0.9, upper centres (5, 3.1) and (7, 3.1), lower centre (6, 4.9) are approximate.
  vc: () => {
    const green = '#009543';
    const diamond = (cx: number, cy: number): string =>
      polygon(
        [
          [cx, cy - 0.9],
          [cx + 0.55, cy],
          [cx, cy + 0.9],
          [cx - 0.55, cy],
        ],
        green,
      );
    return flag(
      12,
      8,
      rect(0, 0, 3, 8, '#0067c6'),
      rect(3, 0, 6, 8, '#ffce00'),
      rect(9, 0, 3, 8, green),
      diamond(5, 3.1),
      diamond(7, 3.1),
      diamond(6, 4.9),
    );
  },

  // Venezuela, merchant flag of the 2006 Ley de la Bandera (art. 3), the plain tricolour with the
  // eight stars and no arms, which is official in its own right: 2 × 3, three equal bands
  // yellow-blue-red, eight white stars in an upward-convex arc in the blue band. No sheet gives
  // the arc: a circle of radius 1.1 centred at (1.5, 1.95), stars at 10.3-degree steps over
  // ±36 degrees from the vertical, star radius 0.1, all approximate. Colours from Wikipedia's table.
  ve: () => {
    const stars: string[] = [];
    for (let i = 0; i < 8; i++) {
      const angle = ((-36 + (i * 72) / 7) * Math.PI) / 180;
      stars.push(star(1.5 + 1.1 * Math.sin(angle), 1.95 - 1.1 * Math.cos(angle), 0.1, '#ffffff'));
    }
    return flag(
      3,
      2,
      rect(0, 0, 3, 2 / 3, '#ffcc00'),
      rect(0, 2 / 3, 3, 2 / 3, '#00247d'),
      rect(0, 4 / 3, 3, 2 / 3, '#cf142b'),
      ...stars,
    );
  },
};

export const AMERICAS_SKIPPED: SkippedFlags = {
  ar: 'The Sun of May has a human face and wavy rays.',
  bb: 'The broken trident is a weapon emblem I cannot draw faithfully from numbers.',
  br: 'The 27 stars need the official chart of positions, which I could not obtain.',
  bz: 'The coat of arms carries two men, tools and a tree.',
  ca: 'The maple leaf needs the official construction sheet coordinates, which I could not obtain.',
  dm: 'The sisserou parrot is an animal figure.',
  do: 'The coat of arms with a shield, Bible and spears is a detailed emblem.',
  ec: 'The coat of arms with condor, ship and mountain is a detailed emblem.',
  sv: 'The coat of arms with triangle, rainbow and flags is a detailed emblem.',
  gd: 'The nutmeg emblem on the hoist triangle is a drawn fruit.',
  gt: 'The coat of arms with quetzal, rifles and sabres is a detailed emblem.',
  mx: 'The coat of arms with an eagle and snake is a detailed emblem.',
  ni: 'The coat of arms with volcanoes, rainbow and cap is a detailed emblem.',
  py: 'Both sides carry different emblems (arms with palm and a seal with a lion).',
  uy: 'The Sun of May has a human face and wavy rays.',
};
