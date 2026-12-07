// Adapted from rxp.c / quiz.c of BSD quiz (Jim R. Oldroyd, The Instruction Set; 1991, 1993 The Regents of the University of California). BSD licence: see LICENSES/.

/*
 * The answer-pattern language of the original quiz, kept quirk for quirk.
 *
 * A pattern compiles to a flat token stream in which groups and alternatives carry the index of
 * what follows them, and matching walks that stream with one shared cursor. The shape is the
 * original's on purpose: its matcher never backtracks (the first alternative that matches wins and
 * is never revisited), and the bank validator relies on that behaviour being identical.
 */

export class PatternError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PatternError';
  }
}

export interface CompiledPattern {
  readonly source: string;
  readonly tokens: readonly number[];
}

const LITERAL = -1;
const START_ANCHOR = -2;
const END_ANCHOR = -3;
const GROUP_START = -4;
const GROUP_END = -5;
const ALTERNATIVE_START = -6;
const ALTERNATIVE_END = -7;
const END_OF_PATTERN = -8;

/** The original's buffer size in tokens; a pattern that needs more is refused. */
const TOKEN_BUFFER_SIZE = 8192;
const TOKEN_HEADROOM = 4;

const DEFAULT_SPELLING_LIMIT = 512;

function isAsciiUpper(code: number): boolean {
  return code >= 65 && code <= 90;
}

function lowerAscii(text: string): string {
  return text.replace(/[A-Z]/g, (letter) => letter.toLowerCase());
}

class Compiler {
  readonly tokens: number[] = [];
  private cursor = 0;

  constructor(private readonly source: string) {}

  run(): readonly number[] {
    this.compileAlternatives(true);
    return this.tokens;
  }

  /**
   * Compiles alternatives up to the closing bracket of the current group (or the end of the
   * pattern for the outermost call). `outermost` is the original's `first` flag.
   */
  private compileAlternatives(outermost: boolean): void {
    const tokens = this.tokens;
    if (outermost) {
      // The whole pattern is anchored and wrapped in an invisible group.
      tokens.push(START_ANCHOR, GROUP_START, 0);
    }
    tokens.push(ALTERNATIVE_START);
    let alternativeEndSlot = tokens.length;
    tokens.push(0);

    let escaped = false;
    for (; this.cursor < this.source.length; this.cursor++) {
      if (tokens.length >= TOKEN_BUFFER_SIZE - TOKEN_HEADROOM) {
        throw new PatternError(`Pattern is too long: ${this.source}`);
      }
      const character = this.source.charAt(this.cursor);
      if (character === ':' && !escaped) break;
      if (escaped) {
        tokens.push(LITERAL, character.charCodeAt(0));
        escaped = false;
        continue;
      }
      switch (character) {
        case '\\':
          escaped = true;
          break;
        case '{':
        case '[': {
          tokens.push(GROUP_START);
          const groupEndSlot = tokens.length;
          tokens.push(0);
          this.cursor++;
          this.compileAlternatives(false);
          tokens.push(GROUP_END);
          tokens[groupEndSlot] = tokens.length;
          break;
        }
        case '}':
        case ']':
        case '|': {
          tokens.push(ALTERNATIVE_END);
          tokens[alternativeEndSlot] = tokens.length;
          if (character !== ']') {
            tokens.push(ALTERNATIVE_START);
            alternativeEndSlot = tokens.length;
            tokens.push(0);
          }
          if (character !== '|') {
            if (character !== ']') {
              // `{x}` is `[x|]`: the extra alternative is empty.
              tokens.push(ALTERNATIVE_END);
              tokens[alternativeEndSlot] = tokens.length;
            }
            if (outermost) {
              throw new PatternError(`Unmatched "${character}" in pattern: ${this.source}`);
            }
            return;
          }
          break;
        }
        default:
          tokens.push(LITERAL, character.charCodeAt(0));
          break;
      }
    }

    if (!outermost) {
      throw new PatternError(`Unterminated "[" or "{" group in pattern: ${this.source}`);
    }
    tokens.push(ALTERNATIVE_END);
    tokens[alternativeEndSlot] = tokens.length;
    tokens.push(GROUP_END);
    tokens[2] = tokens.length;
    tokens.push(END_ANCHOR, END_OF_PATTERN);
  }
}

export function compilePattern(source: string): CompiledPattern {
  return { source, tokens: new Compiler(source).run() };
}

interface MatchCursor {
  rp: number;
  sp: number;
}

/** One call of the original's rxp__match; `jumpOnFailure` is -1 where the C passes NULL. */
function matchFrom(
  tokens: readonly number[],
  text: string,
  cursor: MatchCursor,
  outermost: boolean,
  jumpOnSuccess: number,
  jumpOnFailure: number,
  textOnFailure: number,
): boolean {
  if (outermost) {
    cursor.rp = 0;
    cursor.sp = 0;
  }
  let groupEnd = -1;
  while (cursor.rp >= 0 && cursor.rp < TOKEN_BUFFER_SIZE && tokens[cursor.rp] !== END_OF_PATTERN) {
    switch (tokens[cursor.rp]) {
      case LITERAL: {
        cursor.rp++;
        const wanted = tokens[cursor.rp] ?? 0;
        const expected = isAsciiUpper(wanted) ? wanted + 32 : wanted;
        const actual = text.charCodeAt(cursor.sp++);
        if (expected !== actual) {
          cursor.rp = jumpOnFailure;
          cursor.sp = textOnFailure;
          return false;
        }
        cursor.rp++;
        break;
      }
      case START_ANCHOR:
        if (cursor.sp !== 0) return false;
        cursor.rp++;
        break;
      case END_ANCHOR:
        if (cursor.sp < text.length) return false;
        cursor.rp++;
        break;
      case GROUP_START:
        cursor.rp++;
        groupEnd = tokens[cursor.rp++] ?? -1;
        break;
      case ALTERNATIVE_START: {
        cursor.rp++;
        const nextAlternative = tokens[cursor.rp++] ?? -1;
        matchFrom(tokens, text, cursor, false, groupEnd, nextAlternative, cursor.sp);
        break;
      }
      case ALTERNATIVE_END:
        cursor.rp = jumpOnSuccess;
        return true;
      case GROUP_END:
        cursor.rp = jumpOnFailure;
        cursor.sp = textOnFailure;
        return false;
      default:
        throw new PatternError('Corrupt pattern');
    }
  }
  return tokens[cursor.rp] === END_OF_PATTERN;
}

export function matchPattern(pattern: CompiledPattern, input: string): boolean {
  const cursor: MatchCursor = { rp: 0, sp: 0 };
  return matchFrom(pattern.tokens, lowerAscii(input), cursor, true, -1, -1, 0);
}

interface ExpandCursor {
  rp: number;
  out: string[];
}

/** Picks the first alternative everywhere; mirrors rxp__expand. Null is the original's NULL. */
function expandFrom(
  tokens: readonly number[],
  cursor: ExpandCursor,
  outermost: boolean,
): string[] | null {
  while (cursor.rp < TOKEN_BUFFER_SIZE && tokens[cursor.rp] !== END_OF_PATTERN) {
    switch (tokens[cursor.rp]) {
      case LITERAL:
        cursor.rp++;
        cursor.out.push(String.fromCharCode(tokens[cursor.rp++] ?? 0));
        break;
      case GROUP_START: {
        cursor.rp++;
        const afterGroup = tokens[cursor.rp] ?? 0;
        cursor.rp++;
        if (expandFrom(tokens, cursor, false) === null) return null;
        cursor.rp = afterGroup;
        break;
      }
      case ALTERNATIVE_END:
        return cursor.out;
      case ALTERNATIVE_START:
        cursor.rp += 2;
        break;
      case START_ANCHOR:
      case END_ANCHOR:
      case GROUP_END:
        cursor.rp++;
        break;
      default:
        return null;
    }
  }
  if (outermost && tokens[cursor.rp] !== END_OF_PATTERN) return null;
  return cursor.out;
}

export function expandPattern(pattern: CompiledPattern): string {
  const expanded = expandFrom(pattern.tokens, { rp: 0, out: [] }, true);
  if (expanded === null) throw new PatternError('Corrupt pattern');
  return expanded.join('');
}

function joinDistinct(
  prefixes: readonly string[],
  endings: readonly string[],
  limit: number,
): string[] {
  const joined = new Set<string>();
  for (const prefix of prefixes) {
    for (const ending of endings) {
      joined.add(prefix + ending);
      if (joined.size > limit) throw tooManySpellings(limit);
    }
  }
  return [...joined];
}

function tooManySpellings(limit: number): PatternError {
  return new PatternError(`Pattern describes more than ${limit} spellings`);
}

/** Every string one group describes, first alternative first. `start` is a GROUP_START token. */
function groupSpellings(tokens: readonly number[], start: number, limit: number): string[] {
  let at = start + 2;
  const all = new Set<string>();
  while (tokens[at] === ALTERNATIVE_START) {
    at += 2;
    let partial: string[] = [''];
    while (tokens[at] !== ALTERNATIVE_END) {
      if (tokens[at] === LITERAL) {
        const letter = String.fromCharCode(tokens[at + 1] ?? 0);
        partial = partial.map((text) => text + letter);
        at += 2;
      } else if (tokens[at] === GROUP_START) {
        partial = joinDistinct(partial, groupSpellings(tokens, at, limit), limit);
        at = tokens[at + 1] ?? at + 2;
      } else {
        throw new PatternError('Corrupt pattern');
      }
    }
    at++;
    for (const text of partial) {
      all.add(text);
      if (all.size > limit) throw tooManySpellings(limit);
    }
  }
  return [...all];
}

export function spellings(
  pattern: CompiledPattern,
  limit: number = DEFAULT_SPELLING_LIMIT,
): string[] {
  return groupSpellings(pattern.tokens, 1, limit);
}
