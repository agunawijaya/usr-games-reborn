import { Vector3 } from 'three';
import { clamp01, easeInOut, easeOut, PopUp, springUp } from '../paper/hinge';
import type { PageKind } from '../paper/palette';
import type { RoomScene } from '../scenes/room';
import { blendFraming, framing, type CameraRig, type Framing } from '../stage/camera';
import type { Pages } from '../stage/pages';
import type { Direction } from '../story/world';
import type { TextPage } from '../ui/page';
import type { Act } from './act';

/**
 * Moving between rooms. Same page: the old room folds flat while the camera glides over blank
 * paper in the direction of travel, then the new room springs up. Down a level: the old room folds,
 * the daylight leaf turns over onto the dark cave page beneath, and the cave room rises in the
 * dark. Up is the same turn played backwards.
 */

export interface PlacedRoom {
  scene: RoomScene;
  origin: Vector3;
}

/** What a travel act needs from the book. */
export interface Scenery {
  rig: CameraRig;
  pages: Pages;
  text: TextPage;
  /** Lights, air and visible page for one page of the book. */
  showPage(page: PageKind): void;
  /** Air colour part-way between two pages, during a turn. */
  blendAir(from: PageKind, to: PageKind, u: number): void;
  /** Called when a room starts to rise, so objects lying in it can rise with it. */
  roomRising(room: PlacedRoom, t: number): void;
  /** The extra text lines (an axe lying here) for a room, and when each should show. */
  extraLines(room: PlacedRoom): { text: string; at: number }[];
}

export function placedFraming(room: PlacedRoom, which: 'framing' | 'rising' = 'framing'): Framing {
  const view = (which === 'rising' && room.scene.rising) || room.scene.framing;
  return framing(view.eye.clone().add(room.origin), view.look.clone().add(room.origin));
}

/** The framing a room is left at once it stands: tall rooms end looking up. */
export const restingFraming = (room: PlacedRoom): Framing => placedFraming(room, 'rising');

const GLIDE_START = 0.08;
const SAME_PAGE_RISE = 0.62;
const TURN_START = 0.15;
const TURN_LENGTH = 0.66;
const TURN_RISE = 0.8;
/**
 * During a page turn the eye lifts well above the book, high enough that the curling leaf never
 * passes in front of it, watches the page go over, then dives into the room below.
 */
const TURN_ARC = new Vector3(-9, 22, 3);

/** Reveals each sentence of the arriving room as its first piece lifts. */
export function lineRevealer(
  scenery: Scenery,
  to: PlacedRoom,
  riseAt: number,
): (t: number) => void {
  const times = to.scene.popup.lineTimes(to.scene.lines.length).map((time) => riseAt + time);
  const extras = scenery.extraLines(to);
  extras.forEach((extra) => times.push(riseAt + extra.at));
  const shown = new Set<number>();
  // The page opens when the act starts, not when it is queued: an act still playing before it
  // (the dragon falling) keeps its own page until it is done.
  let opened = false;
  return (t) => {
    if (!opened) {
      opened = true;
      scenery.text.openRoom(to.scene.title, [
        ...to.scene.lines,
        ...extras.map((extra) => extra.text),
      ]);
    }
    times.forEach((time, i) => {
      if (t >= time && !shown.has(i)) {
        shown.add(i);
        scenery.text.reveal(i);
      }
    });
  };
}

/** The camera's path for a turn of the page: it rises to watch the leaf go over, then dives in. */
export function arcedFraming(from: Framing, to: Framing, u: number): Framing {
  const view = blendFraming(from, to, easeInOut(u));
  view.eye.addScaledVector(TURN_ARC, Math.sin(Math.PI * Math.min(1, u * 1.15)));
  return view;
}

export function travelAct(
  scenery: Scenery,
  from: PlacedRoom,
  to: PlacedRoom,
  direction: Direction,
): Act {
  const turning = from.scene.page !== to.scene.page;
  const riseAt = turning ? TURN_RISE : SAME_PAGE_RISE;
  const opening = to.scene.popup.openingLength;
  const tilt = to.scene.rising ? 0.45 : 0;
  const length = riseAt + opening + tilt;
  const start = placedFraming(from, 'rising');
  const arrive = placedFraming(to);
  const settle = placedFraming(to, 'rising');
  const reveal = lineRevealer(scenery, to, riseAt);
  let pageShown: PageKind = from.scene.page;
  to.scene.group.visible = true;

  return {
    length,
    update(t) {
      from.scene.popup.fold(t);
      from.scene.group.visible = t < PopUp.foldLength;
      to.scene.popup.rise(t - riseAt);
      scenery.roomRising(to, t - riseAt);
      reveal(t);

      if (turning) {
        const u = clamp01((t - TURN_START) / TURN_LENGTH);
        const turned = easeInOut(u);
        // The light changes once the leaf is half over: daylight on the leaf, lamplight beneath.
        const page = u >= 0.5 ? to.scene.page : from.scene.page;
        if (page !== pageShown) {
          pageShown = page;
          scenery.showPage(page);
        }
        // After showPage, which resets the sheets, so the leaf is drawn in its turned position.
        scenery.pages.turn(to.origin, direction === 'down' ? turned : 1 - turned);
        scenery.blendAir(from.scene.page, to.scene.page, u);
        scenery.rig.current = arcedFraming(start, arrive, clamp01(t / (TURN_RISE + 0.15)));
      } else {
        scenery.rig.current = blendFraming(
          start,
          arrive,
          easeInOut(clamp01((t - GLIDE_START) / (riseAt - GLIDE_START + 0.1))),
        );
      }
      if (tilt > 0 && t > riseAt) {
        // The tall room's arches rise past the frame; the eye follows them up.
        scenery.rig.current = blendFraming(
          arrive,
          settle,
          easeInOut(clamp01((t - riseAt - 0.1) / (opening + tilt - 0.1))),
        );
      }
    },
    finish() {
      scenery.showPage(to.scene.page);
      scenery.text.revealAll();
    },
  };
}

/** The book opening on its first room: the eye drops in from above as the spread unfolds. */
export function openingAct(scenery: Scenery, room: PlacedRoom): Act {
  const settle = placedFraming(room);
  const above = framing(
    settle.eye.clone().add(new Vector3(0, 6, 5)),
    settle.look.clone().add(new Vector3(0, 0, -1)),
  );
  const riseAt = 0.25;
  const reveal = lineRevealer(scenery, room, riseAt);
  room.scene.group.visible = true;
  return {
    length: riseAt + room.scene.popup.openingLength,
    update(t) {
      scenery.rig.current = blendFraming(above, settle, easeInOut(clamp01(t / 1.1)));
      room.scene.popup.rise(t - riseAt);
      scenery.roomRising(room, t - riseAt);
      reveal(t);
    },
    finish() {
      scenery.text.revealAll();
    },
  };
}

/** With reduced motion: a short crossfade, and the room is already standing when it clears. */
export function crossfadeAct(
  scenery: Scenery & { fade(amount: number): void },
  from: PlacedRoom | null,
  to: PlacedRoom,
): Act {
  let swapped = false;
  const swap = () => {
    swapped = true;
    if (from && from !== to) from.scene.group.visible = false;
    to.scene.group.visible = true;
    to.scene.popup.rise(Infinity);
    scenery.roomRising(to, Infinity);
    scenery.showPage(to.scene.page);
    scenery.rig.current = restingFraming(to);
    const extras = scenery.extraLines(to).map((extra) => extra.text);
    scenery.text.openRoom(to.scene.title, [...to.scene.lines, ...extras]);
    scenery.text.revealAll();
  };
  return {
    length: 0.2,
    update(t) {
      scenery.fade(t < 0.1 ? t / 0.1 : 1 - (t - 0.1) / 0.1);
      if (t >= 0.1 && !swapped) swap();
    },
    finish() {
      if (!swapped) swap();
      scenery.fade(0);
    },
  };
}

/** Which way a motion word points on the page: +x east, -z north, +y up. */
const HEADINGS: Record<string, [number, number, number]> = {
  north: [0, 0, -1],
  south: [0, 0, 1],
  east: [1, 0, 0],
  west: [-1, 0, 0],
  ne: [0.7, 0, -0.7],
  nw: [-0.7, 0, -0.7],
  se: [0.7, 0, 0.7],
  sw: [-0.7, 0, 0.7],
  up: [0, 1, 0],
  down: [0, -1, 0],
};

/** The original's short forms of the compass, the way the engine reports them. */
const SHORT: Record<string, string> = {
  n: 'north',
  s: 'south',
  e: 'east',
  w: 'west',
  u: 'up',
  d: 'down',
  upwar: 'up',
  downw: 'down',
};

/** How far the eye leans towards a blocked way before it bounces back. */
const NUDGE_DISTANCE = 0.55;
const NUDGE_LENGTH = 0.5;

/** Where a motion word points, or straight ahead for words with no compass sense (crawl, in). */
export function heading(word: string): Vector3 {
  const named = HEADINGS[SHORT[word] ?? word];
  return named ? new Vector3(...named) : new Vector3(0, 0, -1);
}

/**
 * A way that does not go anywhere: the original prints its message, and the eye leans a little
 * towards the way the reader tried, meets nothing, and springs back. The page does not turn and
 * the room does not change. Under reduced motion the eye stays still: the message is enough.
 */
export function nudgeAct(
  scenery: { rig: CameraRig },
  room: PlacedRoom,
  word: string,
  reducedMotion: boolean,
): Act {
  const rest = restingFraming(room);
  const push = heading(word).multiplyScalar(reducedMotion ? 0 : NUDGE_DISTANCE);
  return {
    length: reducedMotion ? 0 : NUDGE_LENGTH,
    update(t) {
      const u = clamp01(t / NUDGE_LENGTH);
      // Out quickly, back with a small overshoot, like a hand pressed on a page that will not turn.
      const lean = u < 0.4 ? easeOut(u / 0.4) : 1 - springUp((u - 0.4) / 0.6);
      const offset = push.clone().multiplyScalar(lean);
      scenery.rig.current = framing(
        rest.eye.clone().add(offset),
        rest.look.clone().add(offset.multiplyScalar(0.6)),
      );
    },
    finish() {
      scenery.rig.current = rest;
    },
  };
}
