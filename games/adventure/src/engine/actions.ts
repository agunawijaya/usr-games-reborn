/**
 * What the verbs do. Ports subr.c trsay(), trtake(), dropper(), trdrop(), tropen(), trkill(),
 * trtoss(), trfeed() and trfill(). Each returns the label of the Fortran the main loop continues
 * at (see labels.ts), exactly as the C functions return numbers.
 *
 * Adapted from the BSD adventure sources, Copyright (c) 1991, 1993 The Regents of the University
 * of California (BSD-3-Clause, see LICENSES/BSD-3-Clause-UCB.txt).
 */

import {
  AXE,
  BEAR,
  BIRD,
  BATTER,
  BOTTLE,
  CAGE,
  CHAIN,
  CHASM,
  CLAM,
  COINS,
  DOOR,
  DRAGON,
  DWARF,
  FOOD,
  GRATE,
  KEYS,
  LOCK,
  MAXTRS,
  NULL,
  OIL,
  OYSTER,
  PEARL,
  PILLOW,
  PLANT,
  RUG,
  SNAKE,
  THROW,
  TRIDNT,
  TROLL,
  TROLL2,
  VASE,
  VEND,
  WATER,
  ROD,
  ROD2,
} from './constants.ts';
import { getin, weq } from './io.ts';
import type { Routine } from './io.ts';
import { lookupUserWord } from './vocabulary.ts';
import { L } from './labels.ts';
import type { World } from './world.ts';

/** Ports subr.c trsay(): the player said something. */
export function trsay(w: World): number {
  if (w.wd2 !== '') w.wd1 = w.wd2;
  const i = lookupUserWord(w.wd1);
  if (i === 62 || i === 65 || i === 71 || i === 2025) {
    w.wd2 = '';
    w.obj = 0;
    return L.lookupWord;
  }
  w.print(`\nOkay, "${w.wd2}".\n`);
  return L.nextCommand;
}

/** Ports subr.c trtake(): pick something up (label 9010). */
export function trtake(w: World): number {
  if (w.toting(w.obj)) return L.speakSpk;
  w.spk = 25;
  if (w.obj === PLANT && (w.prop[PLANT] ?? 0) <= 0) w.spk = 115;
  if (w.obj === BEAR && w.prop[BEAR] === 1) w.spk = 169;
  if (w.obj === CHAIN && w.prop[BEAR] !== 0) w.spk = 170;
  if (w.fixed[w.obj] !== 0) return L.speakSpk;
  if (w.obj === WATER || w.obj === OIL) {
    if (w.here(BOTTLE) && w.liq() === w.obj) {
      w.obj = BOTTLE;
    } else {
      w.obj = BOTTLE;
      if (w.toting(BOTTLE) && w.prop[BOTTLE] === 1) return L.fill;
      if (w.prop[BOTTLE] !== 1) w.spk = 105;
      if (!w.toting(BOTTLE)) w.spk = 104;
      return L.speakSpk;
    }
  }
  if (w.holdng >= 7) {
    w.rspeak(92);
    return L.nextCommand;
  }
  if (w.obj === BIRD) {
    if (w.prop[BIRD] === 0) {
      if (w.toting(ROD)) {
        w.rspeak(26);
        return L.nextCommand;
      }
      if (!w.toting(CAGE)) {
        w.rspeak(27);
        return L.nextCommand;
      }
      w.prop[BIRD] = 1;
    }
  }
  if ((w.obj === BIRD || w.obj === CAGE) && w.prop[BIRD] !== 0) {
    const partner = BIRD + CAGE - w.obj;
    w.carry(partner, w.loc);
    w.emit({ type: 'took', object: partner });
  }
  w.carry(w.obj, w.loc);
  w.emit({ type: 'took', object: w.obj });
  w.k = w.liq();
  if (w.obj === BOTTLE && w.k !== 0) w.place[w.k] = -1;
  return L.okay;
}

/** Ports subr.c dropper(): puts the object down (label 9021). */
function dropper(w: World): number {
  w.k = w.liq();
  if (w.k === w.obj) w.obj = BOTTLE;
  if (w.obj === BOTTLE && w.k !== 0) w.place[w.k] = 0;
  if (w.obj === CAGE && w.prop[BIRD] !== 0) {
    w.drop(BIRD, w.loc);
    w.emit({ type: 'dropped', object: BIRD });
  }
  if (w.obj === BIRD) w.prop[BIRD] = 0;
  w.drop(w.obj, w.loc);
  w.emit({ type: 'dropped', object: w.obj });
  return L.nextCommand;
}

/** Ports subr.c trdrop(): drop, with what happens to a bird, a coin, a bear or a vase (label 9020). */
export function trdrop(w: World): number {
  if (w.toting(ROD2) && w.obj === ROD && !w.toting(ROD)) w.obj = ROD2;
  if (!w.toting(w.obj)) return L.speakSpk;
  if (w.obj === BIRD && w.here(SNAKE)) {
    w.rspeak(30);
    if (w.closed) return L.caught;
    w.dstroy(SNAKE);
    w.prop[SNAKE] = 1;
    return dropper(w);
  }
  if (w.obj === COINS && w.here(VEND)) {
    w.dstroy(COINS);
    w.drop(BATTER, w.loc);
    w.pspeak(BATTER, 0);
    return L.nextCommand;
  }
  if (w.obj === BIRD && w.at(DRAGON) && w.prop[DRAGON] === 0) {
    w.rspeak(154);
    w.dstroy(BIRD);
    w.prop[BIRD] = 0;
    if (w.place[SNAKE] === w.plac[SNAKE]) w.tally2--;
    return L.nextCommand;
  }
  if (w.obj === BEAR && w.at(TROLL)) {
    w.rspeak(163);
    w.move(TROLL, 0);
    w.move(TROLL + 100, 0);
    w.move(TROLL2, w.plac[TROLL] ?? 0);
    w.move(TROLL2 + 100, w.fixd[TROLL] ?? 0);
    w.juggle(CHASM);
    w.prop[TROLL] = 2;
    return dropper(w);
  }
  if (w.obj !== VASE || w.loc === w.plac[PILLOW]) {
    w.rspeak(54);
    return dropper(w);
  }
  w.prop[VASE] = 2;
  if (w.at(PILLOW)) w.prop[VASE] = 0;
  w.pspeak(VASE, (w.prop[VASE] ?? 0) + 1);
  if (w.prop[VASE] !== 0) w.fixed[VASE] = -1;
  return dropper(w);
}

/** Ports subr.c tropen(): open and lock (label 9040). */
export function tropen(w: World): number {
  if (w.obj === CLAM || w.obj === OYSTER) {
    w.k = w.obj === OYSTER ? 1 : 0;
    w.spk = 124 + w.k;
    if (w.toting(w.obj)) w.spk = 120 + w.k;
    if (!w.toting(TRIDNT)) w.spk = 122 + w.k;
    if (w.verb === LOCK) w.spk = 61;
    if (w.spk !== 124) return L.speakSpk;
    w.dstroy(CLAM);
    w.drop(OYSTER, w.loc);
    w.drop(PEARL, 105);
    return L.speakSpk;
  }
  if (w.obj === DOOR) w.spk = 111;
  if (w.obj === DOOR && w.prop[DOOR] === 1) w.spk = 54;
  if (w.obj === CAGE) w.spk = 32;
  if (w.obj === KEYS) w.spk = 55;
  if (w.obj === GRATE || w.obj === CHAIN) w.spk = 31;
  if (w.spk !== 31 || !w.here(KEYS)) return L.speakSpk;
  if (w.obj === CHAIN) return openOrLockChain(w);
  if (w.closng) {
    w.k = 130;
    if (!w.panic) w.clock2 = 15;
    w.panic = true;
    return L.speakK;
  }
  w.k = 34 + (w.prop[GRATE] ?? 0);
  w.prop[GRATE] = 1;
  if (w.verb === LOCK) w.prop[GRATE] = 0;
  w.k += 2 * (w.prop[GRATE] ?? 0);
  return L.speakK;
}

/** Label 9049 on: the bear's chain. */
function openOrLockChain(w: World): number {
  if (w.verb === LOCK) {
    w.spk = 172;
    if (w.prop[CHAIN] !== 0) w.spk = 34;
    if (w.loc !== w.plac[CHAIN]) w.spk = 173;
    if (w.spk !== 172) return L.speakSpk;
    w.prop[CHAIN] = 2;
    if (w.toting(CHAIN)) w.drop(CHAIN, w.loc);
    w.fixed[CHAIN] = -1;
    return L.speakSpk;
  }
  w.spk = 171;
  if (w.prop[BEAR] === 0) w.spk = 41;
  if (w.prop[CHAIN] === 0) w.spk = 37;
  if (w.spk !== 171) return L.speakSpk;
  w.prop[CHAIN] = 0;
  w.fixed[CHAIN] = 0;
  if (w.prop[BEAR] !== 3) w.prop[BEAR] = 2;
  w.fixed[BEAR] = 2 - (w.prop[BEAR] ?? 0);
  return L.speakSpk;
}

/**
 * Ports subr.c trkill(): attack something (label 9120). Asks the dragon question with a read
 * of its own, so this is a routine that can wait for the player.
 */
export function* trkill(w: World): Routine<number> {
  let i = 1;
  for (; i <= 5; i++) if (w.dloc[i] === w.loc && w.dflag >= 2) break;
  if (i === 6) i = 0;
  if (w.obj === 0) {
    if (i !== 0) w.obj = DWARF;
    if (w.here(SNAKE)) w.obj = w.obj * 100 + SNAKE;
    if (w.at(DRAGON) && w.prop[DRAGON] === 0) w.obj = w.obj * 100 + DRAGON;
    if (w.at(TROLL)) w.obj = w.obj * 100 + TROLL;
    if (w.here(BEAR) && w.prop[BEAR] === 0) w.obj = w.obj * 100 + BEAR;
    if (w.obj > 100) return L.whatObject;
    if (w.obj === 0) {
      if (w.here(BIRD) && w.verb !== THROW) w.obj = BIRD;
      if (w.here(CLAM) || w.here(OYSTER)) w.obj = 100 * w.obj + CLAM;
      if (w.obj > 100) return L.whatObject;
    }
  }
  if (w.obj === BIRD) {
    w.spk = 137;
    if (w.closed) return L.speakSpk;
    w.dstroy(BIRD);
    w.prop[BIRD] = 0;
    if (w.place[SNAKE] === w.plac[SNAKE]) w.tally2++;
    w.spk = 45;
  }
  if (w.obj === 0) w.spk = 44;
  if (w.obj === CLAM || w.obj === OYSTER) w.spk = 150;
  if (w.obj === SNAKE) w.spk = 46;
  if (w.obj === DWARF) w.spk = 49;
  if (w.obj === DWARF && w.closed) return L.caught;
  if (w.obj === DRAGON) w.spk = 147;
  if (w.obj === TROLL) w.spk = 157;
  if (w.obj === BEAR) w.spk = 165 + Math.trunc(((w.prop[BEAR] ?? 0) + 1) / 2);
  if (w.obj !== DRAGON || w.prop[DRAGON] !== 0) return L.speakSpk;
  w.rspeak(49);
  w.verb = 0;
  w.obj = 0;
  w.atCommandPrompt = false;
  const reply: string = yield 'command';
  getin(w, reply);
  if (!weq(w.wd1, 'y') && !weq(w.wd1, 'yes')) return L.startTurn;
  w.pspeak(DRAGON, 1);
  w.prop[DRAGON] = 2;
  w.prop[RUG] = 0;
  w.k = Math.trunc(((w.plac[DRAGON] ?? 0) + (w.fixd[DRAGON] ?? 0)) / 2);
  w.move(DRAGON + 100, -1);
  w.move(RUG + 100, 0);
  w.move(DRAGON, w.k);
  w.move(RUG, w.k);
  for (w.obj = 1; w.obj <= 100; w.obj++) {
    if (w.place[w.obj] === w.plac[DRAGON] || w.place[w.obj] === w.fixd[DRAGON]) {
      w.move(w.obj, w.k);
    }
  }
  w.loc = w.k;
  w.k = NULL;
  return L.march;
}

/** Ports subr.c trtoss(): throw (label 9170). */
export function trtoss(w: World): number {
  if (w.toting(ROD2) && w.obj === ROD && !w.toting(ROD)) w.obj = ROD2;
  if (!w.toting(w.obj)) return L.speakSpk;
  if (w.obj >= 50 && w.obj <= MAXTRS && w.at(TROLL)) {
    w.spk = 159;
    w.drop(w.obj, 0);
    w.move(TROLL, 0);
    w.move(TROLL + 100, 0);
    w.drop(TROLL2, w.plac[TROLL] ?? 0);
    w.drop(TROLL2 + 100, w.fixd[TROLL] ?? 0);
    w.juggle(CHASM);
    return L.speakSpk;
  }
  if (w.obj === FOOD && w.here(BEAR)) {
    w.obj = BEAR;
    return L.feed;
  }
  if (w.obj !== AXE) return L.dropIt;
  for (let i = 1; i <= 5; i++) {
    if (w.dloc[i] !== w.loc) continue;
    w.spk = 48;
    if (w.ran(3) === 0) {
      w.emit({ type: 'dwarf-dodged' });
      return axeLandsAndCarriesOn(w);
    }
    w.dseen[i] = false;
    w.dloc[i] = 0;
    w.spk = 47;
    w.dkill++;
    if (w.dkill === 1) w.spk = 149;
    w.emit({ type: 'dwarf-killed' });
    return axeLandsAndCarriesOn(w);
  }
  w.spk = 152;
  if (w.at(DRAGON) && w.prop[DRAGON] === 0) return axeLandsAndCarriesOn(w);
  w.spk = 158;
  if (w.at(TROLL)) return axeLandsAndCarriesOn(w);
  if (w.here(BEAR) && w.prop[BEAR] === 0) {
    w.spk = 164;
    w.drop(AXE, w.loc);
    w.fixed[AXE] = -1;
    w.prop[AXE] = 1;
    w.juggle(BEAR);
    return L.speakSpk;
  }
  w.obj = 0;
  return L.kill;
}

/** Label 9175: the axe falls where the player stands and the player's turn ends with a null move. */
function axeLandsAndCarriesOn(w: World): number {
  w.rspeak(w.spk);
  w.drop(AXE, w.loc);
  w.emit({ type: 'dropped', object: AXE });
  w.k = NULL;
  return L.march;
}

/** Ports subr.c trfeed(): feed something (label 9210). */
export function trfeed(w: World): number {
  if (w.obj === BIRD) {
    w.spk = 100;
    return L.speakSpk;
  }
  if (w.obj === SNAKE || w.obj === DRAGON || w.obj === TROLL) {
    w.spk = 102;
    if (w.obj === DRAGON && w.prop[DRAGON] !== 0) w.spk = 110;
    if (w.obj === TROLL) w.spk = 182;
    if (w.obj !== SNAKE || w.closed || !w.here(BIRD)) return L.speakSpk;
    w.spk = 101;
    w.dstroy(BIRD);
    w.prop[BIRD] = 0;
    w.tally2++;
    return L.speakSpk;
  }
  if (w.obj === DWARF) {
    if (!w.here(FOOD)) return L.speakSpk;
    w.spk = 103;
    w.dflag++;
    return L.speakSpk;
  }
  if (w.obj === BEAR) {
    if (w.prop[BEAR] === 0) w.spk = 102;
    if (w.prop[BEAR] === 3) w.spk = 110;
    if (!w.here(FOOD)) return L.speakSpk;
    w.dstroy(FOOD);
    w.prop[BEAR] = 1;
    w.fixed[AXE] = 0;
    w.prop[AXE] = 0;
    w.spk = 168;
    return L.speakSpk;
  }
  w.spk = 14;
  return L.speakSpk;
}

/** Ports subr.c trfill(): fill the bottle or the vase (label 9220). */
export function trfill(w: World): number {
  if (w.obj === VASE) {
    w.spk = 29;
    if (w.liqloc(w.loc) === 0) w.spk = 144;
    if (w.liqloc(w.loc) === 0 || !w.toting(VASE)) return L.speakSpk;
    w.rspeak(145);
    w.prop[VASE] = 2;
    w.fixed[VASE] = -1;
    return L.dropIt;
  }
  if (w.obj !== 0 && w.obj !== BOTTLE) return L.speakSpk;
  if (w.obj === 0 && !w.here(BOTTLE)) return L.whatObject;
  w.spk = 107;
  if (w.liqloc(w.loc) === 0) w.spk = 106;
  if (w.liq() !== 0) w.spk = 105;
  if (w.spk !== 107) return L.speakSpk;
  w.prop[BOTTLE] = Math.trunc(((w.cond[w.loc] ?? 0) % 4) / 2) * 2;
  w.k = w.liq();
  if (w.toting(BOTTLE)) w.place[w.k] = -1;
  if (w.k === OIL) w.spk = 108;
  return L.speakSpk;
}
