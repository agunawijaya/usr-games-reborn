import type { Object3D } from 'three';
import { Group, Vector3 } from 'three';
import type { Rng } from '@usr-games/kit';
import { cut, ellipse, handCut, printed, rect, v, FOLIO, type Outline } from '../paper/cut';
import {
  flowstoneFace,
  meadowFace,
  pebbleBedFace,
  flowing,
  repeating,
  rockFace,
  signFace,
  strataFace,
  waterFace,
} from '../paper/prints';
import type { PaperStock } from '../paper/materials';
import type { PaperColour } from '../paper/palette';
import { framing } from '../stage/camera';
import { roomSentences } from '../story/text';
import { lumpy, markWay, place, RoomBuilder, scalloped, type PlanPoint } from '../scenes/builder';
import {
  backdrop,
  caveArch,
  stalagmite,
  grassTuft,
  hangDripstones,
  pebble,
  passageMouth,
  rock,
  tree,
  type ArchSpan,
  type CaveArch,
} from '../scenes/props';
import { patch, risingMist } from '../scenes/terrain';
import {
  DRIPSTONE_WORDS,
  FLOOR_WORDS,
  FLOWSTONE_WORDS,
  GROUND_WORDS,
  STONE_WORDS,
  TREE_WORDS,
  WALL_WORDS,
} from '../scenes/click-words';
import { standFixtures } from './fixtures';
import { DRAWS_ITS_OWN, DRESSINGS } from './dressings';
import type { RoomFill } from '../stage/lighting';
import type { RoomScene } from '../scenes/room';
import type {
  Feature,
  FeatureKind,
  Opening,
  Placement,
  Region,
  RoomRecipe,
  RoomShape,
  RoomSize,
} from './recipe';

/**
 * Builds a room that has no hand-built scene from its recipe and the parts kit. Caves are tunnel
 * books whose rings are sized from the room's shape and size and painted in its region's papers;
 * openings are cut into the rings where the recipe sees them; every feature has its builder.
 * Above ground is a meadow under a folded sky, with trees round it. Rooms the original loops back
 * into are drawn with a seeded variant, so the reader never meets the same page twice running.
 */

/** The dwarf is the unit of size: 2.7 to the tip of his hood. */
const DWARF = 2.7;

/** The papers a region's rock is cut from, nearest ring first. */
const REGION_PAPERS: Partial<Record<Region, readonly PaperColour[]>> = {
  'upper-cave': ['archFrame', 'archNear', 'archMid', 'archFar'],
  mists: ['coolSlateDeep', 'coolSlate', 'archMid', 'archFar'],
  'low-passages': ['clayDeep', 'clay', 'umber', 'archFar'],
  'maze-alike': ['mazeStoneDeep', 'mazeStone', 'mazeStoneDeep', 'mazeStone'],
  'maze-different': ['mazeStoneDeep', 'clay', 'mazeStone', 'archFar'],
};
const DEFAULT_PAPERS: readonly PaperColour[] = ['archFrame', 'archNear', 'archMid', 'archFar'];

/** How tall an opening is, in dwarfs, by the room's size. */
const MOUTH_HEIGHT: Record<RoomSize, number> = {
  cramped: 0.75,
  small: 1.3,
  medium: 2.0,
  large: 3.2,
  giant: 6.0,
};

/** How wide a mouth is for its height, by the shape of the space. */
const MOUTH_WIDTH: Partial<Record<RoomShape, number>> = {
  passage: 1.3,
  crawl: 2.6,
  canyon: 0.55,
  hall: 1.7,
  chamber: 1.6,
  maze: 1.1,
  'dead-end': 1.2,
  pit: 1.5,
  ledge: 1.5,
};

/** Where on the floor plan a placement falls, for a room of the given half-width and depth. */
function onFloor(where: Placement, half: number, depth: number): PlanPoint {
  switch (where) {
    case 'left':
      return [-half * 0.55, -depth * 0.25];
    case 'right':
      return [half * 0.55, -depth * 0.25];
    case 'ahead':
      return [0, -depth * 0.6];
    case 'behind':
      return [0, depth * 0.25];
    default:
      return [0, -depth * 0.1];
  }
}

export function assembleRoom(
  recipe: RoomRecipe,
  stock: PaperStock,
  rng: Rng,
  variant = 0,
): RoomScene {
  return recipe.page === 'surface'
    ? assembleOpenAir(recipe, stock, rng.split(`room-${recipe.location}-${variant}`), variant)
    : assembleCave(recipe, stock, rng.split(`room-${recipe.location}-${variant}`));
}

// --- Caves ---------------------------------------------------------------------------------------

interface Ring extends ArchSpan {
  z: number;
  colour: PaperColour;
}

function caveRings(recipe: RoomRecipe): { rings: Ring[]; depth: number; half: number } {
  const mouthHeight =
    MOUTH_HEIGHT[recipe.size] *
    DWARF *
    (recipe.shape === 'canyon' ? 1.6 : recipe.shape === 'crawl' ? 0.55 : 1);
  const mouthWidth =
    (mouthHeight * (MOUTH_WIDTH[recipe.shape] ?? 1.4) + (recipe.shape === 'crawl' ? 2 : 0)) *
    (recipe.widen ?? 1);
  const depth = Math.max(8, mouthWidth * 1.2);
  // Rooms of orange flowstone take its papers whatever their region.
  const papers = hasFeature(recipe, 'orange-stone')
    ? (['orangeStoneDeep', 'orangeStone', 'orangeStoneDeep', 'orangeStone'] as const)
    : (REGION_PAPERS[recipe.region] ?? DEFAULT_PAPERS);
  const count = recipe.shape === 'hall' || recipe.size === 'giant' ? 5 : 4;
  const rings: Ring[] = [];
  for (let i = 0; i < count; i++) {
    // Nearest first: each ring a little smaller on screen than the one in front (a tunnel book).
    const near = 1 - i / count;
    const z = depth * 0.45 - (i * depth) / (count - 1);
    const shrink = 1 - i * 0.07;
    rings.push({
      z,
      colour: papers[Math.min(i, papers.length - 1)]!,
      width: mouthWidth + 18 + near * 6,
      height: mouthHeight * 2.4 + 6,
      mouthWidth: mouthWidth * (i === 0 ? 1.05 : shrink),
      mouthHeight: mouthHeight * (i === 0 ? 1.02 : shrink),
      offset: (i % 2 ? -1 : 1) * mouthWidth * 0.04 * i,
    });
  }
  return { rings, depth, half: mouthWidth / 2 };
}

function assembleCave(recipe: RoomRecipe, stock: PaperStock, rng: Rng): RoomScene {
  const b = new RoomBuilder(stock, rng);
  const { rings, depth, half } = caveRings(recipe);
  const flowstone = hasFeature(recipe, 'orange-stone');
  const floorColour: PaperColour = recipe.region === 'low-passages' ? 'clayDeep' : 'caveFloor';
  b.labelled(FLOOR_WORDS, () =>
    b.flap(floorColour, patch(lumpy(b.rng, 0, 0, half + 12, depth * 0.9, 14, 0.06)), {
      delay: 0,
      line: 0,
      face: rockFace(`floor-${recipe.location}`, false),
      duration: 0.4,
      core: 0,
    }),
  );
  const ahead = recipe.openings.some((opening) => opening.where === 'ahead');
  const wayAhead = walkable(recipe.openings.filter((opening) => opening.where === 'ahead'));
  const arches: CaveArch[] = [];
  b.labelled(WALL_WORDS, () =>
    rings.forEach((ring, i) => {
      const last = i === rings.length - 1;
      // The last ring is the back wall: its mouth is the way on if one leads ahead, otherwise the
      // wall is whole, so the reader never takes a closed end for a passage.
      const closed = last && !ahead;
      const span = closed ? { ...ring, mouthWidth: 0.02, mouthHeight: 0.02 } : ring;
      const arch = caveArch(b, ring.colour, span, `ring-${recipe.location}-${i}`, {
        board: i === 0 ? 0.09 : 0.06,
        fold: i === 0 ? 0.45 : 0.25,
        teeth: closed ? 0 : recipe.shape === 'crawl' ? 2 : 4,
        ragged: recipe.region === 'maze-alike' ? 0.4 : 0.8,
        lip: closed ? null : undefined,
        print: flowstone ? 'flowstone' : 'strata',
      });
      arches.push(arch);
      b.stand(arch.group, {
        at: [0, ring.z],
        delay: 0.08 + i * 0.05,
        duration: 0.5,
        line: 0,
        crease: ring.width,
      });
      if (!last && hasFeature(recipe, 'dripstone'))
        b.labelled(DRIPSTONE_WORDS, () =>
          hangDripstones(b, arch, 4, `drips-${recipe.location}-${i}`, { delay: 0.4, line: 0 }),
        );
      // Beyond an open back mouth the way goes on: a short passage of darkening rings, never a
      // flat black card.
      if (last && ahead) {
        const way = passageMouth(
          b,
          { width: span.mouthWidth * 1.08, height: span.mouthHeight * 1.06 },
          `way-on-${recipe.location}`,
          { depth: Math.max(2.4, span.mouthWidth * 0.8), wall: ring.colour },
        );
        if (wayAhead) markWay(way, wayAhead.word);
        b.stand(way, {
          at: [span.offset ?? 0, ring.z - 0.12],
          delay: 0.06,
          duration: 0.4,
          line: 0,
        });
      }
    }),
  );
  b.labelled(WALL_WORDS, () => sidePassages(b, recipe, rings, flowstone));
  if (flowstone)
    b.labelled(FLOWSTONE_WORDS, () => draperies(b, recipe, rings, sidesWithPassages(recipe)));
  b.labelled(STONE_WORDS, () => floorDetail(b, recipe, rings, flowstone));
  const fixedObjects: Record<number, Object3D> = {};
  for (const feature of recipe.features) {
    const drawn = b.labelled(featureWords(feature.kind), () =>
      caveFeature(b, recipe, feature, half, depth),
    );
    const object = FEATURE_OBJECTS[feature.kind];
    if (drawn && object !== undefined) fixedObjects[object] = drawn;
  }
  // The original's fixed objects here: the tablet, the door, the vending machine and the rest.
  Object.assign(
    fixedObjects,
    standFixtures(b, recipe.location, {
      backZ: rings[rings.length - 1]!.z,
      middleZ: (rings[1]!.z + rings[Math.min(2, rings.length - 1)]!.z) / 2,
      half,
      mouthHeight: rings[0]!.mouthHeight,
    }),
  );
  // Steps leading down out of the room are the original's steps object, drawn where they go.
  const stairs = recipe.openings.find((opening) => opening.kind === 'stairs');
  if (stairs && fixedObjects[STEPS] === undefined) {
    const [x, z] = onFloor(stairs.where === 'floor' ? 'centre' : stairs.where, half, depth);
    fixedObjects[STEPS] = steps(b, x, z + depth * 0.15, 0.8, 1);
  }
  // A signature room's own pieces, over the assembled shell.
  const dressing = recipe.signature ? DRESSINGS[recipe.signature] : undefined;
  const dressed = dressing?.({
    b,
    recipe,
    rings: rings.map((ring) => ({ ...ring, offset: ring.offset ?? 0 })),
    arches,
    half,
  });
  // The reader stands inside the nearest mouth, eyes below its roof, looking through the rings.
  const front = rings[0]!;
  const eyeHeight = Math.min(front.mouthHeight * 0.62, DWARF * 1.25);
  const back = rings[rings.length - 1]!;
  return roomScene(
    recipe,
    b,
    {
      eye: new Vector3(0, eyeHeight, front.z + Math.max(2.6, front.mouthHeight * 1.3)),
      look: new Vector3(0, eyeHeight * 0.7, back.z),
      // Below about one and a half dwarfs the flame sits right by the rock round the opening.
      lowRoom: front.mouthHeight < DWARF * 1.5,
    },
    fixedObjects,
    { half, depth },
    dressed ?? undefined,
  );
}

// --- What a click on the picture means -----------------------------------------------------------

/** The words a feature answers to when clicked, besides its own kind. */
const FEATURE_WORDS: Partial<Record<FeatureKind, readonly string[]>> = {
  forest: ['forest', 'trees', 'tree'],
  building: ['building', 'house'],
  stream: ['stream', 'water'],
  streambed: ['streambed', 'stream', 'bed'],
  cobbles: ['cobbles', 'stones', 'floor', 'rock'],
  debris: ['debris', 'rubble', 'rock', 'floor'],
  rubble: ['rubble', 'debris', 'rock', 'floor'],
  boulders: ['boulders', 'boulder', 'rock'],
  mud: ['mud', 'floor'],
  sand: ['sand', 'floor'],
  dripstone: DRIPSTONE_WORDS,
  stalagmites: ['stalagmite', 'dripstone', 'rock'],
  'orange-stone': FLOWSTONE_WORDS,
  crystal: ['crystal', 'wall', 'rock'],
  writing: ['writing', 'wall'],
  dome: ['dome', 'ceiling'],
  steps: ['steps', 'stairs'],
  staircase: ['staircase', 'stairs', 'steps'],
  pool: ['pool', 'water'],
  lake: ['lake', 'water'],
  waterfall: ['waterfall', 'water'],
  spring: ['spring', 'water'],
  'vending-machine': ['machine', 'vending'],
};

function featureWords(kind: FeatureKind): readonly string[] {
  return FEATURE_WORDS[kind] ?? [kind];
}

/**
 * The first opening a click may walk through. A gap is drawn as a mouth too, but crossing one is
 * a jump into the dark, so the reader must type that themselves.
 */
function walkable(openings: readonly Opening[]): Opening | undefined {
  return openings.find((opening) => opening.kind !== 'gap');
}

function markWayIfWalkable<T extends Object3D>(mouth: T, opening: Opening): T {
  return walkable([opening]) ? markWay(mouth, opening.word) : mouth;
}

/** The original's objects some features are: the steps object is drawn as steps, the grate as a grate. */
const STEPS = 7;
const FEATURE_OBJECTS: Partial<Record<Feature['kind'], number>> = {
  steps: STEPS,
  staircase: STEPS,
  grate: 3,
};

/** Which sides (-1 left, 1 right) have a passage leading off. */
function sidesWithPassages(recipe: RoomRecipe): Set<number> {
  return new Set(
    recipe.openings
      .filter((o) => o.where === 'left' || o.where === 'right')
      .map((o) => (o.where === 'left' ? -1 : 1)),
  );
}

/**
 * Ways off to the sides: a short stretch of side wall standing between two rings, turned to face
 * into the room, with an arched opening cut up from its foot and the dark of the passage behind.
 * A canyon's opening is tall and narrow, a crawl's low and wide.
 */
function sidePassages(b: RoomBuilder, recipe: RoomRecipe, rings: Ring[], flowstone: boolean): void {
  const sides = recipe.openings.filter((o) => o.where === 'left' || o.where === 'right');
  const used = { left: 0, right: 0 };
  for (const opening of sides) {
    const side = opening.where === 'left' ? -1 : 1;
    const slot = used[opening.where as 'left' | 'right']++;
    const near = rings[Math.min(1 + slot, rings.length - 2)]!;
    const far = rings[Math.min(2 + slot, rings.length - 1)]!;
    const length = Math.abs(near.z - far.z) * 0.95;
    const height = Math.min(near.mouthHeight * 0.78, far.mouthHeight * 0.95);
    const doorHeight =
      opening.kind === 'crawl'
        ? height * 0.32
        : opening.kind === 'canyon'
          ? height * 0.82
          : height * 0.6;
    const doorWidth =
      opening.kind === 'crawl'
        ? length * 0.5
        : opening.kind === 'canyon'
          ? length * 0.22
          : length * 0.34;
    const name = `side-${recipe.location}-${opening.word}`;
    const rng = b.rng.split(name);
    const wall = new Group();
    const door = Array.from({ length: 13 }, (_, i) => {
      const a = Math.PI * (1 - i / 12);
      return v((Math.cos(a) * doorWidth) / 2, Math.sin(a) * doorHeight);
    });
    const outline = [
      v(-length / 2, 0),
      ...door,
      v(length / 2, 0),
      v(length / 2 + rng.float(-0.2, 0.2), height * 0.7),
      v(length * 0.2, height * rng.float(0.92, 1)),
      v(-length * 0.25, height * rng.float(0.95, 1.05)),
      v(-length / 2, height * 0.8),
    ];
    wall.add(
      printed(
        b.stock,
        far.colour,
        handCut(outline, rng, 0.02, 0.25),
        repeating(flowstone ? flowstoneFace(name) : strataFace(name)),
        {
          thickness: 0.06,
          core: 0.2,
          faceTile: 9,
        },
      ),
    );
    // A paler rim round the opening, then the passage itself running back into the rock.
    const rim = [...door.map((p) => v(p.x * 1.12, p.y * 1.08)), ...[...door].reverse()];
    wall.add(place(cut(b.stock, 'umber', rim, { thickness: FOLIO, core: 0 }), 0, 0, 0.04));
    wall.add(
      place(
        markWayIfWalkable(
          passageMouth(b, { width: doorWidth * 1.08, height: doorHeight * 1.06 }, `${name}-way`, {
            depth: Math.max(1.8, doorWidth * 0.9),
            bend: side,
            wall: far.colour,
          }),
          opening,
        ),
        0,
        0,
        -0.06,
      ),
    );
    const x = side * ((near.mouthWidth / 2) * 0.84);
    b.stand(wall, {
      at: [x, (near.z + far.z) / 2],
      yaw: side * -(Math.PI / 2 - 0.75),
      delay: 0.3,
      duration: 0.45,
      line: 0,
      crease: length,
    });
  }
}

/**
 * "Frozen rivers of orange stone": flowstone draperies running down the walls. Each cascade is a
 * tall sheet set just inside a ring's mouth, falling from high on the wall to a lobed, dripping
 * front near the floor, with lighter folds running down it.
 */
function draperies(
  b: RoomBuilder,
  recipe: RoomRecipe,
  rings: Ring[],
  passages: ReadonlySet<number>,
): void {
  rings.slice(1, -1).forEach((ring, i) => {
    for (const side of [-1, 1]) {
      // The ring in front of a side passage keeps that edge clear, so the way off shows.
      if (i === 0 && passages.has(side)) continue;
      const name = `drapery-${recipe.location}-${i}-${side}`;
      const rng = b.rng.split(name);
      const width = ring.mouthWidth * rng.float(0.13, 0.18);
      const top = ring.mouthHeight * rng.float(0.62, 0.78);
      const lobes = rng.int(4, 6);
      const front: ReturnType<typeof v>[] = [];
      for (let k = 0; k <= lobes * 4; k++) {
        const u = k / (lobes * 4);
        const lobe = Math.abs(Math.sin(u * Math.PI * lobes));
        front.push(v(width * (0.5 - u), rng.float(0.05, 0.15) + (1 - lobe) * top * 0.12));
      }
      const outline = [
        ...front.reverse(),
        v(width * 0.5, top * 0.94),
        v(width * 0.2, top),
        v(-width * 0.25, top * 0.97),
        v(-width * 0.5, top * 0.9),
      ];
      const sheet = new Group();
      sheet.add(
        printed(
          b.stock,
          i % 2 ? 'orangeStone' : 'orangeStoneDeep',
          handCut(outline, rng, 0.01, 0.2),
          repeating(flowstoneFace(name)),
          {
            thickness: 0.05,
            core: 0.25,
            faceTile: 6,
          },
        ),
      );
      // Folds: narrow paler tongues down the face, each ending in a drip.
      for (let f = 0; f < 4; f++) {
        const fx = width * (-0.36 + f * 0.24 + rng.float(-0.04, 0.04));
        const fw = width * 0.06;
        const bottom = rng.float(0.1, 0.3) * top;
        sheet.add(
          place(
            cut(
              b.stock,
              'orangeStone',
              [
                v(fx - fw, top * 0.85),
                v(fx + fw, top * 0.85),
                v(fx + fw * 0.6, bottom + 0.1),
                v(fx, bottom),
                v(fx - fw * 0.6, bottom + 0.1),
              ],
              {
                thickness: FOLIO,
                core: 0,
              },
            ),
            0,
            0,
            0.03,
          ),
        );
      }
      const edge = (ring.offset ?? 0) + side * (ring.mouthWidth / 2 - width * 0.35);
      b.stand(sheet, {
        at: [edge, ring.z - 0.25],
        yaw: side * 0.35,
        delay: 0.35 + i * 0.05,
        duration: 0.4,
        line: 1,
        crease: width,
      });
    }
  });
}

/**
 * The floor of a cave is never bare: pebbles and flat stones scattered over it, cracks running
 * across it, and in flowstone rooms little rimstone dams holding shallow pools.
 */
function floorDetail(b: RoomBuilder, recipe: RoomRecipe, rings: Ring[], flowstone: boolean): void {
  const rng = b.rng.split(`floor-detail-${recipe.location}`);
  const front = rings[0]!;
  const back = rings[rings.length - 1]!;
  const reach = (z: number) => {
    const u = (front.z - z) / (front.z - back.z);
    return (front.mouthWidth / 2) * (1 - u * 0.3) * 0.85;
  };
  for (let i = 0; i < 14; i++) {
    const z = rng.float(back.z + 1, front.z + 1.5);
    const x = rng.float(-1, 1) * reach(z);
    const size = rng.float(0.12, 0.45);
    b.flap(
      rng.chance(0.5) ? 'caveRockDeep' : 'dripstone',
      patch(lumpy(rng, x, z, size, size * 0.7, 7, 0.3)),
      {
        delay: 0.25,
        layer: 1,
        line: 0,
        core: 0,
      },
    );
  }
  // Standing stones keep well clear of the reader's eye, inside the front mouth.
  for (let i = 0; i < 6; i++) {
    const z = rng.float(back.z + 1.5, front.z - 2.5);
    b.stand(
      pebble(
        b,
        rng.float(0.14, 0.32),
        rng.chance(0.5) ? 'caveRock' : 'dripstone',
        `floor-stone-${recipe.location}-${i}`,
      ),
      {
        at: [rng.float(-1, 1) * reach(z), z],
        delay: 0.3,
        duration: 0.2,
        line: 0,
        from: -0.01,
        to: 0,
      },
    );
  }
  // Cracks: thin dark wandering strips across the floor.
  for (let i = 0; i < 4; i++) {
    const z0 = rng.float(back.z + 2, front.z);
    let x = rng.float(-0.6, 0.6) * reach(z0);
    let z = z0;
    const left: [number, number][] = [];
    const right: [number, number][] = [];
    for (let k = 0; k < 6; k++) {
      const w = 0.05 * (1 - k / 7);
      left.push([x - w, z]);
      right.push([x + w, z]);
      x += rng.float(-0.7, 0.7);
      z -= rng.float(0.3, 0.8);
    }
    b.flap('abyss', [...left, ...right.reverse()], { delay: 0.2, layer: 1, line: 0, core: 0 });
  }
  if (!flowstone) return;
  // Rimstone: a few crescent dams, each holding a shallow pool on its uphill side.
  for (let i = 0; i < 3; i++) {
    const z = rng.float(back.z + 2, front.z - 1);
    const x = rng.float(-0.7, 0.7) * reach(z);
    const r = rng.float(0.5, 0.9);
    b.flap('stream', patch(lumpy(rng, x, z - r * 0.2, r, r * 0.45, 10, 0.15)), {
      delay: 0.3,
      layer: 2,
      line: 1,
      face: waterFace(`rimstone-pool-${recipe.location}-${i}`),
      core: 0,
    });
    const dam = cut(
      b.stock,
      'orangeStone',
      Array.from({ length: 11 }, (_, k) => {
        const a = Math.PI * (k / 10);
        return v(Math.cos(a) * r, 0.02 + Math.sin(a) * 0.1);
      }).concat([v(-r, 0), v(r, 0)].reverse()),
      { thickness: 0.04 },
    );
    b.stand(dam, { at: [x, z + r * 0.25], delay: 0.32, duration: 0.25, line: 1 });
  }
}

function hasFeature(recipe: RoomRecipe, kind: Feature['kind']): boolean {
  return recipe.features.some((feature) => feature.kind === kind);
}

/** One feature of a cave room, drawn with the parts kit. */
function caveFeature(
  b: RoomBuilder,
  recipe: RoomRecipe,
  feature: Feature,
  half: number,
  depth: number,
): Object3D | void {
  const [x, z] = onFloor(feature.where, half, depth);
  const scale = feature.scale ?? 1;
  const line = feature.line ?? 0;
  const delay = 0.45;
  const name = `${feature.kind}-${recipe.location}-${feature.where}`;
  const rng = b.rng.split(name);
  if (recipe.signature && DRAWS_ITS_OWN[recipe.signature]?.has(feature.kind)) return;
  switch (feature.kind) {
    case 'cobbles':
    case 'rubble':
      for (let i = 0; i < 26; i++) {
        b.stand(
          pebble(b, rng.float(0.12, 0.3) * scale, i % 3 ? 'caveRock' : 'dripstone', `${name}-${i}`),
          {
            at: [rng.float(-half, half), rng.float(-depth * 0.6, depth * 0.35)],
            delay,
            duration: 0.2,
            line,
            from: -0.01,
            to: 0,
          },
        );
      }
      return;
    case 'boulders':
      for (let i = 0; i < 3; i++) {
        b.stand(
          rock(
            b,
            i % 2 ? 'caveRockDeep' : 'caveRock',
            'dripstone',
            rng.float(1.4, 2.6) * scale,
            rng.float(0.8, 1.5) * scale,
            `${name}-${i}`,
          ),
          {
            at: [x + rng.float(-2, 2), z + rng.float(-1.5, 1)],
            yaw: rng.float(-0.5, 0.5),
            delay,
            duration: 0.35,
            line,
          },
        );
      }
      return;
    case 'stalagmites':
    case 'dripstone':
      for (let i = 0; i < 3; i++) {
        const height = rng.float(0.8, 2.2) * scale;
        const mite = stalagmite(b, 'dripstone', height, height * 0.45, `${name}-${i}`);
        b.stand(mite, {
          at: [rng.float(-half, half), rng.float(-depth * 0.6, 0)],
          delay,
          duration: 0.3,
          line,
        });
      }
      return;
    case 'mud':
    case 'debris':
    case 'sand':
      b.flap(
        feature.kind === 'sand' ? 'pebble' : 'umberDeep',
        patch(lumpy(rng, x, z, 3 * scale, 1.6 * scale, 10, 0.3)),
        {
          delay: 0.1,
          layer: 1,
          line,
          face: feature.kind === 'sand' ? pebbleBedFace(name) : rockFace(name, false),
          core: 0,
        },
      );
      if (feature.kind === 'debris') debris(b, x, z, scale, name, line);
      return;
    case 'pit':
    case 'hole':
      pit(b, x, z, (feature.kind === 'pit' ? 1.6 : 0.9) * scale, name, line);
      return;
    case 'mist':
      risingMist(
        b,
        { x0: -half, x1: half, z0: -depth * 0.5, z1: 0, base: 0 },
        3,
        [1.4, 2.4],
        { delay: 0.5, line },
        name,
        0.32,
        [10, 16],
      );
      return;
    case 'pool':
    case 'lake':
    case 'spring':
      b.flap(
        'stream',
        patch(lumpy(rng, x, z, (feature.kind === 'lake' ? 5 : 2) * scale, 1.4 * scale, 12, 0.15)),
        {
          delay: 0.15,
          layer: 1,
          line,
          face: waterFace(name),
          core: 0,
        },
      );
      return;
    case 'writing':
      writing(b, recipe, feature.where === 'right' ? 1 : -1, half, name, line);
      return;
    case 'steps':
    case 'staircase':
      return steps(b, x, z, scale, line);
    case 'grate':
      // Below the grate it is a square of daylight in the roof; in the Repository it lies "at
      // your feet".
      return feature.where === 'floor'
        ? floorGrate(b, [-Math.min(1.6, half * 0.15), depth * 0.45 + 5], line)
        : ceilingGrate(b, recipe, half, depth, line);
    default:
      // Kinds whose builders come with their regions in phase B leave a quiet patch of rock.
      b.flap('caveRockDeep', patch(lumpy(rng, x, z, 1.4 * scale, 0.8 * scale, 9, 0.25)), {
        delay: 0.1,
        layer: 1,
        line,
        core: 0,
      });
  }
}

/** Washed-in debris: sticks, a leaf or two and a tangle of dry grass on the mud. */
function debris(
  b: RoomBuilder,
  x: number,
  z: number,
  scale: number,
  name: string,
  line: number,
): void {
  const rng = b.rng.split(`${name}-sticks`);
  for (let i = 0; i < 8; i++) {
    const length = rng.float(0.6, 1.4) * scale;
    const stick = cut(
      b.stock,
      'trunk',
      [v(0, -0.03), v(length, -0.02), v(length, 0.03), v(0, 0.04)],
      { thickness: 0.04 },
    );
    stick.rotation.x = -Math.PI / 2;
    stick.rotation.z = rng.float(0, Math.PI);
    b.stand(place(new Group().add(stick), 0, 0.03, 0), {
      at: [x + rng.float(-2.4, 2.4), z + rng.float(-1.2, 1.2)],
      delay: 0.5,
      duration: 0.2,
      line,
      from: -0.01,
      to: 0,
    });
  }
  for (let i = 0; i < 5; i++) {
    b.stand(grassTuft(b, rng.float(0.3, 0.6), rng.float(0.2, 0.35), `${name}-grass-${i}`), {
      at: [x + rng.float(-2.4, 2.4), z + rng.float(-1.2, 1.2)],
      yaw: rng.float(-1, 1),
      delay: 0.5,
      duration: 0.25,
      line,
    });
  }
}

/** A pit: a dark hollow in the floor with a lip of lighter stones round it. */
function pit(
  b: RoomBuilder,
  x: number,
  z: number,
  radius: number,
  name: string,
  line: number,
): void {
  b.flap('abyss', patch(lumpy(b.rng.split(name), x, z, radius, radius * 0.6, 12, 0.12)), {
    delay: 0.12,
    layer: 2,
    line,
    core: 0,
  });
  const rng = b.rng.split(`${name}-lip`);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    b.stand(pebble(b, rng.float(0.15, 0.28), 'dripstone', `${name}-lip-${i}`), {
      at: [x + Math.cos(a) * radius * 1.05, z + Math.sin(a) * radius * 0.65],
      delay: 0.3,
      duration: 0.2,
      line,
      from: -0.01,
      to: 0,
    });
  }
}

/** Steps cut in the rock, going down away from the reader. */
function steps(b: RoomBuilder, x: number, z: number, scale: number, line: number): Group {
  const flight = new Group();
  for (let i = 0; i < 6; i++) {
    const tread = cut(
      b.stock,
      i % 2 ? 'caveRock' : 'dripstone',
      rect(-1.4 * scale, 0, 2.8 * scale, 0.35),
      { thickness: 0.05 },
    );
    tread.rotation.x = -Math.PI / 2;
    tread.position.set(0, 1.2 - i * 0.22, -i * 0.38);
    flight.add(tread);
    flight.add(
      place(
        cut(b.stock, 'caveRockDeep', rect(-1.4 * scale, 1.2 - i * 0.22 - 0.22, 2.8 * scale, 0.22), {
          thickness: 0.04,
        }),
        0,
        0,
        -i * 0.38 - 0.35,
      ),
    );
  }
  b.stand(flight, { at: [x, z], delay: 0.4, duration: 0.4, line });
  return flight;
}

/** A steel grate set flush in the floor at the reader's feet, dark below its bars. */
function floorGrate(b: RoomBuilder, at: PlanPoint, line: number): Group {
  const size = 2.4;
  const cells = 5;
  const cell = size / cells;
  const holes: Outline[] = [];
  for (let i = 0; i < cells; i++) {
    for (let j = 0; j < cells; j++) {
      holes.push(
        rect(-size / 2 + i * cell + 0.06, -size / 2 + j * cell + 0.06, cell - 0.12, cell - 0.12),
      );
    }
  }
  const grate = new Group();
  grate.add(
    place(
      cut(b.stock, 'abyss', rect(-size / 2, -size / 2, size, size), {
        thickness: FOLIO,
        shadows: false,
      }),
      0,
      0,
      -0.03,
    ),
  );
  grate.add(
    cut(b.stock, 'steel', rect(-size / 2 - 0.15, -size / 2 - 0.15, size + 0.3, size + 0.3), {
      thickness: 0.05,
      holes,
    }),
  );
  grate.rotation.x = -Math.PI / 2;
  const holder = new Group().add(grate);
  b.stand(holder, { at, lift: 0.03, delay: 0.35, duration: 0.3, line });
  return holder;
}

/**
 * The grate seen from below: a square of steel bars set in the roof just inside the room, daylight
 * showing through it and lying in a pale square on the floor beneath.
 */
function ceilingGrate(
  b: RoomBuilder,
  recipe: RoomRecipe,
  half: number,
  depth: number,
  line: number,
): Group {
  const size = Math.min(2.4, half * 0.7);
  const bars: Outline[] = [];
  const cells = 4;
  const cell = size / cells;
  for (let i = 0; i < cells; i++) {
    for (let j = 0; j < cells; j++) {
      bars.push(
        rect(-size / 2 + i * cell + 0.07, -size / 2 + j * cell + 0.07, cell - 0.14, cell - 0.14),
      );
    }
  }
  const grate = new Group();
  const sky = cut(b.stock, 'sky', rect(-size / 2 - 0.1, -size / 2 - 0.1, size + 0.2, size + 0.2), {
    thickness: FOLIO,
    shadows: false,
    glow: { colour: 'sky', light: 0.9, dark: 0.35 },
  });
  sky.position.z = -0.25;
  grate.add(sky);
  grate.add(
    cut(b.stock, 'steel', rect(-size / 2 - 0.12, -size / 2 - 0.12, size + 0.24, size + 0.24), {
      thickness: 0.08,
      holes: bars,
    }),
  );
  grate.add(
    place(
      cut(b.stock, 'steelLight', rect(-size / 2 - 0.12, size / 2 + 0.02, size + 0.24, 0.06), {
        thickness: FOLIO,
      }),
      0,
      0,
      0.05,
    ),
  );
  const height = MOUTH_HEIGHT[recipe.size] * DWARF * 0.92;
  // Tipped towards the reader from flat, so the bars read from below at an angle.
  const holder = new Group();
  grate.rotation.x = Math.PI / 2 - 0.55;
  grate.position.y = height;
  holder.add(grate);
  b.stand(holder, { at: [0, depth * 0.05], delay: 0.35, duration: 0.4, line });
  b.flap(
    'windowPane',
    patch(lumpy(b.rng.split('grate-light'), 0, depth * 0.05, size * 0.6, size * 0.45, 10, 0.08)),
    {
      delay: 0.3,
      layer: 2,
      line,
      core: 0,
    },
  );
  return holder;
}

/**
 * Writing on a wall: the words the room's own text quotes, painted on a scrap of paper pinned to
 * the rock. The words are the original's, taken from the description, never retyped.
 */
function writing(
  b: RoomBuilder,
  recipe: RoomRecipe,
  side: -1 | 1,
  half: number,
  name: string,
  line: number,
): void {
  const text = roomSentences(recipe.location).join(' ');
  const quoted = /"([^"]+)"/.exec(text)?.[1];
  if (!quoted) return;
  const note = new Group();
  note.add(
    printed(
      b.stock,
      'signBoard',
      handCut(rect(-0.9, 0, 1.8, 1.0), b.rng.split(name), 0.02, 0.15),
      signFace(name, wrapWords(quoted, 16), '"Fraunces Variable", Georgia, serif'),
      { thickness: FOLIO },
    ),
  );
  note.add(
    place(
      cut(b.stock, 'brass', ellipse(0, 0.92, 0.05, 0.05, 10), { thickness: FOLIO, shadows: false }),
      0,
      0,
      0.02,
    ),
  );
  // Pinned to a side wall a little way in, turned to face the reader, at eye height.
  b.stand(note, {
    at: [side * half * 0.78, -1.2],
    lift: 1.6,
    yaw: side * -(Math.PI / 2 - 0.7),
    delay: 0.55,
    duration: 0.35,
    line,
  });
}

function wrapWords(text: string, width: number): string[] {
  const lines: string[] = [];
  let current = '';
  for (const word of text.split(' ')) {
    if (current && (current + ' ' + word).length > width) {
      lines.push(current);
      current = word;
    } else current = current ? `${current} ${word}` : word;
  }
  if (current) lines.push(current);
  return lines;
}

// --- Above ground --------------------------------------------------------------------------------

/**
 * Open air: a meadow under the folded sky with the forest round it. The forest the original
 * loops through is drawn in several seeded variants: the trees stand differently and the light
 * falls at a different hour, so walking in circles still turns new pages.
 */
function assembleOpenAir(
  recipe: RoomRecipe,
  stock: PaperStock,
  rng: Rng,
  variant: number,
): RoomScene {
  const b = new RoomBuilder(stock, rng);
  b.labelled(GROUND_WORDS, () =>
    b.flap(
      'grass',
      [
        [-15, -10],
        [15, -10],
        [15, 9],
        [-15, 9],
      ],
      { delay: 0, line: 0, face: meadowFace(`meadow-${recipe.location}`), duration: 0.45 },
    ),
  );
  const sky = backdrop(b, 15, 10.5, `sky-${recipe.location}-${variant}`, variant % 2 ? -1 : 1);
  b.stand(sky.left, { at: [0, -10], yaw: 0.22, delay: 0.1, duration: 0.55, line: 0 });
  b.stand(sky.right, { at: [0, -10], yaw: -0.22, delay: 0.1, duration: 0.55, line: 0 });
  const forestDensity = hasFeature(recipe, 'forest') ? 16 : 9;
  for (let i = 0; i < forestDensity; i++) {
    const side = i % 2 ? 1 : -1;
    const at: PlanPoint = [
      side * rng.float(3.5, 12),
      rng.float(-9, 5) - (Math.abs(i % 4) === 0 ? 0 : 1.5),
    ];
    if (hasFeature(recipe, 'road') && Math.abs(at[0]) < 3) continue;
    const kind = rng.chance(0.5) ? 'pine' : 'broad';
    const height = rng.float(4.6, 7.4);
    b.labelled(TREE_WORDS, () =>
      b.stand(tree(b, kind, height, `tree-${recipe.location}-${variant}-${i}`), {
        at,
        yaw: rng.float(-0.4, 0.4),
        delay: 0.4 + i * 0.03,
        duration: 0.42,
        line: 0,
        crease: height * 0.25,
      }),
    );
  }
  for (const feature of recipe.features)
    b.labelled(featureWords(feature.kind), () => openAirFeature(b, recipe, feature));
  return {
    ...roomScene(recipe, b, { eye: new Vector3(0.6, 9.4, 17), look: new Vector3(0, 2.2, -2.5) }),
    setAppearance: sky.setAppearance,
    // The hour of a forest variant: the same woods by a lower or higher sun.
    sunTurn: (variant - 1) * 0.5,
  };
}

function openAirFeature(b: RoomBuilder, recipe: RoomRecipe, feature: Feature): void {
  const rng = b.rng.split(`${feature.kind}-${recipe.location}`);
  const line = feature.line ?? 0;
  switch (feature.kind) {
    case 'road':
      b.flap(
        'earth',
        [
          [-1.2, -9],
          [1.2, -9],
          [1.8, 9],
          [-1.8, 9],
        ],
        { delay: 0.12, layer: 1, line, core: 0 },
      );
      return;
    case 'stream':
    case 'valley':
    case 'streambed': {
      const colour: PaperColour = feature.kind === 'streambed' ? 'pebble' : 'stream';
      const course: PlanPoint[] = [];
      for (let i = 0; i <= 8; i++)
        course.push([
          Math.sin(i * 0.8 + rng.float(0, 1)) * 2.4 +
            (feature.where === 'left' ? -4 : feature.where === 'right' ? 4 : 0),
          -9 + i * 2.3,
        ]);
      const banks = course
        .map(([x, z]) => [x - 1.3, z] as PlanPoint)
        .concat(course.map(([x, z]) => [x + 1.3, z] as PlanPoint).reverse());
      const water = course
        .map(([x, z]) => [x - 0.7, z] as PlanPoint)
        .concat(course.map(([x, z]) => [x + 0.7, z] as PlanPoint).reverse());
      b.flap('bankMud', banks, { delay: 0.3, layer: 2, line, core: 0 });
      b.flap(colour, water, {
        delay: 0.34,
        layer: 3,
        line,
        core: 0,
        face:
          feature.kind === 'streambed'
            ? pebbleBedFace(`bed-${recipe.location}`)
            : flowing(repeating(waterFace(`stream-${recipe.location}`)), { v: 0.06 }),
      });
      return;
    }
    case 'hill':
      b.stand(
        cut(
          b.stock,
          'grassDeep',
          handCut(
            scalloped(rng, 0, 0, 9, 2.4, 9, 0.05).map((p) => p.clone().setY(Math.max(0, p.y))),
            rng,
          ),
          { thickness: FOLIO },
        ),
        { at: [0, -7.5], delay: 0.2, duration: 0.5, line },
      );
      return;
    case 'slit': {
      b.flap('stoneOut', patch(lumpy(rng, 0, -1, 3.6, 2.2, 10, 0.1)), {
        delay: 0.2,
        layer: 2,
        line,
        core: 0,
      });
      b.flap(
        'abyss',
        [
          [-1.6, -1.05],
          [1.6, -1.0],
          [1.6, -0.92],
          [-1.6, -0.9],
        ],
        { delay: 0.3, layer: 3, line, core: 0 },
      );
      return;
    }
    default:
      return;
  }
}

// --- Common --------------------------------------------------------------------------------------

/**
 * The room as the book uses it: text from the original, floor places round the recipe's spots
 * (a little fan at each, so several things can lie there), and the objects its scenery draws.
 */
function roomScene(
  recipe: RoomRecipe,
  b: RoomBuilder,
  view: { eye: Vector3; look: Vector3; lowRoom?: boolean },
  fixedObjects: Record<number, Object3D> = {},
  floor: { half: number; depth: number } = { half: 6, depth: 8 },
  dressed?: { fill?: RoomFill; animate?: (now: number, reducedMotion: boolean) => void },
): RoomScene {
  const places: Record<string, Object3D> = {};
  // The fan narrows in a tight room, so nothing is put down inside its walls.
  const spread = Math.min(1.1, floor.half * 0.3);
  const fan: [number, number][] = [
    [0, 0],
    [-spread, 0.4],
    [spread, 0.3],
  ];
  // The middle of the floor first: it is what the reader sees best.
  const spots = (['centre', ...recipe.spots] as const).filter(
    (where, i, all) => all.indexOf(where) === i,
  );
  spots.forEach((where, i) => {
    const [x, z] = onFloor(where, floor.half * 0.8, floor.depth);
    fan.forEach(([dx, dz], k) => {
      const anchor = new Group();
      anchor.name = `floor-${where}-${i}-${k}`;
      anchor.position.set(x + dx, 0.02, z + floor.depth * 0.25 + dz);
      anchor.scale.setScalar(1.45);
      b.group.add(anchor);
      places[anchor.name] = anchor;
    });
  });
  return {
    id: `room-${recipe.location}`,
    page: recipe.page,
    title: recipe.title,
    lines: roomSentences(recipe.location),
    group: b.group,
    popup: b.popup,
    framing: framing(view.eye, view.look),
    lowRoom: view.lowRoom,
    spots: {},
    places,
    anchors: b.anchors,
    fixedObjects,
    fill: dressed?.fill,
    animate: dressed?.animate,
  };
}
