/**
 * The game's state and the small routines every other part leans on: the globals of hdr.h and
 * init.c, the object bookkeeping of vocab.c (carry, drop, move, put, dstroy, juggle), the
 * predicates of subr.c (toting, here, at, liq, dark ...) and the message printers of io.c.
 *
 * Adapted from the BSD adventure sources, Copyright (c) 1991, 1993 The Regents of the University
 * of California (BSD-3-Clause, see LICENSES/BSD-3-Clause-UCB.txt).
 */

import {
  hints as hintTable,
  locationConditionMasks,
  longDescriptions,
  magicMessages,
  messages as extractedMessages,
  objectLocations,
  objects,
  travel,
} from '../data/index.ts';
import type { TravelEntry } from '../data/index.ts';
import {
  BOTTLE,
  CHEST_HIDEAWAY,
  DWARF_ALTERNATE_START,
  FIRST_TREASURE,
  HINT_SLOTS,
  LAMP,
  LINK_SLOTS,
  LOCATION_COUNT,
  MAXTRS,
  MESSAGE_HIDEAWAY,
  OBJECT_SLOTS,
  OIL,
  WATER,
} from './constants.ts';
import type { GameEvent } from './events.ts';
import type { RuleBook } from './rules.ts';

/** exactly wizard.c ran(range): a whole number from 0 up to range - 1. */
export interface RandomSource {
  ran(range: number): number;
}

export type Awaiting = 'command' | 'yes-no' | 'ended';

/** Thrown by done() to unwind the whole turn loop; the C program calls exit(0) there. */
export class GameOver extends Error {
  constructor() {
    super('game over');
  }
}

/** The bits of io.c setbit[] that the code tests by number. */
const setbit = (bit: number): number => 1 << bit;

/** init.c linkdata(): a place whose first travel verb is 1 forces the player along. */
const FORCED_CONDITION = 2;

export const SCALAR_FIELDS = [
  'loc',
  'newloc',
  'oldloc',
  'oldlc2',
  'wzdark',
  'gaveup',
  'kq',
  'k',
  'verb',
  'obj',
  'spk',
  'blklin',
  'chloc',
  'chloc2',
  'dflag',
  'daltlc',
  'stick',
  'dtotal',
  'attack',
  'turns',
  'lmwarn',
  'iwest',
  'knfloc',
  'detail',
  'abbnum',
  'maxdie',
  'numdie',
  'holdng',
  'dkill',
  'foobar',
  'bonus',
  'clock1',
  'clock2',
  'closng',
  'panic',
  'closed',
  'scorng',
  'limit',
  'tally',
  'tally2',
  'hntmax',
  'yea',
  'announcedLoc',
] as const;

export const ARRAY_FIELDS = [
  'atloc',
  'links',
  'place',
  'prop',
  'fixed',
  'abb',
  'hinted',
  'hintlc',
  'dloc',
  'odloc',
  'dseen',
  'tk',
] as const;

export type ScalarField = (typeof SCALAR_FIELDS)[number];
export type ArrayField = (typeof ARRAY_FIELDS)[number];

/**
 * The C build prints a line whose tab was expanded to spaces in glorkz with no indent at all (the
 * number and every space after it are consumed). The extractor cut such lines at column 8, which
 * leaves three spaces on the one three-digit message that has them (130); this restores what the
 * original prints. Found by all-text.test.ts against the original's own output.
 */
const messages: Readonly<Record<number, string>> = {
  ...extractedMessages,
  130: (extractedMessages[130] ?? '').replace(/\n +"This exit/, '\n"This exit'),
};

const numbers = (size: number): number[] => new Array<number>(size).fill(0);
const flags = (size: number): boolean[] => new Array<boolean>(size).fill(false);

function entriesOf(location: number): readonly TravelEntry[] {
  return travel[location] ?? [];
}

export class World {
  // Position and command words (hdr.h)
  loc = 0;
  newloc = 0;
  oldloc = 0;
  oldlc2 = 0;
  wzdark = false;
  gaveup = false;
  kq = 0;
  k = 0;
  verb = 0;
  obj = 0;
  spk = 0;
  wd1 = '';
  wd2 = '';
  /** The last location the renderer was told about (for 'moved' events). */
  announcedLoc = 0;
  /** The last motion word typed, for 'moved' and 'blocked' events. */
  motionWord = '';
  /** io.c blklin: whether speak() puts a blank line before a message. */
  blklin = true;

  // Dwarves and the pirate
  chloc = CHEST_HIDEAWAY;
  chloc2 = MESSAGE_HIDEAWAY;
  dseen: boolean[] = flags(7);
  dloc: number[] = numbers(7);
  odloc: number[] = numbers(7);
  dflag = 0;
  daltlc = DWARF_ALTERNATE_START;
  tk: number[] = numbers(21);
  stick = 0;
  dtotal = 0;
  attack = 0;

  // Counters and flags
  turns = 0;
  lmwarn = false;
  iwest = 0;
  knfloc = 0;
  detail = 0;
  abbnum = 5;
  maxdie = 0;
  numdie = 0;
  holdng = 0;
  dkill = 0;
  foobar = 0;
  bonus = 0;
  clock1 = 30;
  clock2 = 50;
  closng = false;
  panic = false;
  closed = false;
  scorng = false;
  limit = 0;
  yea = false;
  tally = 0;
  tally2 = 0;
  hntmax = 0;

  // Tables
  atloc: number[] = numbers(LOCATION_COUNT);
  links: number[] = numbers(LINK_SLOTS);
  place: number[] = numbers(OBJECT_SLOTS);
  prop: number[] = numbers(OBJECT_SLOTS);
  fixed: number[] = numbers(OBJECT_SLOTS);
  abb: number[] = numbers(LOCATION_COUNT);
  hinted: boolean[] = flags(HINT_SLOTS);
  hintlc: number[] = numbers(HINT_SLOTS);

  /** Never changes after start-up: plac[], fixd[] and cond[] of hdr.h. */
  readonly plac: number[] = numbers(OBJECT_SLOTS);
  readonly fixd: number[] = numbers(OBJECT_SLOTS);
  readonly cond: number[] = numbers(LOCATION_COUNT);

  private output = '';
  private pending: GameEvent[] = [];
  ended = false;
  /** True while the engine waits at the ordinary command prompt, the only place a save is valid. */
  atCommandPrompt = false;

  constructor(
    readonly rules: RuleBook,
    private readonly random: RandomSource,
  ) {
    this.readPlacements();
    this.readConditions();
    this.linkdata();
  }

  // ---- init.c ----------------------------------------------------------------------------------

  private readPlacements(): void {
    for (const [name, placement] of Object.entries(objectLocations)) {
      const object = Number(name);
      this.plac[object] = placement.initialLocation;
      this.fixd[object] = placement.fixedLocation;
    }
  }

  private readConditions(): void {
    for (const [name, mask] of Object.entries(locationConditionMasks)) {
      this.cond[Number(name)] = mask;
    }
  }

  /** Ports init.c linkdata(): the secondary data manipulation done once at start-up. */
  private linkdata(): void {
    for (let i = 1; i < LOCATION_COUNT; i++) {
      const first = entriesOf(i)[0];
      if (longDescriptions[i] !== undefined && first !== undefined && first.verb === 1) {
        this.cond[i] = FORCED_CONDITION;
      }
    }
    for (let j = 100; j > 0; j--) {
      if ((this.fixd[j] ?? 0) > 0) {
        this.drop(j + 100, this.fixd[j] ?? 0);
        this.drop(j, this.plac[j] ?? 0);
      }
    }
    for (let j = 100; j > 0; j--) {
      this.fixed[j] = this.fixd[j] ?? 0;
      if ((this.plac[j] ?? 0) !== 0 && (this.fixd[j] ?? 0) <= 0) this.drop(j, this.plac[j] ?? 0);
    }
    this.tally = 0;
    this.tally2 = 0;
    for (let i = FIRST_TREASURE; i <= MAXTRS; i++) {
      if (objects[i] !== undefined) this.prop[i] = -1;
      this.tally -= this.prop[i] ?? 0;
    }
    this.dloc[1] = 19;
    this.dloc[2] = 27;
    this.dloc[3] = 33;
    this.dloc[4] = 44;
    this.dloc[5] = 64;
    this.dloc[6] = this.chloc;
    for (let i = 0; i <= 4; i++) if (messages[2 * i + 81] !== undefined) this.maxdie = i + 1;
    this.hntmax = Math.max(...Object.keys(hintTable).map(Number));
  }

  // ---- io.c: messages --------------------------------------------------------------------------

  /** Everything printed since the last call. */
  takeOutput(): string {
    const text = this.output;
    this.output = '';
    return text;
  }

  takeEvents(): GameEvent[] {
    const events = this.pending;
    this.pending = [];
    return events;
  }

  emit(event: GameEvent): void {
    this.pending.push(event);
  }

  print(text: string): void {
    this.output += text;
  }

  /** Ports io.c speak(): a blank line, then the message lines, each ending in a newline. */
  speakText(text: string | undefined): void {
    if (text === undefined || text === '') return;
    if (this.blklin) this.output += '\n';
    this.output += text;
  }

  rspeak(message: number): void {
    if (message !== 0) this.speakText(messages[message]);
  }

  mspeak(message: number): void {
    if (message !== 0) this.speakText(magicMessages[message]);
  }

  /**
   * Ports io.c pspeak(): the description of object `m` in property state `skip`, or, when skip is
   * negative, its inventory name.
   */
  pspeak(m: number, skip: number): void {
    const description = objects[m];
    if (description === undefined) return;
    if (skip < 0) {
      if (description.inventoryName !== '') this.speakText(`${description.inventoryName}\n`);
      return;
    }
    this.speakText(description.states[skip]);
  }

  /** The text io.c speak() would print for a message, without the blank line. */
  messageText(message: number): string {
    return messages[message] ?? '';
  }

  /** Ports wizard.c ran(): the engine's only source of chance. */
  ran(range: number): number {
    return this.random.ran(range);
  }

  pct(n: number): boolean {
    return this.ran(100) < n;
  }

  // ---- vocab.c: where objects are --------------------------------------------------------------

  dstroy(object: number): void {
    this.move(object, 0);
  }

  juggle(object: number): void {
    const i = this.place[object] ?? 0;
    const j = this.fixed[object] ?? 0;
    this.move(object, i);
    this.move(object + 100, j);
  }

  move(object: number, where: number): void {
    const from = object <= 100 ? (this.place[object] ?? 0) : (this.fixed[object - 100] ?? 0);
    if (from > 0 && from <= 300) this.carry(object, from);
    this.drop(object, where);
  }

  put(object: number, where: number, pval: number): number {
    this.move(object, where);
    return -1 - pval;
  }

  carry(object: number, where: number): void {
    if (object <= 100) {
      if (this.place[object] === -1) return;
      this.place[object] = -1;
      this.holdng++;
    }
    if (this.atloc[where] === object) {
      this.atloc[where] = this.links[object] ?? 0;
      return;
    }
    let temp = this.atloc[where] ?? 0;
    while ((this.links[temp] ?? 0) !== object) temp = this.links[temp] ?? 0;
    this.links[temp] = this.links[object] ?? 0;
  }

  drop(object: number, where: number): void {
    if (object > 100) {
      this.fixed[object - 100] = where;
    } else {
      if (this.place[object] === -1) this.holdng--;
      this.place[object] = where;
    }
    if (where <= 0) return;
    this.links[object] = this.atloc[where] ?? 0;
    this.atloc[where] = object;
  }

  // ---- subr.c: predicates ----------------------------------------------------------------------

  toting(object: number): boolean {
    return this.place[object] === -1;
  }

  here(object: number): boolean {
    return this.place[object] === this.loc || this.toting(object);
  }

  at(object: number): boolean {
    return this.place[object] === this.loc || this.fixed[object] === this.loc;
  }

  liq2(pbotl: number): number {
    return (1 - pbotl) * WATER + Math.trunc(pbotl / 2) * (WATER + OIL);
  }

  /** What the bottle holds: 0 empty, else water or oil. */
  liq(): number {
    const i = this.prop[BOTTLE] ?? 0;
    return i > -1 - i ? this.liq2(i) : this.liq2(-1 - i);
  }

  /** What liquid lies at a location: 0 none, else water or oil (subr.c liqloc). */
  liqloc(where: number): number {
    const c = this.cond[where] ?? 0;
    const i = Math.trunc(c / 2);
    const j = ((i * 2) % 8) - 5;
    const l = Math.trunc(c / 4) % 2;
    return this.liq2(j * l + 1);
  }

  bitset(where: number, bit: number): boolean {
    return ((this.cond[where] ?? 0) & setbit(bit)) !== 0;
  }

  forced(where: number): boolean {
    return this.cond[where] === FORCED_CONDITION;
  }

  dark(): boolean {
    return (this.cond[this.loc] ?? 0) % 2 === 0 && (this.prop[LAMP] === 0 || !this.here(LAMP));
  }

  travelFrom(where: number): readonly TravelEntry[] {
    return entriesOf(where);
  }
}
