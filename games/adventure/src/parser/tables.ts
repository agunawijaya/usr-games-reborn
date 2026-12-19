import type { SceneryVerb } from './types.ts';

/**
 * Plain data the parser reads. Everything here is our own wording of how readers type; the
 * original's vocabulary lives in lexicon.ts. Keys are matched on their first five letters, the
 * way the original matches, so "lantern" and "lanterns" share one entry.
 */

/** Words that carry no meaning for the engine. "set" only matters in "set of keys", handled as a phrase. */
export const FILLER: ReadonlySet<string> = new Set([
  'the',
  'a',
  'an',
  'some',
  'please',
  'kindly',
  'my',
  'that',
  'this',
  'those',
  'these',
  'me',
  'just',
]);

/** Small words that join a verb to its thing. Dropped, but "into" is remembered: it means "go inside". */
export const PREPOSITIONS: ReadonlySet<string> = new Set([
  'at',
  'to',
  'toward',
  'towards',
  'onto',
  'from',
  'of',
  'for',
  'with',
  'about',
  'upon',
  'into',
  'through',
]);

/** Prepositions that mean "get inside it", so a piece of scenery answers its "enter" line. */
export const ENTERING_PREPOSITIONS: ReadonlySet<string> = new Set(['into', 'through', 'in']);

/**
 * Words that describe a thing without naming it. They are skipped when a noun follows; a few of
 * them name the thing on their own (see ADJECTIVE_NOUNS).
 */
export const ADJECTIVES: ReadonlySet<string> = new Set([
  'shiny',
  'brass',
  'little',
  'small',
  'tiny',
  'wicker',
  'black',
  'rusty',
  'large',
  'big',
  'old',
  'golden',
  'tasty',
  'fresh',
  'precious',
  'rare',
  'jeweled',
  'glistening',
  'persian',
  'ming',
  'heavy',
  'dwarvish',
  'dwarfs',
]);

/** An adjective that is enough on its own when nothing else in the phrase names a thing. */
export const ADJECTIVE_NOUNS: Readonly<Record<string, string>> = {
  brass: 'lamp',
  wicker: 'cage',
  black: 'rod',
  rusty: 'rod',
  dwarvish: 'axe',
  glistening: 'pearl',
  jeweled: 'trident',
};

/** Words for things the original knows under another name. Values are original words. */
export const NOUN_SYNONYMS: Readonly<Record<string, string>> = {
  lantern: 'lamp',
  light: 'lamp',
  torch: 'lamp',
  flashlight: 'lamp',
  hatchet: 'axe',
  stick: 'rod',
  jug: 'bottle',
  flask: 'bottle',
  cushion: 'pillow',
  gem: 'diamonds',
  gems: 'diamonds',
  diamond: 'diamonds',
  coin: 'coins',
  sandwich: 'food',
  sandwiches: 'food',
  rations: 'food',
  bread: 'food',
  canary: 'bird',
  songbird: 'bird',
  serpent: 'snake',
  goblin: 'dwarf',
  ogre: 'troll',
  wyrm: 'dragon',
  drawing: 'drawings',
  battery: 'batteries',
  cell: 'batteries',
  cells: 'batteries',
};

/**
 * Verbs readers type that the original lacks, mapped to the original verb. Values must be words the
 * original knows (a test checks it). "x" and "l" are the old adventure shorthands.
 */
export const VERB_SYNONYMS: Readonly<Record<string, string>> = {
  grab: 'take',
  fetch: 'take',
  snatch: 'take',
  collect: 'take',
  gather: 'take',
  acquire: 'take',
  pickup: 'take',
  pick: 'take',
  put: 'drop',
  place: 'drop',
  discard: 'drop',
  inspect: 'examine',
  x: 'examine',
  check: 'examine',
  study: 'examine',
  see: 'examine',
  peek: 'examine',
  l: 'look',
  i: 'inventory',
  items: 'inventory',
  stuff: 'inventory',
  shut: 'close',
  hurl: 'throw',
  lob: 'throw',
  give: 'feed',
  offer: 'feed',
  kick: 'kill',
  punch: 'kill',
  stab: 'kill',
  whack: 'kill',
  destroy: 'break',
  crush: 'break',
  sip: 'drink',
  gulp: 'drink',
  munch: 'eat',
  consume: 'eat',
  bite: 'eat',
  speak: 'say',
  shout: 'say',
  yell: 'say',
  call: 'say',
  q: 'quit',
  wait: 'nothing',
  rest: 'nothing',
  z: 'nothing',
  head: 'go',
  hike: 'go',
  wander: 'go',
  stroll: 'go',
  sprint: 'run',
  step: 'go',
  move: 'go',
  sneak: 'go',
  approach: 'go',
};

/** Verbs that mean "go somewhere": whatever motion word follows is what the engine gets. */
export const MOVERS: ReadonlySet<string> = new Set([
  'go',
  'walk',
  'run',
  'travel',
  'proceed',
  'explore',
  'follow',
  'goto',
  'enter',
  'head',
  'hike',
  'wander',
  'stroll',
  'sprint',
  'step',
  'move',
  'sneak',
  'approach',
]);

/**
 * Compass and direction spellings the original lacks, mapped to words it has. Single letters and
 * short forms the original already knows (n, ne, u, d) are not repeated here.
 */
export const DIRECTION_SYNONYMS: Readonly<Record<string, string>> = {
  northeast: 'ne',
  northwest: 'nw',
  southeast: 'se',
  southwest: 'sw',
  upstairs: 'up',
  downstairs: 'down',
  northern: 'north',
  southern: 'south',
  eastern: 'east',
  western: 'west',
};

/** Words that take a particle after (or before) the thing: "pick up", "put down", "turn off". */
export interface ParticleVerb {
  /** The verb a particle selects. */
  byParticle: Readonly<Record<string, string>>;
  /** What the bare verb means; undefined leaves the word to the original's own handling. */
  bare?: string;
  /** Only the word right after the verb counts, as in "look at". */
  particleMustFollow?: boolean;
}

export const PARTICLE_VERBS: Readonly<Record<string, ParticleVerb>> = {
  pick: { byParticle: { up: 'take' }, bare: 'take' },
  put: { byParticle: { down: 'drop', out: 'extinguish', away: 'drop' }, bare: 'drop' },
  set: { byParticle: { down: 'drop' } },
  turn: { byParticle: { on: 'light', off: 'extinguish' } },
  switch: { byParticle: { on: 'light', off: 'extinguish' } },
  light: { byParticle: { up: 'light' }, bare: 'light' },
  blow: { byParticle: { out: 'extinguish' } },
  snuff: { byParticle: { out: 'extinguish' }, bare: 'extinguish' },
  look: {
    byParticle: {
      at: 'examine',
      in: 'examine',
      inside: 'examine',
      into: 'examine',
      on: 'examine',
      under: 'examine',
      through: 'examine',
      around: 'look',
      about: 'look',
    },
    bare: 'look',
    particleMustFollow: true,
  },
};

/** Verbs that, without a particle, still mean "look closer". The original reads all of these as "look". */
export const EXAMINE_VERBS: ReadonlySet<string> = new Set([
  'look',
  'examine',
  'touch',
  'describe',
  'inspect',
]);

/** Verb to the scenery line it triggers. Anything else said to scenery falls back to "examine". */
export const SCENERY_VERBS: Readonly<Record<string, SceneryVerb>> = {
  take: 'take',
  carry: 'take',
  get: 'take',
  open: 'open',
  unlock: 'open',
  climb: 'climb',
  break: 'break',
  smash: 'break',
  shatter: 'break',
  eat: 'eat',
  drink: 'drink',
  push: 'push',
  pull: 'push',
  press: 'push',
  shove: 'push',
  listen: 'listen',
  hear: 'listen',
  smell: 'smell',
  sniff: 'smell',
  enter: 'enter',
};

/** Scenery verbs the original does not have; with nothing to act on, the reader gets an unknown word. */
export const AMBIENT_VERBS: ReadonlySet<string> = new Set(['listen', 'hear', 'smell', 'sniff']);

/** Verbs whose word after them is a spoken word, handed on as typed (the original echoes it). */
export const SPEAKING_VERBS: ReadonlySet<string> = new Set([
  'say',
  'chant',
  'sing',
  'utter',
  'mumble',
]);

/** Objects the reader can walk into: the original handles this as the motion "enter". */
export const ENTERABLE_OBJECTS: ReadonlySet<number> = new Set([3, 9]);

/** Words for the book's own screens, not for the cave. */
export const META_NOUNS: Readonly<Record<string, 'map' | 'bag' | 'hint' | 'help'>> = {
  map: 'map',
  bag: 'bag',
  pack: 'bag',
  backpack: 'bag',
  satchel: 'bag',
  hint: 'hint',
  hints: 'hint',
  clue: 'hint',
  help: 'help',
  '?': 'help',
  h: 'help',
};

/** Verbs that may sit around a meta noun: "open the bag", "show map", "I need a hint". */
export const META_VERBS: ReadonlySet<string> = new Set([
  'open',
  'show',
  'view',
  'see',
  'look',
  'at',
  'check',
  'get',
  'need',
  'want',
  'give',
  'ask',
  'for',
  'i',
  'could',
  'can',
  'you',
]);

export const AGAIN_WORDS: ReadonlySet<string> = new Set(['again', 'g', 'repeat', 'redo']);

/** Words that stand for the last thing mentioned: "take it". */
export const PRONOUNS: ReadonlySet<string> = new Set(['it', 'them']);

/** Phrases that collapse to a single word before anything else looks at the line. */
export const PHRASE_REWRITES: ReadonlyArray<readonly [RegExp, string]> = [
  [/\bnorth[ -]?east\b/g, 'ne'],
  [/\bnorth[ -]?west\b/g, 'nw'],
  [/\bsouth[ -]?east\b/g, 'se'],
  [/\bsouth[ -]?west\b/g, 'sw'],
  [/\bset of\b/g, ''],
  [/\bpair of\b/g, ''],
  [/\bbars? of\b/g, 'bars'],
];

/** Verbs, best first, for autocomplete. Full words, spelled the way a reader would. */
export const CURATED_VERBS: readonly string[] = [
  'take',
  'drop',
  'examine',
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
  'unlock',
  'lock',
  'read',
  'say',
  'break',
  'kill',
  'climb',
  'go',
  'find',
  'rub',
  'brief',
  'quit',
];

export const DIRECTION_WORDS: readonly string[] = [
  'north',
  'south',
  'east',
  'west',
  'northeast',
  'northwest',
  'southeast',
  'southwest',
  'up',
  'down',
  'in',
  'out',
];

/** Verbs whose second word should be a direction rather than a thing. */
export const DIRECTION_TAKERS: ReadonlySet<string> = new Set([
  'go',
  'walk',
  'run',
  'head',
  'travel',
]);

/** Verbs whose second word may also be a piece of scenery. */
export const SCENERY_TAKERS: ReadonlySet<string> = new Set([
  'look',
  'examine',
  'inspect',
  'touch',
  'climb',
  'open',
  'enter',
  'listen',
  'smell',
  'push',
  'break',
  'eat',
  'drink',
]);

/** Verbs that never need a second word, so completion stops after them. */
export const LONE_VERBS: ReadonlySet<string> = new Set([
  'inventory',
  'score',
  'brief',
  'quit',
  'look',
]);
