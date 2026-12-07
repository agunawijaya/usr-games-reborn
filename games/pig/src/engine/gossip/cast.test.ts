import { describe, expect, it } from 'vitest';
import { FOODS, missingObject, OBJECTS, SUSPECTS, suspect, TIMES } from './cast';
import { isReadableWord, wordsOf } from './testWords';

describe('cast', () => {
  it('has eight suspects, four objects, six times and eight foods', () => {
    expect(SUSPECTS.map((s) => s.id)).toEqual([
      'hen',
      'goat',
      'cow',
      'fox',
      'duck',
      'sheep',
      'cat',
      'crow',
    ]);
    expect(OBJECTS).toHaveLength(4);
    expect(TIMES).toHaveLength(6);
    expect(FOODS).toHaveLength(8);
  });

  it('gives every suspect a trace, a sound, a haunt and a name nobody else shares', () => {
    for (const field of ['name', 'trace', 'sound', 'haunt', 'snack'] as const) {
      const values = SUSPECTS.map((s) => s[field]);
      expect(new Set(values).size).toBe(values.length);
    }
  });

  it('looks things up by id', () => {
    expect(suspect('goat').trace).toBe('a chewed rope');
    expect(missingObject('scarf').title).toBe('The missing scarf');
  });

  it('uses only common dictionary words', () => {
    const phrases = [
      ...SUSPECTS.flatMap((s) => [s.name, s.trace, s.sound, s.haunt, s.snack]),
      ...OBJECTS.flatMap((o) => [o.noun, o.title]),
      ...TIMES,
      ...FOODS,
    ];
    const unknown = phrases.flatMap(wordsOf).filter((word) => !isReadableWord(word));
    expect(unknown).toEqual([]);
  });
});
