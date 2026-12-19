import type { Group } from 'three';
import { type Object3D } from 'three';
import type { Rng } from '@usr-games/kit';
import { buildAxe } from '../actors/axe';
import { buildBear } from '../actors/bear';
import { buildBird } from '../actors/bird';
import { buildBatteries, buildBivalve, buildMagazines, buildPillow } from '../actors/curios';
import {
  buildBottle,
  buildCage,
  buildFood,
  buildKeys,
  buildLamp,
  buildRod,
  type BottleContents,
} from '../actors/objects';
import { TREASURE_BUILDERS, TREASURES, type TreasureNumber } from '../actors/treasures';
import { objects as OBJECT_TEXT } from '../data/objects';
import type { PaperStock } from '../paper/materials';
import type { RoomScene } from '../scenes/room';

/**
 * The things of the cave on the page. The engine says where each object is and what state it is
 * in; this layer hangs each object's paper cutout on a place in the room the reader is looking at,
 * and on the places of any room glimpsed from there (the well house through its door). It never
 * decides where anything is, only where on the picture it stands and how it looks.
 */

/** An object as the engine reports it: its number and its property value (prop[]). */
export interface ThingView {
  readonly object: number;
  readonly state: number;
}

const KEYS = 1;
const LAMP = 2;
const CAGE = 4;
const BIRD = 8;
const FOOD = 19;
const BOTTLE = 20;

type ThingBuilder = (stock: PaperStock, rng: Rng, state: number) => Group;

const isTreasure = (object: number): object is TreasureNumber =>
  (TREASURES as readonly number[]).includes(object);

const BOTTLE_CONTENTS: Record<number, BottleContents> = { 0: 'water', 1: 'empty', 2: 'oil' };

/** Cutouts by the original's object numbers; the state picks the lit lamp or the bottle's contents. */
const BUILDERS: Partial<Record<number, ThingBuilder>> = {
  // "There are some keys on the ground here."
  [KEYS]: (stock, rng) => buildKeys(stock, rng, true),
  [LAMP]: (stock, rng, state) => buildLamp(stock, rng, state === 1),
  [CAGE]: buildCage,
  5: buildRod,
  [BIRD]: (stock, rng) => buildBird(stock, rng).root,
  [FOOD]: buildFood,
  [BOTTLE]: (stock, rng, state) => buildBottle(stock, rng, BOTTLE_CONTENTS[state] ?? 'water'),
  28: buildAxe,
  // "A small velvet pillow lies on the floor."
  10: buildPillow,
  14: (stock, rng) => buildBivalve(stock, rng, 'clam'),
  15: (stock, rng) => buildBivalve(stock, rng, 'oyster'),
  16: buildMagazines,
  // The bear follows the reader about once tamed, so it is a cutout rather than a fixture. It is
  // drawn smaller than life against the places' generous scale, so it fits a room.
  35: (stock, rng) => {
    const bear = buildBear(stock, rng).root;
    bear.scale.setScalar(0.6);
    return bear;
  },
  // Fresh batteries (0) or the worn-out ones left by the machine (1).
  39: (stock, rng, state) => buildBatteries(stock, rng, state === 1),
};

/** States that change how an object looks; any other state change leaves the cutout as it is. */
const LOOKS_BY_STATE = new Set([LAMP, BOTTLE, 39]);

export function thingArt(object: number, state: number, stock: PaperStock, rng: Rng): Group | null {
  const own = rng.split(`thing-${object}`);
  if (isTreasure(object)) return TREASURE_BUILDERS[object](stock, own);
  return BUILDERS[object]?.(stock, own, state) ?? null;
}

/** Whether this object has a cutout of its own (rather than being drawn into a room's scenery). */
export function hasArt(object: number): boolean {
  return isTreasure(object) || BUILDERS[object] !== undefined;
}

/**
 * What the original prints for an object in a state, or '' when it prints nothing (a snake that
 * has gone, a fissure with no bridge). A treasure not yet seen (-1) is described as in state 0.
 */
export function objectText(object: number, state: number): string {
  const states: Readonly<Record<number, string>> = OBJECT_TEXT[object]?.states ?? {};
  return states[Math.max(0, state)] ?? '';
}

/**
 * Where the things that start in the well house were left: the keys on the ground inside the
 * door, the lamp at the end of the table, the food and the bottle on it. An object stands at its
 * home only until it is first moved; dropped again later, it lands on the floor like anything else.
 */
export const HOMES: Readonly<Record<number, { location: number; place: string }>> = {
  [KEYS]: { location: 3, place: 'floor-keys' },
  [LAMP]: { location: 3, place: 'table-lamp' },
  [FOOD]: { location: 3, place: 'table-food' },
  [BOTTLE]: { location: 3, place: 'table-bottle' },
};

/** Adds to `moved` every object with a home that is no longer there; once moved, always moved. */
export function noteMovedFromHome(
  objectsAt: (location: number) => readonly ThingView[],
  moved: Set<number>,
): void {
  for (const [object, home] of Object.entries(HOMES)) {
    if (!objectsAt(home.location).some((thing) => thing.object === Number(object)))
      moved.add(Number(object));
  }
}

/** Places on the ground; every other place is someone's home (a table top, a ledge). */
export const isFloorPlace = (name: string): boolean => name.startsWith('floor');

/** A bird in its cage sits in the cage, not on a place of its own. */
const isCaged = (thing: ThingView, things: readonly ThingView[]): boolean =>
  thing.object === BIRD && thing.state === 1 && things.some((t) => t.object === CAGE);

/**
 * Gives every object a place: its home if it has never been moved and the room has that place,
 * otherwise the next free place on the floor that is nobody's home. Objects left over when the
 * floor is full get none.
 */
export function assignPlaces(
  things: readonly ThingView[],
  placeNames: readonly string[],
  moved: ReadonlySet<number> = new Set(),
): Map<number, string> {
  const free = new Set(placeNames);
  const homes = new Set(Object.values(HOMES).map((home) => home.place));
  const assigned = new Map<number, string>();
  for (const { object } of things) {
    const home = HOMES[object]?.place;
    if (home && !moved.has(object) && free.has(home)) {
      assigned.set(object, home);
      free.delete(home);
    }
  }
  for (const thing of things) {
    if (assigned.has(thing.object) || isCaged(thing, things)) continue;
    const next = [...free].find((name) => isFloorPlace(name) && !homes.has(name));
    if (next === undefined) break;
    assigned.set(thing.object, next);
    free.delete(next);
  }
  return assigned;
}

/** Seconds a cutout takes to fold flat (taken) or stand up (dropped). */
const FOLD = 0.32;

/** A caught bird on its perch is drawn this much smaller, to fit the cage. */
const PERCHED = 0.75;

interface Folding {
  cutout: Group;
  start: number;
  /** Folding away to nothing, or standing up from flat. */
  away: boolean;
}

/** Hangs cutouts on a room's places. One cutout per object (and look) per room, kept between visits. */
export class ThingsLayer {
  private readonly cutouts = new Map<string, Group>();
  private readonly folding: Folding[] = [];

  constructor(
    private readonly stock: PaperStock,
    private readonly rng: Rng,
  ) {}

  /**
   * Shows exactly `things` on `places`, taking down whatever else this room was showing. Called
   * for the room itself and for each location glimpsed from it.
   */
  show(
    key: string,
    places: Record<string, Object3D>,
    things: readonly ThingView[],
    moved: ReadonlySet<number> = new Set(),
    now = 0,
  ): void {
    const assigned = assignPlaces(things, Object.keys(places), moved);
    const wanted = new Map<string, { thing: ThingView; place: Object3D }>();
    for (const thing of things) {
      const placeName = assigned.get(thing.object);
      if (placeName) wanted.set(this.id(key, thing), { thing, place: places[placeName]! });
    }
    // A bird in its cage sits on the cage's perch.
    const bird = things.find((thing) => isCaged(thing, things));
    const cage = things.find((thing) => thing.object === CAGE);
    const perch =
      cage && assigned.has(CAGE) ? this.cutout(key, cage)?.getObjectByName('perch') : null;
    if (bird && perch) wanted.set(this.id(key, bird), { thing: bird, place: perch });

    for (const [id, cutout] of this.cutouts) {
      if (!id.startsWith(`${key}:`) || wanted.has(id) || !cutout.parent) continue;
      if (this.folding.some((fold) => fold.cutout === cutout && fold.away)) continue;
      // A thing taken folds flat towards its place, then leaves the page.
      this.stopFolding(cutout);
      this.folding.push({ cutout, start: now, away: true });
    }
    for (const { thing, place } of wanted.values()) {
      const cutout = this.cutout(key, thing);
      if (!cutout) continue;
      const leaving = this.folding.some((fold) => fold.cutout === cutout && fold.away);
      if (cutout.parent === place && !leaving) continue;
      // Put down again before it finished folding away: it must not be taken off its new place.
      this.stopFolding(cutout);
      const arriving = (cutout.parent === null || leaving) && now > 0;
      place.add(cutout);
      cutout.scale.setScalar(place.name === 'perch' ? PERCHED : 1);
      if (arriving) this.folding.push({ cutout, start: now, away: false });
    }
  }

  /** Folds and unfolds in progress; reduced motion skips straight to the end. */
  update(now: number, reducedMotion: boolean): void {
    for (let i = this.folding.length - 1; i >= 0; i--) {
      const fold = this.folding[i]!;
      const u = reducedMotion ? 1 : Math.min(1, Math.max(0, (now - fold.start) / FOLD));
      const standing = fold.away ? 1 - u * u : 1 - (1 - u) ** 3;
      const full = fold.cutout.parent?.name === 'perch' ? PERCHED : 1;
      fold.cutout.rotation.x = (1 - standing) * -Math.PI * 0.5;
      fold.cutout.scale.setScalar(full * (0.4 + 0.6 * standing));
      if (u >= 1) {
        if (fold.away) fold.cutout.removeFromParent();
        fold.cutout.rotation.x = 0;
        fold.cutout.scale.setScalar(full);
        this.folding.splice(i, 1);
      }
    }
  }

  /**
   * Takes a cutout out of the layer's care while an act moves it by hand: it stops folding, and
   * stands as it was. The act puts it back (or takes it off the page) when it is done.
   */
  claim(cutout: Group): void {
    this.stopFolding(cutout);
    cutout.rotation.x = 0;
    cutout.scale.setScalar(cutout.parent?.name === 'perch' ? PERCHED : 1);
  }

  private stopFolding(cutout: Group): void {
    for (let i = this.folding.length - 1; i >= 0; i--) {
      if (this.folding[i]!.cutout === cutout) this.folding.splice(i, 1);
    }
  }

  /** Shows a room's own things and the things of every room glimpsed from it. */
  stockRoom(
    scene: RoomScene,
    objectsAt: (location: number) => readonly ThingView[],
    location: number,
    moved: ReadonlySet<number> = new Set(),
    now = 0,
  ): void {
    if (scene.places) this.show(`${scene.id}`, scene.places, objectsAt(location), moved, now);
    for (const glimpse of scene.glimpses ?? []) {
      this.show(
        `${scene.id}>${glimpse.location}`,
        glimpse.places,
        objectsAt(glimpse.location),
        moved,
        now,
      );
    }
  }

  private id(key: string, thing: ThingView): string {
    const look = LOOKS_BY_STATE.has(thing.object) ? thing.state : 0;
    return `${key}:${thing.object}:${look}`;
  }

  private cutout(key: string, thing: ThingView): Group | null {
    const id = this.id(key, thing);
    const existing = this.cutouts.get(id);
    if (existing) return existing;
    const art = thingArt(thing.object, thing.state, this.stock, this.rng);
    if (!art) return null;
    art.name = `thing-${thing.object}`;
    this.cutouts.set(id, art);
    return art;
  }
}
