import { describe, expect, it } from 'vitest';
import { receiptLine } from './receipt';

const titleOf = (id: string) => (id === 'deep-10' ? 'Ten down' : id);

describe('the results receipt line', () => {
  it('joins what happened and omits what did not', () => {
    expect(
      receiptLine(
        {
          xpGained: 38,
          packagesInstalled: ['deep-10'],
          rankChange: { from: 'operator', to: 'sysadmin' },
          cronJobsCompleted: [],
        },
        titleOf,
      ),
    ).toBe('+38 XP · Ten down installed · Rank: operator → sysadmin');
  });

  it('says nothing for an empty receipt', () => {
    const empty = { xpGained: 0, packagesInstalled: [], rankChange: null, cronJobsCompleted: [] };
    expect(receiptLine(empty, titleOf)).toBe('');
    expect(receiptLine(null, titleOf)).toBe('');
  });
});
