import { type Dialect, describeWord, pigWord, VOWEL_SUFFIX } from './pigout';

const LOWER_LETTERS = /^[a-z]+$/;

/**
 * Every lower-case English word whose Pig Latin is `pig` in this dialect, shortest first.
 * Candidates come from the two ways a Pig Latin word can have been made (a vowel word with its
 * suffix, or a word with some leading letters moved behind the stem) and each is kept only when
 * translating it forwards gives `pig` back, so the answer is exact whatever the `qu` and `y`
 * rules do to the split.
 */
export function sources(pig: string, dialect: Dialect): string[] {
  if (!LOWER_LETTERS.test(pig)) return [];
  const candidates = new Set<string>();

  const vowelSuffix = VOWEL_SUFFIX[dialect];
  if (pig.endsWith(vowelSuffix)) candidates.add(pig.slice(0, -vowelSuffix.length));

  if (pig.endsWith('ay')) {
    const body = pig.slice(0, -2);
    for (let moved = 0; moved <= body.length; moved++) {
      const stem = body.slice(0, body.length - moved);
      candidates.add(body.slice(body.length - moved) + stem);
    }
  }

  return [...candidates]
    .filter((word) => word.length > 0 && pigWord(word, dialect) === pig)
    .sort((a, b) => a.length - b.length || (a < b ? -1 : 1));
}

/**
 * Whether the typed English `answer` is right for `pig`: a dictionary word that translates to
 * it. Several words can share one form, and any of them counts. Case is ignored on both sides.
 */
export function accepts(
  answer: string,
  pig: string,
  dialect: Dialect,
  isWord: (word: string) => boolean,
): boolean {
  const word = answer.trim().toLowerCase();
  if (!LOWER_LETTERS.test(word) || !isWord(word)) return false;
  return pigWord(word, dialect) === pig.trim().toLowerCase();
}

export type Explanation =
  | { kind: 'vowel'; suffix: string }
  | {
      kind: 'move';
      /** The letters carried to the end, in the word's own case with the first one lowered. */
      moved: string;
      /** What stays at the front, in the word's own case. */
      rest: string;
      suffix: string;
      /** The consonant run held a `q`, so its `u` travelled with it. */
      quUnit: boolean;
      /** The run stopped on a `y`, which counts as a vowel here. */
      yStops: boolean;
      /** The first letter was a capital, so the new first letter is raised. */
      capitalised: boolean;
      /** Every letter was a capital, so the ending is upper case and nothing is lowered. */
      allCaps: boolean;
    };

/** The steps behind `pigWord(english, dialect)`, as data for the feedback to phrase and animate. */
export function explain(english: string, dialect: Dialect): Explanation {
  const shape = describeWord(english);
  if (shape.startsWithVowel) {
    const suffix = VOWEL_SUFFIX[dialect];
    return { kind: 'vowel', suffix: shape.allUpper ? suffix.toUpperCase() : suffix };
  }
  const moved = english.slice(0, shape.movedLetters);
  return {
    kind: 'move',
    moved: shape.allUpper ? moved : moved.charAt(0).toLowerCase() + moved.slice(1),
    rest: english.slice(shape.movedLetters),
    suffix: shape.allUpper ? 'AY' : 'ay',
    quUnit: shape.quUnit,
    yStops: shape.yStops,
    capitalised: shape.firstUpper && !shape.allUpper,
    allCaps: shape.allUpper,
  };
}
