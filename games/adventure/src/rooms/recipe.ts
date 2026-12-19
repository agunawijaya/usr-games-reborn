/**
 * A room recipe: everything the book needs to build one of the original's locations from the
 * paper parts kit, as plain data. The art lives in the assembler and the parts kit; a recipe only
 * says what is there, where, how big, and what the reader can poke at. Signature rooms name a
 * hand-built scene instead and use the recipe for everything else (scenery, map, openings).
 */

/** The book's regions: each has its own paper, light and parts (the palette for its rooms). */
export type Region =
  | 'surface'
  | 'upper-cave'
  | 'mists'
  | 'mountain-king'
  | 'low-passages'
  | 'pit-window'
  | 'maze-alike'
  | 'maze-different'
  | 'plover-dark'
  | 'two-pit'
  | 'giant-waterfall'
  | 'bedquilt-shell'
  | 'canyons-dragon'
  | 'troll-far-side'
  | 'volcano-boulders'
  | 'repository';

/** The kind of space, which decides the assembler's layout. */
export type RoomShape =
  /** Above ground: a meadow, forest, valley or hill under the sky. */
  | 'open'
  /** A room with walls round it and a roof. */
  | 'chamber'
  /** A passage, corridor or tube running through. */
  | 'passage'
  /** So low the reader crawls: the roof close overhead. */
  | 'crawl'
  /** Tall and narrow, walls close on both sides. */
  | 'canyon'
  /** A great hall, roof out of sight. */
  | 'hall'
  /** At the bottom of a pit or on a ledge above a drop. */
  | 'pit'
  | 'ledge'
  /** One of the mazes: the assembler deliberately builds these alike. */
  | 'maze'
  | 'dead-end';

export type RoomSize = 'cramped' | 'small' | 'medium' | 'large' | 'giant';

/** Where something stands, as the reader faces into the room. */
export type Placement = 'left' | 'right' | 'ahead' | 'behind' | 'centre' | 'floor' | 'ceiling';

/**
 * The parts kit. Every feature a room's text mentions maps to one of these; the assembler draws
 * each with its own cut pieces. Add a kind here only together with its builder.
 */
export type FeatureKind =
  // Above ground.
  | 'forest'
  | 'road'
  | 'hill'
  | 'building'
  | 'stream'
  | 'valley'
  | 'streambed'
  | 'slit'
  | 'depression'
  | 'grate'
  // Below ground: floors and walls.
  | 'cobbles'
  | 'debris'
  | 'mud'
  | 'sand'
  | 'rubble'
  | 'boulders'
  | 'dripstone'
  | 'stalagmites'
  | 'orange-stone'
  | 'crystal'
  | 'writing'
  | 'mist'
  // Below ground: shapes in the rock.
  | 'pit'
  | 'hole'
  | 'crack'
  | 'fissure'
  | 'chasm'
  | 'dome'
  | 'steps'
  | 'staircase'
  | 'window'
  | 'ledge'
  | 'tunnel'
  // Water and fire.
  | 'pool'
  | 'lake'
  | 'waterfall'
  | 'spring'
  | 'volcano'
  // Fixtures.
  | 'bridge'
  | 'sign'
  | 'shelf'
  | 'pillows'
  | 'mirror'
  | 'vending-machine'
  | 'shell';

export interface Feature {
  kind: FeatureKind;
  where: Placement;
  /** 0.5 for a small one, 1 normal, 2 for a big one. */
  scale?: number;
  /** Which sentence of the room's long description introduces it (0-based). */
  line?: number;
}

/** Ways out the reader can see. The travel table decides where they lead; this is the picture. */
export type OpeningKind =
  | 'passage'
  | 'crawl'
  | 'canyon'
  | 'tunnel'
  | 'stairs'
  | 'hole'
  | 'crack'
  | 'path'
  | 'road'
  | 'door'
  | 'gap';

export interface Opening {
  /** The motion word the reader would use, as the original spells it (west, up, crawl, ...). */
  word: string;
  kind: OpeningKind;
  where: Placement;
}

/** Verbs a piece of scenery can answer. */
export type SceneryVerb =
  | 'examine'
  | 'take'
  | 'open'
  | 'climb'
  | 'break'
  | 'eat'
  | 'drink'
  | 'push'
  | 'listen'
  | 'smell'
  | 'enter';

/**
 * Something the picture shows or the text mentions that is not a game object: rock, the stream,
 * a wall, writing. Answers are ours: short, dry, warm, specific to this room, and never a spoiler.
 * An answer may be a list of variants; one is picked deterministically per turn.
 */
export interface SceneryEntry {
  /** The noun as the reader would most likely type it. */
  name: string;
  /** Other words for it (synonyms, plurals, adjectives that identify it). */
  words: readonly string[];
  answers: Partial<Record<SceneryVerb, string | readonly string[]>>;
  /** Said instead of any answer when the room is dark. */
  dark?: string;
  /** A shared kind this entry borrows answers from for verbs it does not answer itself. */
  like?: SharedScenery;
}

/** Scenery that recurs through the cave, with a few variants of each answer. */
export type SharedScenery =
  'rock' | 'dripstone' | 'water' | 'mud' | 'wall' | 'ceiling' | 'floor' | 'tree';

/** A noun in the room's text that is neither an object nor scenery, and why. */
export interface IgnoredWord {
  word: string;
  reason: string;
}

export interface RoomRecipe {
  /** The original's location number (1 to 140). */
  location: number;
  /** The book's heading for the room, in our words (the original has none). */
  title: string;
  region: Region;
  page: 'surface' | 'cave';
  shape: RoomShape;
  size: RoomSize;
  /**
   * How much wider than its shape and size give the floor opens out, for a room that must hold
   * something big (the dragon's canyon). 1 when absent.
   */
  widen?: number;
  features: readonly Feature[];
  openings: readonly Opening[];
  /** Places where dropped or found objects stand, besides the floor's middle. */
  spots: readonly Placement[];
  scenery: readonly SceneryEntry[];
  ignore?: readonly IgnoredWord[];
  /** A hand-built scene by name (see src/scenes); otherwise the assembler builds it. */
  signature?: string;
  /**
   * For rooms the original loops back into (the forest, the "all alike" maze): how many seeded
   * variations of layout and light to draw, so a loop never shows the same page twice running.
   * The "all alike" maze sets this to 1 on purpose.
   */
  variants?: number;
  /** Where it sits on the pencil map: a grid square per region, and the level (0 above ground). */
  map: { x: number; y: number; level: number };
}
