import type { SceneryVerb } from '../rooms/recipe.ts';

export type { SceneryVerb };

/** An object the reader can see or carry, as the room shows it. */
export interface VisibleObject {
  /** The original's object number (1 keys, 2 lamp, ...). */
  number: number;
  name: string;
  /** Other words the reader may use for it. */
  words: readonly string[];
}

/** Something in the room that is not a game object: the stream, a wall, writing. */
export interface SceneryThing {
  name: string;
  words: readonly string[];
}

export interface ParseContext {
  visibleObjects: readonly VisibleObject[];
  scenery: readonly SceneryThing[];
  /** Magic words the reader has typed at least once; only these may ever be suggested. */
  usedMagicWords: ReadonlySet<string>;
  /** The previous line handed to the engine, for "again". */
  lastLine?: string;
}

export type MetaAction = 'map' | 'bag' | 'hint' | 'help';

export type Interpretation =
  | { kind: 'engine'; line: string }
  | { kind: 'scenery'; verb: SceneryVerb; noun: string }
  | { kind: 'unknown'; word: string; suggestion?: string }
  | { kind: 'meta'; action: MetaAction }
  | { kind: 'empty' };

export interface WordChips {
  verbs: string[];
  here: string[];
}
