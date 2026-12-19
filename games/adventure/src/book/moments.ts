import {
  Group,
  Quaternion,
  Vector3,
  type Material,
  type Mesh,
  type Object3D,
  type PerspectiveCamera,
  type Scene,
} from 'three';
import { createRng, type Rng } from '@usr-games/kit';
import { ARM, buildDwarf } from '../actors/dwarf';
import { buildPirate, buildPirateChest, openChest } from '../actors/pirate';
import { stillAll } from '../actors/idle';
import { TREASURES } from '../actors/treasures';
import type { CueName } from '../audio/cues';
import type { GameEvent } from '../engine/events';
import { cut, FOLIO } from '../paper/cut';
import { clamp01, easeIn, easeInOut, easeOut, FLAT_BACK, PopUp, springUp } from '../paper/hinge';
import type { PaperStock } from '../paper/materials';
import type { PageKind } from '../paper/palette';
import type { RoomScene } from '../scenes/room';
import { scalloped } from '../scenes/builder';
import { blendFraming } from '../stage/camera';
import type { Lighting } from '../stage/lighting';
import type { Direction } from '../story/world';
import type { Act } from './act';
import { paperBurst } from './ambush';
import { isFloorPlace } from './things';
import {
  arcedFraming,
  crossfadeAct,
  lineRevealer,
  placedFraming,
  type PlacedRoom,
  type Scenery,
} from './travel';

/**
 * The book's signature moments: the few times something happens that deserves more than a page
 * turn. Two halves. `momentsFor` and `travelStyle` look at what the engine just did and choose
 * (pure, so they can be tested without a stage); the `...Act` functions play each one on the page.
 *
 * Every act ends with the scene exactly as the engine says it is, so skipping one is harmless, and
 * with reduced motion each becomes an immediate act with nothing flying or turning.
 */

// --- Choosing --------------------------------------------------------------------------------

/** How the book gets from one room to the next. */
export type TravelStyle = 'page-turn' | 'riffle' | 'long-riffle';

/** The first five letters the engine keeps of the three magic words that jump across the cave. */
const MAGIC_WORDS = new Set(['xyzzy', 'plugh', 'plove']);
/** The repository, where the closed cave sends the reader. */
export const REPOSITORY = 115;

export function travelStyle(
  move: { readonly to: number; readonly word: string },
  caveClosed: boolean,
): TravelStyle {
  if (caveClosed && move.to === REPOSITORY) return 'long-riffle';
  return MAGIC_WORDS.has(move.word.toLowerCase().slice(0, 5)) ? 'riffle' : 'page-turn';
}

/** The objects whose drawings take part in a moment. */
export const TROLL = 33;
export const BRIDGE = 32;
export const DRAGON = 31;
export const PLANTS: readonly number[] = [24, 25];
export const AXE = 28;
/** The pirate's treasure chest, and the three treasures the workbench lends him to snatch. */
export const CHEST = 55;
export const STAND_IN_LOOT: readonly number[] = [50, 51, 54];

/** What the picture shows of one drawn-in object: is it on the page, and in what state. */
export interface FixtureLook {
  readonly shown: boolean;
  readonly state: number | null;
  /** The drawing as it stood, so a plant that has grown can fold the old one down. */
  readonly art?: Object3D | undefined;
}

/** What the picture shows of the room before or after a turn. */
export interface Observed {
  readonly fixtures: ReadonlyMap<number, FixtureLook>;
  readonly axeHere: boolean;
  readonly axeCarried: boolean;
}

export interface TurnFacts {
  readonly events: readonly GameEvent[];
  readonly text: string;
  readonly before: Observed;
  readonly after: Observed;
  /** The reader stayed where they were (no move, no death). Drawn-in objects only change then. */
  readonly sameRoom: boolean;
  readonly inCave: boolean;
  readonly firstLightSeen: boolean;
}

export type Moment =
  | { readonly kind: 'closing' }
  | { readonly kind: 'pirate'; readonly stole: boolean }
  | {
      readonly kind: 'troll-leaves' | 'troll-returns' | 'bridge-collapse' | 'dragon-dies';
      readonly object: number;
    }
  | { readonly kind: 'beanstalk-grows'; readonly object: number }
  | { readonly kind: 'axe' }
  | { readonly kind: 'first-light' };

/** The engine's words when the first dwarf throws his axe and misses (message 3). */
const FIRST_AXE = /threw a little\s+axe at you/;

export function momentsFor(facts: TurnFacts): Moment[] {
  const moments: Moment[] = [];
  for (const event of facts.events) {
    if (event.type === 'closing') moments.push({ kind: 'closing' });
    if (event.type === 'pirate') moments.push({ kind: 'pirate', stole: event.stole });
  }
  if (facts.sameRoom) moments.push(...fixtureMoments(facts.before, facts.after));
  const axeLanded = !facts.before.axeHere && !facts.before.axeCarried && facts.after.axeHere;
  if (axeLanded && FIRST_AXE.test(facts.text)) moments.push({ kind: 'axe' });
  const lampOn = facts.events.some((e) => e.type === 'lamp' && e.state === 'on');
  if (lampOn && facts.inCave && !facts.firstLightSeen) moments.push({ kind: 'first-light' });
  return moments;
}

function fixtureMoments(before: Observed, after: Observed): Moment[] {
  const moments: Moment[] = [];
  for (const [object, now] of after.fixtures) {
    const was = before.fixtures.get(object);
    if (!was) continue;
    if (object === TROLL && was.shown !== now.shown)
      moments.push({ kind: now.shown ? 'troll-returns' : 'troll-leaves', object });
    if (object === BRIDGE && was.shown && !now.shown)
      moments.push({ kind: 'bridge-collapse', object });
    if (object === DRAGON && was.shown && !now.shown) moments.push({ kind: 'dragon-dies', object });
    const grew = was.shown ? was.state !== now.state : true;
    if (PLANTS.includes(object) && now.shown && grew)
      moments.push({ kind: 'beanstalk-grows', object });
  }
  return moments;
}

// --- Playing ---------------------------------------------------------------------------------

/** What an act needs from the book. */
export interface MomentStage extends Scenery {
  readonly stock: PaperStock;
  readonly stage: { readonly scene: Scene; readonly camera: PerspectiveCamera };
  readonly lighting: Pick<Lighting, 'setFirstLight' | 'setDim' | 'dim'>;
  fade(amount: number): void;
  cue(name: CueName): void;
  /** A tremble of the eye; `length` is in seconds of the act, so it follows the unfolding pace. */
  shake(strength: number, length: number): void;
  /** Takes a cutout out of the things layer's care while an act moves it. */
  claim(cutout: Group): void;
}

/** An act with nothing to play: it only leaves the book as the moment would. */
export function settled(finish?: () => void): Act {
  return finish ? { length: 0, update() {}, finish } : { length: 0, update() {} };
}

const span = (t: number, start: number, length: number) => clamp01((t - start) / length);

/** Plays a cue the first time the act is drawn, however it is reached (skipping included). */
function once(play: () => void): () => void {
  let done = false;
  return () => {
    if (done) return;
    done = true;
    play();
  };
}

// --- Paper puffs -----------------------------------------------------------------------------

const PUFF_LIFE = 0.8;

interface Puff {
  mesh: Mesh;
  face: Material;
  delay: number;
  drift: Vector3;
  size: number;
}

/** A handful of scalloped cloud-paper puffs that swell, drift up and fade, like paper smoke. */
class PuffCloud {
  readonly group = new Group();
  private readonly puffs: Puff[];

  constructor(stock: PaperStock, rng: Rng, count: number) {
    this.puffs = Array.from({ length: count }, (_, i) => {
      const outline = scalloped(rng, 0, 0, 0.5, 0.4, 7, 0.14);
      // Tissue gives each puff its own material, so fading one never dims the book's clouds.
      const mesh = cut(stock, i % 3 === 0 ? 'cloudShade' : 'cloud', outline, {
        thickness: FOLIO,
        tissue: { opacity: 1 },
      });
      this.group.add(mesh);
      return {
        mesh,
        face: (mesh.material as Material[])[0]!,
        delay: i * 0.025,
        drift: new Vector3(rng.float(-0.9, 0.9), rng.float(0.8, 1.5), rng.float(-0.3, 0.3)),
        size: rng.float(0.8, 1.5),
      };
    });
    this.group.visible = false;
  }

  /** Puts the cloud at a spot in the world; it shows from the first `update`. */
  release(parent: Object3D, at: Vector3): void {
    this.group.position.copy(at);
    parent.add(this.group);
  }

  /** `t` seconds since the puff was let go; before that, or after it has faded, nothing shows. */
  update(t: number, camera: PerspectiveCamera): void {
    this.group.visible = t > 0 && t < PUFF_LIFE + 0.15;
    for (const puff of this.puffs) {
      const u = clamp01((t - puff.delay) / PUFF_LIFE);
      puff.mesh.visible = u > 0 && u < 1;
      puff.mesh.scale.setScalar(puff.size * (0.5 + 0.9 * easeOut(u)));
      puff.mesh.position.copy(puff.drift).multiplyScalar(easeOut(u));
      // Paper smoke is flat card; it always shows its face to the reader.
      puff.mesh.quaternion.copy(camera.quaternion);
      puff.face.opacity = 0.9 * (1 - easeIn(u));
    }
  }

  clear(): void {
    this.group.visible = false;
    this.group.removeFromParent();
  }
}

const clouds = new WeakMap<PaperStock, [PuffCloud, PuffCloud]>();

/** Two clouds per book, made once: one as the reader leaves, one as the new room settles. */
function cloudsFor(stock: PaperStock): [PuffCloud, PuffCloud] {
  let pair = clouds.get(stock);
  if (!pair) {
    const rng = createRng('moments:puffs');
    pair = [
      new PuffCloud(stock, rng.split('leaving'), 7),
      new PuffCloud(stock, rng.split('arriving'), 5),
    ];
    clouds.set(stock, pair);
  }
  return pair;
}

/** Where the reader stands, on the page, for a puff of smoke: a little in from the eye. */
function readerSpot(room: PlacedRoom): Vector3 {
  const view = placedFraming(room, 'rising');
  const spot = view.eye.clone().lerp(view.look, 0.45);
  spot.y = view.look.y;
  return spot;
}

// --- Riffle ----------------------------------------------------------------------------------

export interface RiffleShape {
  readonly leaves: number;
  /** Seconds one leaf takes to flick over. */
  readonly flick: number;
  /** Seconds between one leaf starting and the next. */
  readonly stagger: number;
  /** A quiet beat between the last leaf and the new room rising. */
  readonly settle: number;
}

export const RIFFLE: RiffleShape = { leaves: 6, flick: 0.14, stagger: 0.06, settle: 0 };
export const LONG_RIFFLE: RiffleShape = { leaves: 12, flick: 0.14, stagger: 0.06, settle: 0.55 };

/** The first leaf lifts as the room begins to fold, as it does in an ordinary page turn. */
const LEAVES_FROM = 0.15;

/**
 * A magic word, or the cave closing: instead of one leaf turning over, the book riffles, leaves
 * flicking past in quick succession, with a puff of paper smoke where the reader leaves and again
 * where they arrive.
 */
export function riffleAct(
  ctx: MomentStage,
  from: PlacedRoom,
  to: PlacedRoom,
  direction: Direction,
  shape: RiffleShape,
): Act {
  const turning = from.scene.page !== to.scene.page;
  const leavesEnd = LEAVES_FROM + (shape.leaves - 1) * shape.stagger + shape.flick;
  const riseAt = leavesEnd + 0.04 + shape.settle;
  const opening = to.scene.popup.openingLength;
  const tilt = to.scene.rising ? 0.45 : 0;
  const arrivalPuffAt = riseAt + 0.1;
  const length = Math.max(riseAt + opening + tilt, arrivalPuffAt + PUFF_LIFE + 0.15);
  const start = placedFraming(from, 'rising');
  const arrive = placedFraming(to);
  const settle = placedFraming(to, 'rising');
  const reveal = lineRevealer(ctx, to, riseAt);
  const [leaving, arriving] = cloudsFor(ctx.stock);
  leaving.release(ctx.stage.scene, readerSpot(from));
  arriving.release(ctx.stage.scene, readerSpot(to));
  const riffled = once(() => ctx.cue('magic-riffle'));
  const chimed = once(() => ctx.cue('treasure-glint'));
  let pageShown: PageKind = from.scene.page;
  to.scene.group.visible = true;

  return {
    length,
    update(t) {
      riffled();
      from.scene.popup.fold(t);
      // A move that goes nowhere (the dev hook) folds and rises the same room.
      if (from.scene !== to.scene) from.scene.group.visible = t < PopUp.foldLength;
      to.scene.popup.rise(t - riseAt);
      ctx.roomRising(to, t - riseAt);
      reveal(t);

      const progress = span(t, LEAVES_FROM, leavesEnd - LEAVES_FROM);
      if (turning) {
        const page = progress >= 0.5 ? to.scene.page : from.scene.page;
        if (page !== pageShown) {
          pageShown = page;
          ctx.showPage(page);
        }
      }
      const turned = Array.from({ length: shape.leaves }, (_, i) =>
        easeInOut(span(t, LEAVES_FROM + i * shape.stagger, shape.flick)),
      );
      // After showPage, which resets the sheets, so the leaves are drawn where they have got to.
      ctx.pages.riffle(
        to.origin,
        turning && direction === 'up' ? turned.map((amount) => 1 - amount) : turned,
        turning,
      );
      if (turning) ctx.blendAir(from.scene.page, to.scene.page, progress);

      ctx.rig.current = arcedFraming(start, arrive, clamp01(t / (riseAt + 0.15)));
      if (tilt > 0 && t > riseAt) {
        ctx.rig.current = blendFraming(
          arrive,
          settle,
          easeInOut(span(t, riseAt + 0.1, opening + tilt - 0.1)),
        );
      }
      leaving.update(t, ctx.stage.camera);
      arriving.update(t - arrivalPuffAt, ctx.stage.camera);
      if (shape.leaves > RIFFLE.leaves && t >= arrivalPuffAt) chimed();
    },
    finish() {
      ctx.showPage(to.scene.page);
      ctx.text.revealAll();
      leaving.clear();
      arriving.clear();
    },
  };
}

/**
 * The move for a travel style: the ordinary turn is the caller's; here the riffles, and with
 * reduced motion a crossfade instead (the long riffle still chimes when it lands).
 */
export function riffleMove(
  ctx: MomentStage,
  from: PlacedRoom,
  to: PlacedRoom,
  direction: Direction,
  style: Exclude<TravelStyle, 'page-turn'>,
  reducedMotion: boolean,
): Act {
  if (!reducedMotion)
    return riffleAct(ctx, from, to, direction, style === 'long-riffle' ? LONG_RIFFLE : RIFFLE);
  const fade = crossfadeAct(ctx, from, to);
  if (style === 'riffle') return fade;
  return {
    ...fade,
    finish() {
      fade.finish?.();
      ctx.cue('treasure-glint');
    },
  };
}

// --- The cave closing ------------------------------------------------------------------------

const CLOSING_SHAKE = 0.6;
/** How much light the book keeps while the cave is closing: visibly dimmer, still readable. */
export const CLOSING_DIM = 0.4;

/**
 * "Cave closing soon": a deep rumble and a shake of the eye, the lamp guttering twice as the
 * light sinks, dusk drawing in round the page of words, and the book left lower-lit until the cave
 * has closed. With reduced motion, the rumble and the lower light alone.
 */
export function closingAct(ctx: MomentStage, reducedMotion: boolean): Act {
  const length = reducedMotion ? 0 : 1.8;
  const rumbled = once(() => {
    ctx.cue('rumble');
    ctx.text.setClosing(true);
  });
  let shaken = false;
  return {
    length,
    update(t) {
      rumbled();
      if (reducedMotion) return;
      // The last call of an act is its end state; a skipped act never gets to shake the eye.
      if (!shaken && t < length) {
        shaken = true;
        ctx.shake(0.4, CLOSING_SHAKE);
      }
      const settle = easeInOut(span(t, 0.2, 1.2));
      const gutter =
        0.28 * Math.sin(Math.PI * span(t, 0.35, 0.3)) +
        0.22 * Math.sin(Math.PI * span(t, 0.95, 0.25));
      ctx.lighting.setDim(Math.max(0.12, 1 - (1 - CLOSING_DIM) * settle - gutter));
    },
    finish() {
      ctx.lighting.setDim(CLOSING_DIM);
    },
  };
}

// --- The pirate ------------------------------------------------------------------------------

const PIRATE = {
  rise: 0.35,
  lidOpens: 0.3,
  lidLength: 0.15,
  sweeps: 0.3,
  sweepLength: 0.45,
  flightsFrom: 0.45,
  flight: 0.5,
  stagger: 0.08,
  fold: 0.3,
};

/** Where a staged figure may stand and what it faces, in the room's own coordinates. */
interface Staging {
  centre: Vector3;
  right: Vector3;
  forward: Vector3;
  eye: Vector3;
  /** How far the floor places reach to either side of the centre. */
  spread: number;
}

/** The room's floor places, in the room's coordinates. */
function floorPlaces(scene: RoomScene): { name: string; at: Vector3; place: Object3D }[] {
  scene.group.updateWorldMatrix(true, true);
  return Object.entries(scene.places ?? {})
    .filter(([name]) => isFloorPlace(name))
    .map(([name, place]) => ({
      name,
      place,
      at: scene.group.worldToLocal(place.getWorldPosition(new Vector3())),
    }));
}

function stagingFor(scene: RoomScene): Staging {
  const { eye, look } = scene.framing;
  const forward = look.clone().sub(eye).setY(0).normalize();
  const right = new Vector3(-forward.z, 0, forward.x);
  const spots = floorPlaces(scene).map((spot) => spot.at);
  const centre = spots.length
    ? spots.reduce((sum, spot) => sum.add(spot), new Vector3()).divideScalar(spots.length)
    : eye.clone().setY(0).addScaledVector(forward, 7);
  const spread = Math.max(2, ...spots.map((spot) => Math.abs(spot.clone().sub(centre).dot(right))));
  return { centre, right, forward, eye, spread };
}

/**
 * How far right of the staging centre a figure can stand and still be well inside the picture:
 * about three quarters of the way out to its edge at that depth.
 */
function insideFrame(staging: Staging): number {
  const depth = staging.centre.clone().sub(staging.eye).dot(staging.forward);
  return Math.max(1.5, depth * 0.28);
}

const facing = (from: Vector3, toward: Vector3) => Math.atan2(toward.x - from.x, toward.z - from.z);

/** The treasures standing on the room's floor, as cutouts. */
export function floorTreasures(scene: RoomScene): Group[] {
  return floorPlaces(scene).flatMap(({ place }) =>
    place.children.filter(
      (child): child is Group =>
        /^thing-\d+$/.test(child.name) &&
        (TREASURES as readonly number[]).includes(Number(child.name.slice(6))),
    ),
  );
}

/** The cutout of one object standing anywhere in the room. */
export function cutoutOf(scene: RoomScene, object: number): Group | null {
  for (const place of Object.values(scene.places ?? {})) {
    const found = place.children.find((child) => child.name === `thing-${object}`);
    if (found) return found as Group;
  }
  return null;
}

/** A cutout lifted off its place to be flown by hand, and how to put it back. */
interface Lifted {
  cutout: Group;
  home: { position: Vector3; quaternion: Quaternion; scale: Vector3 };
  parent: Object3D;
}

function lift(ctx: MomentStage, scene: RoomScene, cutout: Group): Lifted {
  const lifted: Lifted = {
    cutout,
    parent: cutout.parent ?? scene.group,
    home: {
      position: cutout.position.clone(),
      quaternion: cutout.quaternion.clone(),
      scale: cutout.scale.clone(),
    },
  };
  ctx.claim(cutout);
  scene.group.updateWorldMatrix(true, true);
  scene.group.attach(cutout);
  return lifted;
}

/** Puts a lifted cutout back as it was: on its place, or (`onPage` false) off the page. */
function setDown(lifted: Lifted, onPage: boolean): void {
  const { cutout, home } = lifted;
  cutout.position.copy(home.position);
  cutout.quaternion.copy(home.quaternion);
  cutout.scale.copy(home.scale);
  cutout.visible = true;
  if (onPage) lifted.parent.add(cutout);
  else cutout.removeFromParent();
}

/**
 * The pirate snatches. He pops up from behind the floor at one side, holding his chest open; his
 * arm sweeps across the page; the treasures standing on the floor fly in arcs into the chest; the
 * lid shuts and he folds back down. The treasures leave the page for good (the engine has them in
 * his hideaway), and the things layer restocks from the engine as usual.
 */
export function pirateAct(
  ctx: MomentStage,
  room: PlacedRoom,
  rng: Rng,
  reducedMotion: boolean,
): Act {
  // With reduced motion the things layer simply lets the treasures go.
  if (reducedMotion) return settled();
  const scene = room.scene;
  const staging = stagingFor(scene);
  // His own treasure chest (if the reader dropped it here) is not flown: one chest in the picture,
  // the one he holds open, so the snatch reads at a glance. The things layer clears it after.
  const treasures = floorTreasures(scene)
    .filter((cutout) => cutout.name !== `thing-${CHEST}`)
    .map((cutout) => lift(ctx, scene, cutout));

  const base = new Group();
  const hinge = new Group();
  const pirate = buildPirate(ctx.stock, rng.split('pirate'));
  const chest = buildPirateChest(ctx.stock, rng.split('chest'));
  // The chest stands on the floor at his side, on the side his snatching arm reaches to, so its
  // lid opens beside him and never in front of his face.
  chest.root.position.set(-1.75, 0, 0.3);
  chest.root.rotation.y = 0.35;
  hinge.add(pirate.root, chest.root);
  base.add(hinge);
  base.scale.setScalar(1.3);
  // Far enough back that the whole of him, hat to boots, stands in the picture.
  base.position
    .copy(staging.centre)
    .addScaledVector(staging.right, Math.min(staging.spread + 0.8, insideFrame(staging) * 0.7))
    .addScaledVector(staging.forward, 1.4);
  // Turned a little from the reader, three quarters on, towards the treasure he is taking.
  base.rotation.y = facing(base.position, staging.eye) - 0.3;
  scene.group.add(base);

  // Where the treasure drops in, worked out with him standing.
  hinge.rotation.x = 0;
  base.updateWorldMatrix(true, true);
  const mouth = scene.group.worldToLocal(
    chest.root.localToWorld(new Vector3(chest.opening.x, chest.opening.y, chest.opening.z)),
  );
  hinge.rotation.x = FLAT_BACK;

  const flights = treasures.map((lifted, i) => ({
    lifted,
    from: lifted.cutout.position.clone(),
    start: lifted.cutout.scale.clone(),
    at: PIRATE.flightsFrom + i * PIRATE.stagger,
    height: 1.8 + 0.3 * (i % 3),
    spin: (i % 2 ? 1 : -1) * (2 + (i % 3)) * Math.PI,
  }));
  const lastLanding = flights.reduce(
    (latest, flight) => Math.max(latest, flight.at + PIRATE.flight),
    PIRATE.flightsFrom + 0.2,
  );
  const lidShuts = lastLanding + 0.05;
  const foldAt = lidShuts + PIRATE.lidLength + 0.1;
  const popped = once(() => ctx.cue('fold'));
  const glinted = once(() => ctx.cue('treasure-glint'));
  const shut = once(() => ctx.cue('bag'));

  return {
    length: foldAt + PIRATE.fold,
    update(t) {
      popped();
      const rise = springUp(span(t, 0, PIRATE.rise));
      const fold = easeIn(span(t, foldAt, PIRATE.fold));
      hinge.rotation.x = FLAT_BACK * (1 - rise) + FLAT_BACK * fold;
      base.visible = rise > 0.001 && fold < 1;
      // The arm sweeps out across the floor and back: it hangs at its shoulder, reaching.
      const sweep = Math.sin(Math.PI * span(t, PIRATE.sweeps, PIRATE.sweepLength));
      pirate.arm.rotation.z = -0.9 - 1.05 * sweep;
      const lid =
        easeOut(span(t, PIRATE.lidOpens, PIRATE.lidLength)) -
        easeIn(span(t, lidShuts, PIRATE.lidLength));
      openChest(chest, lid);
      if (t >= lidShuts) shut();
      for (const flight of flights) {
        const u = span(t, flight.at, PIRATE.flight);
        const { cutout } = flight.lifted;
        if (u > 0.5) glinted();
        cutout.visible = u < 1;
        cutout.position.lerpVectors(flight.from, mouth, easeInOut(u));
        cutout.position.y += Math.sin(Math.PI * u) * flight.height;
        cutout.rotation.z = flight.spin * u;
        cutout.scale.copy(flight.start).multiplyScalar(1 - 0.7 * easeIn(u));
      }
    },
    finish() {
      base.removeFromParent();
      for (const { lifted } of flights) setDown(lifted, false);
    },
  };
}

/** A pirate that found nothing to take: a rustle, and a shadow flickers across the page. */
export function rustleAct(ctx: MomentStage, reducedMotion: boolean): Act {
  const length = reducedMotion ? 0 : 0.35;
  const rustled = once(() => ctx.cue('bag'));
  // The shadow passes over whatever light there is (lower while the cave is closing).
  const usual = ctx.lighting.dim;
  return {
    length,
    update(t) {
      rustled();
      if (!reducedMotion)
        ctx.lighting.setDim(usual * (1 - 0.4 * Math.sin(Math.PI * span(t, 0, length))));
    },
    finish() {
      ctx.lighting.setDim(usual);
    },
  };
}

// --- Drawn-in objects ------------------------------------------------------------------------

/**
 * A drawing the engine's state hides (the troll gone, the bridge fallen) must stay on the page
 * while its moment plays. Returns what to call at the end to leave it as the engine says.
 */
function borrow(drawn: Object3D): () => void {
  const wasAbsent = drawn.userData.absent === true;
  drawn.userData.absent = false;
  drawn.visible = true;
  return () => {
    drawn.userData.absent = wasAbsent;
    drawn.visible = !wasAbsent;
  };
}

/** The troll folds down flat out of sight (and, when he returns, pops back up). */
export function trollAct(drawn: Object3D, leaving: boolean, reducedMotion: boolean): Act {
  const leaf = drawn.children[0];
  if (reducedMotion || !leaf) return settled();
  // The troll's hinge stands at 0; the leaf may be lying folded if he went while the room was shut.
  const standing = 0;
  const restore = borrow(drawn);
  const length = leaving ? 0.4 : 0.45;
  leaf.rotation.x = leaving ? standing : FLAT_BACK;
  return {
    length,
    update(t) {
      const u = clamp01(t / length);
      leaf.rotation.x = leaving
        ? standing + (FLAT_BACK - standing) * easeIn(u)
        : FLAT_BACK + (standing - FLAT_BACK) * springUp(u);
    },
    finish() {
      leaf.rotation.x = standing;
      restore();
    },
  };
}

interface BridgePart {
  piece: Object3D;
  home: { position: Vector3; quaternion: Quaternion };
  /** Seconds into the act when it lets go. */
  lets: number;
  /** How fast it tumbles across and along the bridge once it has. */
  tumble: { across: number; along: number };
  /** A rail sags before it snaps; a plank only drops. */
  rail: boolean;
  side: number;
}

const GRAVITY = 16;
const SAG_FOR = 0.55;
const ACROSS = new Vector3(1, 0, 0);
const ALONG = new Vector3(0, 1, 0);

/** The group the bridge's pieces hang on: the first one with a plank's worth of children. */
function bridgeOf(drawn: Object3D): Object3D | null {
  const queue = [...drawn.children];
  while (queue.length) {
    const next = queue.shift()!;
    if (next.children.length > 10) return next;
    queue.push(...next.children);
  }
  return null;
}

/**
 * The bridge goes: the rails sag and snap, and the planks drop one by one into the chasm, each
 * tumbling a little as it falls. The bridge is hidden once the last has gone.
 */
export function bridgeCollapseAct(ctx: MomentStage, drawn: Object3D, reducedMotion: boolean): Act {
  const bridge = bridgeOf(drawn);
  if (reducedMotion || !bridge) return settled();
  const restore = borrow(drawn);
  // The planks lie across the deck's middle; everything else (ropes, posts) is rail.
  const isPlank = (piece: Object3D) =>
    Math.abs(piece.position.x) < 0.2 && Math.abs(piece.rotation.x) < 0.3;
  const planks = bridge.children.filter(isPlank).sort((a, b) => a.position.y - b.position.y);
  const stagger = Math.max(0.02, Math.min(0.05, 1.2 / Math.max(1, planks.length)));
  const rng = createRng(`moments:bridge:${planks.length}`);
  const parts: BridgePart[] = bridge.children.map((piece) => {
    const plankAt = planks.indexOf(piece);
    const rail = plankAt < 0;
    return {
      piece,
      home: { position: piece.position.clone(), quaternion: piece.quaternion.clone() },
      lets: rail ? SAG_FOR : 0.3 + plankAt * stagger,
      tumble: { across: rng.float(-3, 3), along: rail ? rng.float(-1.5, 1.5) : rng.float(-4, 4) },
      rail,
      side: Math.sign(piece.position.x) || 1,
    };
  });
  const length = Math.max(...parts.map((part) => part.lets)) + 1.2;
  const cracked = once(() => ctx.cue('axe'));
  const snapped = once(() => ctx.shake(0.22, 0.4));
  const turn = (axis: Vector3, angle: number) => new Quaternion().setFromAxisAngle(axis, angle);

  return {
    length,
    update(t) {
      cracked();
      for (const part of parts) {
        const { piece, home } = part;
        const fallen = Math.max(0, t - part.lets);
        // The deck is local +z up: sagging and falling both lower z.
        const sag = part.rail ? 0.7 * easeIn(span(t, 0, SAG_FOR)) : 0;
        piece.position.set(
          home.position.x,
          home.position.y,
          home.position.z - sag - 0.5 * GRAVITY * fallen ** 2,
        );
        piece.quaternion
          .copy(home.quaternion)
          .premultiply(turn(ALONG, part.tumble.along * fallen + 0.2 * part.side * sag))
          .premultiply(turn(ACROSS, part.tumble.across * fallen));
      }
      if (t >= SAG_FOR && t < length) snapped();
    },
    finish() {
      for (const { piece, home } of parts) {
        piece.position.copy(home.position);
        piece.quaternion.copy(home.quaternion);
      }
      restore();
    },
  };
}

/** The dragon, killed, folds flat onto its rug with a small settle, before the state hides it. */
export function dragonDiesAct(ctx: MomentStage, drawn: Object3D, reducedMotion: boolean): Act {
  // The drawing holds the rug and the dragon; only the dragon lies down.
  const art = drawn.children[0];
  const dragon = art?.children[art.children.length - 1];
  if (reducedMotion || !dragon) return settled();
  // It stops breathing as it falls.
  stillAll(dragon);
  const restore = borrow(drawn);
  const length = 1.0;
  const thumped = once(() => ctx.shake(0.26, 0.35));
  return {
    length,
    update(t) {
      const u = clamp01(t / length);
      const down = easeIn(span(u, 0, 0.75));
      // A small bounce as it lands, then it settles flat.
      const bounce = 0.16 * Math.sin(Math.PI * span(u, 0.75, 0.25));
      dragon.rotation.x = FLAT_BACK * down + bounce * (u >= 0.75 ? 1 : 0);
      if (u >= 0.75) thumped();
    },
    finish() {
      dragon.rotation.x = 0;
      restore();
    },
  };
}

/**
 * The plant grows: the old drawing folds down into the pit, and the new one comes up out of it
 * the way a concertina pop-up opens: its stages lie folded zigzag on one another, and they unfold
 * one after another from the foot up, each with a little overshoot, so the beanstalk climbs.
 * `old` is what the pit held before; the holder already has the new drawing (the book redraws
 * fixtures as the state changes).
 */
export function beanstalkAct(
  holder: Object3D,
  old: Object3D | undefined,
  reducedMotion: boolean,
): Act {
  const fresh = holder.children[0] === old ? undefined : holder.children[0];
  if (reducedMotion || (!old && !fresh)) return settled();
  const restore = borrow(holder);
  if (old && old !== fresh) holder.add(old);
  const stages = (fresh?.userData.stages as Object3D[] | undefined) ?? [];
  const unfold = 0.34;
  const stagger = 0.17;
  const length = 0.35 + Math.max(1, stages.length) * stagger + unfold;
  const setStages = (t: number) =>
    stages.forEach((stage, k) => {
      const u = springUp(span(t, 0.3 + k * stagger, unfold));
      // Folded flat, each stage lies back over the one below, turn and turn about.
      stage.rotation.x = (k % 2 ? 1 : -1) * Math.PI * 0.96 * (1 - u);
    });
  return {
    length,
    update(t) {
      if (old) {
        const down = easeIn(span(t, 0, 0.28));
        old.rotation.x = FLAT_BACK * down;
        old.visible = down < 1;
      }
      if (fresh) {
        // The folded bundle rises out of the pit first, then opens.
        const up = springUp(span(t, 0.15, 0.3));
        fresh.rotation.x = FLAT_BACK * (1 - up);
        fresh.visible = up > 0.001;
        setStages(t);
      }
    },
    finish() {
      if (old) {
        old.rotation.x = 0;
        old.visible = true;
        if (fresh) old.removeFromParent();
      }
      if (fresh) {
        fresh.rotation.x = 0;
        fresh.visible = true;
        setStages(Infinity);
      }
      restore();
    },
  };
}

// --- The dwarf's axe -------------------------------------------------------------------------

const AXE_AT = {
  stands: 0.35,
  windsBack: 0.4,
  throws: 0.65,
  release: 0.7,
  lands: 1.3,
  ducks: 1.45,
  gone: 1.8,
};

/** The middle of the axe cutout, from the foot of its haft: it spins about this, not its foot. */
const AXE_MIDDLE = new Vector3(0.2, 0.8, 0);

/**
 * The first dwarf's axe. A dwarf pops up at the back of the room, winds back and throws; the axe
 * spins across and lands standing on a floor place near the reader with a small burst of paper,
 * and the dwarf ducks away. `axe` is the cutout the things layer has already hung on its place.
 */
export function axeAct(
  ctx: MomentStage,
  room: PlacedRoom,
  axe: Group,
  rng: Rng,
  reducedMotion: boolean,
): Act {
  if (reducedMotion) return settled();
  const scene = room.scene;
  const staging = stagingFor(scene);
  const place = axe.parent ?? scene.group;
  scene.group.updateWorldMatrix(true, true);
  const landing = scene.group.worldToLocal(place.getWorldPosition(new Vector3()));
  const landed = place.getWorldQuaternion(new Quaternion());
  const lifted = lift(ctx, scene, axe);
  axe.visible = false;

  const base = new Group();
  const hinge = new Group();
  const dwarf = buildDwarf(ctx.stock, rng.split('dwarf'));
  dwarf.root.scale.setScalar(1.12);
  hinge.add(dwarf.root);
  base.add(hinge);
  base.position
    .copy(staging.centre)
    .addScaledVector(staging.forward, 5.5)
    .addScaledVector(staging.right, 2.2);
  base.rotation.y = facing(base.position, staging.eye);
  scene.group.add(base);

  const pivot = new Group();
  const middle = AXE_MIDDLE.clone().negate();
  scene.group.add(pivot);
  pivot.add(axe);
  axe.position.copy(middle);
  axe.quaternion.identity();
  const size = place.getWorldScale(new Vector3()).x;
  axe.scale.setScalar(1);
  axe.visible = true;
  pivot.scale.setScalar(size);
  pivot.visible = false;

  // The axe turns about its middle, so that is the point that flies; at rest its foot is on the place.
  const landingCentre = landing
    .clone()
    .add(AXE_MIDDLE.clone().multiplyScalar(size).applyQuaternion(landed));
  const burst = paperBurst(ctx.stock, ctx.stage.scene, scene.group.localToWorld(landing.clone()));
  const handAt = () => {
    dwarf.grip.updateWorldMatrix(true, false);
    return scene.group.worldToLocal(dwarf.grip.getWorldPosition(new Vector3()));
  };
  let launch: Vector3 | null = null;
  const stepped = once(() => ctx.cue('dwarf-steps'));
  const hurled = once(() => ctx.cue('axe'));
  const thumped = once(() => ctx.shake(0.1, 0.25));
  const aboutZ = (angle: number) => new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), angle);

  return {
    length: AXE_AT.gone + 0.05,
    update(t) {
      stepped();
      const stand = springUp(span(t, 0, AXE_AT.stands));
      const duck = easeIn(span(t, AXE_AT.ducks, AXE_AT.gone - AXE_AT.ducks));
      hinge.rotation.x = FLAT_BACK * (1 - stand) + FLAT_BACK * duck;
      base.visible = stand > 0.001 && duck < 1;
      const wind = easeOut(span(t, AXE_AT.windsBack, AXE_AT.throws - AXE_AT.windsBack));
      const throwing = easeIn(span(t, AXE_AT.throws, AXE_AT.release - AXE_AT.throws));
      // After the throw the arm follows through, right round, and hangs at rest.
      const follow = easeInOut(span(t, AXE_AT.release + 0.2, 0.4));
      dwarf.arm.rotation.z =
        ARM.rest +
        (ARM.wound - ARM.rest) * wind +
        (ARM.thrown - ARM.wound) * throwing +
        (ARM.rest - 2 * Math.PI - ARM.thrown) * follow;

      if (t < AXE_AT.release) {
        // Held in the hand until it is let go.
        pivot.visible = base.visible;
        pivot.position.copy(handAt());
        pivot.quaternion.copy(landed).multiply(aboutZ(Math.PI * 0.9));
        return;
      }
      launch ??= handAt();
      hurled();
      const u = span(t, AXE_AT.release, AXE_AT.lands - AXE_AT.release);
      const spot = launch.clone().lerp(landingCentre, easeInOut(u));
      spot.y += Math.sin(Math.PI * u) * 2.4;
      pivot.visible = true;
      pivot.position.copy(spot);
      // Three full turns, so it comes down the way up it stands.
      pivot.quaternion.copy(landed).multiply(aboutZ(-6 * Math.PI * (1 - easeInOut(u))));
      if (u >= 1) thumped();
      burst.update(t - AXE_AT.lands);
    },
    finish() {
      burst.group.removeFromParent();
      base.removeFromParent();
      pivot.removeFromParent();
      setDown(lifted, true);
    },
  };
}

// --- First light -----------------------------------------------------------------------------

const FIRST_LIGHT = 1.4;

/** The lamp's first light in the cave: the beam grows from a pinpoint to its full circle. */
export function firstLightAct(ctx: MomentStage, reducedMotion: boolean): Act {
  if (reducedMotion) return settled();
  return {
    length: FIRST_LIGHT,
    update(t) {
      ctx.lighting.setFirstLight(easeOut(clamp01(t / FIRST_LIGHT)));
    },
    finish() {
      ctx.lighting.setFirstLight(null);
    },
  };
}
