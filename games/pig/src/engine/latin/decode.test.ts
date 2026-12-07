import { beforeAll, describe, expect, it } from 'vitest';
import { accepts, explain, sources } from './decode';
import { DIALECTS, pigWord } from './pigout';
import { answerPool, isWord, loadVocab } from './vocab';

beforeAll(loadVocab);

describe('sources', () => {
  it('finds both readings of a vowel-word ending', () => {
    expect(sources('eatway', 'berkeley')).toEqual(['eat', 'twea', 'weat']);
  });

  it('finds every split of a plain word', () => {
    expect(sources('ellohay', 'berkeley')).toContain('hello');
    expect(sources('ingstray', 'berkeley')).toContain('string');
  });

  it('knows the y and qu cases', () => {
    expect(sources('yelloway', 'berkeley')).toContain('yellow');
    expect(sources('ietquay', 'berkeley')).toEqual(['quiet', 'tquie']);
    expect(sources('atqay', 'berkeley')).toEqual(['qat', 'tqa']);
  });

  it('shares a form between words in the other dialects (at and hat both give athay)', () => {
    expect(sources('athay', 'hay')).toEqual(['at', 'hat', 'tha']);
    expect(sources('atyay', 'yay')).toContain('at');
  });

  it('returns nothing for text that is not lower-case Pig Latin', () => {
    expect(sources('Ietquay', 'berkeley')).toEqual([]);
    expect(sources('hello', 'berkeley')).toEqual([]);
    expect(sources('', 'berkeley')).toEqual([]);
  });

  it('is exact: every source translates back, for every answer word', () => {
    for (const dialect of DIALECTS) {
      for (const word of answerPool().filter((_, i) => i % 7 === 0)) {
        const pig = pigWord(word, dialect);
        const found = sources(pig, dialect);
        expect(found).toContain(word);
        for (const source of found) expect(pigWord(source, dialect)).toBe(pig);
      }
    }
  });
});

describe('accepts', () => {
  it('takes any dictionary word that fits', () => {
    expect(accepts('eat', 'eatway', 'berkeley', isWord)).toBe(true);
    expect(accepts('eat', 'eathay', 'hay', isWord)).toBe(true);
    expect(accepts('heat', 'eathay', 'hay', isWord)).toBe(true);
  });

  it('refuses a fitting string that is not a word, and a word that does not fit', () => {
    expect(isWord('weat')).toBe(false);
    expect(accepts('weat', 'eatway', 'berkeley', isWord)).toBe(false);
    expect(accepts('ate', 'eatway', 'berkeley', isWord)).toBe(false);
  });

  it('trims and ignores case on both sides', () => {
    expect(accepts('  Quiet ', 'ietquay', 'berkeley', isWord)).toBe(true);
    expect(accepts('quiet', 'Ietquay', 'berkeley', isWord)).toBe(true);
  });

  it('refuses empty and non-letter answers', () => {
    expect(accepts('', 'ay', 'berkeley', () => true)).toBe(false);
    expect(accepts("it's", 'itsay', 'berkeley', () => true)).toBe(false);
  });

  it('round-trips every answer word in every dialect', () => {
    for (const dialect of DIALECTS) {
      for (const word of answerPool()) {
        expect(accepts(word, pigWord(word, dialect), dialect, isWord)).toBe(true);
      }
    }
  });
});

describe('explain', () => {
  it('describes a vowel word', () => {
    expect(explain('apple', 'berkeley')).toEqual({ kind: 'vowel', suffix: 'way' });
    expect(explain('APPLE', 'hay')).toEqual({ kind: 'vowel', suffix: 'HAY' });
  });

  it('describes a move', () => {
    expect(explain('string', 'berkeley')).toEqual({
      kind: 'move',
      moved: 'str',
      rest: 'ing',
      suffix: 'ay',
      quUnit: false,
      yStops: false,
      capitalised: false,
      allCaps: false,
    });
  });

  it('flags qu, y and capitals', () => {
    expect(explain('Squid', 'berkeley')).toMatchObject({
      moved: 'squ',
      rest: 'id',
      quUnit: true,
      capitalised: true,
    });
    expect(explain('myth', 'berkeley')).toMatchObject({ moved: 'm', rest: 'yth', yStops: true });
    expect(explain('yellow', 'berkeley')).toMatchObject({
      moved: '',
      rest: 'yellow',
      yStops: true,
    });
    expect(explain('HMM', 'berkeley')).toMatchObject({
      moved: 'HMM',
      rest: '',
      suffix: 'AY',
      allCaps: true,
    });
  });

  it('agrees with pigWord', () => {
    for (const word of answerPool().filter((_, i) => i % 11 === 0)) {
      const step = explain(word, 'berkeley');
      if (step.kind === 'vowel') expect(word + step.suffix).toBe(pigWord(word, 'berkeley'));
      else expect(step.rest + step.moved + step.suffix).toBe(pigWord(word, 'berkeley'));
    }
  });
});
