import { createRng } from '@usr-games/kit';
import { describe, expect, it } from 'vitest';
import { isDropped } from '../data/monster-names';
import { pickMonster, wanderingChance } from './encounters';

describe('pickMonster', () => {
  it('draws the tamest creatures in the Heartland', () => {
    const rng = createRng('heart');
    for (let i = 0; i < 500; i++) {
      const monster = pickMonster(1, false, rng);
      expect(monster).toBeGreaterThanOrEqual(14);
      expect(monster).toBeLessThanOrEqual(38);
    }
  });
  it('never returns a dropped entry, even in the marsh', () => {
    const rng = createRng('marsh');
    for (let i = 0; i < 1000; i++) {
      const monster = pickMonster(25, true, rng);
      expect(monster).toBeLessThan(15);
      expect(isDropped(monster)).toBe(false);
    }
    for (const circle of [4, 10, 20, 40]) {
      for (let i = 0; i < 300; i++) expect(isDropped(pickMonster(circle, false, rng))).toBe(false);
    }
  });
});

describe('wanderingChance', () => {
  it('is the original 20 percent for one crossing and compounds', () => {
    expect(wanderingChance(0)).toBe(0);
    expect(wanderingChance(1)).toBeCloseTo(0.2);
    expect(wanderingChance(2)).toBeCloseTo(0.36);
  });
});
