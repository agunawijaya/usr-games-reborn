import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DIALECTS, describeWord, MAX_WORD_LETTERS, pigWord, translate } from './pigout';

const GOLDEN = readFileSync(new URL('../testing/pig-golden.txt', import.meta.url), 'utf8')
  .split('\n')
  .filter((line) => line !== '' && !line.startsWith('#'))
  .map((line) => {
    const tab = line.indexOf('\t');
    return { input: line.slice(0, tab), output: line.slice(tab + 1) };
  });

describe('golden pairs from the compiled BSD pig', () => {
  it('has a substantial fixture', () => {
    expect(GOLDEN.length).toBeGreaterThan(1000);
  });

  it('matches every line in the berkeley dialect', () => {
    const mismatches = GOLDEN.filter(
      ({ input, output }) => translate(`${input}\n`, 'berkeley').text !== `${output}\n`,
    );
    expect(mismatches.slice(0, 3)).toEqual([]);
  });
});

/** Each row was confirmed by running pig.c; the note names the line of the original it comes from. */
const RULES: ReadonlyArray<[string, string, string]> = [
  ['hello', 'ellohay', 'consonants move behind the stem'],
  ['string', 'ingstray', 'a whole cluster moves'],
  ['apple', 'appleway', 'vowel words take way (pig.c strchr "aeiouAEIOU")'],
  ['yellow', 'yelloway', 'a leading y is no vowel word, yet the move loop stops at it'],
  ['Yellow', 'Yelloway', 'the capital stays on the unmoved y'],
  ['myth', 'ythmay', 'y ends the consonant run in the middle of a word'],
  ['xyz', 'yzxay', 'y after one consonant'],
  ['quiet', 'ietquay', 'qu travels as a unit'],
  ['squid', 'idsquay', 'qu travels as a unit inside a cluster'],
  ['qat', 'atqay', 'a q without a u moves alone'],
  ['Quiet', 'Ietquay', 'lowered, moved, then the new first letter raised'],
  ['QUIET', 'IETQUAY', 'all capitals take AY and nothing is lowered'],
  ['McDonald', 'OnaldmcDay', 'internal capitals travel with their case'],
  ['hmm', 'hmmay', 'no vowel and no y: every letter moves'],
  ['Hmm', 'Hmmay', 'the first letter is raised again after the full turn'],
  ['HMM', 'HMMAY', 'no vowel, all capitals'],
  ['I', 'IWAY', 'a single capital counts as all capitals'],
  ['a', 'away', 'a single lower-case vowel'],
  ['Apple', 'Appleway', 'a capitalised vowel word keeps its capital'],
  ['APPLE', 'APPLEWAY', 'an all-caps vowel word takes WAY'],
  ['B', 'BAY', 'a single consonant capital is all-caps'],
];

describe('the original rules and quirks', () => {
  it.each(RULES)('%s -> %s (%s)', (english, pig) => {
    expect(pigWord(english, 'berkeley')).toBe(pig);
  });

  it('does not treat an apostrophe as part of a word', () => {
    expect(translate("don't", 'berkeley', { endOfText: 'finish' }).text).toBe("onday'tay");
  });

  it('passes digits, punctuation and non-ASCII characters through and ends words at them', () => {
    expect(translate('abc123 café!\n', 'berkeley').text).toBe('abcway123 afcayé!\n');
  });

  it('describes the move loop for the decoder', () => {
    expect(describeWord('squid')).toMatchObject({ movedLetters: 3, quUnit: true, yStops: false });
    expect(describeWord('yellow')).toMatchObject({
      movedLetters: 0,
      startsWithVowel: false,
      yStops: true,
    });
    expect(describeWord('hmm')).toMatchObject({ movedLetters: 3, yStops: false });
  });

  it('ignores case in where the letters go', () => {
    const words = ['quiet', 'squid', 'rhythm', 'hmm', 'yellow', 'apple', 'string', 'qat'];
    for (const word of words) {
      for (const dialect of DIALECTS) {
        expect(pigWord(word.toUpperCase(), dialect).toLowerCase()).toBe(pigWord(word, dialect));
      }
    }
  });

  it('refuses text that is not a run of letters', () => {
    expect(() => pigWord("don't", 'berkeley')).toThrow(RangeError);
    expect(() => pigWord('', 'berkeley')).toThrow(RangeError);
  });
});

describe('dialects', () => {
  it.each([
    ['eat', 'eatway', 'eatyay', 'eathay'],
    ['Eat', 'Eatway', 'Eatyay', 'Eathay'],
    ['EAT', 'EATWAY', 'EATYAY', 'EATHAY'],
    ['I', 'IWAY', 'IYAY', 'IHAY'],
  ])('vowel word %s takes its own suffix', (word, berkeley, yay, hay) => {
    expect(pigWord(word, 'berkeley')).toBe(berkeley);
    expect(pigWord(word, 'yay')).toBe(yay);
    expect(pigWord(word, 'hay')).toBe(hay);
  });

  it.each(['string', 'Quiet', 'yellow', 'HMM', 'McDonald'])(
    '%s is the same in every dialect',
    (word) => {
      expect(pigWord(word, 'yay')).toBe(pigWord(word, 'berkeley'));
      expect(pigWord(word, 'hay')).toBe(pigWord(word, 'berkeley'));
    },
  );
});

describe('the end of the text and the word buffer', () => {
  const longVowelWord = 'a'.repeat(MAX_WORD_LETTERS);

  it('finishes a word at the end of the text by default and drops it like the original on request', () => {
    expect(translate('hello world', 'berkeley').text).toBe('ellohay orldway');
    expect(translate('hello world', 'berkeley', { endOfText: 'drop' }).text).toBe('ellohay ');
  });

  it('translates a word of exactly 1,024 letters', () => {
    const result = translate(`hi ${longVowelWord} end`, 'berkeley');
    expect(result.ateTooMuch).toBe(false);
    expect(result.text).toBe(`ihay ${longVowelWord}way endway`);
  });

  it('stops at the 1,025th letter and keeps what came before the word', () => {
    const result = translate(`hi there ${longVowelWord}a and more`, 'berkeley');
    expect(result).toEqual({ text: 'ihay erethay ', ateTooMuch: true });
  });

  it('stops for a consonant-led word of 1,025 letters with nothing printed', () => {
    expect(translate(`x${longVowelWord}\n`, 'berkeley')).toEqual({ text: '', ateTooMuch: true });
  });
});
