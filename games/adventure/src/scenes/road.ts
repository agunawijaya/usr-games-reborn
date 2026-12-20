import { Group, Vector3 } from 'three';
import type { Rng } from '@usr-games/kit';
import { cut, printed, rounded, v, FOLIO } from '../paper/cut';
import { earthFace, leafFace, meadowFace, waterFace } from '../paper/prints';
import type { PaperStock } from '../paper/materials';
import { buildWellHouse, DOOR, HOUSE, OUTLET, type WellHouse } from './well-house';
import { framing } from '../stage/camera';
import { lumpy, place, RoomBuilder, scalloped, type PlanPoint } from './builder';
import { BUILDING_WORDS, GROUND_WORDS, TREE_WORDS } from './click-words';
import { backdrop, grassTuft, pebble, rock, tree } from './props';
import { roomSentences } from '../story/text';
import type { RoomScene } from './room';

/**
 * The end of the road, location 1: a small brick well house in the forest, its door open on the
 * spring inside, a stream running out from under its wall and down a gully, and the trodden path
 * that brought the reader here. The first spread of the book, in daylight paper.
 */

const HOUSE_X = -3.2;
const HOUSE_Z = -2.6;
/** The house is turned a little to the left so the reader sees its side wall and gable. */
const HOUSE_YAW = -0.42;

/** A point given in the house's own frame (x along the front, z towards the reader) on the page. */
function onHouse(x: number, z: number): PlanPoint {
  const c = Math.cos(HOUSE_YAW);
  const s = Math.sin(HOUSE_YAW);
  return [HOUSE_X + x * c + z * s, HOUSE_Z - x * s + z * c];
}

export function buildRoad(stock: PaperStock, rng: Rng): RoomScene {
  const b = new RoomBuilder(stock, rng.split('road'));

  // The meadow opens like the book: two halves unfolding from the middle.
  const meadow = meadowFace('meadow');
  // The halves overlap a little at the gutter, the left one on top, as two glued sheets do.
  b.labelled(GROUND_WORDS, () => {
    b.flap('grass', meadowHalf(1), {
      delay: 0,
      line: 0,
      from: 'left',
      face: meadow,
      duration: 0.42,
    });
    b.flap('grass', meadowHalf(-1), {
      delay: 0.04,
      line: 0,
      from: 'right',
      face: meadow,
      duration: 0.42,
      layer: 0.5,
    });
  });

  const sky = backdrop(b, 15, 10.5, 'road-sky', -1);
  b.stand(sky.left, { at: [0, -9], yaw: 0.22, delay: 0.1, duration: 0.55, line: 0, crease: 0.1 });
  b.stand(sky.right, { at: [0, -9], yaw: -0.22, delay: 0.1, duration: 0.55, line: 0 });

  b.labelled(['road', 'path'], () => buildPath(b));
  const house = b.labelled(BUILDING_WORDS, () => standWellHouse(b));
  const flow = b.labelled(['stream', 'water', 'gully'], () => buildStream(b));
  b.labelled(TREE_WORDS, () => buildForest(b));
  const smoke = buildSmoke(b);

  return {
    id: 'road',
    page: 'surface',
    title: 'The End of the Road',
    lines: roomSentences(1),
    group: b.group,
    popup: b.popup,
    framing: framing(new Vector3(1.6, 7.4, 15.2), new Vector3(-1.6, 2.0, -2.6)),
    spots: { doorstep: { at: new Vector3(...spotOnPage(onHouse(-0.4, 1.4))), yaw: 0.2 } },
    views: {
      // Up the path to the open door: the spring, the shelf and what waits on it.
      door: framing(
        new Vector3(...spotOnPage(onHouse(DOOR.x + 0.9, 6.2))).add(new Vector3(0, 3.6, 0)),
        new Vector3(...spotOnPage(onHouse(DOOR.x - 0.3, -2.2))).add(new Vector3(0, 1.2, 0)),
      ),
    },
    animate(now, reducedMotion) {
      if (reducedMotion) return;
      flow(now);
      smoke(now);
    },
    glimpses: [{ location: 3, places: house.places }],
    setAppearance(appearance) {
      sky.setAppearance(appearance);
      house.setAppearance(appearance);
    },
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
    outer.push([side * (14.5 + Math.sin(i * 1.7) * 0.5 - (i === 8 ? 1.2 : 0)), z]);
  }
  const gutter = side === 1 ? -0.15 : 0.15;
  const back: PlanPoint = [gutter, -9.2];
  const front: PlanPoint = [gutter, 8.8];
  return side === 1 ? [back, ...outer, front] : [front, ...outer.reverse(), back];
}

const spotOnPage = ([x, z]: PlanPoint): [number, number, number] => [x, 0, z];

/**
 * The well house, standing where the road ends, its door open on the room inside. Its places
 * are glimpses of location 3: what is still in the building shows on its shelf and floor.
 */
function standWellHouse(b: RoomBuilder): WellHouse {
  const house = buildWellHouse(b.stock, b.rng.split('well-house'));
  b.stand(house.group, {
    at: [HOUSE_X, HOUSE_Z],
    yaw: HOUSE_YAW,
    delay: 0.22,
    duration: 0.55,
    line: 0,
    crease: HOUSE.width,
  });
  // The doorstep where the path meets the threshold.
  b.flap(
    'stoneOut',
    [
      onHouse(DOOR.x - 1.0, 0.18),
      onHouse(DOOR.x + 1.0, 0.18),
      onHouse(DOOR.x + 1.1, 0.8),
      onHouse(DOOR.x - 1.1, 0.82),
    ],
    { delay: 0.36, layer: 3, line: 0 },
  );
  return house;
}

/**
 * The path to the door: trodden earth worn pale down the middle, printed with boot prints coming
 * and going, its edges ragged where the grass grows over them.
 */
function buildPath(b: RoomBuilder): void {
  const rng = b.rng.split('path');
  const course: PlanPoint[] = [
    onHouse(DOOR.x, 0.6),
    [-3.5, 1.2],
    [-3.3, 2.6],
    [-2.6, 4.0],
    [-2.3, 5.4],
    [-2.6, 6.9],
    [-2.1, 8.4],
    [-1.8, 9.6],
  ];
  const left: PlanPoint[] = [];
  const right: PlanPoint[] = [];
  course.forEach(([x, z], i) => {
    const [nx, nz] = course[Math.min(i + 1, course.length - 1)]!;
    const [px, pz] = course[Math.max(i - 1, 0)]!;
    const dx = nx - px;
    const dz = nz - pz;
    const length = Math.hypot(dx, dz) || 1;
    const half = 0.62 + i * 0.07;
    // Several ragged points per span, so the edge reads as grass worn back, not as a kerb.
    for (const [list, sign] of [
      [left, 1],
      [right, -1],
    ] as const) {
      list.push([
        x + sign * (-dz / length) * half * rng.float(0.82, 1.18),
        z + sign * (dx / length) * half * rng.float(0.82, 1.18),
      ]);
    }
  });
  const outline = [...left, ...right.reverse()];
  b.flap('earth', outline, { delay: 0.14, line: 0, layer: 1, face: earthFace('path'), core: 0 });
  // Grass tufts leaning over both edges, and a few stones kicked to the side.
  const edge = (points: PlanPoint[], t: number): PlanPoint => {
    const at = t * (points.length - 1);
    const index = Math.min(points.length - 2, Math.floor(at));
    const f = at - index;
    const [ax, az] = points[index]!;
    const [bx, bz] = points[index + 1]!;
    return [ax + (bx - ax) * f, az + (bz - az) * f];
  };
  for (const side of [left, right]) {
    for (let i = 0; i < 16; i++) {
      const [x, z] = edge(side, (i + rng.float(0.1, 0.9)) / 16);
      b.stand(
        grassTuft(
          b,
          rng.float(0.3, 0.6),
          rng.float(0.2, 0.4),
          `path-tuft-${side === left ? 'l' : 'r'}-${i}`,
        ),
        {
          at: [x + rng.float(-0.1, 0.1), z],
          yaw: rng.float(-0.6, 0.6),
          delay: 0.5 + i * 0.01,
          duration: 0.3,
          line: 0,
        },
      );
    }
  }
  for (let i = 0; i < 9; i++) {
    const t = rng.float(0.15, 0.95);
    const index = Math.min(course.length - 2, Math.floor(t * (course.length - 1)));
    const [ax, az] = course[index]!;
    const [bx, bz] = course[index + 1]!;
    const f = t * (course.length - 1) - index;
    b.stand(pebble(b, rng.float(0.06, 0.13), i % 2 ? 'pebble' : 'stoneOut', `path-stone-${i}`), {
      at: [ax + (bx - ax) * f + rng.float(-0.9, 0.9), az + (bz - az) * f],
      delay: 0.3,
      duration: 0.2,
      line: 0,
      to: 0,
      from: -0.01,
    });
  }
}

/**
 * The stream: out of the culvert and down its gully. Each layer is its own cut: the wet earth of
 * the banks, the shallows, a darker channel that wanders inside them, stones along both banks and
 * in the water with a little white water behind each, and scattered glints that slide downstream
 * and wink out. Nothing runs down the middle in a line.
 */
function buildStream(b: RoomBuilder): (now: number) => void {
  const rng = b.rng.split('stream');
  // Out of the outlet and straight away from the wall before it bends down the gully.
  const course: PlanPoint[] = [
    onHouse(HOUSE.width / 2 + 0.75, OUTLET.z),
    onHouse(HOUSE.width / 2 + 1.9, OUTLET.z + 0.1),
    [1.6, -1.6],
    [3.2, 0.2],
    [3.8, 2.4],
    [4.6, 4.8],
    [5.8, 8.6],
  ];
  // Finer points along the course, so the banks can wander independently of the water.
  const fine: PlanPoint[] = [];
  for (let i = 0; i < course.length - 1; i++) {
    const [ax, az] = course[i]!;
    const [bx, bz] = course[i + 1]!;
    for (let k = 0; k < 3; k++) fine.push([ax + ((bx - ax) * k) / 3, az + ((bz - az) * k) / 3]);
  }
  fine.push(course[course.length - 1]!);
  const ribbon = (half: (i: number) => number, wobble: number, shift = 0): PlanPoint[] => {
    const left: PlanPoint[] = [];
    const right: PlanPoint[] = [];
    fine.forEach(([x, z], i) => {
      const [nx, nz] = fine[Math.min(i + 1, fine.length - 1)]!;
      const [px, pz] = fine[Math.max(i - 1, 0)]!;
      const dx = nx - px;
      const dz = nz - pz;
      const length = Math.hypot(dx, dz) || 1;
      const w = half(i / 3);
      const nxn = -dz / length;
      const nzn = dx / length;
      const sx = x + nxn * shift * w;
      const sz = z + nzn * shift * w;
      left.push([
        sx + nxn * w * (1 + rng.float(-wobble, wobble)),
        sz + nzn * w * (1 + rng.float(-wobble, wobble)),
      ]);
      right.push([
        sx - nxn * w * (1 + rng.float(-wobble, wobble)),
        sz - nzn * w * (1 + rng.float(-wobble, wobble)),
      ]);
    });
    return rounded(
      [...left, ...right.reverse()].map(([x, z]) => v(x, z)),
      3,
    ).map((p) => [p.x, p.y] as PlanPoint);
  };
  const width = (i: number) => 0.5 + i * 0.09;
  // The banks wander: wide shelves of mud and pebbles in one place, a steep cut in the next.
  b.flap(
    'bankMud',
    ribbon((i) => width(i) + 0.22 + 0.3 * Math.abs(Math.sin(i * 2.3 + 1)), 0.2),
    {
      delay: 0.38,
      line: 2,
      layer: 2,
      duration: 0.45,
      core: 0,
    },
  );
  b.flap(
    'stream',
    ribbon((i) => width(i) * (0.85 + 0.25 * Math.sin(i * 1.7)), 0.16),
    {
      delay: 0.42,
      line: 2,
      layer: 3,
      duration: 0.45,
      face: waterFace('stream'),
      core: 0,
    },
  );
  // The deeper water lies in pools along the bed, not in one channel: a line would read as a road.
  for (let i = 0; i < course.length - 1; i++) {
    const [ax, az] = course[i]!;
    const [bx, bz] = course[i + 1]!;
    const f = rng.float(0.3, 0.7);
    const cx = ax + (bx - ax) * f;
    const cz = az + (bz - az) * f;
    const angle = Math.atan2(bz - az, bx - ax);
    const along = Math.hypot(bx - ax, bz - az) * rng.float(0.25, 0.45);
    const across = width(i) * rng.float(0.35, 0.6);
    const pool = rounded(lumpy(rng, 0, 0, along, across, 9, 0.25)).map((p) => {
      const x = p.x * Math.cos(angle) - p.y * Math.sin(angle);
      const z = p.x * Math.sin(angle) + p.y * Math.cos(angle);
      return [cx + x + rng.float(-0.05, 0.05), cz + z] as PlanPoint;
    });
    b.flap('waterDeep', pool, {
      delay: 0.46 + i * 0.02,
      line: 2,
      layer: 4,
      duration: 0.4,
      core: 0,
    });
  }

  // Grass hanging over the banks, so the water runs in a cut, not along a kerb.
  for (let i = 0; i < 26; i++) {
    const segment = rng.int(0, course.length - 2);
    const [ax, az] = course[segment]!;
    const [bx, bz] = course[segment + 1]!;
    const f = rng.float(0, 1);
    const dx = bx - ax;
    const dz = bz - az;
    const length = Math.hypot(dx, dz);
    const reach = (width(segment) + 0.38) * (rng.chance(0.5) ? 1 : -1) * rng.float(0.95, 1.15);
    b.stand(grassTuft(b, rng.float(0.3, 0.55), rng.float(0.2, 0.36), `bank-tuft-${i}`), {
      at: [ax + dx * f + (-dz / length) * reach, az + dz * f + (dx / length) * reach],
      yaw: rng.float(-0.7, 0.7),
      delay: 0.56 + i * 0.008,
      duration: 0.3,
      line: 2,
    });
  }
  // Stones on the banks and a few in the water.
  for (let i = 0; i < 22; i++) {
    const segment = rng.int(0, course.length - 2);
    const [ax, az] = course[segment]!;
    const [bx, bz] = course[segment + 1]!;
    const f = rng.float(0, 1);
    const dx = bx - ax;
    const dz = bz - az;
    const length = Math.hypot(dx, dz);
    const inWater = i < 6;
    const across = inWater
      ? rng.float(-0.5, 0.5)
      : (rng.chance(0.5) ? 1 : -1) * rng.float(1.0, 1.35);
    const reach = width(segment) * across;
    const at: PlanPoint = [
      ax + dx * f + (-dz / length) * reach,
      az + dz * f + (dx / length) * reach,
    ];
    if (inWater || i % 3 === 0) {
      b.stand(
        rock(
          b,
          'stoneOut',
          'pebble',
          rng.float(0.3, 0.55),
          rng.float(0.16, 0.3),
          `stream-rock-${i}`,
        ),
        {
          at,
          yaw: rng.float(-0.8, 0.8),
          delay: 0.52 + i * 0.012,
          duration: 0.3,
          line: 2,
        },
      );
    } else {
      b.stand(
        pebble(b, rng.float(0.1, 0.2), i % 2 ? 'pebble' : 'stoneOutDeep', `stream-pebble-${i}`),
        {
          at,
          delay: 0.5,
          duration: 0.2,
          line: 2,
          from: -0.01,
          to: 0,
        },
      );
    }
  }

  // Glints: thin lens-shaped slivers of light lying on the water, each its own size and angle.
  const glints: { leaf: Group; phase: number; along: [number, number]; speed: number }[] = [];
  for (let i = 0; i < 22; i++) {
    const segment = rng.int(0, course.length - 2);
    const [ax, az] = course[segment]!;
    const [bx, bz] = course[segment + 1]!;
    const f = rng.float(0, 1);
    const dx = bx - ax;
    const dz = bz - az;
    const length = Math.hypot(dx, dz);
    const along: [number, number] = [dx / length, dz / length];
    const reach = width(segment) * rng.float(-0.7, 0.7);
    const cx = ax + dx * f + -along[1] * reach;
    const cz = az + dz * f + along[0] * reach;
    const size = rng.float(0.12, 0.34);
    // A lens across the flow: long side square to the current, the way light lies on a ripple.
    const ax2 = -along[1] * size;
    const az2 = along[0] * size;
    const bulge = size * rng.float(0.1, 0.22);
    const lens: PlanPoint[] = [
      [cx - ax2, cz - az2],
      [cx + along[0] * bulge, cz + along[1] * bulge],
      [cx + ax2, cz + az2],
      [cx - along[0] * bulge * 0.3, cz - along[1] * bulge * 0.3],
    ];
    const hinge = b.flap('glint', lens, {
      delay: 0.6 + i * 0.01,
      line: 2,
      layer: 5,
      duration: 0.25,
      shadows: false,
      core: 0,
    });
    glints.push({ leaf: hinge.leaf, phase: rng.float(0, 10), along, speed: rng.float(0.15, 0.3) });
  }
  return (now) => {
    for (const glint of glints) {
      // Each glint drifts a short way downstream, shrinks to nothing and starts again.
      const cycle = (now * glint.speed + glint.phase) % 1;
      const drift = cycle * 0.45;
      glint.leaf.position.set(glint.along[0] * drift, 0, glint.along[1] * drift);
      const life = Math.sin(cycle * Math.PI);
      glint.leaf.scale.setScalar(Math.max(0.001, life));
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
    [7.6, 4.2],
    [-5.2, 5.4],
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
