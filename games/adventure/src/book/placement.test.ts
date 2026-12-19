import { describe, expect, it } from 'vitest';
import { Box3, PerspectiveCamera, Vector3, type Object3D } from 'three';
import { createRng } from '@usr-games/kit';
import { Adventure } from '../engine/adventure';
import { CLASSIC } from '../engine/rules';
import { PaperStock } from '../paper/materials';
import { RECIPES } from '../rooms/recipes';
import { sceneFor } from '../rooms/scenes';
import type { RoomScene } from '../scenes/room';
import { defaultPlaces } from './places';
import {
  assignPlaces,
  hasArt,
  isFloorPlace,
  noteMovedFromHome,
  objectText,
  type ThingView,
} from './things';

/**
 * The picture must match the words. For every room and every object the original describes there,
 * the room either draws the object itself or hangs its cutout on a place the reader can see, and a
 * thing the text puts on the ground stands on the floor.
 */

/** Words in an object's description that put it on the ground. */
const ON_THE_GROUND = /on the ground|on the floor|lies nearby|lying (?:on|here)/i;

/** The stage's camera: the same lens, and the shape of the picture beside the words page. */
const camera = new PerspectiveCamera(34, 1.25, 0.1, 260);

/**
 * Rooms and objects whose pictures are drawn in phase B, as `location:object`. The check runs on
 * them too: one that starts to pass must be taken off this list, and the list must be empty when
 * the whole cave is drawn.
 */
const DRAWN_IN_PHASE_B = new Set<string>([]);

interface Placement {
  where: 'scenery' | string;
  /** The point to check is in view: the object's own drawing, or the place its cutout hangs on. */
  anchor: Object3D;
}

function standing(scene: RoomScene): RoomScene {
  scene.popup.rise(Infinity);
  if (!scene.places) scene.places = defaultPlaces(scene);
  scene.group.updateMatrixWorld(true);
  const view = scene.rising ?? scene.framing;
  camera.position.copy(view.eye);
  camera.lookAt(view.look);
  camera.updateMatrixWorld(true);
  return scene;
}

/** A place is in view if its anchor is; a drawn object if the middle of its body is. */
function inView(anchor: Object3D, drawn = false): boolean {
  const middle = drawn
    ? new Box3().setFromObject(anchor).getCenter(new Vector3())
    : anchor.getWorldPosition(new Vector3());
  const point = middle.project(camera);
  return Math.abs(point.x) < 0.97 && Math.abs(point.y) < 0.97 && point.z < 1;
}

/** Where the picture puts each described object, or the reason it cannot. */
function placements(
  scene: RoomScene,
  things: readonly ThingView[],
  moved: ReadonlySet<number> = new Set(),
): Map<number, Placement | string> {
  const assigned = assignPlaces(things, Object.keys(scene.places ?? {}), moved);
  const result = new Map<number, Placement | string>();
  for (const thing of things) {
    const drawn = scene.fixedObjects?.[thing.object];
    if (drawn) {
      result.set(thing.object, { where: 'scenery', anchor: drawn });
      continue;
    }
    if (!hasArt(thing.object)) {
      result.set(thing.object, 'no cutout and not drawn by the room');
      continue;
    }
    const placeName = assigned.get(thing.object);
    if (!placeName) {
      result.set(thing.object, 'no free place for it');
      continue;
    }
    result.set(thing.object, { where: placeName, anchor: scene.places![placeName]! });
  }
  return result;
}

function problemsWith(
  scene: RoomScene,
  things: readonly ThingView[],
  moved?: ReadonlySet<number>,
): Map<number, string> {
  const problems = new Map<number, string>();
  for (const [object, placement] of placements(scene, things, moved)) {
    const text = objectText(object, things.find((t) => t.object === object)!.state);
    if (typeof placement === 'string') problems.set(object, placement);
    else if (!inView(placement.anchor, placement.where === 'scenery'))
      problems.set(object, `out of view at ${placement.where}`);
    else if (
      ON_THE_GROUND.test(text) &&
      placement.where !== 'scenery' &&
      !isFloorPlace(placement.where)
    )
      problems.set(object, `"${text.trim()}" but placed at ${placement.where}`);
  }
  return problems;
}

const described = (things: readonly ThingView[]) =>
  things.filter((thing) => objectText(thing.object, thing.state) !== '');

function freshGame(): Adventure {
  // A quiet cave: the highest roll every time keeps dwarves and the pirate away.
  const game = new Adventure({ rules: CLASSIC, random: { ran: (range) => range - 1 } });
  game.begin();
  return game;
}

describe('every object the text names at the start has a visible place in the picture', () => {
  const game = freshGame();
  const stock = new PaperStock();
  const rooms = [...RECIPES.keys()]
    .sort((a, b) => a - b)
    .filter((location) => described(game.objectsAt(location)).length > 0);

  it.each(rooms)('location %i', (location) => {
    const scene = standing(sceneFor(location, stock, createRng(`placement:${location}`), 1));
    const problems = problemsWith(scene, described(game.objectsAt(location)));
    const unexpected = [...problems].filter(
      ([object]) => !DRAWN_IN_PHASE_B.has(`${location}:${object}`),
    );
    expect(Object.fromEntries(unexpected)).toEqual({});
    for (const pending of DRAWN_IN_PHASE_B) {
      const [where, object] = pending.split(':').map(Number);
      if (where === location)
        expect(problems.has(object!), `${pending} now passes: take it off the list`).toBe(true);
    }
  });
});

describe('the well house keeps step with what has happened in it', () => {
  const stock = new PaperStock();
  const house = () => standing(sceneFor(3, stock, createRng('placement:3'), 1));
  const play = (...lines: string[]) => {
    const game = freshGame();
    const moved = new Set<number>();
    for (const line of lines) {
      game.input(line);
      noteMovedFromHome((where) => game.objectsAt(where), moved);
    }
    return { things: described(game.objectsAt(3)), moved };
  };

  it('starts with the keys on the floor and the lamp, food and bottle on the table', () => {
    const { things, moved } = play('no', 'in');
    const where = placements(house(), things, moved);
    expect((where.get(1) as Placement).where).toBe('floor-keys');
    expect((where.get(2) as Placement).where).toBe('table-lamp');
    expect((where.get(19) as Placement).where).toBe('table-food');
    expect((where.get(20) as Placement).where).toBe('table-bottle');
    expect(problemsWith(house(), things, moved).size).toBe(0);
  });

  it('puts a thing taken and dropped again on the floor, not back on the table', () => {
    const { things, moved } = play('no', 'in', 'take lamp', 'take food', 'drop lamp', 'drop food');
    const where = placements(house(), things, moved);
    expect(isFloorPlace((where.get(2) as Placement).where)).toBe(true);
    expect(isFloorPlace((where.get(19) as Placement).where)).toBe(true);
    expect((where.get(20) as Placement).where).toBe('table-bottle');
    expect(problemsWith(house(), things, moved).size).toBe(0);
  });

  it('shows a lit lamp and an empty bottle as the text describes them', () => {
    const { things } = play(
      'no',
      'in',
      'take lamp',
      'light lamp',
      'drop lamp',
      'take bottle',
      'pour water',
      'drop bottle',
    );
    expect(things.find((t) => t.object === 2)?.state).toBe(1);
    expect(things.find((t) => t.object === 20)?.state).toBe(1);
    expect(objectText(2, 1)).toMatch(/lamp shining/);
    expect(objectText(20, 1)).toMatch(/empty bottle/);
  });
});
