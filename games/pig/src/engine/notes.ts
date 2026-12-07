import { sources } from './latin/decode';
import { type Dialect, isLetter, translate } from './latin/pigout';
import { isWord } from './latin/vocab';

/** Common one- and two-letter words; the dictionary has none, so a note may still use them. */
export const SHORT_WORDS: ReadonlySet<string> = new Set(
  'a i am an as at be by do go he hi if in is it me my no of oh ok on or so to up us we ox'.split(
    ' ',
  ),
);

/** The text box's limit; a single word may run on past it so the original's limit can be reached. */
export const MAX_NOTE_CHARACTERS = 2000;

export interface NoteToPig {
  text: string;
  /** A word reached its 1,025th letter. `text` is then what came before that word. */
  ateTooMuch: boolean;
}

export interface NoteToEnglish {
  text: string;
  /** Words with no dictionary word behind them, left as they were typed. */
  unknown: string[];
}

/** English into Pig Latin, as the original filter would print it (a last word is finished). */
export function noteToPig(text: string, dialect: Dialect): NoteToPig {
  return translate(text, dialect);
}

function matchCase(source: string, typed: string): string {
  const letters = typed.length;
  const allCaps = typed === typed.toUpperCase() && typed !== typed.toLowerCase();
  if (allCaps && (letters > 1 || /[A-Z]/.test(typed))) return source.toUpperCase();
  if (typed.charAt(0) !== typed.charAt(0).toLowerCase()) {
    return source.charAt(0).toUpperCase() + source.slice(1);
  }
  return source;
}

/** The shortest dictionary word behind a Pig Latin word, ties in alphabetical order. */
function readWord(typed: string, dialect: Dialect): string | null {
  const candidates = sources(typed.toLowerCase(), dialect).filter(
    (word) => isWord(word) || SHORT_WORDS.has(word),
  );
  return candidates.length > 0 ? matchCase(candidates[0]!, typed) : null;
}

/**
 * Pig Latin back into English. Every run of letters is read with the decoder; where a Pig Latin
 * word has several readings the shortest dictionary word wins. Needs `loadVocab()` first.
 */
export function noteToEnglish(text: string, dialect: Dialect): NoteToEnglish {
  const unknown: string[] = [];
  const pieces: string[] = [];
  let start = -1;

  function finishWord(end: number): void {
    if (start < 0) return;
    const typed = text.slice(start, end);
    const english = readWord(typed, dialect);
    if (english === null) unknown.push(typed);
    pieces.push(english ?? typed);
    start = -1;
  }

  for (let i = 0; i < text.length; i++) {
    if (isLetter(text[i]!)) {
      if (start < 0) start = i;
      continue;
    }
    finishWord(i);
    pieces.push(text[i]!);
  }
  finishWord(text.length);
  return { text: pieces.join(''), unknown };
}
