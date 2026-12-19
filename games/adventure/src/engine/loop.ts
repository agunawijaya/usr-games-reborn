/**
 * The turn loop. Ports main.c main(): the command loop and every label of the Fortran it jumps
 * between. The C code is one long function of `goto`s; here each label is a `case` of one
 * `switch (label)`, and a jump is "set the label and go round again". Label numbers are the C's.
 *
 * Adapted from the BSD adventure sources, Copyright (c) 1991, 1993 The Regents of the University
 * of California (BSD-3-Clause, see LICENSES/BSD-3-Clause-UCB.txt).
 */

import { actionDefaults, longDescriptions, messages, shortDescriptions } from '../data/index.ts';
import { trdrop, trfeed, trfill, trkill, trsay, trtake, trtoss, tropen } from './actions.ts';
import {
  BATTER,
  BEAR,
  BIRD,
  BOTTLE,
  CLAM,
  CHAIN,
  DOOR,
  DPRSSN,
  DRAGON,
  DWARF,
  EGGS,
  ENTRNC,
  FIND,
  FISSUR,
  FOOD,
  GRATE,
  INVENT,
  KNIFE,
  LAMP,
  MAGZIN,
  MESSAG,
  MIRROR,
  NUGGET,
  NULL,
  OIL,
  OYSTER,
  PLANT,
  PLANT2,
  ROD,
  ROD2,
  RUG,
  SAY,
  SNAKE,
  STEPS,
  TABLET,
  TROLL,
  VASE,
  WATER,
} from './constants.ts';
import { caveclose, closing, computeScore, die, done, doneByDwarves } from './endgame.ts';
import { CONTINUE_TO_ROOM, fdwarf, PLAYER_DIED } from './dwarves.ts';
import { checkhints } from './hints.ts';
import { getin, weq, yes } from './io.ts';
import type { Routine } from './io.ts';
import { L } from './labels.ts';
import { BRIDGE_COLLAPSED, march } from './motion.ts';
import { lookupKnownWord, lookupUserWord, WordKind } from './vocabulary.ts';
import type { World } from './world.ts';

/** Where in the loop a restored game picks up: just before the command is read (2605 of the Fortran). */
export const READ_COMMAND_LINE = 2607;

/** Labels that only the verb tables use (main.c): the entry points of the "with object" switch. */
const TAKE = 9010;
const OPEN_OR_LOCK = 9040;
const LAMP_ON = 9070;
const LAMP_OFF = 9080;
const WAVE = 9090;
const POUR_LIQUID = 9130;
const EAT = 9140;
const DRINK = 9150;
const RUB = 9160;
const FIND_OR_INVENT = 9190;
const BLAST = 9230;
const READ = 9270;
const BREAK = 9280;
const WAKE = 9290;
const EAT_FOOD = 8142;
const OBJECT_NOT_HERE = 5190;
const WORD_IS_OBJECT = 5000;
const OBJECT_IS_HERE = 5010;
const OBJECT_NOT_AT_HAND = 5100;
const SWAP_WORDS = 2800;
const AFTER_SWAP = 2610;
const ANSWER_COMMAND = 4000;
const VERB_WITH_OBJECT = 4090;
const TURN_BODY = 19999;
const SAY_WORD = 9030;

/** main.c's `case` numbers for verbs (the second column of the vocabulary's action words). */
const VERB = {
  take: 1,
  drop: 2,
  say: 3,
  open: 4,
  nothing: 5,
  lock: 6,
  on: 7,
  off: 8,
  wave: 9,
  calm: 10,
  walk: 11,
  kill: 12,
  pour: 13,
  eat: 14,
  drink: 15,
  rub: 16,
  toss: 17,
  quit: 18,
  find: 19,
  invent: 20,
  feed: 21,
  fill: 22,
  blast: 23,
  score: 24,
  foo: 25,
  brief: 26,
  read: 27,
  break: 28,
  wake: 29,
  suspend: 30,
  hours: 31,
} as const;

/** Verbs that simply say their default message when given an object (main.c, the `case 10 ...` group). */
const MESSAGE_ONLY_VERBS: readonly number[] = [
  VERB.calm,
  VERB.walk,
  VERB.quit,
  VERB.score,
  VERB.foo,
  VERB.brief,
  VERB.suspend,
  VERB.hours,
];

/** Verbs that, typed alone, ask "<verb> what?" (the group of `case`s that fall to label 8000). */
const VERBS_THAT_ASK_WHAT: readonly number[] = [
  VERB.drop,
  VERB.say,
  VERB.wave,
  VERB.calm,
  VERB.walk,
  VERB.rub,
  VERB.toss,
  VERB.find,
  VERB.feed,
  VERB.break,
  VERB.wake,
];

/** Where the verb, given an object, continues (the `switch (verb)` at label 4090). */
function labelForVerbWithObject(verb: number): number {
  switch (verb) {
    case VERB.take:
      return TAKE;
    case VERB.drop:
      return L.dropIt;
    case VERB.say:
      return SAY_WORD;
    case VERB.open:
    case VERB.lock:
      return OPEN_OR_LOCK;
    case VERB.nothing:
      return L.okay;
    case VERB.on:
      return LAMP_ON;
    case VERB.off:
      return LAMP_OFF;
    case VERB.wave:
      return WAVE;
    case VERB.kill:
      return L.kill;
    case VERB.pour:
      return POUR_LIQUID;
    case VERB.eat:
      return EAT;
    case VERB.drink:
      return DRINK;
    case VERB.rub:
      return RUB;
    case VERB.toss:
      return L.toss;
    case VERB.find:
    case VERB.invent:
      return FIND_OR_INVENT;
    case VERB.feed:
      return L.feed;
    case VERB.fill:
      return L.fill;
    case VERB.blast:
      return BLAST;
    case VERB.read:
      return READ;
    case VERB.break:
      return BREAK;
    case VERB.wake:
      return WAKE;
    default:
      if (MESSAGE_ONLY_VERBS.includes(verb)) return L.speakSpk;
      throw new Error('fatal bug 24: unknown verb');
  }
}

/** The whole game after the opening question. `startAt` is a label: the top of the loop, or the command read. */
export function* playGame(w: World, startAt: number): Routine<void> {
  let label = startAt;
  for (;;) {
    switch (label) {
      case L.top: {
        if (w.newloc < 9 && w.newloc !== 0 && w.closng) {
          w.rspeak(130);
          w.newloc = w.loc;
          if (!w.panic) w.clock2 = 15;
          w.panic = true;
        }
        const outcome = fdwarf(w);
        if (outcome === PLAYER_DIED) yield* die(w, 99, 'knife');
        else if (outcome !== CONTINUE_TO_ROOM) throw new Error('fatal bug: fdwarf outcome');
        label = L.describe;
        continue;
      }

      case L.describe: {
        if (w.loc === 0) yield* die(w, 99, 'fall');
        announceMove(w);
        let text = shortDescriptions[w.loc];
        if ((w.abb[w.loc] ?? 0) % w.abbnum === 0) text = undefined;
        if (text === undefined) text = longDescriptions[w.loc];
        if (!w.forced(w.loc) && w.dark()) {
          if (w.wzdark && w.pct(35)) {
            yield* die(w, 90, 'pit');
            label = L.describe;
            continue;
          }
          text = messages[16];
        }
        if (w.toting(BEAR)) w.rspeak(141);
        w.speakText(text);
        w.k = 1;
        if (w.forced(w.loc)) {
          w.motionWord = '';
          label = L.march;
          continue;
        }
        if (w.loc === 33 && w.pct(25) && !w.closng) w.rspeak(8);
        if (!w.dark()) {
          w.abb[w.loc] = (w.abb[w.loc] ?? 0) + 1;
          describeObjectsHere(w);
        }
        label = L.nextCommand;
        continue;
      }

      case L.okay:
        w.k = 54;
        label = L.speakK;
        continue;

      case L.speakK:
        w.spk = w.k;
        label = L.speakSpk;
        continue;

      case L.speakSpk:
        w.rspeak(w.spk);
        label = L.nextCommand;
        continue;

      case L.nextCommand:
        w.verb = 0;
        w.obj = 0;
        label = L.readCommand;
        continue;

      case L.readCommand: {
        yield* checkhints(w);
        if (w.closed) {
          if ((w.prop[OYSTER] ?? 0) < 0 && w.toting(OYSTER)) w.pspeak(OYSTER, 1);
          for (let i = 1; i < 100; i++) {
            if (w.toting(i) && (w.prop[i] ?? 0) < 0) w.prop[i] = -1 - (w.prop[i] ?? 0);
          }
        }
        w.wzdark = w.dark();
        if (w.knfloc > 0 && w.knfloc !== w.loc) w.knfloc = 1;
        label = READ_COMMAND_LINE;
        continue;
      }

      case READ_COMMAND_LINE: {
        w.atCommandPrompt = true;
        const line: string = yield 'command';
        w.atCommandPrompt = false;
        getin(w, line);
        label = L.startTurn;
        continue;
      }

      case L.startTurn: {
        w.foobar = -w.foobar;
        if (w.foobar > 0) w.foobar = 0;
        w.turns++;
        if (w.verb === SAY && w.wd2 !== '') w.verb = 0;
        if (w.verb === SAY) {
          label = VERB_WITH_OBJECT;
          continue;
        }
        if (w.tally === 0 && w.loc >= 15 && w.loc !== 33) w.clock1--;
        if (w.clock1 === 0) {
          closing(w);
          label = TURN_BODY;
          continue;
        }
        if (w.clock1 < 0) w.clock2--;
        if (w.clock2 === 0) {
          caveclose(w);
          label = L.top;
          continue;
        }
        label = tickLamp(w);
        continue;
      }

      case TURN_BODY: {
        w.k = 43;
        if (w.liqloc(w.loc) === WATER) w.k = 70;
        if (weq(w.wd1, 'enter') && (weq(w.wd2, 'strea') || weq(w.wd2, 'water'))) {
          label = L.speakK;
          continue;
        }
        if (weq(w.wd1, 'enter') && w.wd2 !== '') {
          label = SWAP_WORDS;
          continue;
        }
        const waterOrOilOnPlantOrDoor =
          (weq(w.wd1, 'water') || weq(w.wd1, 'oil')) && (weq(w.wd2, 'plant') || weq(w.wd2, 'door'));
        if (waterOrOilOnPlantOrDoor && w.at(lookupKnownWord(w.wd2, WordKind.Object))) {
          w.wd2 = 'pour';
        }
        label = AFTER_SWAP;
        continue;
      }

      case AFTER_SWAP:
        if (weq(w.wd1, 'west') && ++w.iwest === 10) w.rspeak(17);
        label = L.lookupWord;
        continue;

      case L.lookupWord: {
        const code = lookupUserWord(w.wd1);
        if (code === -1) {
          w.spk = 60;
          if (w.pct(20)) w.spk = 61;
          if (w.pct(20)) w.spk = 13;
          w.rspeak(w.spk);
          label = L.readCommand;
          continue;
        }
        w.k = code % 1000;
        w.kq = Math.trunc(code / 1000) + 1;
        switch (w.kq) {
          case 1:
            w.motionWord = w.wd1;
            label = L.march;
            break;
          case 2:
            label = WORD_IS_OBJECT;
            break;
          case 3:
            label = ANSWER_COMMAND;
            break;
          case 4:
            label = L.speakK;
            break;
          default:
            throw new Error('fatal bug 22: unknown word kind');
        }
        continue;
      }

      case L.march: {
        const outcome = march(w);
        if (outcome === BRIDGE_COLLAPSED) {
          yield* die(w, 99, 'bridge');
          label = L.describe;
        } else {
          label = L.top;
        }
        continue;
      }

      case SWAP_WORDS:
        w.wd1 = w.wd2;
        w.wd2 = '';
        label = AFTER_SWAP;
        continue;

      case ANSWER_COMMAND:
        w.verb = w.k;
        w.spk = actionDefaults[w.verb] ?? 0;
        if (w.wd2 !== '' && w.verb !== SAY) {
          label = SWAP_WORDS;
          continue;
        }
        if (w.verb === SAY) w.obj = w.wd2.charCodeAt(0) || 0;
        label = w.obj !== 0 ? VERB_WITH_OBJECT : yield* verbWithoutObject(w);
        continue;

      case L.whatObject:
        w.print(`${w.wd1} what?\n`);
        w.obj = 0;
        label = L.readCommand;
        continue;

      case VERB_WITH_OBJECT:
        label = labelForVerbWithObject(w.verb);
        continue;

      case TAKE:
        label = trtake(w);
        continue;

      case L.dropIt: {
        const outcome = trdrop(w);
        if (outcome === L.caught) doneByDwarves(w);
        label = outcome;
        continue;
      }

      case SAY_WORD:
        label = trsay(w);
        continue;

      case OPEN_OR_LOCK:
        label = tropen(w);
        continue;

      case LAMP_ON:
        if (!w.here(LAMP)) {
          label = L.speakSpk;
          continue;
        }
        w.spk = 184;
        if (w.limit < 0) {
          label = L.speakSpk;
          continue;
        }
        w.prop[LAMP] = 1;
        w.rspeak(39);
        w.emit({ type: 'lamp', state: 'on' });
        label = w.wzdark ? L.describe : L.nextCommand;
        continue;

      case LAMP_OFF:
        if (!w.here(LAMP)) {
          label = L.speakSpk;
          continue;
        }
        w.prop[LAMP] = 0;
        w.rspeak(40);
        w.emit({ type: 'lamp', state: 'off' });
        if (w.dark()) w.rspeak(16);
        label = L.nextCommand;
        continue;

      case WAVE:
        if (!w.toting(w.obj) && (w.obj !== ROD || !w.toting(ROD2))) w.spk = 29;
        if (w.obj !== ROD || !w.at(FISSUR) || !w.toting(w.obj) || w.closng) {
          label = L.speakSpk;
          continue;
        }
        w.prop[FISSUR] = 1 - (w.prop[FISSUR] ?? 0);
        w.pspeak(FISSUR, 2 - (w.prop[FISSUR] ?? 0));
        label = L.nextCommand;
        continue;

      case L.kill: {
        const outcome = yield* trkill(w);
        if (outcome === L.caught) doneByDwarves(w);
        label = outcome;
        continue;
      }

      case POUR_LIQUID:
        label = pour(w);
        continue;

      case EAT:
        if (w.obj === FOOD) {
          label = EAT_FOOD;
          continue;
        }
        if (isCreature(w.obj)) w.spk = 71;
        label = L.speakSpk;
        continue;

      case EAT_FOOD:
        w.dstroy(FOOD);
        w.spk = 72;
        label = L.speakSpk;
        continue;

      case DRINK:
        label = drink(w);
        continue;

      case RUB:
        if (w.obj !== LAMP) w.spk = 76;
        label = L.speakSpk;
        continue;

      case L.toss:
        label = trtoss(w);
        continue;

      case FIND_OR_INVENT:
        label = findObject(w);
        continue;

      case L.feed:
        label = trfeed(w);
        continue;

      case L.fill:
        label = trfill(w);
        continue;

      case BLAST:
        if ((w.prop[ROD2] ?? 0) < 0 || !w.closed) {
          label = L.speakSpk;
          continue;
        }
        w.bonus = 133;
        if (w.loc === 115) w.bonus = 134;
        if (w.here(ROD2)) w.bonus = 135;
        w.rspeak(w.bonus);
        return done(w, 2);

      case READ:
        label = yield* readIt(w);
        continue;

      case BREAK:
        label = breakIt(w);
        continue;

      case WAKE:
        if (w.obj !== DWARF || !w.closed) {
          label = L.speakSpk;
          continue;
        }
        w.rspeak(199);
        return doneByDwarves(w);

      case WORD_IS_OBJECT:
        w.obj = w.k;
        label = w.fixed[w.k] !== w.loc && !w.here(w.k) ? OBJECT_NOT_AT_HAND : OBJECT_IS_HERE;
        continue;

      case OBJECT_IS_HERE:
        if (w.wd2 !== '') label = SWAP_WORDS;
        else if (w.verb !== 0) label = VERB_WITH_OBJECT;
        else {
          w.print(`What do you want to do with the ${w.wd1}?\n`);
          label = L.readCommand;
        }
        continue;

      case OBJECT_NOT_AT_HAND:
        label = objectNotAtHand(w);
        continue;

      case OBJECT_NOT_HERE:
        if ((w.verb === FIND || w.verb === INVENT) && w.wd2 === '') {
          label = OBJECT_IS_HERE;
        } else {
          w.print(`I see no ${w.wd1} here\n`);
          label = L.nextCommand;
        }
        continue;

      default:
        throw new Error(`fatal bug: no such label ${label}`);
    }
  }
}

/** Tells the renderer about a change of place, once per change (the C code has no such notion). */
function announceMove(w: World): void {
  if (w.announcedLoc === w.loc) return;
  w.emit({ type: 'moved', from: w.announcedLoc, to: w.loc, word: w.motionWord });
  w.announcedLoc = w.loc;
}

/** Labels 2004 to 2008: say what lies in the room. */
function describeObjectsHere(w: World): void {
  for (let i = w.atloc[w.loc] ?? 0; i !== 0; i = w.links[i] ?? 0) {
    w.obj = i > 100 ? i - 100 : i;
    if (w.obj === STEPS && w.toting(NUGGET)) continue;
    if ((w.prop[w.obj] ?? 0) < 0) {
      if (w.closed) continue;
      w.prop[w.obj] = 0;
      if (w.obj === RUG || w.obj === CHAIN) w.prop[w.obj] = 1;
      w.tally--;
      if (w.tally === w.tally2 && w.tally !== 0 && w.limit > 35) w.limit = 35;
    }
    let state = w.prop[w.obj] ?? 0;
    if (w.obj === STEPS && w.loc === w.fixed[STEPS]) state = 1;
    w.pspeak(w.obj, state);
  }
}

/** Labels 12000 to 12200: the lamp burns down. Returns the label to continue at (always 19999). */
function tickLamp(w: World): number {
  if (w.prop[LAMP] === 1) w.limit--;
  if (w.limit <= 30 && w.here(BATTER) && w.prop[BATTER] === 0 && w.here(LAMP)) {
    w.rspeak(188);
    w.prop[BATTER] = 1;
    if (w.toting(BATTER)) w.drop(BATTER, w.loc);
    w.limit += 2500;
    w.lmwarn = false;
    return TURN_BODY;
  }
  if (w.limit === 0) {
    w.limit = -1;
    w.prop[LAMP] = 0;
    w.rspeak(184);
    w.emit({ type: 'lamp', state: 'out' });
    return TURN_BODY;
  }
  if (w.limit < 0 && w.loc <= 8) {
    w.rspeak(185);
    w.gaveup = true;
    done(w, 2);
  }
  if (w.limit <= 30) {
    if (w.lmwarn || !w.here(LAMP)) return TURN_BODY;
    w.lmwarn = true;
    w.spk = 187;
    if (w.place[BATTER] === 0) w.spk = 183;
    if (w.prop[BATTER] === 1) w.spk = 189;
    w.rspeak(w.spk);
    w.emit({ type: 'lamp', state: 'low' });
  }
  return TURN_BODY;
}

function isCreature(obj: number): boolean {
  return (
    obj === BIRD ||
    obj === SNAKE ||
    obj === CLAM ||
    obj === OYSTER ||
    obj === DWARF ||
    obj === DRAGON ||
    obj === TROLL ||
    obj === BEAR
  );
}

/** Label 9130: pour. */
function pour(w: World): number {
  if (w.obj === BOTTLE || w.obj === 0) w.obj = w.liq();
  if (w.obj === 0) return L.whatObject;
  if (!w.toting(w.obj)) return L.speakSpk;
  w.spk = 78;
  if (w.obj !== OIL && w.obj !== WATER) return L.speakSpk;
  w.prop[BOTTLE] = 1;
  w.place[w.obj] = 0;
  w.spk = 77;
  if (!(w.at(PLANT) || w.at(DOOR))) return L.speakSpk;
  if (w.at(DOOR)) {
    w.prop[DOOR] = w.obj === OIL ? 1 : 0;
    w.spk = 113 + (w.prop[DOOR] ?? 0);
    return L.speakSpk;
  }
  w.spk = 112;
  if (w.obj !== WATER) return L.speakSpk;
  w.pspeak(PLANT, (w.prop[PLANT] ?? 0) + 1);
  w.prop[PLANT] = ((w.prop[PLANT] ?? 0) + 2) % 6;
  w.prop[PLANT2] = Math.trunc((w.prop[PLANT] ?? 0) / 2);
  w.k = NULL;
  return L.march;
}

/** Label 9150: drink. */
function drink(w: World): number {
  if (w.obj === 0 && w.liqloc(w.loc) !== WATER && (w.liq() !== WATER || !w.here(BOTTLE))) {
    return L.whatObject;
  }
  if (w.obj !== 0 && w.obj !== WATER) w.spk = 110;
  if (w.spk === 110 || w.liq() !== WATER || !w.here(BOTTLE)) return L.speakSpk;
  w.prop[BOTTLE] = 1;
  w.place[WATER] = 0;
  w.spk = 74;
  return L.speakSpk;
}

/** Label 9190: find or inventory of an object. */
function findObject(w: World): number {
  if (w.at(w.obj) || (w.liq() === w.obj && w.at(BOTTLE)) || w.k === w.liqloc(w.loc)) w.spk = 94;
  for (let i = 1; i <= 5; i++) {
    if (w.dloc[i] === w.loc && w.dflag >= 2 && w.obj === DWARF) w.spk = 94;
  }
  if (w.closed) w.spk = 138;
  if (w.toting(w.obj)) w.spk = 24;
  return L.speakSpk;
}

/** Label 9270: read. */
function* readIt(w: World): Routine<number> {
  if (w.dark()) return OBJECT_NOT_HERE;
  if (w.obj === MAGZIN) w.spk = 190;
  if (w.obj === TABLET) w.spk = 196;
  if (w.obj === MESSAG) w.spk = 191;
  if (w.obj === OYSTER && w.hinted[2] && w.toting(OYSTER)) w.spk = 194;
  if (w.obj !== OYSTER || w.hinted[2] || !w.toting(OYSTER) || !w.closed) return L.speakSpk;
  w.hinted[2] = yield* yes(w, 192, 193, 54);
  return L.nextCommand;
}

/** Label 9280: break. */
function breakIt(w: World): number {
  if (w.obj === MIRROR) w.spk = 148;
  if (w.obj === VASE && w.prop[VASE] === 0) {
    w.spk = 198;
    if (w.toting(VASE)) w.drop(VASE, w.loc);
    w.prop[VASE] = 2;
    w.fixed[VASE] = -1;
    return L.speakSpk;
  }
  if (w.obj !== MIRROR || !w.closed) return L.speakSpk;
  w.rspeak(197);
  return doneByDwarves(w);
}

/** Labels 5100 to 5140: the player named something that is not within reach. */
function objectNotAtHand(w: World): number {
  if (w.k === GRATE) {
    if (w.loc === 1 || w.loc === 4 || w.loc === 7) w.k = DPRSSN;
    if (w.loc > 9 && w.loc < 15) w.k = ENTRNC;
    if (w.k !== GRATE) {
      w.motionWord = w.wd1;
      return L.march;
    }
  }
  if (w.k === DWARF) {
    for (let i = 1; i <= 5; i++) {
      if (w.dloc[i] === w.loc && w.dflag >= 2) return OBJECT_IS_HERE;
    }
  }
  if ((w.liq() === w.k && w.here(BOTTLE)) || w.k === w.liqloc(w.loc)) return OBJECT_IS_HERE;
  if (w.obj === PLANT && w.at(PLANT2) && w.prop[PLANT2] !== 0) {
    w.obj = PLANT2;
    return OBJECT_IS_HERE;
  }
  if (w.obj === KNIFE && w.knfloc === w.loc) {
    w.knfloc = -1;
    w.spk = 116;
    return L.speakSpk;
  }
  if (w.obj === ROD && w.here(ROD2)) {
    w.obj = ROD2;
    return OBJECT_IS_HERE;
  }
  return OBJECT_NOT_HERE;
}

/**
 * Labels 4000 to 8310: an action word typed with no object. Returns the label to continue at;
 * many verbs want an object and ask "<word> what?" (label 8000).
 */
function* verbWithoutObject(w: World): Routine<number> {
  const verb = w.verb;
  if (VERBS_THAT_ASK_WHAT.includes(verb)) return L.whatObject;
  switch (verb) {
    case VERB.take:
      return takeWhatIsHere(w);
    case VERB.open:
    case VERB.lock:
      return openOrLockWhatIsHere(w);
    case VERB.nothing:
      return L.okay;
    case VERB.on:
      return LAMP_ON;
    case VERB.off:
      return LAMP_OFF;
    case VERB.kill:
      return L.kill;
    case VERB.pour:
      return POUR_LIQUID;
    case VERB.eat:
      return w.here(FOOD) ? EAT_FOOD : L.whatObject;
    case VERB.drink:
      return DRINK;
    case VERB.quit:
      w.gaveup = yield* yes(w, 22, 54, 54);
      if (w.gaveup) done(w, 2);
      return L.nextCommand;
    case VERB.invent:
      return listInventory(w);
    case VERB.fill:
      return L.fill;
    case VERB.blast:
      return BLAST;
    case VERB.score:
      return yield* askScore(w);
    case VERB.foo:
      return sayMagicWord(w);
    case VERB.brief:
      w.spk = 156;
      w.abbnum = 10000;
      w.detail = 3;
      return L.speakSpk;
    case VERB.read:
      return readWhatIsHere(w);
    case VERB.suspend:
      w.spk = 201;
      return L.speakSpk;
    case VERB.hours:
      w.print('Colossal cave is closed 9am-5pm Mon through Fri except holidays.\n');
      return L.nextCommand;
    default:
      throw new Error('fatal bug 23: unknown verb');
  }
}

/** Label 8010: "take" alone takes the one thing in the room. */
function takeWhatIsHere(w: World): number {
  const first = w.atloc[w.loc] ?? 0;
  if (first === 0 || (w.links[first] ?? 0) !== 0) return L.whatObject;
  for (let i = 1; i <= 5; i++) if (w.dloc[i] === w.loc && w.dflag >= 2) return L.whatObject;
  w.obj = first;
  return TAKE;
}

/** Label 8040: "open" or "lock" alone picks the obvious thing. */
function openOrLockWhatIsHere(w: World): number {
  w.spk = 28;
  if (w.here(CLAM)) w.obj = CLAM;
  if (w.here(OYSTER)) w.obj = OYSTER;
  if (w.at(DOOR)) w.obj = DOOR;
  if (w.at(GRATE)) w.obj = GRATE;
  if (w.obj !== 0 && w.here(CHAIN)) return L.whatObject;
  if (w.here(CHAIN)) w.obj = CHAIN;
  return w.obj === 0 ? L.speakSpk : OPEN_OR_LOCK;
}

/** Label 8200: inventory. */
function listInventory(w: World): number {
  w.spk = 98;
  for (let i = 1; i <= 100; i++) {
    if (i === BEAR || !w.toting(i)) continue;
    if (w.spk === 98) w.rspeak(99);
    w.blklin = false;
    w.pspeak(i, -1);
    w.blklin = true;
    w.spk = 0;
  }
  if (w.toting(BEAR)) w.spk = 141;
  return L.speakSpk;
}

/** Label 8240: "score" tells the score and asks whether to quit. */
function* askScore(w: World): Routine<number> {
  w.scorng = true;
  const { score, max } = computeScore(w);
  w.print(`If you were to quit now, you would score ${score} out of a possible ${max}.`);
  w.scorng = false;
  w.emit({ type: 'scored', score, max });
  w.gaveup = yield* yes(w, 143, 54, 54);
  if (w.gaveup) done(w, 2);
  return L.nextCommand;
}

/** Label 8250: the magic words, which must be said in order. */
function sayMagicWord(w: World): number {
  w.k = lookupKnownWord(w.wd1, WordKind.Message);
  w.spk = 42;
  if (w.foobar !== 1 - w.k) {
    if (w.foobar !== 0) w.spk = 151;
    return L.speakSpk;
  }
  w.foobar = w.k;
  w.emit({ type: 'magic', word: w.wd1 });
  if (w.k !== 4) return L.okay;
  w.foobar = 0;
  const eggsHome = w.place[EGGS] === w.plac[EGGS] || (w.toting(EGGS) && w.loc === w.plac[EGGS]);
  if (eggsHome) return L.speakSpk;
  if (w.place[EGGS] === 0 && w.place[TROLL] === 0 && w.prop[TROLL] === 0) w.prop[TROLL] = 1;
  w.k = 2;
  if (w.here(EGGS)) w.k = 1;
  if (w.loc === w.plac[EGGS]) w.k = 0;
  w.move(EGGS, w.plac[EGGS] ?? 0);
  w.pspeak(EGGS, w.k);
  return L.nextCommand;
}

/** Label 8270: "read" alone reads the one thing that can be read here. */
function readWhatIsHere(w: World): number {
  if (w.here(MAGZIN)) w.obj = MAGZIN;
  if (w.here(TABLET)) w.obj = w.obj * 100 + TABLET;
  if (w.here(MESSAG)) w.obj = w.obj * 100 + MESSAG;
  if (w.closed && w.toting(OYSTER)) w.obj = OYSTER;
  if (w.obj > 100 || w.obj === 0 || w.dark()) return L.whatObject;
  return READ;
}
