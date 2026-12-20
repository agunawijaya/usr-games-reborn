import { Group, Vector3 } from 'three';
import type { Rng } from '@usr-games/kit';
import { cut, printed, v, FOLIO } from '../paper/cut';
import { cavePageFace, pageStackFace } from '../paper/prints';
import { framing } from '../stage/camera';
import type { PaperStock } from '../paper/materials';
import { place, RoomBuilder, type PlanPoint } from './builder';
import { CHASM_WORDS, DRIPSTONE_WORDS, FLOOR_WORDS, MIST_WORDS, WALL_WORDS } from './click-words';
import { caveArch, stalagmite, hangDripstones } from './props';
import { risingMist } from './terrain';
import { roomSentences } from '../story/text';
import type { PaperColour } from '../paper/palette';
import type { RoomScene } from './room';

/**
 * The east bank of the fissure, location 17. The pop-up book shows the fissure with its own page:
 * the floor of the hall is the page, lifted on a thick stack of leaves, and the fissure is the page
 * torn clean across and its two halves pulled apart. Between the torn edges the stack of leaves
 * falls away into the dark, and mist wells up out of the gap. The eye looks down on it at three
 * quarters from above, so both banks, the torn edges and the depth read at once; the Hall of
 * Mists goes on beyond the far bank in ring after ring of rock fading into haze.
 */

/** The page lies this high on its stack of leaves; the gap goes all the way down. */
const BANK = 7;
/** The torn edges, on the page: the near (east) bank's and the far (west) bank's. */
const NEAR_LIP = 1.6;
const FAR_LIP = -4.6;
/** How far either half reaches, so no edge of the page shows in the picture. */
const REACH = 46;
/** The hall's arches rise from the page, so they stand this much taller than in the Hall of Mists. */
const RAISE = BANK - 2.6;

export interface HallRing {
  z: number;
  colour: PaperColour;
  height: number;
  mouthWidth: number;
  mouthHeight: number;
  offset: number;
  delay: number;
  drips: number;
}

/** The hall beyond the fissure, nested like a tunnel book and growing hazier with distance. */
export const MISTS_RINGS: HallRing[] = [
  {
    z: -34,
    colour: 'archBack',
    height: 30,
    mouthWidth: 9,
    mouthHeight: 8,
    offset: -1.5,
    delay: 0.1,
    drips: 0,
  },
  {
    z: -26,
    colour: 'archFar',
    height: 30,
    mouthWidth: 13,
    mouthHeight: 11.5,
    offset: -0.6,
    delay: 0.14,
    drips: 4,
  },
  {
    z: -19,
    colour: 'archFar',
    height: 30,
    mouthWidth: 16,
    mouthHeight: 13,
    offset: 0.8,
    delay: 0.18,
    drips: 5,
  },
  {
    z: -12,
    colour: 'archMid',
    height: 30,
    mouthWidth: 18.5,
    mouthHeight: 14,
    offset: -0.4,
    delay: 0.22,
    drips: 6,
  },
  {
    z: -6.2,
    colour: 'archNear',
    height: 30,
    mouthWidth: 19.5,
    mouthHeight: 13.8,
    offset: 0.6,
    delay: 0.26,
    drips: 6,
  },
  {
    z: 3.4,
    colour: 'archFrame',
    height: 30,
    mouthWidth: 17,
    mouthHeight: 12.6,
    offset: 0.2,
    delay: 0.32,
    drips: 4,
  },
];

export function buildFissure(stock: PaperStock, rng: Rng): RoomScene {
  const b = new RoomBuilder(stock, rng.split('fissure'));
  const tear = tearLine(b.rng.split('tear'));
  const nearEdge = tear.map(
    ([x, dz]) => [x, NEAR_LIP + dz + b.rng.float(-0.12, 0.12)] as PlanPoint,
  );
  const farEdge = tear.map(([x, dz]) => [x, FAR_LIP + dz + b.rng.float(-0.12, 0.12)] as PlanPoint);

  b.labelAs(CHASM_WORDS);
  // The bottom of the gap: black, below the lamp's reach.
  b.flap(
    'abyss',
    [
      [-REACH, FAR_LIP - 1],
      [REACH, FAR_LIP - 1],
      [REACH, NEAR_LIP + 1],
      [-REACH, NEAR_LIP + 1],
    ],
    {
      delay: 0,
      line: 0,
      core: 0,
    },
  );
  // The two halves of the page, on their stacks of leaves.
  const pageFace = cavePageFace('fissure-page');
  b.labelAs(FLOOR_WORDS);
  b.flap('caveSheet', [...nearEdge, [REACH, 34], [-REACH, 34]], {
    delay: 0.02,
    line: 0,
    lift: BANK,
    face: pageFace,
    faceTile: 26,
    core: 0,
    duration: 0.45,
  });
  b.flap('caveSheet', [[-REACH, -70], [REACH, -70], ...[...farEdge].reverse()], {
    delay: 0.06,
    line: 0,
    lift: BANK,
    face: pageFace,
    faceTile: 26,
    core: 0,
    duration: 0.45,
  });
  // The torn edges: the paper's pale core shows in a ragged band where the fibres pulled apart.
  b.flap('caveCore', tornBand(b, nearEdge, 1), {
    delay: 0.08,
    line: 0,
    lift: BANK,
    layer: 1,
    core: 0,
  });
  b.flap('caveCore', tornBand(b, farEdge, -1), {
    delay: 0.1,
    line: 0,
    lift: BANK,
    layer: 1,
    core: 0,
  });
  // The cliffs of the gap: the stacked leaves of the book, seen edge on, going down into the dark.
  b.labelAs(CHASM_WORDS);
  stackCliff(b, farEdge, 'far-stack');
  stackCliff(b, [...nearEdge].reverse(), 'near-stack');

  b.labelAs(WALL_WORDS);
  // The hall beyond the far bank, raised with the page.
  MISTS_RINGS.slice(0, 4).forEach((ring, i) => {
    const width = ring.mouthWidth + 22;
    const raised = { ...ring, height: ring.height + RAISE, mouthHeight: ring.mouthHeight + RAISE };
    const arch = caveArch(b, ring.colour, { ...raised, width }, `mists-ring-${i}`, {
      board: 0.07,
      fold: 0.22,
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
      hangDripstones(b, arch, ring.drips, `mists-drips-${i}`, { delay: ring.delay + 0.4, line: 0 });
  });
  // Beyond the last ring the hall is lost in mist, not in a black hole.
  const lost = cut(b.stock, 'mist', [v(-16, 0), v(16, 0), v(16, 34), v(-16, 34)], {
    thickness: FOLIO,
    shadows: false,
  });
  lost.position.set(0, 0, (MISTS_RINGS[0]?.z ?? -34) - 4);
  b.group.add(lost);

  b.labelAs(DRIPSTONE_WORDS);
  // Stalagmites on the far half, standing on the page.
  [
    [-6.2, -7.4, 1.8],
    [3.4, -8.6, 2.4],
    [8.2, -6.8, 1.3],
    [-10.4, -9.6, 2.8],
  ].forEach(([x, z, h], i) => {
    const mite = stalagmite(b, 'dripstone', h!, h! * 0.5, `mists-mite-${i}`);
    b.stand(mite, { at: [x!, z!], lift: BANK, delay: 0.45 + i * 0.04, duration: 0.32, line: 0 });
  });

  // Mist welling up out of the gap: columns of tissue rising from the dark past both edges, with
  // clear gaps between them so the depth still shows.
  b.labelAs(MIST_WORDS);
  const welling = risingMist(
    b,
    { x0: -16, x1: 16, z0: FAR_LIP + 1.2, z1: NEAR_LIP - 1.2, base: 0.4 },
    7,
    [BANK * 0.85, BANK + 2.4],
    { delay: 0.5, line: 1 },
    'fissure-mist',
    0.2,
    [2.4, 4.4],
  );
  const drifting = risingMist(
    b,
    { x0: -8, x1: 8, z0: -26, z1: -12, base: BANK - 0.2 },
    3,
    [1.2, 2.2],
    { delay: 0.55, line: 1 },
    'hall-mist',
    0.22,
    [16, 26],
  );

  b.labelAs(null);
  // The crystal bridge: shown only while the engine says it spans the gap (object 12, state 1).
  const bridge = crystalBridge(b, NEAR_LIP + 0.4, FAR_LIP - 0.4);
  bridge.userData.states = [1];

  // Three quarters from above: the eye stands back on the near half, off to the right, looking
  // down across the tear, which runs through the picture on a slant.
  const look = new Vector3(-1.4, BANK - 0.4, FAR_LIP - 0.8);
  const eye = look.clone().add(new Vector3(8.4, 15.6, 19.6));
  return {
    id: 'mists',
    page: 'cave',
    title: 'The Fissure',
    lines: roomSentences(17),
    group: b.group,
    popup: b.popup,
    framing: framing(
      eye.clone().add(new Vector3(0, -2.4, 1)),
      look.clone().add(new Vector3(0, 1.2, 0)),
    ),
    rising: framing(eye, look),
    spots: { 'east-bank': { at: new Vector3(2.4, BANK, NEAR_LIP + 3.2), yaw: 0.2 } },
    haze: { near: 16, far: 80, colour: { light: 0x8e8f98, dark: 0x343346 } },
    // Seen from this high the room is wider than the lamp's pool: a cool fill keeps the far half and
    // the hall in view by night, the mist's own pale light.
    fill: { scale: 3.4, colour: { light: 0xd4d2cc, dark: 0x8d94b8 } },
    fixedObjects: { 12: bridge },
    anchors: b.anchors,
    animate(now, reducedMotion) {
      if (reducedMotion) return;
      welling(now);
      drifting(now);
    },
  };
}

/**
 * The line of the tear across the page, as offsets from a straight cut: a long lazy wander with a
 * ragged, fibrous zigzag on it. Both torn edges follow it, so the halves still look like one page.
 */
function tearLine(rng: Rng): PlanPoint[] {
  const points: PlanPoint[] = [];
  const phase = rng.float(0, 6);
  for (let x = -REACH; x <= REACH + 0.01; x += 0.7) {
    const wander = Math.sin(x / 9 + phase) * 0.9 + Math.sin(x / 3.7 + phase * 2) * 0.35;
    points.push([x, wander + rng.float(-0.28, 0.28)]);
  }
  return points;
}

/**
 * The pale core of the paper along a torn edge: a band from the edge back onto the page, its back
 * edge ragged, as fibres pull out of a real tear. `side` is 1 for the near half (it lies towards
 * +z), -1 for the far half.
 */
function tornBand(b: RoomBuilder, edge: readonly PlanPoint[], side: 1 | -1): PlanPoint[] {
  const rng = b.rng.split(`torn-${side}`);
  const back = edge.map(([x, z]) => [x, z + side * rng.float(0.12, 0.42)] as PlanPoint);
  const front = edge.map(([x, z]) => [x, z - side * 0.02] as PlanPoint);
  return side === 1 ? [...front, ...back.reverse()] : [...back, ...front.reverse()];
}

/**
 * A cliff of the gap: the stack of leaves under one half of the page, from its torn edge down to
 * the bottom, in short panels that follow the edge. Each panel faces to the left of the edge's
 * direction (looking down), so the far edge, run from left to right, faces the reader.
 */
function stackCliff(b: RoomBuilder, edge: readonly PlanPoint[], name: string): void {
  const face = pageStackFace(name);
  const stride = 3;
  for (let i = 0; i + stride < edge.length; i += stride) {
    const [ax, az] = edge[i]!;
    const [cx, cz] = edge[i + stride]!;
    const length = Math.hypot(cx - ax, cz - az);
    const panel = printed(
      b.stock,
      'caveCore',
      [v(-0.03, 0), v(length + 0.03, 0), v(length + 0.03, BANK), v(-0.03, BANK)],
      face,
      {
        thickness: 0.02,
        shadows: false,
        core: 0,
      },
    );
    const holder = new Group();
    holder.add(panel);
    holder.position.set(ax, 0, az);
    holder.rotation.y = -Math.atan2(cz - az, cx - ax);
    b.group.add(holder);
  }
}

/**
 * The crystal bridge the rod calls up: a slender arch of glass from the ledge's tip to the far lip,
 * faceted, glinting, faintly lit from within.
 */
function crystalBridge(b: RoomBuilder, from: number, to: number): Group {
  const span = Math.abs(to - from);
  const bridge = new Group();
  const deck: ReturnType<typeof v>[] = [];
  for (let i = 0; i <= 16; i++) {
    const u = i / 16;
    deck.push(v(u * span, Math.sin(u * Math.PI) * 0.9));
  }
  const underside = deck
    .map((p) => v(p.x, p.y - 0.35 - Math.sin((p.x / span) * Math.PI) * 0.25))
    .reverse();
  const shape = [...deck, ...underside];
  bridge.add(
    cut(b.stock, 'diamond', shape, {
      thickness: 1.6,
      shadows: false,
      glow: { colour: 'diamond', light: 0.35, dark: 0.7 },
    }),
  );
  for (let i = 1; i < 6; i++) {
    const x = (i / 6) * span;
    bridge.add(
      place(
        cut(
          b.stock,
          'glint',
          [v(x - 0.05, 0), v(x + 0.05, 0), v(x + 0.18, 0.7), v(x + 0.08, 0.7)],
          { thickness: FOLIO, shadows: false, glow: { colour: 'glint', light: 0.5, dark: 0.9 } },
        ),
        0,
        Math.sin((x / span) * Math.PI) * 0.9 - 0.45,
        0.82,
      ),
    );
  }
  // Built along x; turned to run from the ledge out across the gap.
  bridge.rotation.y = Math.PI / 2;
  bridge.position.set(0, BANK - 0.2, from);
  bridge.visible = false;
  b.group.add(bridge);
  return bridge;
}
