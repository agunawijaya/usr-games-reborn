/**
 * Object, motion and action numbers, found the way init.c linkdata() finds them: by looking the
 * word up in the vocabulary. The names are the C mnemonics (hdr.h) so the port reads side by side.
 */

import { lookupKnownWord, WordKind } from './vocabulary.ts';

const object = (word: string): number => lookupKnownWord(word, WordKind.Object);
const motion = (word: string): number => lookupKnownWord(word, WordKind.Motion);
const action = (word: string): number => lookupKnownWord(word, WordKind.Action);

export const KEYS = object('keys');
export const LAMP = object('lamp');
export const GRATE = object('grate');
export const CAGE = object('cage');
export const ROD = object('rod');
export const ROD2 = ROD + 1;
export const STEPS = object('steps');
export const BIRD = object('bird');
export const DOOR = object('door');
export const PILLOW = object('pillo');
export const SNAKE = object('snake');
export const FISSUR = object('fissu');
export const TABLET = object('table');
export const CLAM = object('clam');
export const OYSTER = object('oyste');
export const MAGZIN = object('magaz');
export const DWARF = object('dwarf');
export const KNIFE = object('knife');
export const FOOD = object('food');
export const BOTTLE = object('bottl');
export const WATER = object('water');
export const OIL = object('oil');
export const PLANT = object('plant');
export const PLANT2 = PLANT + 1;
export const AXE = object('axe');
export const MIRROR = object('mirro');
export const DRAGON = object('drago');
export const CHASM = object('chasm');
export const TROLL = object('troll');
export const TROLL2 = TROLL + 1;
export const BEAR = object('bear');
export const MESSAG = object('messa');
export const VEND = object('vendi');
export const BATTER = object('batte');
export const NUGGET = object('gold');
export const COINS = object('coins');
export const CHEST = object('chest');
export const EGGS = object('eggs');
export const TRIDNT = object('tride');
export const VASE = object('vase');
export const EMRALD = object('emera');
export const PYRAM = object('pyram');
export const PEARL = object('pearl');
export const RUG = object('rug');
export const CHAIN = object('chain');
export const SPICES = object('spice');

export const BACK = motion('back');
export const LOOK = motion('look');
export const CAVE = motion('cave');
export const NULL = motion('null');
export const ENTRNC = motion('entra');
export const DPRSSN = motion('depre');
export const ENTER = motion('enter');

export const POUR = action('pour');
export const SAY = action('say');
export const LOCK = action('lock');
export const THROW = action('throw');
export const FIND = action('find');
export const INVENT = action('inven');

/** Treasures are objects 50 up to this one (init.c linkdata, maxtrs). */
export const MAXTRS = 79;
export const FIRST_TREASURE = 50;

/** hdr.h array sizes, as the C declares them. */
export const LOCATION_COUNT = 141;
export const OBJECT_SLOTS = 101;
export const LINK_SLOTS = 201;
export const HINT_SLOTS = 20;

/** hdr.h MAXSTR: the longest word the player may type is one shorter. */
export const MAXSTR = 20;

/** The six moving figures: dwarves 1..5 and the pirate, 6 (hdr.h dloc[7]). */
export const PIRATE = 6;
export const DWARF_COUNT = 5;

/** init.c linkdata(): where the pirate's chest and the pirate's message start. */
export const CHEST_HIDEAWAY = 114;
export const MESSAGE_HIDEAWAY = 140;
export const DWARF_ALTERNATE_START = 18;
