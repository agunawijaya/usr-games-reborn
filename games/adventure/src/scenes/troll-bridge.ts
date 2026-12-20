import { Group, Matrix4, Vector3, type Object3D } from 'three';
import type { Rng } from '@usr-games/kit';
import { cut, handCut, printed, rect, v, FOLIO, type Outline } from '../paper/cut';
import { plankFace, signFace } from '../paper/prints';
import type { PaperStock } from '../paper/materials';
import type { PaperColour } from '../paper/palette';
import { framing } from '../stage/camera';
import { buildTroll } from '../actors/troll';
import { objectLine, quotedIn, roomSentences } from '../story/text';
import { lumpy, place, RoomBuilder, type PlanPoint } from './builder';
import { CHASM_WORDS, FLOOR_WORDS, MIST_WORDS, STONE_WORDS, WALL_WORDS } from './click-words';
import { caveArch, hangDripstones, rock } from './props';
import { patch, raisedFloor, risingMist } from './terrain';
import type { RoomScene } from './room';

/**
 * The south-west side of the chasm, location 117: a ledge above a deep chasm whose far side is
 * lost in the white mist rising from below. A rickety wooden bridge runs out from the ledge and
 * vanishes into that mist; a sign on its post says what it says; and the troll stands by it with
 * his hand out for a treasure.
 */

const LEDGE = 3.0;
const LIP = -1.0;
/** Where the bridge leaves the ledge, and how far it runs before the mist has it. */
const BRIDGE_X = 0.6;
const BRIDGE_LENGTH = 22;
const DECK_WIDTH = 1.7;
const SAG = 1.3;

interface ChasmRing {
  z: number;
  colour: PaperColour;
  mouthWidth: number;
  mouthHeight: number;
  offset: number;
  delay: number;
}

const RINGS: ChasmRing[] = [
  { z: -26, colour: 'archFar', mouthWidth: 18, mouthHeight: 11, offset: 1.5, delay: 0.1 },
  { z: -14, colour: 'archMid', mouthWidth: 21, mouthHeight: 12.5, offset: 0.4, delay: 0.16 },
  { z: -4, colour: 'archNear', mouthWidth: 22, mouthHeight: 12.5, offset: 0.8, delay: 0.22 },
  { z: 6, colour: 'archFrame', mouthWidth: 20, mouthHeight: 11, offset: 0.6, delay: 0.3 },
];

export function buildTrollBridge(stock: PaperStock, rng: Rng): RoomScene {
  const b = new RoomBuilder(stock, rng.split('troll-bridge'));

  b.labelAs(CHASM_WORDS);
  b.flap('abyss', patch(lumpy(b.rng, 0, -12, 20, 14, 12, 0.05)), { delay: 0, line: 0, core: 0 });
  b.labelAs(FLOOR_WORDS);
  raisedFloor(b, {
    outline: ledgeOutline(b),
    height: LEDGE,
    colour: 'caveFloor',
    delay: 0.04,
    line: 0,
    name: 'chasm-ledge',
  });

  b.labelAs(WALL_WORDS);
  RINGS.forEach((ring, i) => {
    const width = ring.mouthWidth + 24;
    const nearest = i === RINGS.length - 1;
    const arch = caveArch(b, ring.colour, { ...ring, width, height: 34 }, `chasm-ring-${i}`, {
      board: nearest ? 0.1 : 0.08,
      fold: nearest ? 0.5 : 0.25,
      teeth: 4,
      ragged: 0.8,
    });
    b.stand(arch.group, {
      at: [0, ring.z],
      delay: ring.delay,
      duration: 0.6,
      line: 0,
      crease: width,
    });
    hangDripstones(b, arch, 5, `chasm-drips-${i}`, { delay: ring.delay + 0.4, line: 0 });
  });

  b.labelAs(STONE_WORDS);
  [
    { at: [-6.2, 2.2] as PlanPoint, w: 2.6, h: 1.5, yaw: 0.5 },
    { at: [6.8, 3.4] as PlanPoint, w: 1.8, h: 1.0, yaw: -0.4 },
    { at: [-3.4, 0.4] as PlanPoint, w: 0.9, h: 0.5, yaw: 0.2 },
  ].forEach(({ at, w, h, yaw }, i) => {
    b.stand(rock(b, i % 2 ? 'caveRockDeep' : 'caveRock', 'dripstone', w, h, `ledge-rock-${i}`), {
      at,
      lift: LEDGE,
      yaw,
      delay: 0.4 + i * 0.04,
      duration: 0.35,
      line: 0,
    });
  });

  b.labelAs(['bridge']);
  // The bridge rises out of the chasm like a drawbridge and lies out across it into the mist.
  const bridge = b.stand(buildBridge(b), {
    at: [BRIDGE_X, LIP + 0.1],
    lift: LEDGE,
    from: -Math.PI,
    to: -Math.PI / 2,
    delay: 0.45,
    duration: 0.8,
    line: 1,
  });
  b.labelAs(['sign']);
  b.stand(buildSign(b), {
    at: [BRIDGE_X - DECK_WIDTH / 2 - 1.5, LIP + 0.9],
    lift: LEDGE,
    yaw: 0.35,
    delay: 0.75,
    duration: 0.4,
    line: 1,
  });

  b.labelAs(MIST_WORDS);
  // Mist rising from below: thin near the ledge, thick enough further out to hide the far side.
  const near = risingMist(
    b,
    { x0: -7, x1: 7, z0: -9, z1: -3, base: 0.8 },
    3,
    [2.6, 3.6],
    { delay: 0.5, line: 0 },
    'chasm-mist-near',
    0.4,
    [18, 26],
  );
  const far = risingMist(
    b,
    { x0: -6, x1: 6, z0: -22, z1: -11, base: LEDGE - 1.2 },
    5,
    [4.5, 7],
    { delay: 0.55, line: 0 },
    'chasm-mist-far',
    0.72,
    [22, 32],
  );

  const troll = buildTroll(b.stock, b.rng.split('troll'));
  b.labelAs(null);
  const trollStand = b.stand(troll.root, {
    at: [3.2, -0.3],
    lift: LEDGE,
    yaw: -0.4,
    delay: 0.95,
    duration: 0.45,
    line: 2,
  });

  return {
    id: 'troll-bridge',
    page: 'cave',
    title: 'The Chasm',
    lines: roomSentences(117),
    extraLines: [
      { text: objectLine(32), at: 0.5 },
      { text: objectLine(33), at: 0.95 },
    ],
    group: b.group,
    popup: b.popup,
    framing: framing(new Vector3(-2.0, LEDGE + 3.4, 11.5), new Vector3(1.6, LEDGE + 0.9, -9)),
    rising: framing(new Vector3(-2.0, LEDGE + 3.2, 11.8), new Vector3(1.6, LEDGE + 1.5, -9)),
    spots: { ledge: { at: new Vector3(-2.2, LEDGE, 2.4), yaw: 0.3 } },
    haze: { near: 10, far: 58, colour: { light: 0x9a9ca4, dark: 0x343448 } },
    // The original's troll (object 33) stands by the bridge only while it waits for its toll.
    // The chasm (object 32) is drawn as its rickety bridge, while the bridge still stands.
    fixedObjects: {
      33: trollStand.base,
      32: Object.assign(bridge.base, { userData: { states: [0] } }),
    },
    anchors: b.anchors,
    animate(now, reducedMotion) {
      if (reducedMotion) return;
      near(now);
      far(now);
      // The troll's hand bobs, impatient for its toll.
      troll.arm.rotation.z = -0.55 + Math.sin(now * 1.6) * 0.05;
      troll.jaw.rotation.x = Math.max(0, Math.sin(now * 0.9)) * 0.08;
    },
  };
}

/** The ledge: from a broken lip over the chasm back past the reader. */
function ledgeOutline(b: RoomBuilder): PlanPoint[] {
  const rng = b.rng.split('ledge');
  const edge: PlanPoint[] = [];
  for (let i = 0; i <= 22; i++) {
    const x = -18 + (36 * i) / 22;
    edge.push([x, LIP + rng.float(0, 0.6) * (i % 4 === 0 ? 1.8 : 1)]);
  }
  return [...edge, [18, 16], [-18, 16]];
}

/**
 * Turns a piece cut in its own XY plane (x along the bridge, y up) into the bridge's frame,
 * where the bridge runs along +y and +z is up.
 */
function alongBridge(object: Object3D): Object3D {
  const basis = new Matrix4().makeBasis(
    new Vector3(0, 1, 0),
    new Vector3(0, 0, 1),
    new Vector3(1, 0, 0),
  );
  object.quaternion.setFromRotationMatrix(basis);
  return object;
}

/** The deck's height (in the bridge's +z) at distance `s` out: a slack rope bridge sags. */
const sagAt = (s: number) => -SAG * Math.sin((Math.PI * s) / (BRIDGE_LENGTH * 1.6));

/**
 * The rope bridge, built along +y with +z up: planks laid across two rope stringers, some
 * askew and a few missing; posts every few paces; hand ropes sagging between them.
 */
function buildBridge(b: RoomBuilder): Group {
  const rng = b.rng.split('bridge');
  const bridge = new Group();
  const face = plankFace('bridge-planks', 1, false);
  for (let s = 0.2; s < BRIDGE_LENGTH; s += 0.42) {
    if (s > 2 && rng.chance(0.08)) continue;
    const length = DECK_WIDTH * rng.float(0.92, 1.05);
    const plank = printed(
      b.stock,
      rng.chance(0.3) ? 'plankDark' : 'plank',
      handCut(rect(-length / 2, -0.16, length, 0.32), rng, 0.008, 0.1),
      face,
      { thickness: 0.05 },
    );
    plank.position.set(rng.float(-0.06, 0.06), s, sagAt(s));
    plank.rotation.z = rng.float(-0.08, 0.08);
    plank.rotation.x = rng.float(-0.05, 0.05);
    bridge.add(plank);
  }
  for (const side of [-1, 1]) {
    // Stringers under the planks and hand ropes above, both sagging with the span.
    for (const [lift, colour] of [
      [-0.06, 'rope'],
      [1.05, 'rope'],
    ] as const) {
      const top: ReturnType<typeof v>[] = [];
      const bottom: ReturnType<typeof v>[] = [];
      for (let s = 0; s <= BRIDGE_LENGTH; s += 0.5) {
        const y = sagAt(s) + lift + (lift > 0 ? -0.25 * Math.sin((Math.PI * (s % 2.8)) / 2.8) : 0);
        top.push(v(s, y + 0.035));
        bottom.push(v(s, y - 0.035));
      }
      const rope = cut(b.stock, colour, [...top, ...bottom.reverse()], {
        thickness: 0.04,
        shadows: false,
      });
      const holder = alongBridge(new Group().add(rope));
      holder.position.x = (side * DECK_WIDTH) / 2;
      bridge.add(holder);
    }
    // Posts: two stout ones at the ledge, then thin ones every few paces.
    for (let s = 0; s < BRIDGE_LENGTH; s += 2.8) {
      const stout = s === 0;
      const height = stout ? 1.6 : 1.15;
      const width = stout ? 0.24 : 0.12;
      const post: Outline = [
        v(-width / 2, -0.3),
        v(width / 2, -0.3),
        v(width / 2, height),
        v(0, height + width * 0.5),
        v(-width / 2, height),
      ];
      const piece = cut(b.stock, 'plankDark', handCut(post, rng, 0.005, 0.1), { thickness: width });
      piece.rotation.x = Math.PI / 2;
      piece.position.set((side * DECK_WIDTH) / 2, s, sagAt(s) - (stout ? 0.4 : 0));
      bridge.add(piece);
    }
  }
  return bridge;
}

/** The sign on its own post at the bridge head: a painted board with the words the text gives. */
function buildSign(b: RoomBuilder): Group {
  const rng = b.rng.split('sign');
  const sign = new Group();
  sign.add(
    cut(b.stock, 'plankDark', handCut(rect(-0.09, 0, 0.18, 2.3), rng, 0.004, 0.1), {
      thickness: 0.14,
    }),
  );
  // "Stop! Pay troll!" set as two lines, split after the first exclamation.
  const words = quotedIn(32);
  const lines = words.split(/(?<=!)\s+/);
  const board = printed(
    b.stock,
    'signBoard',
    handCut(rect(-0.95, 1.25, 1.9, 0.95), rng, 0.01, 0.1),
    signFace('troll-sign', lines, '"Fraunces Variable", Georgia, serif'),
    { thickness: 0.06 },
  );
  board.rotation.z = rng.float(-0.06, 0.04);
  sign.add(place(board, 0, 0, 0.1));
  for (const x of [-0.8, 0.8]) {
    sign.add(
      place(
        cut(b.stock, 'ink', rect(x - 0.03, 2.08, 0.06, 0.06), { thickness: FOLIO, shadows: false }),
        0,
        0,
        0.14,
      ),
    );
  }
  return sign;
}
