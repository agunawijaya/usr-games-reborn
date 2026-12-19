/**
 * The dwarves and the pirate. Ports subr.c fdwarf() (labels 71 to 6030 of the Fortran).
 *
 * Adapted from the BSD adventure sources, Copyright (c) 1991, 1993 The Regents of the University
 * of California (BSD-3-Clause, see LICENSES/BSD-3-Clause-UCB.txt).
 */

import { AXE, CHEST, EMRALD, LAMP, MAXTRS, MESSAG, PIRATE, PYRAM } from './constants.ts';
import type { World } from './world.ts';

/** What fdwarf() hands back to the main loop. */
export const CONTINUE_TO_ROOM = 2000;
export const PLAYER_DIED = 99;

/**
 * Ports subr.c fdwarf(): moves the dwarves and the pirate, and resolves knife throws and
 * thefts. Also commits the player's move: `loc = newloc` happens here, as in the original.
 */
export function fdwarf(world: World): number {
  const w = world;
  if (w.newloc !== w.loc && !w.forced(w.loc) && !w.bitset(w.loc, 3)) {
    for (let i = 1; i <= 5; i++) {
      if (w.odloc[i] !== w.newloc || !w.dseen[i]) continue;
      w.newloc = w.loc;
      w.rspeak(2);
      w.emit({ type: 'blocked', word: w.motionWord, location: w.loc });
      break;
    }
  }
  w.loc = w.newloc;
  if (w.loc === 0 || w.forced(w.loc) || w.bitset(w.newloc, 3)) return CONTINUE_TO_ROOM;
  if (w.dflag === 0) {
    if (w.loc >= 15) w.dflag = 1;
    return CONTINUE_TO_ROOM;
  }
  if (w.dflag === 1) return firstAppearance(w);
  return moveEveryone(w);
}

/** Label 6000: the dwarves wake up the first time the player is deep enough, by chance. */
function firstAppearance(w: World): number {
  if (w.loc < 15 || w.pct(95)) return CONTINUE_TO_ROOM;
  w.dflag = 2;
  for (let i = 1; i <= 2; i++) {
    const j = 1 + w.ran(5);
    if (w.pct(50)) w.dloc[j] = 0;
  }
  for (let i = 1; i <= 5; i++) {
    if (w.dloc[i] === w.loc) w.dloc[i] = w.daltlc;
    w.odloc[i] = w.dloc[i] ?? 0;
  }
  w.rspeak(3);
  w.drop(AXE, w.loc);
  return CONTINUE_TO_ROOM;
}

/** Label 6010: every dwarf (and the pirate) takes a step; then the ones in the room act. */
function moveEveryone(w: World): number {
  w.dtotal = 0;
  w.attack = 0;
  w.stick = 0;
  for (let i = 1; i <= 6; i++) {
    if ((w.dloc[i] ?? 0) === 0) continue;
    stepOne(w, i);
    if (!(w.dseen[i] ?? false)) continue;
    w.dloc[i] = w.loc;
    if (i === PIRATE) {
      pirateSpotsPlayer(w);
      continue;
    }
    w.dtotal++;
    if (w.odloc[i] !== w.dloc[i]) continue;
    w.attack++;
    if (w.knfloc >= 0) w.knfloc = w.loc;
    const hit = w.ran(1000) < w.rules.knifeHitPerMillePerStep * (w.dflag - 2);
    if (hit) w.stick++;
    w.emit({ type: 'knife', hit });
  }
  return resolveAttack(w);
}

/** Chooses where figure `i` walks to next and whether the player can see it (labels 6010 to 6016). */
function stepOne(w: World, i: number): void {
  let j = 1;
  for (const entry of w.travelFrom(w.dloc[i] ?? 0)) {
    w.newloc = entry.tloc;
    if (
      w.newloc > 300 ||
      w.newloc < 15 ||
      w.newloc === w.odloc[i] ||
      (j > 1 && w.newloc === w.tk[j - 1]) ||
      j >= 20 ||
      w.newloc === w.dloc[i] ||
      w.forced(w.newloc) ||
      (i === 6 && w.bitset(w.newloc, 3)) ||
      entry.conditions === 100
    ) {
      continue;
    }
    w.tk[j++] = w.newloc;
  }
  w.tk[j] = w.odloc[i] ?? 0;
  if (j >= 2) j--;
  j = 1 + w.ran(j);
  w.odloc[i] = w.dloc[i] ?? 0;
  w.dloc[i] = w.tk[j] ?? 0;
  w.dseen[i] =
    ((w.dseen[i] ?? false) && w.loc >= 15) || w.dloc[i] === w.loc || w.odloc[i] === w.loc;
}

/** The pirate has the player in sight (labels 6020 to 6025). */
function pirateSpotsPlayer(w: World): void {
  if (w.loc === w.chloc || (w.prop[CHEST] ?? 0) >= 0) return;
  let treasureNearby = false;
  let carrying = false;
  for (let j = 50; j <= MAXTRS; j++) {
    const hiddenPyramid = j === PYRAM && (w.loc === w.plac[PYRAM] || w.loc === w.plac[EMRALD]);
    if (!hiddenPyramid && w.toting(j)) {
      carrying = true;
      break;
    }
    if (w.here(j)) treasureNearby = true;
  }
  if (carrying) {
    stealTreasure(w);
    return;
  }
  const lastTreasure =
    w.tally === w.tally2 + 1 &&
    !treasureNearby &&
    w.place[CHEST] === 0 &&
    w.here(LAMP) &&
    w.prop[LAMP] === 1;
  if (lastTreasure) {
    w.rspeak(186);
    w.move(CHEST, w.chloc);
    w.move(MESSAG, w.chloc2);
    retreatToHideaway(w);
    w.emit({ type: 'pirate', stole: false });
    return;
  }
  if (w.odloc[6] !== w.dloc[6] && w.pct(20)) {
    w.rspeak(127);
    w.emit({ type: 'pirate', stole: false });
  }
}

/** Label 6022: the pirate takes everything of value the player carries or has left in the room. */
function stealTreasure(w: World): void {
  w.rspeak(128);
  if (w.place[MESSAG] === 0) w.move(CHEST, w.chloc);
  w.move(MESSAG, w.chloc2);
  for (let j = 50; j <= MAXTRS; j++) {
    if (j === PYRAM && (w.loc === w.plac[PYRAM] || w.loc === w.plac[EMRALD])) continue;
    if (w.at(j) && w.fixed[j] === 0) w.carry(j, w.loc);
    if (w.toting(j)) w.drop(j, w.chloc);
  }
  retreatToHideaway(w);
  w.emit({ type: 'pirate', stole: true });
}

/** Label 6024 */
function retreatToHideaway(w: World): void {
  w.dloc[6] = w.chloc;
  w.odloc[6] = w.chloc;
  w.dseen[6] = false;
}

/** Labels 6030 to 83: tells the player how many dwarves are here and how the knives fared. */
function resolveAttack(w: World): number {
  if (w.dtotal === 0) return CONTINUE_TO_ROOM;
  w.emit({ type: 'dwarf-appears', count: w.dtotal });
  if (w.dtotal !== 1) {
    w.print(`There are ${w.dtotal} threatening little dwarves in the room with you.\n`);
  } else {
    w.rspeak(4);
  }
  if (w.attack === 0) return CONTINUE_TO_ROOM;
  if (w.dflag === 2) w.dflag = 3;
  if (w.attack !== 1) {
    w.print(`${w.attack} of them throw knives at you!\n`);
    w.k = 6;
  } else {
    w.rspeak(5);
    w.k = 52;
  }
  if (w.stick <= 1) {
    w.rspeak(w.k + w.stick);
    if (w.stick === 0) return CONTINUE_TO_ROOM;
  } else {
    w.print(`${w.stick} of them get you!\n`);
  }
  w.oldlc2 = w.loc;
  return PLAYER_DIED;
}
