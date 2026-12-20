import { describe, expect, it } from 'vitest';
import { MONSTERS } from '../../data/monsters.generated';
import { BESTIARY } from './bestiary';

describe('the bestiary', () => {
  it('has a body for every monster in the data', () => {
    const missing = MONSTERS.filter((m) => !BESTIARY[m.key]).map((m) => m.key);
    expect(missing).toEqual([]);
  });
});
