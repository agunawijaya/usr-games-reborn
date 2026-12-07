import { describe, expect, it } from 'vitest';
import { explain } from '../engine/latin/decode';
import { ruleChips, signWords } from './drill-run';

describe('the sign and its rule chips', () => {
  it('splits a moved word into the letters that stay, travel and end it', () => {
    expect(signWords([{ english: 'string', explanation: explain('string', 'berkeley') }])).toEqual([
      { rest: 'ing', moved: 'str', suffix: 'ay' },
    ]);
  });

  it('keeps a vowel word whole and gives it the dialect’s ending', () => {
    expect(signWords([{ english: 'apple', explanation: explain('apple', 'hay') }])).toEqual([
      { rest: 'apple', moved: '', suffix: 'hay' },
    ]);
  });

  it('names the hop in the direction of the drill', () => {
    const decode = ruleChips('decode', 'string', explain('string', 'berkeley')).map((c) => c.text);
    const encode = ruleChips('encode', 'string', explain('string', 'berkeley')).map((c) => c.text);
    expect(decode[0]).toBe('“str” hops back to the front');
    expect(encode[0]).toBe('“str” hops to the end');
  });

  it('mentions qu, y and capitals when they mattered', () => {
    const texts = (word: string) =>
      ruleChips('encode', word, explain(word, 'berkeley')).map((chip) => chip.text);
    expect(texts('queen')).toContain('“qu” travels together');
    expect(texts('rhythm')).toContain('“y” counts as a vowel inside a word');
    expect(texts('Garden')).toContain('the capital stays at the front');
    expect(texts('PIG')).toContain('all capitals stay capitals');
  });
});
