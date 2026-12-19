import { validatePackages } from '@usr-games/kit';
import { describe, expect, it } from 'vitest';
import { UNDERFOLD_PACKAGES, packageTitle } from './packages.ts';

describe('the Underfold packages', () => {
  it('are twelve, valid for the Hall, with ids in kebab case', () => {
    expect(UNDERFOLD_PACKAGES).toHaveLength(12);
    expect(validatePackages('adventure', UNDERFOLD_PACKAGES)).toEqual([]);
    for (const pkg of UNDERFOLD_PACKAGES) expect(pkg.id).toMatch(/^[a-z]+(-[a-z]+)*$/);
  });

  it('split six core, four extra and two rare', () => {
    const count = (tier: string): number =>
      UNDERFOLD_PACKAGES.filter((pkg) => pkg.tier === tier).length;
    expect([count('core'), count('extra'), count('rare')]).toEqual([6, 4, 2]);
  });

  it('looks titles up by id, falling back to the id', () => {
    expect(packageTitle('troll-toll')).toBe('Troll Toll');
    expect(packageTitle('unknown')).toBe('unknown');
  });
});
