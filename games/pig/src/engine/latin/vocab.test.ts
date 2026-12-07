import { beforeAll, describe, expect, it } from 'vitest';
import { VOCAB_STATS } from '../../data/vocab.data';
import { answerPool, difficultyOf, isWord, loadVocab } from './vocab';
import { TAGS, tagsOf } from './wordtags';

beforeAll(loadVocab);

describe('vocabulary', () => {
  it('has the sizes the build reported', () => {
    expect(VOCAB_STATS.commonWords).toBeGreaterThan(55_000);
    expect(answerPool()).toHaveLength(VOCAB_STATS.answerWords);
    expect(VOCAB_STATS.answerWords).toBeGreaterThan(3_000);
  });

  it('holds only lower-case words of three letters or more', () => {
    for (const word of answerPool()) expect(word).toMatch(/^[a-z]{3,9}$/);
  });

  it('answers questions about words', () => {
    expect(isWord('anchor')).toBe(true);
    expect(isWord('zzzzzz')).toBe(false);
    expect(isWord('Anchor')).toBe(false);
  });

  it('has a non-empty pool for every tag, and every member carries the tag', () => {
    for (const tag of TAGS) {
      const pool = answerPool(tag);
      expect(pool.length, tag).toBeGreaterThan(50);
      for (const word of pool.slice(0, 200)) expect(tagsOf(word)).toContain(tag);
    }
  });

  it('narrows to commoner words on request', () => {
    expect(answerPool(undefined, 10).length).toBeLessThan(answerPool().length);
    expect(answerPool(undefined, 10).length).toBeGreaterThan(500);
  });

  it('lists answers easiest first', () => {
    const scores = answerPool().map(difficultyOf);
    expect(scores).toEqual([...scores].sort((a, b) => a - b));
  });
});

describe('tags and difficulty', () => {
  it.each([
    ['apple', ['vowel']],
    ['dog', ['single']],
    ['string', ['cluster']],
    ['quiet', ['single', 'qu']],
    ['squid', ['cluster', 'qu']],
    ['myth', ['single', 'y']],
    ['yellow', ['y']],
    ['player', ['cluster']],
  ])('%s is tagged %j', (word, tags) => {
    expect(tagsOf(word)).toEqual(tags);
  });

  it('climbs from short vowel words through clusters, qu, y and capitals', () => {
    const ladder = ['ice', 'dog', 'string', 'squid', 'myth', 'Squid', 'SQUID', 'McQuid'].map(
      difficultyOf,
    );
    expect(ladder[0]).toBeLessThan(ladder[1]!);
    expect(ladder[1]).toBeLessThan(ladder[2]!);
    expect(ladder[2]).toBeLessThan(ladder[3]!);
    expect(ladder[3]).toBeLessThan(ladder[5]!);
    expect(ladder[5]).toBeLessThanOrEqual(ladder[6]!);
    expect(difficultyOf('quiet')).toBeGreaterThan(difficultyOf('quest') - 5);
    expect(difficultyOf('myth')).toBeGreaterThan(difficultyOf('moth'));
    expect(ladder[7]).toBeGreaterThan(ladder[3]!);
  });

  it('grows with length', () => {
    expect(difficultyOf('stringing')).toBeGreaterThan(difficultyOf('string'));
  });
});
