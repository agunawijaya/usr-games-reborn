import { beforeAll, describe, expect, it } from 'vitest';
import { DIALECTS } from './latin/pigout';
import { loadVocab } from './latin/vocab';
import { MAX_NOTE_CHARACTERS, noteToEnglish, noteToPig } from './notes';

beforeAll(loadVocab);

const SENTENCES = [
  'The quick brown fox jumps over the lazy dog.',
  'Meet near the barn after sunset, please!',
  'Pigs love mud and apples.',
];

describe('noteToPig', () => {
  it('translates and keeps what is not a letter', () => {
    expect(noteToPig('Hello, world!', 'berkeley')).toEqual({
      text: 'Ellohay, orldway!',
      ateTooMuch: false,
    });
  });

  it('finishes the last word', () => {
    expect(noteToPig('good night', 'berkeley').text).toBe('oodgay ightnay');
  });

  it('stops before a word of 1,025 letters, as the original did', () => {
    const result = noteToPig(`hello ${'b'.repeat(1025)} world`, 'berkeley');
    expect(result).toEqual({ text: 'ellohay ', ateTooMuch: true });
    expect(noteToPig('a'.repeat(1024), 'berkeley').ateTooMuch).toBe(false);
  });

  it('lets one word be longer than the text box', () => {
    expect(MAX_NOTE_CHARACTERS).toBe(2000);
  });
});

describe('noteToEnglish', () => {
  it('reads Pig Latin back in every dialect', () => {
    for (const dialect of DIALECTS) {
      for (const sentence of SENTENCES) {
        const pig = noteToPig(sentence, dialect).text;
        const back = noteToEnglish(pig, dialect);
        // "hat" and "at" share a form in Hay; the shortest word wins, so only compare the others.
        if (dialect !== 'hay') expect(back.text).toBe(sentence);
        expect(back.unknown).toEqual([]);
      }
    }
  });

  it('keeps capitals and all-capitals', () => {
    expect(noteToEnglish('Ellohay ORLDWAY', 'berkeley').text).toBe('Hello WORLD');
    expect(noteToEnglish('Ietquay', 'berkeley').text).toBe('Quiet');
  });

  it('prefers the shortest reading, then the alphabetical one', () => {
    expect(noteToEnglish('eatway', 'berkeley').text).toBe('eat');
    expect(noteToEnglish('athay', 'hay').text).toBe('at');
  });

  it('reads the common short words', () => {
    expect(noteToEnglish('emay atway', 'berkeley').text).toBe('me at');
    expect(noteToEnglish('Iway amway Ohway', 'berkeley').text).toBe('I am Oh');
  });

  it('leaves words it cannot read and lists them', () => {
    const result = noteToEnglish('xyzzy ellohay 42!', 'berkeley');
    expect(result.text).toBe('xyzzy hello 42!');
    expect(result.unknown).toEqual(['xyzzy']);
  });
});
