import { beforeAll, describe, expect, it } from 'vitest';
import { DIALECTS } from '../latin/pigout';
import { answerPool, isWord, loadVocab } from '../latin/vocab';
import { tagsOf } from '../latin/wordtags';
import { createDrill, type DrillPrompt } from './drill';
import { PHRASES } from './phrases.data';

beforeAll(loadVocab);

const setup = { kind: 'decode', dialect: 'berkeley', seed: 'drill-test' } as const;

describe('prompts', () => {
  it('are deterministic per seed and index, in any order', () => {
    const a = createDrill(setup);
    const b = createDrill(setup);
    const forwards = Array.from({ length: 30 }, (_, i) => a.prompt(i));
    expect(b.prompt(25)).toEqual(forwards[25]);
    expect(b.prompt(3)).toEqual(forwards[3]);
    expect(createDrill({ ...setup, seed: 'other' }).prompt(4)).not.toEqual(forwards[4]);
  });

  it('climb through the topics', () => {
    const drill = createDrill(setup);
    const prompts = Array.from({ length: 10 }, (_, i) => drill.prompt(i));
    for (const i of [0, 1]) {
      expect(prompts[i]!.tags).toContain('vowel');
      expect(prompts[i]!.english.length).toBeGreaterThanOrEqual(3);
      expect(prompts[i]!.english.length).toBeLessThanOrEqual(5);
    }
    for (const i of [2, 3]) expect(prompts[i]!.tags).toEqual(['single']);
    for (const i of [4, 5]) expect(prompts[i]!.tags).toEqual(['cluster']);
    expect(prompts[6]!.tags).toContain('qu');
    expect(prompts[7]!.tags).toContain('y');
    expect(prompts[8]!.caps).toBe('capitalised');
    expect(prompts[8]!.english).toMatch(/^[A-Z][a-z]+$/);
    expect(prompts[9]!.kind).toBe('phrase');
    expect(prompts[9]!.caps).toBe('all');
    expect(PHRASES).toContain(prompts[9]!.english.toLowerCase());
    expect(prompts[9]!.english).toBe(prompts[9]!.english.toUpperCase());
    for (const prompt of prompts.slice(0, 9)) expect(prompt.kind).toBe('word');
  });

  it('keep a y word in the Berkeley form', () => {
    const prompt = createDrill(setup).prompt(7);
    expect(prompt.pig).toBe(`${prompt.english}ay`.replace(/^([^aeiouy]*)(.*)ay$/, '$2$1ay'));
  });

  it('never repeat across 60 prompts', () => {
    for (const kind of ['decode', 'encode'] as const) {
      const drill = createDrill({ ...setup, kind });
      const seen = new Set<string>();
      for (let i = 0; i < 60; i++) {
        const key = drill.prompt(i).english.toLowerCase();
        expect(seen.has(key), `${key} at ${i}`).toBe(false);
        seen.add(key);
      }
    }
  });

  it('keep going after the climb: a phrase every third prompt, capitals every seventh', () => {
    const drill = createDrill(setup);
    const prompts: DrillPrompt[] = Array.from({ length: 60 }, (_, i) => drill.prompt(i));
    for (let i = 10; i < 60; i++) {
      expect(prompts[i]!.kind === 'phrase', `kind at ${i}`).toBe(i % 3 === 0);
      if (i % 7 === 0) expect(prompts[i]!.caps).toBe('all');
    }
    expect(prompts.filter((p) => p.caps === 'all' && p.kind === 'phrase').length).toBeGreaterThan(
      2,
    );
    for (const prompt of prompts) {
      for (const tag of ['qu', 'y'] as const) {
        if (prompt.kind === 'word' && prompt.tags.includes(tag)) {
          expect(tagsOf(prompt.english)).toContain(tag);
        }
      }
    }
  });

  it('write pig as the translator does, in every dialect', () => {
    for (const dialect of DIALECTS) {
      const drill = createDrill({ ...setup, dialect });
      for (let i = 0; i < 12; i++) {
        const prompt = drill.prompt(i);
        expect(prompt.pig.length).toBeGreaterThan(prompt.english.length);
        expect(prompt.pig.toLowerCase()).not.toBe(prompt.english.toLowerCase());
      }
    }
  });

  it('ask for common words only', () => {
    const drill = createDrill(setup);
    for (let i = 0; i < 40; i++) {
      const prompt = drill.prompt(i);
      if (prompt.kind === 'word') {
        expect(answerPool()).toContain(prompt.english.toLowerCase());
      }
    }
  });
});

describe('decode check', () => {
  const eat: DrillPrompt = {
    index: 0,
    english: 'eat',
    pig: 'eatway',
    kind: 'word',
    tags: ['vowel'],
    caps: 'lower',
  };
  const drill = createDrill(setup);

  it('accepts the word we had in mind and any other word that fits', () => {
    expect(drill.check(eat, 'eat').right).toBe(true);
    expect(drill.check(eat, 'EAT.').right).toBe(true);
    expect(drill.check(eat, '  eat  ').accepted).toBe('eat');
  });

  it('rejects things that are not words, and wrong words', () => {
    expect(isWord('weat')).toBe(false);
    expect(drill.check(eat, 'weat')).toMatchObject({ right: false, accepted: null });
    expect(drill.check(eat, 'ate').right).toBe(false);
    expect(drill.check(eat, '').right).toBe(false);
  });

  it('matches phrases word for word, ignoring spacing, case and trailing marks', () => {
    const phrase: DrillPrompt = {
      index: 9,
      english: 'muddy boots',
      pig: 'uddymay ootsbay',
      kind: 'phrase',
      tags: ['single'],
      caps: 'lower',
    };
    expect(drill.check(phrase, 'Muddy   boots!').right).toBe(true);
    expect(drill.check(phrase, 'muddy').right).toBe(false);
    expect(drill.check(phrase, 'boots muddy').right).toBe(false);
  });

  it('says what was expected and explains every word', () => {
    const verdict = drill.check(eat, 'oops');
    expect(verdict.expected).toBe('eat');
    expect(verdict.steps).toEqual([
      { english: 'eat', pig: 'eatway', explanation: { kind: 'vowel', suffix: 'way' } },
    ]);
  });
});

describe('encode check', () => {
  const encode = createDrill({ ...setup, kind: 'encode' });
  const prompt = (english: string): DrillPrompt => {
    const drill = createDrill({ ...setup, kind: 'encode' });
    for (let i = 0; i < 40; i++) {
      if (drill.prompt(i).english === english) return drill.prompt(i);
    }
    return { index: 0, english, pig: '', kind: 'word', tags: [], caps: 'lower' };
  };

  it('wants the exact Pig Latin, case aside', () => {
    const queen = { ...prompt('queen'), english: 'queen', pig: 'eenquay' };
    expect(encode.check(queen, 'eenquay').right).toBe(true);
    expect(encode.check(queen, ' EENQUAY. ').right).toBe(true);
    expect(encode.check(queen, 'eenqay').right).toBe(false);
    expect(encode.check(queen, 'eenquay').expected).toBe('eenquay');
  });

  it('explains a moved cluster, a qu unit, a y, a capitalised vowel and all capitals', () => {
    const step = (english: string, dialect = 'berkeley' as const) =>
      createDrill({ kind: 'encode', dialect, seed: 'x' }).check(
        { index: 0, english, pig: '', kind: 'word', tags: [], caps: 'lower' },
        '',
      ).steps[0]!;
    expect(step('string').explanation).toMatchObject({ kind: 'move', moved: 'str', suffix: 'ay' });
    expect(step('queen').explanation).toMatchObject({ kind: 'move', moved: 'qu', quUnit: true });
    expect(step('yellow')).toMatchObject({ pig: 'yelloway' });
    expect(step('yellow').explanation).toMatchObject({ kind: 'move', moved: '', yStops: true });
    expect(step('Apple')).toMatchObject({
      pig: 'Appleway',
      explanation: { kind: 'vowel', suffix: 'way' },
    });
    expect(step('GARDEN').explanation).toMatchObject({
      kind: 'move',
      allCaps: true,
      suffix: 'AY',
      moved: 'G',
    });
  });
});
