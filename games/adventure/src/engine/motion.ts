/**
 * Moving about. Ports subr.c march() (label 8), mback() (label 20), specials() (30000),
 * trbridge() (30300) and badmove().
 *
 * Adapted from the BSD adventure sources, Copyright (c) 1991, 1993 The Regents of the University
 * of California (BSD-3-Clause, see LICENSES/BSD-3-Clause-UCB.txt).
 */

import {
  BACK,
  BEAR,
  CAVE,
  CHASM,
  EMRALD,
  FIND,
  INVENT,
  LOOK,
  NULL,
  SPICES,
  TROLL,
  TROLL2,
} from './constants.ts';
import type { World } from './world.ts';

export const MOVE_DONE = 2;
export const BRIDGE_COLLAPSED = 99;
/** specials() asks march() to try the next travel entry (label 12). */
const TRY_NEXT_ENTRY = 12;
/** mback() found the way and wants the travel list searched from the top (label 9). */
const SEARCH_FROM_TOP = 9;

/** Ports subr.c march(): works out where motion word `k` leads from here. Returns 2, or 99 when the bridge gives way. */
export function march(w: World): number {
  w.newloc = w.loc;
  const list = w.travelFrom(w.loc);
  if (list.length === 0) throw new Error('fatal bug 26: no travel entries here');
  if (w.k === NULL) return MOVE_DONE;
  if (w.k === CAVE) {
    w.rspeak(w.loc < 8 ? 57 : 58);
    return MOVE_DONE;
  }
  if (w.k === LOOK) {
    if (w.detail++ < 3) w.rspeak(15);
    w.wzdark = false;
    w.abb[w.loc] = 0;
    return MOVE_DONE;
  }
  if (w.k === BACK) {
    if (mback(w) === MOVE_DONE) return MOVE_DONE;
  } else {
    w.oldlc2 = w.oldloc;
    w.oldloc = w.loc;
  }
  let at = list.findIndex((entry) => entry.verb === 1 || entry.verb === w.k);
  if (at === -1) {
    badmove(w);
    return MOVE_DONE;
  }
  for (;;) {
    const entry = list[at];
    if (entry === undefined) throw new Error('fatal bug 25: ran off the travel list');
    const conditions = entry.conditions;
    w.newloc = conditions;
    w.k = w.newloc % 100;
    if (conditionHolds(w)) {
      w.newloc = entry.tloc;
      if (w.newloc <= 300) return MOVE_DONE;
      if (w.newloc <= 500) {
        const outcome = specials(w);
        if (outcome !== TRY_NEXT_ENTRY) return outcome;
      } else {
        w.rspeak(w.newloc - 500);
        w.newloc = w.loc;
        w.emit({ type: 'blocked', word: w.motionWord, location: w.loc });
        return MOVE_DONE;
      }
    }
    // Label 12: skip the other entries with the same destination and condition.
    while (list[at]?.tloc === entry.tloc && list[at]?.conditions === conditions) at++;
  }
}

/** Labels 11 to 14: does the travel entry's condition (held in newloc) let the player through? */
function conditionHolds(w: World): boolean {
  if (w.newloc > 300) return w.prop[w.k] !== Math.trunc(w.newloc / 100) - 3;
  if (w.newloc > 100) return w.toting(w.k) || (w.newloc > 200 && w.at(w.k));
  return w.newloc === 0 || w.pct(w.newloc);
}

/** Ports subr.c mback(): "back" returns to where the player came from (label 20). */
function mback(w: World): number {
  w.k = w.oldloc;
  if (w.forced(w.k)) w.k = w.oldlc2;
  w.oldlc2 = w.oldloc;
  w.oldloc = w.loc;
  if (w.k === w.loc) {
    w.rspeak(91);
    return MOVE_DONE;
  }
  const list = w.travelFrom(w.loc);
  let viaForcedRoom: number | undefined;
  for (const entry of list) {
    if (entry.tloc === w.k) {
      w.k = entry.verb;
      return SEARCH_FROM_TOP;
    }
    if (entry.tloc <= 300 && w.forced(entry.tloc) && w.k === list[0]?.tloc)
      viaForcedRoom = entry.verb;
  }
  if (viaForcedRoom !== undefined) {
    w.k = viaForcedRoom;
    return SEARCH_FROM_TOP;
  }
  w.rspeak(140);
  return MOVE_DONE;
}

/** Ports subr.c specials(): travel entries 301..500 (label 30000). */
function specials(w: World): number {
  w.newloc -= 300;
  switch (w.newloc) {
    case 1:
      w.newloc = 99 + 100 - w.loc;
      if (w.holdng === 0 || (w.holdng === 1 && w.toting(EMRALD))) return MOVE_DONE;
      w.newloc = w.loc;
      w.rspeak(117);
      w.emit({ type: 'blocked', word: w.motionWord, location: w.loc });
      return MOVE_DONE;
    case 2:
      w.drop(EMRALD, w.loc);
      return TRY_NEXT_ENTRY;
    case 3:
      return trbridge(w);
    default:
      throw new Error('fatal bug 29: unknown special motion');
  }
}

/** Ports subr.c trbridge(): the troll's bridge (label 30300). */
function trbridge(w: World): number {
  if (w.prop[TROLL] === 1) {
    w.pspeak(TROLL, 1);
    w.prop[TROLL] = 0;
    w.move(TROLL2, 0);
    w.move(TROLL2 + 100, 0);
    w.move(TROLL, w.plac[TROLL] ?? 0);
    w.move(TROLL + 100, w.fixd[TROLL] ?? 0);
    w.juggle(CHASM);
    w.newloc = w.loc;
    w.emit({ type: 'blocked', word: w.motionWord, location: w.loc });
    return MOVE_DONE;
  }
  w.newloc = (w.plac[TROLL] ?? 0) + (w.fixd[TROLL] ?? 0) - w.loc;
  if (w.prop[TROLL] === 0) w.prop[TROLL] = 1;
  if (!w.toting(BEAR)) return MOVE_DONE;
  w.rspeak(162);
  w.prop[CHASM] = 1;
  w.prop[TROLL] = 2;
  w.drop(BEAR, w.newloc);
  w.fixed[BEAR] = -1;
  w.prop[BEAR] = 3;
  if ((w.prop[SPICES] ?? 0) < 0) w.tally2++;
  w.oldlc2 = w.newloc;
  return BRIDGE_COLLAPSED;
}

/** Ports subr.c badmove(): there is no way to go that way, and says why. */
function badmove(w: World): void {
  const k = w.k;
  w.spk = 12;
  if (k >= 43 && k <= 50) w.spk = 9;
  if (k === 29 || k === 30) w.spk = 9;
  if (k === 7 || k === 36 || k === 37) w.spk = 10;
  if (k === 11 || k === 19) w.spk = 11;
  if (w.verb === FIND || w.verb === INVENT) w.spk = 59;
  if (k === 62 || k === 65) w.spk = 42;
  if (k === 17) w.spk = 80;
  w.rspeak(w.spk);
  w.emit({ type: 'blocked', word: w.motionWord, location: w.loc });
}
