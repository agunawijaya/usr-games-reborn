import type { Feature, RoomRecipe } from '../../rooms/recipe';
import { seededRandom, svgEl } from './dom';

/**
 * The reader's map is drawn in pencil: each room a small sketch of what is there, every line
 * struck twice by a hand that never quite repeats itself. Drawings sit in a 64 by 50 box centred
 * on the origin, y down, ground at about y = 18.
 */

type Point = readonly [number, number];

/** A pencil stroke through `points`: each point nudged a little, corners eased into curves. */
function strokePath(points: readonly Point[], random: () => number, wobble: number): string {
  const nudged = points.map(
    ([x, y]) => [x + (random() - 0.5) * wobble, y + (random() - 0.5) * wobble] as const,
  );
  const [first, ...rest] = nudged;
  if (!first) return '';
  if (rest.length === 0) return `M${first[0].toFixed(1)} ${first[1].toFixed(1)}`;
  let d = `M${first[0].toFixed(1)} ${first[1].toFixed(1)}`;
  for (let i = 0; i < rest.length; i++) {
    const point = rest[i]!;
    const next = rest[i + 1];
    if (!next) {
      d += ` L${point[0].toFixed(1)} ${point[1].toFixed(1)}`;
      break;
    }
    const mid = [(point[0] + next[0]) / 2, (point[1] + next[1]) / 2];
    d += ` Q${point[0].toFixed(1)} ${point[1].toFixed(1)} ${mid[0]!.toFixed(1)} ${mid[1]!.toFixed(1)}`;
  }
  return d;
}

/** One line of the sketch, struck twice: a firm pass and a fainter second pass beside it. */
export function pencil(
  points: readonly Point[],
  seed: number,
  className = 'sketch-line',
  wobble = 1.2,
): SVGGElement {
  const random = seededRandom(seed);
  const group = svgEl('g', { class: className });
  group.append(
    svgEl('path', { d: strokePath(points, random, wobble) }),
    svgEl('path', { class: 'second-pass', d: strokePath(points, random, wobble * 1.6) }),
  );
  return group;
}

/** Light diagonal hatching inside a box: how a pencil shades the dark of a mouth or a pit. */
function hatching(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  seed: number,
  gap = 3.2,
): SVGGElement {
  const random = seededRandom(seed);
  const group = svgEl('g', { class: 'sketch-hatch' });
  const height = y1 - y0;
  // Each line rises to the right at 45 degrees from the foot of the box: (c, y1) + t(1, -1).
  for (let c = x0 - height; c < x1; c += gap) {
    const start = Math.max(0, x0 - c);
    const end = Math.min(height, x1 - c);
    if (end - start < 1) continue;
    const jitter = (random() - 0.5) * 0.8;
    group.append(
      svgEl('path', {
        d: `M${(c + start + jitter).toFixed(1)} ${(y1 - start).toFixed(1)} L${(c + end).toFixed(1)} ${(y1 - end).toFixed(1)}`,
      }),
    );
  }
  return group;
}

/** Points round an arch: feet at the ground, a rounded head `height` above. */
function archPoints(width: number, height: number, ground = 18, steps = 10): Point[] {
  const points: Point[] = [[-width / 2, ground]];
  for (let i = 0; i <= steps; i++) {
    const a = Math.PI * (1 - i / steps);
    points.push([(Math.cos(a) * width) / 2, ground - height * 0.45 - Math.sin(a) * height * 0.55]);
  }
  points.push([width / 2, ground]);
  return points;
}

type Kind =
  | 'house'
  | 'spring-house'
  | 'forest'
  | 'hill'
  | 'stream'
  | 'grate'
  | 'arch'
  | 'crawl'
  | 'canyon'
  | 'hall'
  | 'flowstone'
  | 'pit'
  | 'mist'
  | 'water'
  | 'fissure'
  | 'steps'
  | 'writing';

const has = (recipe: RoomRecipe, ...kinds: Feature['kind'][]) =>
  recipe.features.some((feature) => kinds.includes(feature.kind));

/** Which little drawing stands for a room: what its words make most of. */
export function sketchKind(recipe: RoomRecipe): Kind {
  if (recipe.signature === 'well-house') return 'spring-house';
  if (recipe.signature === 'end-of-road' || has(recipe, 'building')) return 'house';
  if (has(recipe, 'grate') && recipe.page === 'surface') return 'grate';
  if (recipe.page === 'surface') {
    if (has(recipe, 'stream', 'valley', 'streambed', 'slit')) return 'stream';
    if (has(recipe, 'hill')) return 'hill';
    return 'forest';
  }
  if (has(recipe, 'fissure', 'chasm', 'crack')) return 'fissure';
  if (has(recipe, 'pit', 'hole')) return 'pit';
  if (has(recipe, 'mist')) return 'mist';
  if (has(recipe, 'pool', 'lake', 'spring', 'waterfall')) return 'water';
  if (has(recipe, 'steps', 'staircase')) return 'steps';
  if (has(recipe, 'orange-stone')) return 'flowstone';
  if (has(recipe, 'writing')) return 'writing';
  if (recipe.shape === 'crawl') return 'crawl';
  if (recipe.shape === 'canyon') return 'canyon';
  if (recipe.shape === 'hall' || recipe.size === 'giant' || recipe.size === 'large') return 'hall';
  return 'arch';
}

/** A cave mouth: the arch, its shaded dark inside, a few teeth hanging from the roof. */
function caveMouth(group: SVGGElement, seed: number, width = 44, height = 34, teeth = 3): void {
  const inner = archPoints(width * 0.62, height * 0.7);
  group.append(hatching(-width * 0.3, 18 - height * 0.68, width * 0.3, 18, seed + 7));
  group.append(pencil(archPoints(width, height), seed));
  group.append(pencil(inner, seed + 1, 'sketch-line light'));
  for (let i = 0; i < teeth; i++) {
    const x = -width * 0.22 + (i * width * 0.44) / Math.max(1, teeth - 1);
    const top = 18 - height * 0.98 + Math.abs(x) * 0.25;
    group.append(
      pencil(
        [
          [x - 2, top],
          [x, top + 6 + (i % 2) * 3],
          [x + 2, top],
        ],
        seed + 20 + i,
        'sketch-line light',
        0.6,
      ),
    );
  }
  group.append(
    pencil(
      [
        [-30, 18],
        [30, 18],
      ],
      seed + 3,
      'sketch-line light',
    ),
  );
}

/** The little drawing of one room. */
export function roomSketch(recipe: RoomRecipe): SVGGElement {
  const seed = recipe.location * 131;
  const group = svgEl('g', { class: 'room-sketch' });
  switch (sketchKind(recipe)) {
    case 'house':
    case 'spring-house': {
      group.append(
        pencil(
          [
            [-26, 18],
            [26, 18],
          ],
          seed,
          'sketch-line light',
        ),
      );
      group.append(
        pencil(
          [
            [-15, 18],
            [-15, 0],
            [15, 0],
            [15, 18],
          ],
          seed + 1,
        ),
      );
      group.append(
        pencil(
          [
            [-19, 1],
            [0, -16],
            [19, 1],
          ],
          seed + 2,
        ),
      );
      group.append(
        pencil(
          [
            [8, -9],
            [8, -15],
            [12, -15],
            [12, -6],
          ],
          seed + 3,
          'sketch-line light',
        ),
      );
      group.append(
        pencil(
          [
            [-9, 18],
            [-9, 7],
            [-3, 7],
            [-3, 18],
          ],
          seed + 4,
        ),
      );
      group.append(hatching(-9, 7, -3, 18, seed + 5, 2.4));
      group.append(
        pencil(
          [
            [5, 5],
            [11, 5],
            [11, 10],
            [5, 10],
            [5, 5],
          ],
          seed + 6,
          'sketch-line light',
        ),
      );
      if (sketchKind(recipe) === 'house')
        group.append(
          pencil(
            [
              [-6, 18],
              [-16, 25],
              [-24, 25],
            ],
            seed + 7,
            'sketch-line light',
          ),
        );
      else {
        // The spring: ripples welling up beside the house.
        group.append(
          svgEl('ellipse', { class: 'sketch-line light', cx: 23, cy: 19, rx: 6, ry: 2.4 }),
        );
        group.append(
          svgEl('ellipse', { class: 'sketch-line light', cx: 23, cy: 19, rx: 2.6, ry: 1 }),
        );
      }
      return group;
    }
    case 'forest':
      group.append(
        pencil(
          [
            [-28, 18],
            [28, 18],
          ],
          seed,
          'sketch-line light',
        ),
      );
      for (const [x, h] of [
        [-16, 30],
        [12, 26],
      ] as const) {
        group.append(
          pencil(
            [
              [x - 9, 12],
              [x, 18 - h],
              [x + 9, 12],
              [x - 9, 12],
            ],
            seed + x,
            'sketch-line',
          ),
        );
        group.append(
          pencil(
            [
              [x - 7, 3],
              [x, 18 - h - 6],
              [x + 7, 3],
            ],
            seed + x + 1,
            'sketch-line light',
          ),
        );
        group.append(
          pencil(
            [
              [x, 12],
              [x, 18],
            ],
            seed + x + 2,
          ),
        );
      }
      group.append(
        pencil(
          [
            [-2, 18],
            [-2, 8],
          ],
          seed + 40,
        ),
      );
      group.append(
        pencil(
          [
            [-8, 8],
            [-10, 0],
            [-4, -5],
            [3, -3],
            [5, 4],
            [-2, 9],
            [-8, 8],
          ],
          seed + 41,
          'sketch-line light',
        ),
      );
      return group;
    case 'hill':
      group.append(
        pencil(
          [
            [-30, 18],
            [-14, 4],
            [0, -2],
            [14, 4],
            [30, 18],
          ],
          seed,
        ),
      );
      group.append(
        pencil(
          [
            [2, -2],
            [2, -12],
          ],
          seed + 1,
        ),
      );
      group.append(
        pencil(
          [
            [-3, -12],
            [2, -20],
            [7, -12],
            [-3, -12],
          ],
          seed + 2,
          'sketch-line light',
        ),
      );
      return group;
    case 'stream':
      group.append(
        pencil(
          [
            [-28, 2],
            [-10, 6],
            [6, 3],
            [28, 8],
          ],
          seed,
        ),
      );
      group.append(
        pencil(
          [
            [-28, 16],
            [-8, 20],
            [8, 16],
            [28, 21],
          ],
          seed + 1,
        ),
      );
      for (let i = 0; i < 4; i++)
        group.append(
          pencil(
            [
              [-20 + i * 13, 10 + (i % 2) * 2],
              [-16 + i * 13, 9 + (i % 2) * 2],
              [-12 + i * 13, 11 + (i % 2) * 2],
            ],
            seed + 5 + i,
            'sketch-line light',
            0.5,
          ),
        );
      return group;
    case 'grate':
      group.append(
        pencil(
          [
            [-26, 14],
            [-8, 6],
            [22, 6],
            [28, 16],
            [-26, 22],
            [-26, 14],
          ],
          seed,
          'sketch-line light',
        ),
      );
      group.append(
        pencil(
          [
            [-12, 12],
            [2, 7],
            [16, 8],
            [6, 16],
            [-12, 12],
          ],
          seed + 1,
        ),
      );
      for (let i = 1; i < 4; i++) {
        group.append(
          pencil(
            [
              [-12 + i * 4.5, 12 - i * 1.6],
              [6 + i * 2.5, 16 - i * 2.6],
            ],
            seed + 10 + i,
            'sketch-line light',
            0.5,
          ),
        );
        group.append(
          pencil(
            [
              [-12 + i * 3.5, 12 + i * 1.0],
              [2 + i * 3.5, 7 + i * 0.3],
            ],
            seed + 20 + i,
            'sketch-line light',
            0.5,
          ),
        );
      }
      return group;
    case 'crawl':
      group.append(pencil(archPoints(54, 12), seed));
      group.append(hatching(-22, 10, 22, 18, seed + 1));
      for (let i = 0; i < 7; i++)
        group.append(
          svgEl('circle', { class: 'sketch-dot', cx: -24 + i * 8, cy: 21 + (i % 2), r: 1.4 }),
        );
      return group;
    case 'canyon':
      group.append(
        pencil(
          [
            [-10, 18],
            [-12, 6],
            [-8, -4],
            [-11, -16],
            [-8, -24],
          ],
          seed,
        ),
      );
      group.append(
        pencil(
          [
            [10, 18],
            [12, 4],
            [8, -6],
            [11, -18],
            [9, -24],
          ],
          seed + 1,
        ),
      );
      group.append(hatching(-8, -20, 8, 18, seed + 2, 2.6));
      return group;
    case 'hall':
      caveMouth(group, seed, 58, 44, 5);
      group.append(
        pencil(
          [
            [-20, 18],
            [-18, 8],
            [-16, 18],
          ],
          seed + 30,
          'sketch-line light',
          0.6,
        ),
      );
      group.append(
        pencil(
          [
            [16, 18],
            [18, 10],
            [20, 18],
          ],
          seed + 31,
          'sketch-line light',
          0.6,
        ),
      );
      return group;
    case 'flowstone':
      caveMouth(group, seed, 48, 36, 2);
      for (const x of [-19, -15, 15, 19])
        group.append(
          pencil(
            [
              [x, -6],
              [x - 1.5, 2],
              [x + 1, 9],
              [x, 16],
            ],
            seed + 40 + x,
            'sketch-line light',
            0.8,
          ),
        );
      return group;
    case 'pit':
      caveMouth(group, seed, 44, 30, 2);
      group.append(svgEl('ellipse', { class: 'sketch-line', cx: 0, cy: 20, rx: 14, ry: 4 }));
      group.append(hatching(-11, 17, 11, 23, seed + 50, 1.8));
      return group;
    case 'mist':
      caveMouth(group, seed, 52, 38, 3);
      for (let i = 0; i < 3; i++)
        group.append(
          pencil(
            [
              [-24, 4 + i * 5],
              [-10, 1 + i * 5],
              [4, 5 + i * 5],
              [24, 2 + i * 5],
            ],
            seed + 60 + i,
            'sketch-line light',
            1.6,
          ),
        );
      return group;
    case 'water':
      caveMouth(group, seed, 46, 32, 2);
      group.append(
        svgEl('ellipse', { class: 'sketch-line light', cx: 2, cy: 21, rx: 14, ry: 3.2 }),
      );
      group.append(svgEl('ellipse', { class: 'sketch-line light', cx: 2, cy: 21, rx: 6, ry: 1.4 }));
      return group;
    case 'fissure':
      caveMouth(group, seed, 48, 34, 3);
      group.append(
        pencil(
          [
            [-26, 22],
            [-14, 19],
            [-8, 24],
            [2, 18],
            [10, 23],
            [26, 19],
          ],
          seed + 70,
        ),
      );
      group.append(hatching(-12, 19, 12, 24, seed + 71, 1.8));
      return group;
    case 'steps':
      caveMouth(group, seed, 48, 34, 2);
      group.append(
        pencil(
          [
            [6, 18],
            [6, 14],
            [11, 14],
            [11, 10],
            [16, 10],
            [16, 6],
            [21, 6],
          ],
          seed + 80,
        ),
      );
      return group;
    case 'writing':
      caveMouth(group, seed, 46, 34, 2);
      group.append(
        pencil(
          [
            [-24, -2],
            [-12, -2],
            [-12, 6],
            [-24, 6],
            [-24, -2],
          ],
          seed + 90,
          'sketch-line light',
        ),
      );
      group.append(
        pencil(
          [
            [-22, 1],
            [-14, 1],
          ],
          seed + 91,
          'sketch-line light',
          0.4,
        ),
      );
      group.append(
        pencil(
          [
            [-22, 3.6],
            [-16, 3.6],
          ],
          seed + 92,
          'sketch-line light',
          0.4,
        ),
      );
      return group;
    default:
      caveMouth(group, seed);
      return group;
  }
}

/** Fog over a maze room the reader has not made sense of: soft loops and a question in pencil. */
export function fogSketch(seed: number): SVGGElement {
  const group = svgEl('g', { class: 'room-sketch fog' });
  for (let i = 0; i < 4; i++) {
    const y = -8 + i * 7;
    group.append(
      pencil(
        [
          [-26, y],
          [-14, y - 4],
          [-2, y + 1],
          [10, y - 3],
          [24, y + 2],
        ],
        seed + i,
        'sketch-line light',
        2.4,
      ),
    );
  }
  return group;
}

/** The reader's mark on the room they are in: a red-pencil loop that overshoots where it closes. */
export function hereLoop(seed: number): SVGGElement {
  const random = seededRandom(seed);
  const points: Point[] = [];
  for (let i = 0; i <= 14; i++) {
    const a = -Math.PI / 2 + (i / 12) * Math.PI * 2;
    const r = 1 + (random() - 0.5) * 0.08;
    points.push([Math.cos(a) * 38 * r, 2 + Math.sin(a) * 31 * r]);
  }
  return pencil(points, seed, 'current-ring', 1.4);
}

/** A small hand-drawn compass for the corner of the sheet. */
export function compassSketch(): SVGSVGElement {
  const svg = svgEl('svg', {
    class: 'map-compass',
    viewBox: '-30 -34 60 64',
    width: 60,
    height: 64,
    'aria-hidden': 'true',
    focusable: 'false',
  });
  svg.append(
    pencil(
      [
        [0, -22],
        [5, 0],
        [0, 22],
        [-5, 0],
        [0, -22],
      ],
      11,
    ),
    pencil(
      [
        [-20, 0],
        [0, -4],
        [20, 0],
        [0, 4],
        [-20, 0],
      ],
      12,
      'sketch-line light',
    ),
    hatching(-5, -20, 0, 0, 13, 1.6),
  );
  const north = svgEl('text', { class: 'compass-n', x: 0, y: -25, 'text-anchor': 'middle' });
  north.textContent = 'N';
  svg.append(north);
  return svg;
}
