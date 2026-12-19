import { ADJECTIVES, DIRECTION_SYNONYMS, FILLER, NOUN_SYNONYMS, PREPOSITIONS } from './tables.ts';
import { KIND_MOTION, codesFor, hasKind, objectNumberOf, objectWordFor } from './lexicon.ts';
import type { ParseContext } from './types.ts';

/** What one typed word turned out to be, in every way it could be read. */
export interface NounRef {
  token: string;
  /** The word to hand the engine for this thing. */
  engineWord: string;
  objectNumber?: number;
  /** True when that object is here or carried right now. */
  visible: boolean;
  /** Name of the room scenery this word points at. */
  sceneryName?: string;
  /** Set when the word is a way to go, as the original reads motion words. */
  motionWord?: string;
}

/** Lookup tables built once per line from what the reader can currently see. */
export interface Scope {
  objectsByWord: ReadonlyMap<string, number>;
  sceneryByWord: ReadonlyMap<string, string>;
  visibleNumbers: ReadonlySet<number>;
}

/** Joining words inside a name ("bird in cage") that must not become a name for the thing. */
function isNameGlue(word: string): boolean {
  return (
    FILLER.has(word) || PREPOSITIONS.has(word) || word === 'in' || word === 'and' || word === 'on'
  );
}

function wordsOf(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

export function buildScope(context: ParseContext): Scope {
  const objectsByWord = new Map<string, number>();
  const sceneryByWord = new Map<string, string>();

  for (const object of context.visibleObjects) {
    const candidates = [...wordsOf(object.name), ...object.words.flatMap(wordsOf)];
    for (const word of candidates) {
      if (!isNameGlue(word) && !ADJECTIVES.has(word) && !objectsByWord.has(word))
        objectsByWord.set(word, object.number);
    }
  }
  for (const thing of context.scenery) {
    for (const word of [...wordsOf(thing.name), ...thing.words.flatMap(wordsOf)]) {
      if (!isNameGlue(word) && !ADJECTIVES.has(word) && !sceneryByWord.has(word))
        sceneryByWord.set(word, thing.name);
    }
  }
  return {
    objectsByWord,
    sceneryByWord,
    visibleNumbers: new Set(context.visibleObjects.map((object) => object.number)),
  };
}

function singular(token: string): string {
  return token.length > 3 && token.endsWith('s') ? token.slice(0, -1) : token;
}

function lookupVisible<T>(table: ReadonlyMap<string, T>, token: string): T | undefined {
  return table.get(token) ?? table.get(singular(token));
}

function synonymOf(token: string): string | undefined {
  return NOUN_SYNONYMS[token] ?? NOUN_SYNONYMS[singular(token)];
}

/** Reads one word as a thing, a way to go, or room scenery. Undefined when nobody here knows it. */
export function resolveNoun(token: string, scope: Scope): NounRef | undefined {
  const direction = DIRECTION_SYNONYMS[token];
  const synonym = synonymOf(token);
  const sceneryName = lookupVisible(scope.sceneryByWord, token);
  const seenNumber = lookupVisible(scope.objectsByWord, token);
  const original = synonym ?? token;

  const objectNumber = seenNumber ?? objectNumberOf(original);
  const isMotion = direction !== undefined || hasKind(original, KIND_MOTION);
  if (objectNumber === undefined && !isMotion && sceneryName === undefined) return undefined;

  const ref: NounRef = {
    token,
    visible: objectNumber !== undefined && scope.visibleNumbers.has(objectNumber),
    engineWord: direction ?? original,
  };
  if (objectNumber !== undefined) {
    ref.objectNumber = objectNumber;
    ref.engineWord = objectWordFor(objectNumber) ?? original;
  }
  if (sceneryName !== undefined) ref.sceneryName = sceneryName;
  if (isMotion) ref.motionWord = direction ?? original;
  return ref;
}

/** True when the original has a word with this spelling at all, in any role. */
export function isOriginalWord(token: string): boolean {
  return codesFor(token).length > 0;
}
