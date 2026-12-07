import { isCommonWord } from '@usr-games/words';
import { SHORT_WORDS } from '../notes';

/** Letters-only lower-case words of a phrase (a possessive 's is dropped). */
export function wordsOf(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/'s\b/g, '')
    .split(/[^a-z]+/)
    .filter(Boolean);
}

/** A common dictionary word, or one of the closed list of short words the dictionary leaves out. */
export function isReadableWord(word: string): boolean {
  return isCommonWord(word) || SHORT_WORDS.has(word);
}
