/**
 * The Pig Latin translator, ported from the `pig` filter in the BSD games (pig.c, copyright
 * 1992, 1993 The Regents of the University of California, BSD licence; see LICENSES/). Word
 * splitting and the `pigout` rules are the original's, quirks included: they were checked against
 * the compiled C program (see src/engine/testing/pig-golden.txt).
 *
 * The original's `pigout` also writes the moved consonants past the end of the word inside its
 * 1,024-byte buffer, so a consonant-led word longer than 512 letters can overflow it in C. We have
 * no such overflow; the only limit kept is the 1,024-letter word.
 */

export type Dialect = 'berkeley' | 'yay' | 'hay';

export const DIALECTS: readonly Dialect[] = ['berkeley', 'yay', 'hay'];

/** The original's buffer: a word that reaches a 1,025th letter stops the program. */
export const MAX_WORD_LETTERS = 1024;

/** Appended to words that start with a vowel; every other word takes "ay" in every dialect. */
export const VOWEL_SUFFIX: Readonly<Record<Dialect, string>> = {
  berkeley: 'way',
  yay: 'yay',
  hay: 'hay',
};

const CONSONANT_SUFFIX = 'ay';

const VOWELS = 'aeiouAEIOU';
/** `y` ends the consonant run in the move loop, even at the very start of a word. */
const VOWELS_AND_Y = 'aeiouyAEIOUY';

/** C's `isalpha` in the "C" locale: ASCII letters only, so accents and digits end a word. */
export function isLetter(char: string): boolean {
  const code = char.charCodeAt(0);
  return (code >= 65 && code <= 90) || (code >= 97 && code <= 122);
}

function isUpper(char: string): boolean {
  const code = char.charCodeAt(0);
  return code >= 65 && code <= 90;
}

function lowerFirst(text: string): string {
  return text.charAt(0).toLowerCase() + text.slice(1);
}

function upperFirst(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export interface WordShape {
  /** First letter is a capital (a single capital letter counts too). */
  firstUpper: boolean;
  /** Every letter is a capital; a lone capital letter counts as all-caps. */
  allUpper: boolean;
  /** The word starts with a, e, i, o or u. A leading `y` does not count. */
  startsWithVowel: boolean;
  /** How many letters the move loop carries to the end, `qu` counted as two. */
  movedLetters: number;
  /** The move loop carried a `qu` as a unit (the `q` was among the leading consonants). */
  quUnit: boolean;
  /** The move loop stopped on a `y` (or never started because the word begins with one). */
  yStops: boolean;
}

function assertLetters(word: string): void {
  if (!/^[A-Za-z]+$/.test(word)) {
    throw new RangeError(`not a run of ASCII letters: ${JSON.stringify(word)}`);
  }
}

function shapeOf(word: string): WordShape {
  const firstUpper = isUpper(word[0]!);
  let allUpper = firstUpper;
  for (let i = 1; i < word.length && allUpper; i++) allUpper = isUpper(word[i]!);

  const startsWithVowel = VOWELS.includes(word[0]!);
  let movedLetters = 0;
  let quUnit = false;
  if (!startsWithVowel) {
    while (movedLetters < word.length && !VOWELS_AND_Y.includes(word[movedLetters]!)) {
      const moved = word[movedLetters++]!;
      const next = word[movedLetters];
      if (
        (moved === 'q' || moved === 'Q') &&
        next !== undefined &&
        (next === 'u' || next === 'U')
      ) {
        movedLetters++;
        quUnit = true;
      }
    }
  }
  const yStops = !startsWithVowel && movedLetters < word.length && /[yY]/.test(word[movedLetters]!);
  return { firstUpper, allUpper, startsWithVowel, movedLetters, quUnit, yStops };
}

/** What `pigWord` looks at, for the decoder, the vocabulary tags and the feedback steps. */
export function describeWord(word: string): WordShape {
  assertLetters(word);
  return shapeOf(word);
}

function pigLetters(word: string, dialect: Dialect): string {
  const shape = shapeOf(word);
  if (shape.startsWithVowel) {
    const suffix = VOWEL_SUFFIX[dialect];
    return word + (shape.allUpper ? suffix.toUpperCase() : suffix);
  }
  // The original lowers the first letter unless the whole word is capitals, then raises
  // whatever letter ends up first. Letters in the middle travel with their case untouched.
  const letters = shape.allUpper ? word : lowerFirst(word);
  const turned = letters.slice(shape.movedLetters) + letters.slice(0, shape.movedLetters);
  const cased = shape.firstUpper ? upperFirst(turned) : turned;
  return cased + (shape.allUpper ? 'AY' : CONSONANT_SUFFIX);
}

/** Pig Latin for one run of ASCII letters. */
export function pigWord(word: string, dialect: Dialect): string {
  assertLetters(word);
  return pigLetters(word, dialect);
}

export interface TranslateResult {
  /** Everything the original would have printed. */
  text: string;
  /** True when a word reached its 1,025th letter and the original would have stopped. */
  ateTooMuch: boolean;
}

export interface TranslateOptions {
  /**
   * What to do with letters still waiting when the text ends. The original reads a terminal and
   * only translates a word when a non-letter follows it, so a word at the very end of the input
   * is lost; `'finish'` (the default) translates it, `'drop'` reproduces the original.
   */
  endOfText?: 'finish' | 'drop';
}

/** Pig Latin for any text: letters form words, every other character passes through. */
export function translate(
  text: string,
  dialect: Dialect,
  options: TranslateOptions = {},
): TranslateResult {
  const pieces: string[] = [];
  let wordStart = -1;
  for (let i = 0; i < text.length; i++) {
    const char = text[i]!;
    if (isLetter(char)) {
      if (wordStart < 0) wordStart = i;
      if (i - wordStart >= MAX_WORD_LETTERS) return { text: pieces.join(''), ateTooMuch: true };
      continue;
    }
    if (wordStart >= 0) {
      pieces.push(pigLetters(text.slice(wordStart, i), dialect));
      wordStart = -1;
    }
    pieces.push(char);
  }
  if (wordStart >= 0 && options.endOfText !== 'drop') {
    pieces.push(pigLetters(text.slice(wordStart), dialect));
  }
  return { text: pieces.join(''), ateTooMuch: false };
}
