import { validateManifest, validatePackages } from '@usr-games/kit';
import { describe, expect, it } from 'vitest';
import manifest from '../../manifest.json';
import game from '../index';
import { UNDERFOLD_PACKAGES } from './packages';

describe('the manifest', () => {
  it('validates', () => {
    const result = validateManifest(manifest);
    expect(result.ok ? [] : result.errors).toEqual([]);
  });

  it('lists exactly the packages the game exports', () => {
    expect(manifest.packages).toEqual(UNDERFOLD_PACKAGES);
    expect(game.achievements).toBe(UNDERFOLD_PACKAGES);
    expect(validatePackages('adventure', manifest.packages as never)).toEqual([]);
  });
});
