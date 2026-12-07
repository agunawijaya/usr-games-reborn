import { Group, Vector3 } from 'three';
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
import { brickFace, leafFace, meadowFace, plankFace, roadFace, slateFace } from '../paper/prints';
import type { PaperStock } from '../paper/materials';
import { framing } from '../stage/camera';
import { lumpy, place, RoomBuilder, scalloped, type PlanPoint } from './builder';
import { backdrop, tree } from './props';
import type { RoomScene } from './room';

/**
 * Scene 1: where the road ends at a little brick house. The first spread of the book, in daylight
 * paper. The meadow opens like the book itself, from the middle outwards; then the road, the sky,
 * the house, the stream and the forest rise in step with the three lines of text.
 */

const HOUSE_X = -2.9;
const HOUSE_Z = -2.4;
const HOUSE_WIDTH = 5.4;
const WALL_HEIGHT = 3.3;
const HOUSE_DEPTH = 3.4;
const RIDGE_RISE = 1.7;
/** The house is turned a little to the left so the reader sees its side wall and gable. */
const HOUSE_YAW = -0.35;

/** A point given in the house's own frame (x along the front, z towards the reader) on the page. */
function onHouse(x: number, z: number): PlanPoint {
  const c = Math.cos(HOUSE_YAW);
  const s = Math.sin(HOUSE_YAW);
  return [HOUSE_X + x * c + z * s, HOUSE_Z - x * s + z * c];
}

/** The stream's course across the page, from under the house to the front edge. */
const STREAM: PlanPoint[] = [
  [0.1, -3.7],
  [1.5, -2.7],
  [3.0, -1.7],
  [4.2, 0.0],
  [4.9, 2.2],
  [5.3, 4.6],
  [6.1, 7.8],
];

export function buildRoad(stock: PaperStock, rng: Rng): RoomScene {
  const b = new RoomBuilder(stock, rng.split('road'));

  // The meadow opens like the book: two halves unfolding from the middle.
  const meadow = meadowFace('meadow');
  // The halves overlap a little at the gutter, the left one on top, as two glued sheets do.
  b.flap('grass', meadowHalf(1), { delay: 0, line: 0, from: 'left', face: meadow, duration: 0.42 });
  b.flap('grass', meadowHalf(-1), {
    delay: 0.04,
    line: 0,
    from: 'right',
    face: meadow,
    duration: 0.42,
    layer: 0.5,
  });

  const road: PlanPoint[] = [
    onHouse(-1.75, 0.5),
    onHouse(-0.45, 0.5),
    [-0.6, 3],
    [1.4, 8.6],
    [-1.8, 8.6],
    [-2.6, 3],
  ];
  b.flap('road', road, { delay: 0.14, line: 0, layer: 1, face: roadFace('road') });

  const sky = backdrop(b, 14, 8.5, 'road-sky');
  b.stand(sky.left, { at: [0, -9], yaw: 0.22, delay: 0.1, duration: 0.55, line: 0, crease: 0.1 });
  b.stand(sky.right, { at: [0, -9], yaw: -0.22, delay: 0.1, duration: 0.55, line: 0 });

  buildHouse(b);
  const flow = buildStream(b);
  buildForest(b);
  const smoke = buildSmoke(b);

  return {
    id: 'road',
    page: 'surface',
    title: 'Where the Road Ends',
    lines: [
      'The road gives out here, at the door of a small brick house with smoke at its chimney.',
      'A stream slips out from under the wall and away between the trees.',
      'Forest stands close on every side.',
    ],
    group: b.group,
    popup: b.popup,
    framing: framing(new Vector3(0.6, 13.6, 19.2), new Vector3(0.2, 1.8, -1.8)),
    spots: { doorstep: { at: new Vector3(...spotOnPage(onHouse(0.6, 1.6))), yaw: 0.2 } },
    animate(now, reducedMotion) {
      if (reducedMotion) return;
      flow(now);
      smoke(now);
    },
    setAppearance: sky.setAppearance,
  };
}

/**
 * One half of the meadow, from the gutter at x = 0 out to a wavy outer edge, so the cream page of
 * the book shows round it.
 */
function meadowHalf(side: 1 | -1): PlanPoint[] {
  const outer: PlanPoint[] = [];
  for (let i = 0; i <= 8; i++) {
    const z = -9 + (i / 8) * 17.5;
    outer.push([side * (11.6 + Math.sin(i * 1.7) * 0.5 - (i === 8 ? 1.2 : 0)), z]);
  }
  const gutter = side === 1 ? -0.15 : 0.15;
  const back: PlanPoint = [gutter, -9.2];
  const front: PlanPoint = [gutter, 8.8];
  return side === 1 ? [back, ...outer, front] : [front, ...outer.reverse(), back];
}

const spotOnPage = ([x, z]: PlanPoint): [number, number, number] => [x, 0, z];

function buildHouse(b: RoomBuilder): void {
  const doorX = -1.1;
  const doorWidth = 1.15;
  const doorHeight = 2.05;
  const windowX = 1.0;
  const door = rect(doorX - doorWidth / 2, 0, doorWidth, doorHeight);
  const doorArch: Outline = [
    ...door.slice(0, 2),
    ...Array.from({ length: 9 }, (_, i) => {
      const a = (i / 8) * Math.PI;
      return v(doorX + (Math.cos(a) * doorWidth) / 2, doorHeight + Math.sin(a) * 0.32);
    }),
  ];
  const window = rect(windowX - 0.6, 1.25, 1.2, 1.15);
  const facadeOutline = rect(-HOUSE_WIDTH / 2, 0, HOUSE_WIDTH, WALL_HEIGHT);
  const facade = new Group();
  facade.add(
    printed(b.stock, 'brick', handCut(facadeOutline, b.rng, 0.01), brickFace('facade', 11, 16), {
      holes: [doorArch, window],
    }),
  );

  // Behind the openings: the door standing ajar, and the window's glass and cross bars.
  const doorLeaf = new Group();
  doorLeaf.add(
    printed(
      b.stock,
      'door',
      handCut(
        doorArch.map((p) => v(p.x - (doorX - doorWidth / 2), p.y)),
        b.rng,
        0.008,
      ),
      plankFace('door', 4),
    ),
  );
  doorLeaf.add(
    place(
      cut(b.stock, 'brass', ellipse(doorWidth - 0.22, 1.05, 0.07, 0.07, 12), { thickness: FOLIO }),
      0,
      0,
      0.035,
    ),
  );
  doorLeaf.position.set(doorX - doorWidth / 2, 0, -0.12);
  doorLeaf.rotation.y = -0.5;
  facade.add(doorLeaf);
  facade.add(
    place(
      cut(b.stock, 'windowPane', rect(windowX - 0.65, 1.2, 1.3, 1.25), {
        glow: { colour: 'windowPane', light: 0.05, dark: 1.3 },
      }),
      0,
      0,
      -0.14,
    ),
  );
  const bars: Outline = rect(windowX - 0.66, 1.2, 1.32, 1.27);
  const panes = [
    rect(windowX - 0.56, 1.3, 0.5, 0.48),
    rect(windowX + 0.06, 1.3, 0.5, 0.48),
    rect(windowX - 0.56, 1.86, 0.5, 0.48),
    rect(windowX + 0.06, 1.86, 0.5, 0.48),
  ];
  facade.add(place(cut(b.stock, 'frame', bars, { holes: panes, thickness: FOLIO }), 0, 0, 0.04));
  // A stone lintel and sill, the small things that make it a house rather than a box.
  facade.add(
    place(
      cut(b.stock, 'stoneOut', rect(windowX - 0.78, 2.42, 1.56, 0.2), { thickness: FOLIO }),
      0,
      0,
      0.05,
    ),
  );
  facade.add(
    place(
      cut(b.stock, 'stoneOut', rect(windowX - 0.8, 1.06, 1.6, 0.16), { thickness: FOLIO }),
      0,
      0,
      0.06,
    ),
  );
  facade.add(
    place(
      cut(
        b.stock,
        'stoneOut',
        rect(-HOUSE_WIDTH / 2 - 0.1, WALL_HEIGHT - 0.22, HOUSE_WIDTH + 0.2, 0.24),
        { thickness: FOLIO },
      ),
      0,
      0,
      0.05,
    ),
  );

  // The roof: the front slope hinged at the top of the wall and leaning back to the ridge.
  const slope = Math.hypot(HOUSE_DEPTH / 2, RIDGE_RISE) + 0.3;
  const roof = new Group();
  roof.add(
    printed(
      b.stock,
      'roof',
      handCut(rect(-HOUSE_WIDTH / 2 - 0.35, 0, HOUSE_WIDTH + 0.7, slope), b.rng, 0.015),
      slateFace('roof'),
    ),
  );
  // The chimney stands on the slope, so it is turned back upright against the roof's lean.
  const chimney = new Group();
  chimney.add(
    printed(
      b.stock,
      'brickShade',
      handCut(rect(-0.38, 0, 0.76, 1.9), b.rng, 0.01),
      brickFace('chimney', 3, 9),
    ),
  );
  chimney.add(
    place(
      cut(b.stock, 'stoneOut', rect(-0.48, 1.82, 0.96, 0.22), { thickness: FOLIO }),
      0,
      0,
      0.03,
    ),
  );
  const lean = Math.atan2(HOUSE_DEPTH / 2, RIDGE_RISE);
  chimney.position.set(1.3, slope * 0.45, 0);
  chimney.rotation.x = lean;
  roof.add(chimney);
  roof.position.set(0, WALL_HEIGHT - 0.02, 0);
  roof.rotation.x = -lean;
  facade.add(roof);
  b.stand(facade, {
    at: [HOUSE_X, HOUSE_Z],
    yaw: HOUSE_YAW,
    delay: 0.22,
    duration: 0.5,
    line: 0,
    crease: HOUSE_WIDTH,
  });

  // The side wall runs back from the right corner. Its gable stops just under the roof line, so
  // its cut edge never shows through the slates.
  const under = 0.14;
  const gable: Outline = [
    v(0, 0),
    v(HOUSE_DEPTH, 0),
    v(HOUSE_DEPTH, WALL_HEIGHT - under),
    v(HOUSE_DEPTH / 2, WALL_HEIGHT + RIDGE_RISE - under * 1.4),
    v(0, WALL_HEIGHT - under),
  ];
  const side = new Group();
  const culvert = rounded(lumpy(b.rng, HOUSE_DEPTH * 0.62, 0.2, 0.55, 0.42, 8, 0.05)).filter(
    (p) => p.y >= 0.02,
  );
  side.add(
    printed(b.stock, 'brickShade', handCut(gable, b.rng, 0.01), brickFace('side', 7, 22), {
      holes: [culvert],
    }),
  );
  side.add(
    place(
      cut(b.stock, 'stoneOut', rect(-0.1, WALL_HEIGHT - 0.22, HOUSE_DEPTH + 0.2, 0.24), {
        thickness: FOLIO,
      }),
      0,
      0,
      0.04,
    ),
  );
  b.stand(side, {
    at: onHouse(HOUSE_WIDTH / 2, 0),
    yaw: HOUSE_YAW + Math.PI / 2,
    delay: 0.3,
    duration: 0.45,
    line: 0,
  });

  // A doorstep slab where the road meets the door.
  b.flap(
    'stoneOut',
    [onHouse(-1.9, 0.02), onHouse(-0.3, 0.02), onHouse(-0.2, 0.6), onHouse(-2.0, 0.62)],
    { delay: 0.36, layer: 3, line: 0 },
  );
}

/** The stream as three layers of paper strip; the light ripples slide to and fro along it. */
function buildStream(b: RoomBuilder): (now: number) => void {
  const ribbon = (halfWidth: number, from: number, to: number): PlanPoint[] => {
    const left: PlanPoint[] = [];
    const right: PlanPoint[] = [];
    const course = STREAM.slice(from, to);
    course.forEach(([x, z], i) => {
      const [nx, nz] = course[Math.min(i + 1, course.length - 1)]!;
      const [px, pz] = course[Math.max(i - 1, 0)]!;
      const dx = nx - px;
      const dz = nz - pz;
      const length = Math.hypot(dx, dz) || 1;
      const widen = halfWidth * (0.8 + i * 0.09);
      left.push([x - (dz / length) * widen, z + (dx / length) * widen]);
      right.push([x + (dz / length) * widen, z - (dx / length) * widen]);
    });
    return [...left, ...right.reverse()];
  };
  b.flap('stream', ribbon(0.65, 0, STREAM.length), {
    delay: 0.42,
    line: 1,
    layer: 2,
    duration: 0.45,
  });
  const ripples: { hinge: Group; phase: number; along: [number, number] }[] = [];
  for (let i = 0; i < 6; i++) {
    const start = i % (STREAM.length - 2);
    const hinge = b.flap('streamLight', ribbon(0.13, start, start + 2), {
      delay: 0.5 + i * 0.025,
      line: 1,
      layer: 3,
      duration: 0.35,
    });
    const [ax, az] = STREAM[start]!;
    const [bx, bz] = STREAM[start + 1]!;
    const length = Math.hypot(bx - ax, bz - az);
    ripples.push({
      hinge: hinge.leaf,
      phase: i * 1.7,
      along: [(bx - ax) / length, (bz - az) / length],
    });
  }
  return (now) => {
    for (const { hinge, phase, along } of ripples) {
      const slide = Math.sin(now * 0.9 + phase) * 0.18;
      hinge.position.set(along[0] * slide, 0, along[1] * slide);
    }
  };
}

function buildForest(b: RoomBuilder): void {
  const trees: { at: PlanPoint; kind: 'broad' | 'pine'; height: number; yaw?: number }[] = [
    { at: [-9.5, -6.5], kind: 'pine', height: 7.2 },
    { at: [-6.4, -7.4], kind: 'broad', height: 6.4 },
    { at: [3.4, -7.2], kind: 'broad', height: 6.8 },
    { at: [6.6, -6.4], kind: 'pine', height: 7.6 },
    { at: [9.6, -4.2], kind: 'broad', height: 5.8, yaw: -0.4 },
    { at: [-9.8, -1.2], kind: 'broad', height: 5.4, yaw: 0.45 },
    { at: [8.6, 1.6], kind: 'pine', height: 5.2, yaw: -0.5 },
    { at: [-8.9, 3.6], kind: 'pine', height: 4.8, yaw: 0.5 },
    { at: [0.9, -6.6], kind: 'pine', height: 5.6 },
  ];
  trees.forEach(({ at, kind, height, yaw }, i) => {
    b.stand(tree(b, kind, height, `road-tree-${i}`), {
      at,
      yaw,
      delay: 0.5 + i * 0.045,
      duration: 0.42,
      line: 2,
      crease: height * 0.25,
    });
  });
  // Low bushes along the stream bank break up the meadow.
  [
    [2.8, 0.6],
    [6.9, -1.6],
    [-5.6, 1.4],
    [3.2, 4.6],
    [-3.4, 4.8],
  ].forEach(([x, z], i) => {
    b.stand(bush(b, `bush-${i}`), {
      at: [x!, z!],
      delay: 0.66 + i * 0.04,
      duration: 0.35,
      line: 2,
      crease: 1,
    });
  });
}

/** A low bush: two leafy layers and a scatter of tiny paper flowers on the front one. */
function bush(b: RoomBuilder, name: string): Group {
  const rng = b.rng.split(name);
  const group = new Group();
  group.add(
    printed(
      b.stock,
      'leafB',
      scalloped(rng, 0, 0.5, 0.95, 0.55, 9, 0.12),
      leafFace(`${name}-back`),
      { thickness: FOLIO },
    ),
  );
  group.add(
    place(
      printed(
        b.stock,
        'leafC',
        scalloped(rng, 0.12, 0.38, 0.7, 0.36, 7, 0.12),
        leafFace(`${name}-front`),
        { thickness: FOLIO },
      ),
      0,
      0,
      0.07,
    ),
  );
  for (let i = 0; i < 5; i++) {
    const flower = cut(
      b.stock,
      i % 2 ? 'cloud' : 'brass',
      scalloped(rng, 0, 0, 0.07, 0.07, 5, 0.35),
      { thickness: FOLIO, shadows: false },
    );
    group.add(place(flower, rng.float(-0.5, 0.6), rng.float(0.2, 0.6), 0.1));
  }
  return group;
}

/** Three puffs of paper smoke on wires above the chimney, bobbing out of step. */
function buildSmoke(b: RoomBuilder): (now: number) => void {
  const puffs: Group[] = [];
  const column = new Group();
  for (let i = 0; i < 3; i++) {
    const rng = b.rng.split(`smoke-${i}`);
    const puff = new Group();
    const size = 0.38 + i * 0.16;
    puff.add(
      cut(b.stock, 'chimneySmoke', scalloped(rng, 0, 0, size, size * 0.7, 6, 0.16), {
        thickness: FOLIO,
      }),
    );
    puff.position.set(i * 0.35, 0.5 + i * 0.75, 0);
    column.add(puff);
    puffs.push(puff);
  }
  // Just above the chimney's top, which stands on the roof 1.3 right of the house's middle.
  b.stand(column, {
    at: onHouse(1.3, -0.9),
    yaw: HOUSE_YAW,
    delay: 0.62,
    duration: 0.4,
    line: 0,
    lift: 5.7,
  });
  return (now) => {
    puffs.forEach((puff, i) => {
      puff.position.y = 0.5 + i * 0.75 + Math.sin(now * 0.8 + i * 1.9) * 0.08;
      puff.rotation.z = Math.sin(now * 0.5 + i) * 0.08;
    });
  };
}
