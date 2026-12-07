import { describeWord } from './pigout';

/** What makes a word hard to turn into Pig Latin, or back. A word can carry several. */
export type Tag = 'vowel' | 'single' | 'cluster' | 'qu' | 'y';

export const TAGS: readonly Tag[] = ['vowel', 'single', 'cluster', 'qu', 'y'];

/** Answer words are common ones: SCOWL's small size or smaller. */
export const ANSWER_MAX_SIZE = 35;
export const MIN_ANSWER_LETTERS = 3;
export const MAX_ANSWER_LETTERS = 9;

/** Consonant letters in front of the first vowel; the `u` that follows a `q` is not one. */
function leadingConsonants(movedLetters: number, quUnit: boolean): number {
  return movedLetters - (quUnit ? 1 : 0);
}

/**
 * Tags for a word of ASCII letters. `vowel`: starts with a, e, i, o or u. `single` and
 * `cluster`: one, or two or more, consonants lead. `qu`: a `q` leads and carries its `u`. `y`:
 * the first vowel-like letter is a `y` (myth, yellow), which the rules treat as a vowel.
 */
export function tagsOf(word: string): Tag[] {
  const shape = describeWord(word);
  const consonants = leadingConsonants(shape.movedLetters, shape.quUnit);
  const tags: Tag[] = [];
  if (shape.startsWithVowel) tags.push('vowel');
  if (consonants === 1) tags.push('single');
  if (consonants >= 2) tags.push('cluster');
  if (shape.quUnit) tags.push('qu');
  if (shape.yStops) tags.push('y');
  return tags;
}

const SINGLE_CONSONANT_COST = 3;
const CLUSTER_CONSONANT_COST = 3;
const QU_COST = 5;
const Y_COST = 5;
const CAPITALISED_COST = 4;
const ALL_CAPS_COST = 4;
const INTERNAL_CAPITALS_COST = 6;

/**
 * A number that climbs with length, the run of leading consonants, `qu`, `y` and capitals, so a
 * round order from short vowel words to clusters, `qu`, `y` and capitals is a plain sort.
 */
export function difficultyOf(word: string): number {
  const shape = describeWord(word);
  const consonants = leadingConsonants(shape.movedLetters, shape.quUnit);
  let score = word.length;
  score += consonants === 1 ? SINGLE_CONSONANT_COST : consonants * CLUSTER_CONSONANT_COST;
  if (shape.quUnit) score += QU_COST;
  if (shape.yStops) score += Y_COST;
  if (shape.allUpper) score += ALL_CAPS_COST;
  else if (/[A-Z]/.test(word.slice(1))) score += INTERNAL_CAPITALS_COST;
  else if (shape.firstUpper) score += CAPITALISED_COST;
  return score;
}
