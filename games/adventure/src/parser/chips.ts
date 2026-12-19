import type { ParseContext, WordChips } from './types.ts';

/** The original's object numbers the chips care about. */
const LAMP = 2;
const FOOD = 19;
const BOTTLE = 20;
const WATER = 21;
const OIL = 22;
const WANDS = [5, 6];
const CREATURES = [8, 11, 17, 30, 31, 33, 35];
const OPENABLE = [1, 3, 4, 9, 14, 15, 55];
const STREAM_WORDS = ['stream', 'water', 'spring', 'pool', 'lake', 'reservoir'];

/** Chips in the order a reader expects to find them; each is shown only when it could do something. */
const CHIP_ORDER: readonly string[] = [
  'take',
  'drop',
  'open',
  'close',
  'light',
  'extinguish',
  'look',
  'inventory',
  'wave',
  'throw',
  'feed',
  'fill',
  'pour',
  'eat',
  'drink',
  'score',
];

/** Verbs a chip needs something specific for; verbs missing here are always offered. */
function makeAvailability(context: ParseContext): Record<string, boolean> {
  const here = new Set(context.visibleObjects.map((object) => object.number));
  const anyOf = (numbers: readonly number[]): boolean => numbers.some((number) => here.has(number));
  const sceneryWords = context.scenery
    .flatMap((thing) => [thing.name, ...thing.words])
    .map((word) => word.toLowerCase());
  const hasObjects = context.visibleObjects.length > 0;
  const hasLamp = here.has(LAMP);

  return {
    take: hasObjects,
    drop: hasObjects,
    open: anyOf(OPENABLE) || context.scenery.length > 0,
    close: anyOf(OPENABLE),
    light: hasLamp,
    extinguish: hasLamp,
    wave: anyOf(WANDS),
    throw: hasObjects,
    feed: here.has(FOOD) && anyOf(CREATURES),
    fill: here.has(BOTTLE),
    pour: here.has(BOTTLE) || anyOf([WATER, OIL]),
    eat: here.has(FOOD),
    drink: anyOf([WATER, BOTTLE]) || sceneryWords.some((word) => STREAM_WORDS.includes(word)),
  };
}

export function chips(context: ParseContext): WordChips {
  const availability = makeAvailability(context);
  const verbs = CHIP_ORDER.filter((verb) => availability[verb] ?? true);
  const here = [...new Set(context.visibleObjects.map((object) => object.name.toLowerCase()))];
  return { verbs, here };
}
