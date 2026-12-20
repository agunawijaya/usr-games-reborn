import { Group, Vector3, type Object3D, type Vector2 } from 'three';
import type { Rng } from '@usr-games/kit';
import { cut, handCut, printed, v, FOLIO } from '../paper/cut';
import { flagstoneFace, repeating, rockFace, strataFace } from '../paper/prints';
import type { PaperStock } from '../paper/materials';
import { framing } from '../stage/camera';
import { roomSentences } from '../story/text';
import { lumpy, markWay, place, RoomBuilder, type PlanPoint } from './builder';
import { FLOOR_WORDS, MIST_WORDS, STONE_WORDS, WALL_WORDS } from './click-words';
import { MISTS_RINGS } from './fissure';
import { caveArch, hangDripstones, passageMouth, rock } from './props';
import { patch, risingMist } from './terrain';
import type { RoomScene } from './room';

/**
 * The Hall of Mists, location 15: the near end of the same vast hall the fissure crosses further
 * west, so its rings are the fissure's own. Openings stand to either side, a wide stone staircase
 * goes down beside the reader into the cold wind, and wisps of white mist sway to and fro across
 * the hall almost as if alive.
 */

/**
 * The hall's floor is a raised sheet, so the staircase can go down through a hole cut in it:
 * a real stairwell, not steps stacked on top of the page.
 */
const FLOOR = 2.4;
/**
 * The stairwell, on the page. The steps go down from its left end to its right, across the
 * reader's view, so its long far wall shows them in profile; the way on is cut in its right end.
 */
const WELL = { x0: -2.8, x1: 5.8, near: 1.6, far: -4.4 } as const;
const STEPS = 9;
/** The landing at the foot of the stairs, before the way on. */
const LANDING = 1.5;
/** The arched way on at the foot of the stairs. */
const WAY = { width: (WELL.near - WELL.far) * 0.5, height: FLOOR * 0.82 } as const;
/** Where the hall's side openings stand, and which way their walls face. */
const SIDE_OPENINGS = [
  // Left goes south, to the low room with the nugget; right joins the stairs north and down.
  { at: [-6.6, -9.5] as const, yaw: 0.75, width: 2.6, height: 4.4, bend: -1, way: 'left' },
  { at: [8.2, -10.6] as const, yaw: -0.8, width: 2.4, height: 4, bend: 1, way: 'north' },
];

export function buildHallOfMists(stock: PaperStock, rng: Rng): RoomScene {
  const b = new RoomBuilder(stock, rng.split('hall-of-mists'));
  const floor = lumpy(b.rng, 0, -12, 22, 28, 18, 0.05);
  const well: PlanPoint[] = [
    [WELL.x0, WELL.near],
    [WELL.x1, WELL.near],
    [WELL.x1, WELL.far],
    [WELL.x0, WELL.far],
  ];
  b.labelAs(FLOOR_WORDS);
  b.flap('caveFloor', patch(floor), {
    delay: 0,
    line: 0,
    lift: FLOOR,
    face: rockFace('mists-hall-floor', false),
    core: 0,
    duration: 0.45,
    planHoles: [windLike(well, patch(floor))],
  });
  b.labelAs(WALL_WORDS);
  MISTS_RINGS.forEach((ring, i) => {
    const width = ring.mouthWidth + 22;
    const nearest = i === MISTS_RINGS.length - 1;
    const raised = { ...ring, height: ring.height + FLOOR, mouthHeight: ring.mouthHeight + FLOOR };
    const arch = caveArch(b, ring.colour, { ...raised, width }, `hall-ring-${i}`, {
      board: nearest ? 0.09 : 0.07,
      fold: nearest ? 0.45 : 0.22,
      teeth: 3 + (i % 3),
      ragged: 0.8,
    });
    b.stand(arch.group, {
      at: [0, ring.z],
      delay: ring.delay,
      duration: 0.6,
      line: 0,
      crease: width,
    });
    if (ring.drips)
      hangDripstones(b, arch, ring.drips, `hall-drips-${i}`, { delay: ring.delay + 0.4, line: 0 });
  });
  // "Stretching forward out of sight to the west": the far mouth is a passage going on, its rings
  // fading into the hall's haze, not a black card.
  const far = MISTS_RINGS[0]!;
  b.stand(
    markWay(
      passageMouth(b, { width: far.mouthWidth + 0.8, height: far.mouthHeight + 0.4 }, 'hall-far', {
        depth: 9,
        bend: 0.4,
        wall: far.colour,
      }),
      'west',
    ),
    { at: [far.offset, far.z - 0.3], lift: FLOOR, delay: 0.12, duration: 0.5, line: 0 },
  );
  // "There are openings to either side."
  SIDE_OPENINGS.forEach((opening, i) => {
    b.stand(sideOpening(b, opening, `hall-side-${i}`), {
      at: [opening.at[0], opening.at[1]],
      lift: FLOOR,
      yaw: opening.yaw,
      delay: 0.3 + i * 0.05,
      duration: 0.5,
      line: 1,
    });
  });
  b.labelAs(['stairs', 'steps', 'staircase', 'stair']);
  const stairs = buildStairwell(b);
  b.stand(stairs, { at: [WELL.x0, WELL.near], delay: 0.38, duration: 0.5, line: 2 });
  b.labelAs(STONE_WORDS);
  [
    { at: [-7.2, -3.2] as const, w: 2.2, h: 1.2, yaw: 0.4 },
    { at: [-3, -9] as const, w: 1.6, h: 0.9, yaw: 0.1 },
  ].forEach(({ at, w, h, yaw }, i) => {
    b.stand(rock(b, i ? 'caveRockDeep' : 'caveRock', 'dripstone', w, h, `hall-boulder-${i}`), {
      at: [at[0], at[1]],
      lift: FLOOR,
      yaw,
      delay: 0.45,
      duration: 0.35,
      line: 0,
    });
  });
  b.labelAs(MIST_WORDS);
  const wisps = risingMist(
    b,
    { x0: -8, x1: 8, z0: -22, z1: -6, base: FLOOR + 0.2 },
    6,
    [1.6, 3.2],
    { delay: 0.55, line: 3 },
    'hall-wisps',
    0.36,
    [12, 20],
  );
  // "A cold wind blows up the staircase": mist breathing up out of the stairwell.
  const updraught = risingMist(
    b,
    {
      x0: WELL.x1 - LANDING,
      x1: WELL.x1 - 0.3,
      z0: WELL.far + 1.2,
      z1: WELL.near - 1.2,
      base: 0.4,
    },
    2,
    [2.6, 3.4],
    { delay: 0.6, line: 4 },
    'stair-draught',
    0.26,
    [2.4, 3.2],
  );
  return {
    id: 'hall-of-mists',
    page: 'cave',
    title: 'Hall of Mists',
    lines: roomSentences(15),
    group: b.group,
    popup: b.popup,
    // The eye starts low and lifts as the hall stands, until it looks down into the stairwell and
    // along the hall to its far mouth at once.
    framing: framing(new Vector3(-0.4, FLOOR + 5, 10.8), new Vector3(1.2, FLOOR + 1, -10)),
    rising: framing(new Vector3(0.2, FLOOR + 7, 13.2), new Vector3(1.8, FLOOR + 0.6, -10)),
    // Clear floor beyond the stairwell, where dropped things and visitors stand.
    spots: { hall: { at: new Vector3(0.4, FLOOR, -7.4), yaw: 0.2 } },
    // "Rough stone steps lead up the dome": the original's steps object; the stairwell stands in.
    fixedObjects: { 7: stairs },
    haze: { near: 10, far: 64, colour: { light: 0x8e8f98, dark: 0x343346 } },
    anchors: b.anchors,
    animate(now, reducedMotion) {
      if (reducedMotion) return;
      wisps(now);
      updraught(now);
    },
  };
}

/** Twice the signed area of a plan outline: its sign is its winding. */
const winding = (points: readonly PlanPoint[]) =>
  points.reduce((sum, [x, z], i) => {
    const [nx, nz] = points[(i + 1) % points.length]!;
    return sum + x * nz - nx * z;
  }, 0);

/** A hole is given in the same winding as the outline it is cut from. */
function windLike(hole: PlanPoint[], outline: readonly PlanPoint[]): PlanPoint[] {
  return Math.sign(winding(hole)) === Math.sign(winding(outline)) ? hole : [...hole].reverse();
}

/**
 * A side opening: a stretch of the hall's wall standing out from the rings, with an arched way cut
 * up from the floor and a passage running back from it.
 */
function sideOpening(b: RoomBuilder, opening: (typeof SIDE_OPENINGS)[number], name: string): Group {
  const rng = b.rng.split(name);
  const half = opening.width / 2;
  const wallWidth = 7.5;
  const outline = [
    v(-wallWidth / 2, 0),
    ...archCurveOf(half, opening.height),
    v(wallWidth / 2, 0),
    v(wallWidth / 2 + rng.float(-0.3, 0.3), 7.5),
    v(wallWidth * 0.2, 10.5),
    v(-wallWidth * 0.3, 10),
    v(-wallWidth / 2 + rng.float(-0.3, 0.3), 6.8),
  ];
  const group = new Group();
  group.add(
    printed(b.stock, 'coolSlate', handCut(outline, rng, 0.03, 0.3), repeating(strataFace(name)), {
      thickness: 0.08,
      core: 0.25,
      faceTile: 7,
    }),
  );
  // The lamp catching the rim of the arch, as it does round the rings' mouths.
  const rim = archCurveOf(half + 0.16, opening.height + 0.14);
  const inner = archCurveOf(half - 0.02, opening.height - 0.03).reverse();
  group.add(
    place(
      cut(b.stock, 'umber', [...rim, ...inner], { thickness: FOLIO, shadows: false }),
      0,
      0,
      0.045,
    ),
  );
  group.add(
    place(
      markWay(
        passageMouth(
          b,
          { width: opening.width + 0.3, height: opening.height + 0.2 },
          `${name}-way`,
          {
            depth: 3.2,
            bend: opening.bend,
            wall: 'coolSlateDeep',
          },
        ),
        opening.way,
      ),
      0,
      0,
      -0.06,
    ),
  );
  return group;
}

/** An arch's curve from its left foot over the crown to its right foot. */
function archCurveOf(half: number, height: number): Vector2[] {
  return Array.from({ length: 15 }, (_, i) => {
    const a = Math.PI * (1 - i / 14);
    return v(Math.cos(a) * half, height * Math.sin(a) ** 0.62);
  });
}

/**
 * The wide stone staircase going down: a stairwell cut through the hall's floor, its walls laid in
 * coursed stone, and broad steps of dressed blocks going down across the reader's view to an
 * arched passage at the foot, where the cold comes from. The far wall carries the steps' profile
 * (a stepped band where each tread meets it), so the flight reads as stairs at a glance. Built in
 * the hall's coordinates relative to the well's near left corner, so it rises as one piece.
 */
function buildStairwell(b: RoomBuilder): Group {
  const rng = b.rng.split('stairwell');
  const well = new Group();
  const across = WELL.near - WELL.far;
  const tread = (WELL.x1 - WELL.x0 - LANDING) / STEPS;
  const rise = FLOOR / (STEPS + 0.6);
  const topOf = (i: number) => FLOOR - rise * (i + 1);
  const at = (x: number, y: number, z: number) => new Vector3(x - WELL.x0, y, z - WELL.near);
  // Each wall runs so that its face, turned by -atan2 as below, looks into the well.
  const walls: { from: [number, number]; to: [number, number]; name: string }[] = [
    { from: [WELL.x1, WELL.far], to: [WELL.x1, WELL.near], name: 'foot' },
    { from: [WELL.x0, WELL.far], to: [WELL.x1, WELL.far], name: 'far' },
    { from: [WELL.x0, WELL.near], to: [WELL.x0, WELL.far], name: 'head' },
  ];
  for (const wall of walls) {
    const length = Math.hypot(wall.to[0] - wall.from[0], wall.to[1] - wall.from[1]);
    const sheet = new Group();
    let outline = [v(0, -0.05), v(length, -0.05), v(length, FLOOR), v(0, FLOOR)];
    if (wall.name === 'foot') {
      // The way on is cut up from the foot of the end wall.
      const mid = length / 2;
      const notch = archCurveOf(WAY.width / 2 + 0.05, WAY.height + 0.05).map((p) =>
        v(p.x + mid, Math.max(p.y, 0)),
      );
      outline = [v(0, -0.05), ...notch, v(length, -0.05), v(length, FLOOR), v(0, FLOOR)];
    }
    sheet.add(
      printed(
        b.stock,
        'caveRockDeep',
        handCut(outline, rng, 0.015, 0.4),
        flagstoneFace(`well-${wall.name}`),
        {
          thickness: 0.04,
          core: 0.3,
          shadows: false,
        },
      ),
    );
    if (wall.name === 'far') sheet.add(place(stairString(b, tread, rise, topOf), 0, 0, 0.03));
    const holder = new Group();
    holder.add(sheet);
    holder.position.copy(at(wall.from[0], 0, wall.from[1]));
    // The sheet's x runs from `from` to `to`; its face (+z) turns to the left of that line.
    holder.rotation.y = -Math.atan2(wall.to[1] - wall.from[1], wall.to[0] - wall.from[0]);
    well.add(holder);
  }
  // The steps: each a slab of two or three dressed blocks laid across the well, its edge chipped
  // and pale where the lamp catches it.
  for (let i = 0; i < STEPS; i++) {
    const x0 = WELL.x0 + tread * i;
    const blocks = 2 + (i % 2);
    for (let k = 0; k < blocks; k++) {
      const z0 = (across * k) / blocks + 0.03;
      const z1 = (across * (k + 1)) / blocks - 0.03;
      const slab = printed(
        b.stock,
        (i + k) % 3 === 0 ? 'dripstone' : 'caveRock',
        handCut([v(0, z0), v(tread + 0.05, z0), v(tread + 0.05, z1), v(0, z1)], rng, 0.02, 0.3),
        rockFace(`stair-${i}-${k}`, false),
        { thickness: rise, core: 0.35 },
      );
      slab.rotation.x = -Math.PI / 2;
      slab.position.copy(at(x0, topOf(i) - rise / 2, WELL.near));
      well.add(slab);
    }
  }
  // The landing at the foot, and the arched way on into the dark.
  const landing = cut(
    b.stock,
    'umberDeep',
    handCut([v(0, 0), v(LANDING, 0), v(LANDING, across), v(0, across)], rng, 0.02, 0.4),
    { thickness: 0.02, shadows: false, core: 0 },
  );
  landing.rotation.x = -Math.PI / 2;
  landing.position.copy(at(WELL.x1 - LANDING, 0.01, WELL.near));
  well.add(landing);
  const way = markWay(
    passageMouth(b, WAY, 'stair-way', { depth: 2.6, bend: -0.5, wall: 'caveRockDeep' }),
    'down',
  );
  way.position.copy(at(WELL.x1 - 0.02, 0, (WELL.near + WELL.far) / 2));
  way.rotation.y = -Math.PI / 2;
  well.add(way);
  // Two squat newel stones at the head of the stairs.
  for (const z of [WELL.near + 0.35, WELL.far - 0.35]) {
    const newel = rock(b, 'caveRock', 'dripstone', 0.8, 0.75, `newel-${z}`);
    newel.position.copy(at(WELL.x0 - 0.35, FLOOR, z));
    well.add(newel);
  }
  return well;
}

/**
 * The steps' profile on the far wall: the shadowed band each tread leaves where it meets the wall,
 * stepping down with the flight. Drawn on the wall's face, in its coordinates (x from the head).
 */
function stairString(
  b: RoomBuilder,
  tread: number,
  rise: number,
  topOf: (i: number) => number,
): Object3D {
  const upper: Vector2[] = [];
  const lower: Vector2[] = [];
  for (let i = 0; i < STEPS; i++) {
    upper.push(v(tread * i, topOf(i) + 0.06), v(tread * (i + 1), topOf(i) + 0.06));
    lower.push(v(tread * i, topOf(i) - rise * 0.9), v(tread * (i + 1), topOf(i) - rise * 0.9));
  }
  return cut(b.stock, 'umberDeep', [...upper, ...lower.reverse()], {
    thickness: FOLIO,
    shadows: false,
    core: 0,
  });
}
