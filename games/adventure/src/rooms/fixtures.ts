import { Box3, Group, Vector3, type Object3D } from 'three';
import type { Rng } from '@usr-games/kit';
import {
  buildPlant,
  buildRustyDoor,
  buildShadowyFigure,
  buildTablet,
  buildVendingMachine,
} from '../actors/curios';
import { buildDragon, buildRug } from '../actors/dragon';
import { stillForever } from '../actors/idle';
import { objectLocations } from '../data/object-locations';
import type { PaperStock } from '../paper/materials';
import type { RoomBuilder } from '../scenes/builder';

/**
 * The original's fixed objects in rooms the assembler builds: the tablet in its wall, the rusty
 * door, the vending machine, the plant in its pit, the shadowy figure beyond the window, the
 * dragon on its rug. Each is mounted where its text puts it and
 * draws itself in the state the engine reports; the book shows it only while it is there.
 */

/** Where in an assembled cave a fixture stands. */
export type Mount = 'back-wall' | 'floor' | 'pit' | 'window';

interface Fixture {
  mount: Mount;
  /** Its size against the room's own: fixtures are drawn at the dwarf's scale. */
  scale: number;
  /** The states it draws differently; any other state keeps the last drawing. */
  build(stock: PaperStock, rng: Rng, state: number): Group;
  /** States in which it is not drawn at all (the original prints nothing for them). */
  hiddenIn?: readonly number[];
  /** Other objects this drawing already shows while it is here (the rug under the dragon). */
  represents?: readonly number[];
  /** Rooms the engine can move it to later, where it must be drawn too (the dragon's body). */
  alsoAt?: readonly number[];
}

const FIXTURES: Readonly<Record<number, Fixture>> = {
  // "The way north is barred by a massive, rusty, iron door." Oiled, it stands open.
  9: {
    mount: 'back-wall',
    scale: 1,
    build: (stock, rng, state) => buildRustyDoor(stock, rng, state === 1),
  },
  13: { mount: 'back-wall', scale: 1, build: (stock, rng) => buildTablet(stock, rng) },
  24: { mount: 'pit', scale: 1, build: (stock, rng, state) => buildPlant(stock, rng, state) },
  // The top of the beanstalk, seen from the other side of the room.
  25: {
    mount: 'pit',
    scale: 1,
    build: (stock, rng, state) => buildPlant(stock, rng, state >= 2 ? 4 : 2),
    hiddenIn: [0],
  },
  27: { mount: 'window', scale: 0.6, build: (stock, rng) => buildShadowyFigure(stock, rng) },
  // "A huge green fierce dragon": drawn half as big again as life-size paper, sprawled across a
  // rug that shows round it, turned a little so the rug's depth reads.
  31: {
    mount: 'floor',
    scale: 1.6,
    build: (stock, rng, state) => {
      const group = new Group();
      group.add(buildRug(stock, rng.split('rug'), 9.6, 6.2));
      const { root: dragon, head, jaw } = buildDragon(stock, rng.split('dragon'));
      // State 2: "The body of a huge green dead dragon is lying off to one side": slumped back
      // onto the rug, its head hanging and its jaw slack.
      if (state === 2) {
        stillForever(dragon);
        dragon.rotation.x = -0.95;
        head.rotation.z = -0.75;
        head.position.y -= 1.2;
        jaw.rotation.z = -0.35;
      }
      group.add(dragon);
      group.rotation.y = 0.22;
      // Its raised head keeps clear of the passage wall on the right.
      group.position.x = -1.6;
      return group;
    },
    represents: [62],
    // Killed, the original moves the body and the rug to the canyon between its two places.
    alsoAt: [120],
  },
  38: { mount: 'back-wall', scale: 1, build: (stock, rng) => buildVendingMachine(stock, rng) },
};

/** The fixed objects that start (or are fixed) at a location and have a drawing here. */
export function fixturesAt(location: number): number[] {
  return Object.entries(objectLocations)
    .filter(
      ([object, place]) =>
        FIXTURES[Number(object)] !== undefined &&
        (place.initialLocation === location ||
          place.fixedLocation === location ||
          FIXTURES[Number(object)]!.alsoAt?.includes(location)),
    )
    .map(([object]) => Number(object));
}

/** Room measurements the mounts are worked out from. */
export interface RoomLayout {
  /** The z of the back wall and of the middle of the floor. */
  backZ: number;
  middleZ: number;
  /** Half the width of the floor in view, and the height of the back mouth. */
  half: number;
  mouthHeight: number;
}

/**
 * Stands every fixture of this location in the room, each in a holder that redraws it for the
 * engine's state (`userData.setState`), and returns them by object number for the scene's
 * `fixedObjects`.
 */
export function standFixtures(
  b: RoomBuilder,
  location: number,
  layout: RoomLayout,
): Record<number, Object3D> {
  const drawn: Record<number, Object3D> = {};
  for (const object of fixturesAt(location)) {
    const fixture = FIXTURES[object]!;
    const holder = new Group();
    holder.name = `fixture-${object}`;
    const rng = b.rng.split(`fixture-${object}`);
    let shown = -1;
    holder.userData.setState = (state: number) => {
      const hidden = fixture.hiddenIn?.includes(state) ?? false;
      holder.userData.hiddenByState = hidden;
      if (hidden || state === shown) return;
      shown = state;
      holder.clear();
      const art = fixture.build(b.stock, rng, state);
      art.scale.setScalar(fitted(art, fixture, layout));
      holder.add(art);
    };
    holder.userData.setState(0);
    holder.userData.represents = fixture.represents ?? [];
    const [x, z, lift] = mountPoint(fixture.mount, layout);
    b.stand(holder, { at: [x, z], lift, delay: 0.5, duration: 0.4, line: 1 });
    drawn[object] = holder;
  }
  return drawn;
}

/**
 * A fixture's scale in this room: its own scale, shrunk if need be so it fits. On a wall it takes
 * at most three quarters of the room's height (a window figure a third); on the floor, most of the
 * floor's width.
 */
function fitted(art: Group, fixture: Fixture, layout: RoomLayout): number {
  const size = new Box3().setFromObject(art).getSize(new Vector3());
  const room =
    fixture.mount === 'floor'
      ? (layout.half * 1.75) / Math.max(size.x, 0.01)
      : (layout.mouthHeight *
          // What grows in a pit may climb well past the mouth, up out of the picture.
          (fixture.mount === 'window' ? 0.33 : fixture.mount === 'pit' ? 2.2 : 0.75)) /
        Math.max(size.y, 0.01);
  return Math.min(fixture.scale, room);
}

function mountPoint(mount: Mount, layout: RoomLayout): [number, number, number] {
  switch (mount) {
    case 'back-wall':
      return [0, layout.backZ + 0.5, 0];
    case 'window':
      return [layout.half * 0.2, layout.backZ - 1.5, layout.mouthHeight * 0.35];
    case 'pit':
      return [-layout.half * 0.2, layout.middleZ, 0];
    default:
      return [layout.half * 0.15, layout.middleZ, 0];
  }
}
