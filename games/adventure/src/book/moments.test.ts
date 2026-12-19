import type { Group } from 'three';
import { PerspectiveCamera, Quaternion, Scene, Vector3, type Object3D } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { createRng } from '@usr-games/kit';
import type { CueName } from '../audio/cues';
import type { GameEvent } from '../engine/events';
import { FLAT_BACK } from '../paper/hinge';
import { PaperStock } from '../paper/materials';
import { fixturesAt } from '../rooms/fixtures';
import { sceneFor } from '../rooms/scenes';
import type { RoomScene } from '../scenes/room';
import { CameraRig } from '../stage/camera';
import { Pages } from '../stage/pages';
import type { TextPage } from '../ui/page';
import type { Act } from './act';
import {
  axeAct,
  beanstalkAct,
  bridgeCollapseAct,
  closingAct,
  CLOSING_DIM,
  dragonDiesAct,
  firstLightAct,
  floorTreasures,
  momentsFor,
  pirateAct,
  riffleMove,
  rustleAct,
  travelStyle,
  trollAct,
  type FixtureLook,
  type MomentStage,
  type Observed,
  type TurnFacts,
} from './moments';
import { defaultPlaces } from './places';
import { thingArt } from './things';
import type { PlacedRoom } from './travel';

/**
 * Which moment a turn selects, and that each act leaves the scene exactly as the engine has it
 * (so skipping one is harmless), with nothing flying under reduced motion.
 */

// --- Choosing --------------------------------------------------------------------------------

const shown = (state: number): FixtureLook => ({ shown: true, state });
const gone: FixtureLook = { shown: false, state: null };

function observed(
  fixtures: Record<number, FixtureLook> = {},
  axe: Partial<Pick<Observed, 'axeHere' | 'axeCarried'>> = {},
): Observed {
  return {
    fixtures: new Map(Object.entries(fixtures).map(([object, look]) => [Number(object), look])),
    axeHere: axe.axeHere ?? false,
    axeCarried: axe.axeCarried ?? false,
  };
}

function facts(over: Partial<TurnFacts> = {}): TurnFacts {
  return {
    events: [],
    text: '',
    before: observed(),
    after: observed(),
    sameRoom: true,
    inCave: true,
    firstLightSeen: false,
    ...over,
  };
}

const kinds = (turn: TurnFacts) => momentsFor(turn).map((moment) => moment.kind);

describe('how the book travels', () => {
  it('riffles for a magic word and for the closing, turns a page otherwise', () => {
    expect(travelStyle({ to: 11, word: 'xyzzy' }, false)).toBe('riffle');
    expect(travelStyle({ to: 33, word: 'plugh' }, false)).toBe('riffle');
    expect(travelStyle({ to: 100, word: 'plove' }, false)).toBe('riffle');
    expect(travelStyle({ to: 4, word: 'north' }, false)).toBe('page-turn');
    expect(travelStyle({ to: 115, word: '' }, true)).toBe('long-riffle');
    expect(travelStyle({ to: 115, word: '' }, false)).toBe('page-turn');
  });
});

describe('which moments a turn selects', () => {
  it('picks the pirate by whether he stole, and the closing by its own event', () => {
    const stole: GameEvent = { type: 'pirate', stole: true };
    const miss: GameEvent = { type: 'pirate', stole: false };
    expect(momentsFor(facts({ events: [stole] }))).toEqual([{ kind: 'pirate', stole: true }]);
    expect(momentsFor(facts({ events: [miss] }))).toEqual([{ kind: 'pirate', stole: false }]);
    expect(kinds(facts({ events: [{ type: 'closing' }] }))).toEqual(['closing']);
  });

  it('picks the troll, bridge, dragon and plant from what the picture shows changing', () => {
    expect(
      kinds(facts({ before: observed({ 33: shown(0) }), after: observed({ 33: gone }) })),
    ).toEqual(['troll-leaves']);
    expect(
      kinds(facts({ before: observed({ 33: gone }), after: observed({ 33: shown(1) }) })),
    ).toEqual(['troll-returns']);
    expect(
      kinds(facts({ before: observed({ 32: shown(0) }), after: observed({ 32: gone }) })),
    ).toEqual(['bridge-collapse']);
    expect(
      kinds(facts({ before: observed({ 31: shown(0) }), after: observed({ 31: gone }) })),
    ).toEqual(['dragon-dies']);
    expect(
      kinds(facts({ before: observed({ 24: shown(0) }), after: observed({ 24: shown(2) }) })),
    ).toEqual(['beanstalk-grows']);
    expect(
      kinds(facts({ before: observed({ 24: shown(2) }), after: observed({ 24: shown(2) }) })),
    ).toEqual([]);
  });

  it('leaves the room alone when the reader has moved on', () => {
    const change = { before: observed({ 33: shown(0) }), after: observed({ 33: gone }) };
    expect(kinds(facts({ ...change, sameRoom: false }))).toEqual([]);
  });

  it('shows the first dwarf throwing his axe once, by the original words', () => {
    const text = 'A little dwarf just walked around a corner, saw you, threw a little\naxe at you.';
    const thrown = facts({ text, after: observed({}, { axeHere: true }) });
    expect(kinds(thrown)).toEqual(['axe']);
    expect(kinds({ ...thrown, text: 'There is a little axe here.' })).toEqual([]);
    expect(kinds({ ...thrown, before: observed({}, { axeCarried: true }) })).toEqual([]);
  });

  it('shows the lamp growing only the first time it is lit in the cave', () => {
    const lit: GameEvent = { type: 'lamp', state: 'on' };
    expect(kinds(facts({ events: [lit] }))).toEqual(['first-light']);
    expect(kinds(facts({ events: [lit], firstLightSeen: true }))).toEqual([]);
    expect(kinds(facts({ events: [lit], inCave: false }))).toEqual([]);
  });
});

// --- Playing ---------------------------------------------------------------------------------

/** A stage with nothing on it but recorders, so acts can be run and their effects counted. */
function stage() {
  const stock = new PaperStock();
  const camera = new PerspectiveCamera();
  const pages = new Pages(stock);
  const log = {
    cues: [] as CueName[],
    shakes: [] as number[],
    lights: [] as (number | null)[],
    dims: [] as number[],
    shown: [] as string[],
  };
  const riffle = vi.spyOn(pages, 'riffle');
  const ctx: MomentStage = {
    rig: new CameraRig(camera),
    pages,
    text: { openRoom() {}, reveal() {}, revealAll() {}, setClosing() {} } as unknown as TextPage,
    showPage: (page) => log.shown.push(page),
    blendAir() {},
    roomRising() {},
    extraLines: () => [],
    stock,
    stage: { scene: new Scene(), camera },
    lighting: {
      setFirstLight: (grown) => log.lights.push(grown),
      setDim: (level) => log.dims.push(level),
      dim: 1,
    },
    fade() {},
    cue: (name) => log.cues.push(name),
    shake: (strength) => log.shakes.push(strength),
    claim() {},
  };
  return { ctx, stock, log, riffle };
}

function room(stock: PaperStock, location: number, origin = new Vector3()): PlacedRoom {
  const scene = sceneFor(location, stock, createRng(`moments:${location}`));
  if (!scene.places) scene.places = defaultPlaces(scene);
  scene.group.position.copy(origin);
  return { scene, origin };
}

function floorPlacesOf(scene: RoomScene): Object3D[] {
  return Object.entries(scene.places!)
    .filter(([name]) => name.startsWith('floor'))
    .map(([, place]) => place);
}

/** Runs an act the way the Director does: a few frames, then its end. */
function play(act: Act, frames = 6): void {
  for (let i = 0; i < frames; i++) act.update((act.length * i) / frames);
  act.update(act.length);
  act.finish?.();
}

function drawnAt(stock: PaperStock, object: number): { scene: RoomScene; drawn: Object3D } {
  // The troll and the bridge are drawn by their own room; the rest are fixtures of assembled rooms.
  const location =
    object === 32 || object === 33
      ? 117
      : Array.from({ length: 160 }, (_, i) => i + 1).find((l) => fixturesAt(l).includes(object))!;
  const scene = room(stock, location).scene;
  return { scene, drawn: scene.fixedObjects![object]! };
}

describe('the acts end as the engine has the scene', () => {
  it('riffles six leaves, and twelve for the closing, then shows the new page', () => {
    for (const [style, leaves] of [
      ['riffle', 6],
      ['long-riffle', 12],
    ] as const) {
      const { ctx, stock, log, riffle } = stage();
      const from = room(stock, 3);
      const to = room(stock, 11, new Vector3(64, 0, 0));
      const act = riffleMove(ctx, from, to, 'down', style, false);
      expect(Number.isFinite(act.length)).toBe(true);
      play(act);
      expect(riffle.mock.calls[0]![1]).toHaveLength(leaves);
      expect(log.shown.at(-1)).toBe(to.scene.page);
      expect(log.cues).toContain('magic-riffle');
      expect(log.cues.includes('treasure-glint')).toBe(style === 'long-riffle');
      expect(from.scene.group.visible).toBe(false);
    }
  });

  it('crossfades with no leaves under reduced motion', () => {
    const { ctx, stock, riffle } = stage();
    const act = riffleMove(ctx, room(stock, 3), room(stock, 11), 'down', 'riffle', true);
    play(act);
    expect(riffle).not.toHaveBeenCalled();
    expect(act.length).toBeLessThanOrEqual(0.2);
  });

  it('rumbles and shakes for the closing; reduced motion only rumbles', () => {
    const calm = stage();
    play(closingAct(calm.ctx, true));
    expect(calm.log.cues).toEqual(['rumble']);
    expect(calm.log.shakes).toEqual([]);
    expect(closingAct(calm.ctx, true).length).toBe(0);
    const loud = stage();
    play(closingAct(loud.ctx, false));
    expect(loud.log.cues).toEqual(['rumble']);
    expect(loud.log.shakes).toHaveLength(1);
  });

  it('leaves the book visibly dimmer while the cave is closing, motion or not', () => {
    for (const reduced of [false, true]) {
      const { ctx, log } = stage();
      play(closingAct(ctx, reduced));
      expect(log.dims.at(-1)).toBe(CLOSING_DIM);
    }
  });

  it('does not shake the eye when the closing is skipped', () => {
    const { ctx, log } = stage();
    const act = closingAct(ctx, false);
    act.update(act.length);
    expect(log.shakes).toEqual([]);
  });

  it('flies the floor treasures into the pirate chest and takes them off the page', () => {
    const { ctx, stock, log } = stage();
    const placed = room(stock, 3);
    const places = floorPlacesOf(placed.scene);
    for (const [i, object] of [50, 54].entries()) {
      const art = thingArt(object, 0, stock, createRng('moments:treasure'))!;
      art.name = `thing-${object}`;
      places[i]!.add(art);
    }
    expect(floorTreasures(placed.scene)).toHaveLength(2);
    const before = placed.scene.group.children.length;
    const act = pirateAct(ctx, placed, createRng('moments:pirate'), false);
    expect(Number.isFinite(act.length)).toBe(true);
    play(act);
    expect(floorTreasures(placed.scene)).toHaveLength(0);
    expect(placed.scene.group.children).toHaveLength(before);
    expect(log.cues).toEqual(expect.arrayContaining(['fold', 'treasure-glint', 'bag']));
  });

  it('leaves the treasures to the things layer under reduced motion', () => {
    const { ctx, stock } = stage();
    const act = pirateAct(ctx, room(stock, 3), createRng('moments:pirate'), true);
    expect(act.length).toBe(0);
  });

  it('flickers the light and puts it back for a pirate who took nothing', () => {
    const { ctx, log } = stage();
    play(rustleAct(ctx, false));
    expect(Math.min(...log.dims)).toBeLessThan(1);
    expect(log.dims.at(-1)).toBe(1);
    expect(rustleAct(ctx, true).length).toBe(0);
  });

  it('folds the troll away and back, leaving him as the engine says', () => {
    const { stock } = stage();
    const { drawn } = drawnAt(stock, 33);
    const leaf = drawn.children[0]!;
    drawn.userData.absent = true;
    const leaving = trollAct(drawn, true, false);
    leaving.update(leaving.length * 0.5);
    expect(drawn.visible).toBe(true);
    expect(leaf.rotation.x).toBeLessThan(0);
    expect(leaf.rotation.x).toBeGreaterThan(FLAT_BACK);
    leaving.update(leaving.length);
    leaving.finish?.();
    expect(drawn.visible).toBe(false);
    expect(drawn.userData.absent).toBe(true);
    expect(leaf.rotation.x).toBe(0);

    drawn.userData.absent = false;
    const returning = trollAct(drawn, false, false);
    returning.update(0);
    expect(leaf.rotation.x).toBe(FLAT_BACK);
    play(returning);
    expect(drawn.visible).toBe(true);
    expect(leaf.rotation.x).toBe(0);
    expect(trollAct(drawn, true, true).length).toBe(0);
  });

  it('drops the bridge plank by plank and hides it', () => {
    const { ctx, stock } = stage();
    const { drawn } = drawnAt(stock, 32);
    const bridge = drawn.children[0]!.children[0]!;
    const homes = bridge.children.map((piece) => piece.position.clone());
    drawn.userData.absent = true;
    const act = bridgeCollapseAct(ctx, drawn, false);
    expect(Number.isFinite(act.length)).toBe(true);
    act.update(act.length * 0.5);
    expect(bridge.children.some((piece, i) => piece.position.z < homes[i]!.z - 0.5)).toBe(true);
    act.update(act.length);
    act.finish?.();
    bridge.children.forEach((piece, i) => expect(piece.position.distanceTo(homes[i]!)).toBe(0));
    expect(drawn.visible).toBe(false);
    expect(bridgeCollapseAct(ctx, drawn, true).length).toBe(0);
  });

  it('lays the dragon flat on its rug before the state hides it', () => {
    const { ctx, stock } = stage();
    const { drawn } = drawnAt(stock, 31);
    const art = drawn.children[0]!;
    const dragon = art.children[art.children.length - 1]!;
    drawn.userData.absent = true;
    const act = dragonDiesAct(ctx, drawn, false);
    act.update(act.length * 0.7);
    expect(drawn.visible).toBe(true);
    expect(dragon.rotation.x).toBeLessThan(-0.5);
    act.update(act.length);
    act.finish?.();
    expect(dragon.rotation.x).toBe(0);
    expect(drawn.visible).toBe(false);
    expect(dragonDiesAct(ctx, drawn, true).length).toBe(0);
  });

  it('folds the old plant down and raises the new one, leaving only the new', () => {
    const { stock } = stage();
    const { drawn } = drawnAt(stock, 24);
    const setState = drawn.userData.setState as (state: number) => void;
    setState(0);
    const old = drawn.children[0]!;
    setState(2);
    const fresh = drawn.children[0]!;
    expect(fresh).not.toBe(old);
    const act = beanstalkAct(drawn, old, false);
    expect(drawn.children).toHaveLength(2);
    act.update(act.length * 0.2);
    expect(old.rotation.x).toBeLessThan(0);
    play(act);
    expect(drawn.children).toEqual([fresh]);
    expect(fresh.rotation.x).toBe(0);
    expect(beanstalkAct(drawn, old, true).length).toBe(0);
  });

  it('throws the axe from the back of the room and sets it down on its floor place', () => {
    const { ctx, stock, log } = stage();
    const placed = room(stock, 3);
    const place = floorPlacesOf(placed.scene)[0]!;
    const axe = thingArt(28, 0, stock, createRng('moments:axe'))! as Group;
    axe.name = 'thing-28';
    place.add(axe);
    const homeAt = axe.position.clone();
    const homeTurn = axe.quaternion.clone();
    const act = axeAct(ctx, placed, axe, createRng('moments:thrower'), false);
    expect(Number.isFinite(act.length)).toBe(true);
    play(act);
    expect(axe.parent).toBe(place);
    expect(axe.visible).toBe(true);
    expect(axe.position.distanceTo(homeAt)).toBe(0);
    expect(axe.quaternion.angleTo(new Quaternion().copy(homeTurn))).toBe(0);
    expect(log.cues).toEqual(expect.arrayContaining(['dwarf-steps', 'axe']));
    expect(axeAct(ctx, placed, axe, createRng('moments:thrower'), true).length).toBe(0);
  });

  it('grows the lamp beam from a pinpoint and ends on the lamp as it is', () => {
    const { ctx, log } = stage();
    const act = firstLightAct(ctx, false);
    expect(Number.isFinite(act.length)).toBe(true);
    play(act);
    expect(log.lights[0]).toBe(0);
    expect(log.lights.at(-2)).toBe(1);
    expect(log.lights.at(-1)).toBeNull();
    expect(firstLightAct(ctx, true).length).toBe(0);
  });
});
