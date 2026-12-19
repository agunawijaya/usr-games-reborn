import { Group, PointLight, type Object3D } from 'three';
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
import {
  brickFace,
  flagstoneFace,
  leafFace,
  plankFace,
  plasterFace,
  slateFace,
  waterFace,
} from '../paper/prints';
import type { PaperStock } from '../paper/materials';
import type { Appearance } from '../paper/palette';
import { place } from './builder';

/**
 * The well house: one model for both its pictures. Seen from the end of the road (location 1) it
 * is a closed brick house whose open door and window show the room inside; inside the building
 * (location 3) the same house is cut away at the front like a doll's house, so the reader looks
 * straight in. Both share every measurement, and the places where things stand are anchors inside
 * the model, so whatever is still in the building shows in the same spot from either side.
 *
 * Built in the house's own frame: x along the front, +z towards the reader with the front wall at
 * z = 0, the back wall at z = -DEPTH, floor at y = 0.
 */

export const HOUSE = {
  width: 5.4,
  wallHeight: 3.2,
  depth: 3.0,
  ridgeRise: 1.6,
  /** Brick outside and plaster inside, this far apart. */
  wall: 0.08,
} as const;

export const DOOR = { x: -1.05, width: 1.7, height: 2.3, arch: 0.4 } as const;
export const WINDOW = { x: 1.25, y: 1.15, width: 1.2, height: 1.15 } as const;
/** The outlet: a stone arch at the foot of the right wall, half way back, where the stream leaves. */
export const OUTLET = { z: -1.45, width: 1.15, height: 0.95 } as const;
/**
 * The spring rises on the right, close to the wall with the outlet and level with it, so the
 * channel that carries it out is short and plain to see. It shows through the front window.
 */
export const SPRING = { x: 1.62, z: OUTLET.z, radius: 0.6 } as const;
/** A plain wooden dining table on the left, in sight through the open door from the path. */
export const TABLE = { x: -1.3, z: -1.78, length: 2.3, depth: 0.86, height: 0.84 } as const;
/** The window in the back wall, looking out on the forest behind the house. */
const BACK_WINDOW = { x: -0.15, y: 1.45, width: 1.3, height: 0.95 } as const;

/** Things are drawn a little larger than life in the house, as a picture book does. */
export const HOUSE_OBJECT_SCALE = 1.45;

export interface WellHouse {
  group: Group;
  /**
   * Where things stand in the building: empty anchors inside the model. The book hangs each
   * object's cutout on one, so it rises and folds with the house.
   */
  places: Record<string, Object3D>;
  /** Day and night for the warm light inside. */
  setAppearance(appearance: Appearance): void;
}

export interface WellHouseOptions {
  /** Inside the building: leave off the front wall and front slope, and show the cut edges. */
  cutaway?: boolean;
}

export function buildWellHouse(
  stock: PaperStock,
  rng: Rng,
  options: WellHouseOptions = {},
): WellHouse {
  const house = new Group();
  const cutaway = options.cutaway ?? false;
  buildFloor(stock, house);
  if (cutaway) buildCutEdges(stock, house);
  else buildFrontWall(stock, rng, house);
  buildSideAndBackWalls(stock, rng, house);
  buildOutlet(stock, rng, house);
  buildRoof(stock, rng, house, cutaway);
  buildRafters(stock, house);
  buildSpring(stock, house);
  buildForestView(stock, rng.split('forest-view'), house);
  const places = { ...buildTable(stock, rng.split('table'), house), ...floorPlaces(house) };

  // Light inside the room: a little daylight by day, a warm glow at night that shows at the door.
  const inside = new PointLight(0xffd7a0, 1, 6.5, 1.4);
  inside.position.set(-0.6, 2.1, -HOUSE.depth * 0.45);
  house.add(inside);
  return {
    group: house,
    places,
    setAppearance(appearance) {
      inside.intensity = (appearance === 'dark' ? 16 : 5) * (cutaway ? 1.6 : 1);
      inside.color.setHex(appearance === 'dark' ? 0xffc47e : 0xfff0d8);
    },
  };
}

/** A sheet cut in the XY plane, turned to lie flat on the floor (its +y becomes -z). */
function lyingFlat<T extends Object3D>(piece: T, y = 0.01): Group {
  const holder = new Group();
  piece.rotation.x = -Math.PI / 2;
  piece.position.y = y;
  holder.add(piece);
  return holder;
}

/**
 * A wall sheet standing across the house's depth at `x`: cut in its own XY plane with x' running
 * back into the house, then turned so x' becomes -z. Its face looks towards +x.
 */
function sideSheet<T extends Object3D>(piece: T, x: number): T {
  piece.rotation.y = Math.PI / 2;
  piece.position.x = x;
  return piece;
}

/** An arched opening cut up from the foot of a sheet: the points from its left foot to its right. */
function archNotch(centre: number, width: number, height: number, rise: number): Outline {
  const half = width / 2;
  return [
    v(centre - half, 0),
    v(centre - half, height),
    ...Array.from({ length: 11 }, (_, i) => {
      const a = Math.PI * (1 - i / 10);
      return v(centre + Math.cos(a) * half, height + Math.sin(a) * rise);
    }),
    v(centre + half, height),
    v(centre + half, 0),
  ];
}

function buildFloor(stock: PaperStock, house: Group): void {
  const { width: W, depth: D } = HOUSE;
  house.add(
    lyingFlat(
      printed(stock, 'flagstone', rect(-W / 2, 0, W, D), flagstoneFace('well-floor'), {
        thickness: FOLIO,
        shadows: false,
      }),
      0.012,
    ),
  );
}

/**
 * The front wall, brick outside and plaster inside. The doorway is cut from the foot of the
 * sheet, so it reaches the ground (a hole would leave courses of brick under it like a window),
 * and a stone threshold runs through the wall's thickness, level with the path.
 */
function buildFrontWall(stock: PaperStock, rng: Rng, house: Group): void {
  const { width: W, wallHeight: H, wall } = HOUSE;
  const doorway = archNotch(DOOR.x, DOOR.width, DOOR.height, DOOR.arch);
  const outline: Outline = [v(-W / 2, 0), ...doorway, v(W / 2, 0), v(W / 2, H), v(-W / 2, H)];
  const window = rect(WINDOW.x - WINDOW.width / 2, WINDOW.y, WINDOW.width, WINDOW.height);
  house.add(
    printed(stock, 'brick', handCut(outline, rng, 0.008), brickFace('facade', 11, 16), {
      holes: [window],
    }),
  );
  house.add(
    place(
      printed(stock, 'plaster', outline, plasterFace('front-inside'), {
        holes: [window],
        thickness: FOLIO,
      }),
      0,
      0,
      -wall,
    ),
  );
  // The door's reveal: plaster jambs through the wall's thickness.
  for (const side of [-1, 1]) {
    const jamb = cut(stock, 'plasterShade', rect(0, 0, wall, DOOR.height), { thickness: FOLIO });
    jamb.rotation.y = Math.PI / 2;
    jamb.position.set(DOOR.x + (side * DOOR.width) / 2, 0, 0);
    house.add(jamb);
  }
  // The threshold: one dressed stone from inside the wall to the doorstep, its top at path level.
  house.add(
    lyingFlat(
      cut(
        stock,
        'stoneOut',
        rect(DOOR.x - DOOR.width / 2 - 0.06, -0.3, DOOR.width + 0.12, 0.3 + wall + 0.12),
        {
          thickness: 0.04,
        },
      ),
      0.02,
    ),
  );
  buildDoorLeaf(stock, rng, house);
  buildWindowFrame(stock, house);
}

/** The door, standing open outwards on its left hinge: planks, two strap hinges, a latch. */
function buildDoorLeaf(stock: PaperStock, rng: Rng, house: Group): void {
  const leaf = new Group();
  const outline: Outline = [
    v(0, 0),
    v(DOOR.width, 0),
    ...Array.from({ length: 11 }, (_, i) => {
      const a = (i / 10) * Math.PI;
      return v(
        DOOR.width / 2 + (Math.cos(a) * DOOR.width) / 2,
        DOOR.height + Math.sin(a) * DOOR.arch,
      );
    }),
  ];
  leaf.add(printed(stock, 'door', handCut(outline, rng, 0.006), plankFace('door', 4)));
  for (const y of [0.45, DOOR.height - 0.35]) {
    leaf.add(
      place(
        cut(stock, 'ink', rect(0, y, DOOR.width * 0.62, 0.09), { thickness: FOLIO }),
        0,
        0,
        0.03,
      ),
    );
  }
  leaf.add(
    place(
      cut(stock, 'brass', ellipse(DOOR.width - 0.2, 1.1, 0.07, 0.07, 12), { thickness: FOLIO }),
      0,
      0,
      0.035,
    ),
  );
  // Swung open towards the reader, past square, so the doorway stands clear.
  leaf.position.set(DOOR.x - DOOR.width / 2, 0, 0.03);
  leaf.rotation.y = -1.85;
  house.add(leaf);
}

/** The window: a painted frame with cross bars, a stone lintel and sill, and the eaves band. */
function buildWindowFrame(stock: PaperStock, house: Group): void {
  const { x, y, width, height } = WINDOW;
  const frame = rect(x - width / 2 - 0.06, y - 0.06, width + 0.12, height + 0.12);
  const panes = [
    rect(x - width / 2 + 0.04, y + 0.04, width / 2 - 0.07, height / 2 - 0.07),
    rect(x + 0.03, y + 0.04, width / 2 - 0.07, height / 2 - 0.07),
    rect(x - width / 2 + 0.04, y + height / 2 + 0.03, width / 2 - 0.07, height / 2 - 0.07),
    rect(x + 0.03, y + height / 2 + 0.03, width / 2 - 0.07, height / 2 - 0.07),
  ];
  house.add(place(cut(stock, 'frame', frame, { holes: panes, thickness: FOLIO }), 0, 0, 0.04));
  house.add(
    place(
      cut(stock, 'stoneOut', rect(x - width / 2 - 0.2, y + height + 0.08, width + 0.4, 0.2), {
        thickness: FOLIO,
      }),
      0,
      0,
      0.05,
    ),
  );
  const sill = cut(stock, 'stoneOut', rect(x - width / 2 - 0.22, 0, width + 0.44, 0.3), {
    thickness: 0.06,
  });
  sill.rotation.x = -Math.PI / 2;
  sill.position.set(0, y - 0.07, 0.24);
  house.add(sill);
  house.add(
    place(
      cut(
        stock,
        'stoneOut',
        rect(-HOUSE.width / 2 - 0.1, HOUSE.wallHeight - 0.42, HOUSE.width + 0.2, 0.22),
        {
          thickness: FOLIO,
        },
      ),
      0,
      0,
      0.05,
    ),
  );
}

/**
 * Inside the building the front is cut away. Pop-up rooms show where: the cut edge of each side
 * wall and of the floor, pale card with brick and plaster either side.
 */
function buildCutEdges(stock: PaperStock, house: Group): void {
  const { width: W, wallHeight: H, wall } = HOUSE;
  for (const side of [-1, 1]) {
    const edge = cut(stock, 'caveCore', rect(-wall, 0, wall + 0.02, H), {
      thickness: 0.02,
      shadows: false,
    });
    edge.position.set(side * (W / 2 - wall / 2), 0, 0.01);
    house.add(edge);
  }
  house.add(
    place(cut(stock, 'caveCore', rect(-W / 2, -0.12, W, 0.14), { thickness: 0.02 }), 0, 0, 0.012),
  );
}

/** The side walls and the back, brick outside and plaster in; the right wall has the outlet. */
function buildSideAndBackWalls(stock: PaperStock, rng: Rng, house: Group): void {
  const { width: W, wallHeight: H, depth: D, ridgeRise: R, wall } = HOUSE;
  const gable: Outline = [v(0, 0), v(D, 0), v(D, H), v(D / 2, H + R - 0.12), v(0, H)];
  // In the side sheet's own frame x' runs back into the house: the outlet is at x' = -OUTLET.z.
  const outlet = archNotch(-OUTLET.z, OUTLET.width, OUTLET.height * 0.55, OUTLET.height * 0.45);
  const rightGable: Outline = [
    v(0, 0),
    ...outlet,
    v(D, 0),
    v(D, H),
    v(D / 2, H + R - 0.12),
    v(0, H),
  ];
  house.add(
    sideSheet(
      printed(stock, 'brickShade', handCut(rightGable, rng, 0.006), brickFace('side', 7, 22)),
      W / 2,
    ),
  );
  house.add(
    sideSheet(
      printed(stock, 'plasterShade', rightGable, plasterFace('right-inside'), { thickness: FOLIO }),
      W / 2 - wall,
    ),
  );
  house.add(sideSheet(printed(stock, 'brickShade', gable, brickFace('left', 7, 22)), -W / 2));
  house.add(
    sideSheet(
      printed(stock, 'plasterShade', gable, plasterFace('left-inside'), { thickness: FOLIO }),
      -W / 2 + wall,
    ),
  );
  // A small high window in the back wall lets daylight fall across the spring.
  const backWindow = [
    rect(
      BACK_WINDOW.x - BACK_WINDOW.width / 2,
      BACK_WINDOW.y,
      BACK_WINDOW.width,
      BACK_WINDOW.height,
    ),
  ];
  house.add(
    place(
      printed(stock, 'brick', rect(-W / 2, 0, W, H), brickFace('back', 11, 16), {
        holes: backWindow,
      }),
      0,
      0,
      -D,
    ),
  );
  house.add(
    place(
      printed(stock, 'plaster', rect(-W / 2, 0, W, H), plasterFace('back-inside'), {
        thickness: FOLIO,
        holes: backWindow,
      }),
      0,
      0,
      -D + wall,
    ),
  );
  // The window's frame: a cross of glazing bars and a sill, painted like the front window's.
  const frame = new Group();
  frame.add(
    cut(stock, 'frame', rect(BACK_WINDOW.x - 0.035, BACK_WINDOW.y, 0.07, BACK_WINDOW.height), {
      thickness: 0.06,
    }),
    cut(
      stock,
      'frame',
      rect(
        BACK_WINDOW.x - BACK_WINDOW.width / 2,
        BACK_WINDOW.y + BACK_WINDOW.height * 0.55 - 0.03,
        BACK_WINDOW.width,
        0.06,
      ),
      { thickness: 0.06 },
    ),
    cut(
      stock,
      'frame',
      rect(
        BACK_WINDOW.x - BACK_WINDOW.width / 2 - 0.08,
        BACK_WINDOW.y - 0.07,
        BACK_WINDOW.width + 0.16,
        0.07,
      ),
      { thickness: 0.14 },
    ),
  );
  frame.position.z = -D + wall / 2;
  house.add(frame);
}

/**
 * What the back window looks out on: a strip of sky, the far side of the meadow and the forest
 * behind the house, cut at their own depths behind the wall so they shift a little as the eye
 * moves. Only the window shows them; the house hides the rest from every side.
 */
function buildForestView(stock: PaperStock, rng: Rng, house: Group): void {
  const { depth: D } = HOUSE;
  const view = new Group();
  const left = BACK_WINDOW.x - BACK_WINDOW.width / 2 - 0.5;
  const span = BACK_WINDOW.width + 1;
  const bottom = BACK_WINDOW.y - 0.4;
  const sky = cut(stock, 'sky', rect(left, bottom, span, BACK_WINDOW.height + 0.9), {
    thickness: FOLIO,
    shadows: false,
  });
  sky.position.z = -D - 0.95;
  view.add(sky);
  const cloud = cut(
    stock,
    'cloud',
    handCut(
      rounded([v(-0.32, 0), v(0.3, 0), v(0.22, 0.1), v(0.05, 0.16), v(-0.18, 0.12)], 3),
      rng,
      0.01,
    ),
    { thickness: FOLIO, shadows: false },
  );
  cloud.position.set(BACK_WINDOW.x + 0.3, BACK_WINDOW.y + BACK_WINDOW.height * 0.72, -D - 0.9);
  view.add(cloud);
  // The far meadow, a low rise of grass across the bottom of the view.
  const meadow: Outline = [
    v(left, bottom),
    v(left + span, bottom),
    v(left + span, bottom + 0.55),
    v(left + span * 0.6, bottom + 0.68),
    v(left + span * 0.25, bottom + 0.6),
    v(left, bottom + 0.66),
  ];
  const field = cut(stock, 'grassDeep', handCut(meadow, rng, 0.01), { thickness: FOLIO });
  field.position.z = -D - 0.7;
  view.add(field);
  // Trees at three depths: a broad one and two firs, nearer ones darker and taller.
  const trees: {
    x: number;
    z: number;
    height: number;
    kind: 'fir' | 'broad';
    leaf: 'leafA' | 'leafB' | 'leafC';
  }[] = [
    { x: BACK_WINDOW.x - 0.5, z: -D - 0.55, height: 1.05, kind: 'fir', leaf: 'leafB' },
    { x: BACK_WINDOW.x + 0.05, z: -D - 0.65, height: 0.8, kind: 'broad', leaf: 'leafC' },
    { x: BACK_WINDOW.x + 0.52, z: -D - 0.45, height: 1.15, kind: 'fir', leaf: 'leafA' },
    { x: BACK_WINDOW.x - 0.15, z: -D - 0.8, height: 0.55, kind: 'fir', leaf: 'leafC' },
  ];
  for (const tree of trees) {
    const base = bottom + 0.5;
    const trunk = cut(stock, 'trunk', rect(tree.x - 0.03, base, 0.06, tree.height * 0.35), {
      thickness: FOLIO,
    });
    trunk.position.z = tree.z - 0.01;
    view.add(trunk);
    const crown: Outline =
      tree.kind === 'fir'
        ? [0, 1, 2]
            .flatMap((tier) => {
              const y0 = base + tree.height * (0.2 + tier * 0.25);
              const w = 0.26 * (1 - tier * 0.25);
              return [v(tree.x - w, y0), v(tree.x - w * 0.35, y0 + tree.height * 0.14)];
            })
            .concat(
              [v(tree.x, base + tree.height)],
              [2, 1, 0].flatMap((tier) => {
                const y0 = base + tree.height * (0.2 + tier * 0.25);
                const w = 0.26 * (1 - tier * 0.25);
                return [v(tree.x + w * 0.35, y0 + tree.height * 0.14), v(tree.x + w, y0)];
              }),
            )
        : rounded(
            [
              v(tree.x - 0.3, base + tree.height * 0.3),
              v(tree.x + 0.3, base + tree.height * 0.3),
              v(tree.x + 0.34, base + tree.height * 0.62),
              v(tree.x + 0.15, base + tree.height * 0.95),
              v(tree.x - 0.12, base + tree.height),
              v(tree.x - 0.33, base + tree.height * 0.7),
            ],
            4,
          );
    const leaves = printed(
      stock,
      tree.leaf,
      handCut(crown, rng, 0.008),
      leafFace(`view-${tree.x.toFixed(2)}`),
      {
        thickness: FOLIO,
      },
    );
    leaves.position.z = tree.z;
    view.add(leaves);
  }
  house.add(view);
}

/**
 * Where the stream leaves the building: a round-headed opening at the foot of the right wall,
 * framed by dressed stones and a keystone, with a stone sill the water spills over. The stream's
 * course outside starts here and runs straight out from the wall before it turns, so it plainly
 * comes out of the house, never from under a corner.
 */
function buildOutlet(stock: PaperStock, rng: Rng, house: Group): void {
  const { width: W } = HOUSE;
  const springLine = OUTLET.height * 0.55;
  const rise = OUTLET.height * 0.45;
  const surround = new Group();
  // Voussoirs: wedge stones fanned round the arch, the keystone a little proud.
  const stones = 7;
  for (let i = 0; i < stones; i++) {
    const a0 = Math.PI * (1 - i / stones);
    const a1 = Math.PI * (1 - (i + 1) / stones);
    const inner = (a: number) =>
      v(Math.cos(a) * (OUTLET.width / 2 + 0.02), springLine + Math.sin(a) * (rise + 0.02));
    const outer = (a: number) =>
      v(Math.cos(a) * (OUTLET.width / 2 + 0.24), springLine + Math.sin(a) * (rise + 0.24));
    const key = i === Math.floor(stones / 2);
    const wedge: Outline = [
      inner(a0),
      outer(a0),
      ...(key ? [v(0, springLine + rise + 0.32)] : []),
      outer(a1),
      inner(a1),
    ];
    surround.add(
      place(
        cut(stock, i % 2 ? 'stoneOut' : 'stoneOutDeep', handCut(wedge, rng, 0.004, 0.05), {
          thickness: 0.07,
        }),
        0,
        0,
        key ? 0.02 : 0,
      ),
    );
  }
  for (const side of [-1, 1]) {
    surround.add(
      cut(
        stock,
        'stoneOutDeep',
        rect(side * (OUTLET.width / 2 + 0.13) - 0.11, 0, 0.22, springLine + 0.02),
        { thickness: 0.07 },
      ),
    );
  }
  // The sill the water slides over, standing a little out from the wall.
  const sill = cut(
    stock,
    'stoneOut',
    rect(-OUTLET.width / 2 - 0.12, 0, OUTLET.width + 0.24, 0.32),
    { thickness: 0.06 },
  );
  // Turned to project outwards (+z here is out of the wall).
  sill.rotation.x = Math.PI / 2;
  sill.position.set(0, 0.05, 0.02);
  surround.add(sill);
  // The water: a tongue sliding out over the sill, and white water where it drops to the gully.
  const tongue = printed(
    stock,
    'stream',
    rect(-OUTLET.width / 2 + 0.06, -0.3, OUTLET.width - 0.12, 0.9),
    waterFace('outlet'),
    {
      thickness: FOLIO,
      shadows: false,
    },
  );
  // Lying outwards and tipped down a little at its outer end, as water slides off a sill.
  tongue.rotation.x = Math.PI / 2 + 0.18;
  tongue.position.set(0, 0.09, 0.05);
  surround.add(tongue);
  for (let i = 0; i < 4; i++) {
    const foam = cut(stock, 'glint', ellipse((i - 1.5) * 0.2, 0, 0.12, 0.04, 10), {
      thickness: FOLIO,
      shadows: false,
    });
    foam.rotation.x = -Math.PI / 2;
    foam.position.set(0, 0.03, 0.75 + (i % 2) * 0.12);
    surround.add(foam);
  }
  // Turn the surround onto the outside of the right wall, centred on the outlet.
  surround.rotation.y = Math.PI / 2;
  surround.position.set(W / 2 + 0.03, 0, OUTLET.z);
  house.add(surround);
}

/** Two slopes of slate meeting at the ridge, and the chimney. Cut away, only the back slope. */
function buildRoof(stock: PaperStock, rng: Rng, house: Group, cutaway: boolean): void {
  const { width: W, wallHeight: H, depth: D, ridgeRise: R } = HOUSE;
  const slope = Math.hypot(D / 2, R) + 0.32;
  const lean = Math.atan2(D / 2, R);
  for (const side of cutaway ? ([-1] as const) : ([1, -1] as const)) {
    const sheet = new Group();
    sheet.add(
      printed(
        stock,
        'roof',
        handCut(rect(-W / 2 - 0.35, 0, W + 0.7, slope), rng, 0.012),
        slateFace(side > 0 ? 'roof-front' : 'roof-back'),
      ),
    );
    // Each slope hangs from the ridge and falls away to its eave.
    sheet.position.set(0, H + R, -D / 2);
    sheet.rotation.order = 'YXZ';
    sheet.rotation.x = side > 0 ? Math.PI - lean : -(Math.PI - lean);
    if (side < 0) sheet.rotation.y = Math.PI;
    house.add(sheet);
  }
  house.add(
    place(
      cut(stock, 'roof', rect(-W / 2 - 0.35, H + R - 0.06, W + 0.7, 0.14), { thickness: 0.12 }),
      0,
      0,
      -D / 2,
    ),
  );
  if (cutaway) return;
  const chimney = new Group();
  chimney.add(
    printed(
      stock,
      'brickShade',
      handCut(rect(-0.38, 0, 0.76, 2.0), rng, 0.01),
      brickFace('chimney', 3, 9),
    ),
  );
  chimney.add(
    place(cut(stock, 'stoneOut', rect(-0.48, 1.92, 0.96, 0.22), { thickness: FOLIO }), 0, 0, 0.03),
  );
  chimney.position.set(1.4, H + 0.25, -D * 0.38);
  house.add(chimney);
}

/** Tie beams across the room under the roof: what the reader sees looking up inside. */
function buildRafters(stock: PaperStock, house: Group): void {
  const { width: W, wallHeight: H, depth: D } = HOUSE;
  for (const z of [-0.7, -D / 2, -D + 0.7]) {
    const beam = cut(stock, 'shelf', rect(-W / 2, H - 0.2, W, 0.2), { thickness: 0.18 });
    beam.position.z = z;
    house.add(beam);
  }
}

/**
 * The spring: a large round pool welling up in a ring of dressed stones, and the stone-lined
 * channel it runs along to the outlet in the right wall.
 */
function buildSpring(stock: PaperStock, house: Group): void {
  const { x, z, radius } = SPRING;
  const pool = printed(stock, 'stream', ellipse(0, 0, radius, radius, 30), waterFace('spring'), {
    thickness: FOLIO,
    shadows: false,
  });
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(x, 0.05, z);
  house.add(pool);
  const deep = cut(stock, 'waterDeep', ellipse(0, 0, radius * 0.45, radius * 0.4, 20), {
    thickness: FOLIO,
    shadows: false,
  });
  deep.rotation.x = -Math.PI / 2;
  deep.position.set(x + 0.08, 0.06, z - 0.05);
  house.add(deep);
  // Rings of water welling up in the middle.
  for (const r of [0.18, 0.32]) {
    const ring = cut(stock, 'glint', ellipse(0, 0, r, r * 0.85, 24), {
      thickness: FOLIO,
      shadows: false,
      holes: [ellipse(0, 0, r - 0.025, r * 0.85 - 0.025, 24)],
    });
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x + 0.08, 0.07, z - 0.05);
    house.add(ring);
  }
  // The curb: low dressed stones standing round the pool, with a gap where the channel leaves.
  const stones = 12;
  for (let i = 0; i < stones; i++) {
    const a = (i / stones) * Math.PI * 2;
    const towardsOutlet = Math.atan2(OUTLET.z - z, HOUSE.width / 2 - x);
    if (Math.abs(Math.atan2(Math.sin(a - towardsOutlet), Math.cos(a - towardsOutlet))) < 0.3)
      continue;
    const stone = cut(stock, i % 2 ? 'stoneOut' : 'stoneOutDeep', rect(-0.2, 0, 0.4, 0.26), {
      thickness: 0.18,
    });
    stone.position.set(x + Math.cos(a) * (radius + 0.08), 0, z + Math.sin(a) * (radius + 0.08));
    stone.rotation.y = Math.PI / 2 - a;
    house.add(stone);
  }
  // The channel: from the pool's edge to the outlet, water between two low stone kerbs.
  const startX = x + radius + 0.05;
  const endX = HOUSE.width / 2 - HOUSE.wall;
  const run = endX - startX;
  const midZ = (z + OUTLET.z) / 2;
  const angle = Math.atan2(OUTLET.z - z, run);
  const length = Math.hypot(run, OUTLET.z - z);
  const channel = new Group();
  const water = printed(
    stock,
    'stream',
    rect(-length / 2, -0.17, length, 0.34),
    waterFace('channel'),
    { thickness: FOLIO, shadows: false },
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.04;
  channel.add(water);
  for (const side of [-1, 1]) {
    const kerb = cut(stock, 'stoneOutDeep', rect(-length / 2, 0, length, 0.1), { thickness: 0.08 });
    kerb.position.z = side * 0.21;
    channel.add(kerb);
  }
  channel.position.set((startX + endX) / 2, 0, midZ);
  channel.rotation.y = -angle;
  house.add(channel);
}

/**
 * The dining table: a plank top with a lighter front edge, an apron under it and four square legs.
 * Its places are where the lamp (at the end), the food and the bottle wait when the game starts.
 */
function buildTable(stock: PaperStock, rng: Rng, house: Group): Record<string, Object3D> {
  const { x, z, length: L, depth: Dp, height: H } = TABLE;
  const table = new Group();
  const top = printed(
    stock,
    'plank',
    rect(-L / 2, -Dp / 2, L, Dp),
    plankFace('table-top', 5, false),
    {
      thickness: 0.07,
    },
  );
  table.add(lyingFlat(top, H));
  table.add(
    place(cut(stock, 'shelf', rect(-L / 2, H - 0.07, L, 0.07), { thickness: FOLIO }), 0, 0, Dp / 2),
  );
  // The apron: a board under the front edge, set back a little.
  table.add(
    place(
      printed(
        stock,
        'plankDark',
        handCut(rect(-L / 2 + 0.1, H - 0.24, L - 0.2, 0.17), rng, 0.002),
        plankFace('table-apron', 2, false),
        {
          thickness: FOLIO,
        },
      ),
      0,
      0,
      Dp / 2 - 0.08,
    ),
  );
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      const leg = cut(stock, end > 0 ? 'plankDark' : 'shelf', rect(-0.055, 0, 0.11, H - 0.07), {
        thickness: 0.1,
      });
      leg.position.set(side * (L / 2 - 0.14), 0, end * (Dp / 2 - 0.12));
      table.add(leg);
    }
  }
  table.position.set(x, 0, z);
  house.add(table);

  const anchor = (name: string, along: number): [string, Object3D] => {
    const spot = new Group();
    spot.name = name;
    spot.position.set(x + along, H + 0.01, z + 0.12);
    spot.scale.setScalar(HOUSE_OBJECT_SCALE);
    house.add(spot);
    return [name, spot];
  };
  return Object.fromEntries([
    anchor('table-lamp', -L / 2 + 0.33),
    anchor('table-food', 0.02),
    anchor('table-bottle', L / 2 - 0.3),
  ]);
}

/**
 * Floor places, clear of the table, the spring and its channel: where the keys lie inside the door
 * when the game starts, and where anything put down in the building lands.
 */
function floorPlaces(house: Group): Record<string, Object3D> {
  const places: Record<string, Object3D> = {};
  const spots: [string, number, number][] = [
    // In the order things are put down: spread across the room, never one behind another.
    ['floor-keys', -0.62, -0.5],
    ['floor-front-middle', 0.55, -0.5],
    ['floor-front-left', -1.95, -0.6],
    ['floor-front-right', 1.5, -0.3],
    ['floor-middle', -0.1, -1.3],
    ['floor-back-middle', 0.35, -2.45],
    ['floor-left', -2.25, -1.1],
  ];
  for (const [name, x, z] of spots) {
    const spot = new Group();
    spot.name = name;
    spot.position.set(x, 0.02, z);
    spot.scale.setScalar(HOUSE_OBJECT_SCALE);
    house.add(spot);
    places[name] = spot;
  }
  return places;
}
