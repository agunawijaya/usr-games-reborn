/*
 * The forgiving comparison: two answers are "the same" when they fold to the same text for the
 * column's kind. Folding never changes what the player sees, only what is compared.
 */

export type ColumnKind =
  'text' | 'verse' | 'number' | 'sequence' | 'morse' | 'command' | 'glyph' | 'flag' | 'clue';

export const COLUMN_KINDS: readonly ColumnKind[] = [
  'text',
  'verse',
  'number',
  'sequence',
  'morse',
  'command',
  'glyph',
  'flag',
  'clue',
];

/** Letters that Unicode decomposition leaves whole but that have an everyday plain spelling. */
const PLAIN_SPELLINGS: Readonly<Record<string, string>> = {
  ß: 'ss',
  æ: 'ae',
  œ: 'oe',
  ø: 'o',
  đ: 'd',
  ł: 'l',
  þ: 'th',
  ı: 'i',
};

const COMBINING_MARKS = /\p{M}/gu;
const PLAIN_SPELLING_LETTERS = /[ßæœøđłþı]/g;
const APOSTROPHES = /['’`]/g;
const WORD_JOINERS = /[\p{Pd}/\\]/gu;
const PUNCTUATION = /\p{P}/gu;
const WHITESPACE_RUNS = /\s+/g;

function collapseSpaces(text: string): string {
  return text.replace(WHITESPACE_RUNS, ' ').trim();
}

function foldWords(value: string): string {
  const folded = foldLetters(value);
  // A value made only of punctuation (a Morse character such as "?") would fold to nothing and
  // match every other such value, so it stays as typed.
  return folded.length === 0 ? value.trim().toLowerCase() : folded;
}

function foldLetters(value: string): string {
  return collapseSpaces(
    value
      .toLowerCase()
      .normalize('NFD')
      .replace(COMBINING_MARKS, '')
      .replace(PLAIN_SPELLING_LETTERS, (letter) => PLAIN_SPELLINGS[letter] ?? letter)
      .replace(APOSTROPHES, '')
      .replace(WORD_JOINERS, ' ')
      .replace(/&/g, ' and ')
      .replace(PUNCTUATION, ''),
  );
}

function foldNumber(value: string): string {
  return value.replace(/[\s,]/g, '');
}

function foldSequence(value: string): string {
  return value
    .split(/[\s,;]+/)
    .filter((part) => part.length > 0)
    .join(', ');
}

function foldMorse(value: string): string {
  return collapseSpaces(value.replace(/[·•∙⋅]/g, '.').replace(/[−–—_]/g, '-'));
}

export function fold(kind: ColumnKind, value: string): string {
  switch (kind) {
    case 'text':
    case 'verse':
    case 'clue':
      return foldWords(value);
    case 'number':
      return foldNumber(value);
    case 'sequence':
      return foldSequence(value);
    case 'morse':
      return foldMorse(value);
    case 'command':
      return collapseSpaces(value.toLowerCase());
    case 'glyph':
    case 'flag':
      return value.trim().toLowerCase();
  }
}

function letterCount(text: string): number {
  return text.match(/\p{L}/gu)?.length ?? 0;
}

/** How many single-character slips a typed answer may have and still count. */
export function typoAllowance(kind: ColumnKind, foldedAnswer: string): number {
  const letters = letterCount(foldedAnswer);
  if (kind === 'text') return letters >= 5 ? 1 : 0;
  if (kind === 'verse') {
    if (letters >= 20) return 2;
    return letters >= 5 ? 1 : 0;
  }
  return 0;
}

/**
 * Optimal string alignment distance: insertions, deletions, substitutions and swaps of two
 * neighbours each cost one. Once every way forward costs more than `cap` the search stops and
 * `cap + 1` is returned, because callers only care whether the distance is within the cap.
 */
export function editDistance(a: string, b: string, cap: number = Number.POSITIVE_INFINITY): number {
  const left = Array.from(a);
  const right = Array.from(b);
  if (Math.abs(left.length - right.length) > cap) return cap + 1;
  if (left.length === 0) return right.length;
  if (right.length === 0) return left.length;

  let beforePrevious: number[] = [];
  let previous = Array.from({ length: right.length + 1 }, (_, column) => column);
  for (let row = 1; row <= left.length; row++) {
    const current = [row];
    let rowMinimum = row;
    for (let column = 1; column <= right.length; column++) {
      const substitution = left[row - 1] === right[column - 1] ? 0 : 1;
      let best = Math.min(
        (previous[column] ?? 0) + 1,
        (current[column - 1] ?? 0) + 1,
        (previous[column - 1] ?? 0) + substitution,
      );
      const swapped =
        row > 1 &&
        column > 1 &&
        left[row - 1] === right[column - 2] &&
        left[row - 2] === right[column - 1];
      if (swapped) best = Math.min(best, (beforePrevious[column - 2] ?? 0) + 1);
      current[column] = best;
      rowMinimum = Math.min(rowMinimum, best);
    }
    if (rowMinimum > cap) return cap + 1;
    beforePrevious = previous;
    previous = current;
  }
  const distance = previous[right.length] ?? 0;
  return distance > cap ? cap + 1 : distance;
}
