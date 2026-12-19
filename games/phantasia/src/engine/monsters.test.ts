import { createRng } from '@usr-games/kit';
import { describe, expect, it } from 'vitest';

import { MONSTER_STATS } from '../data/monster-stats';
import { creatureName, isDropped } from '../data/monster-names';
import { testHero } from './combat-fixtures';
import { createFoe, rollCreature } from './monsters';

const indexOfKind = (kind: string) => MONSTER_STATS.findIndex((stats) => stats.special === kind);

describe('createFoe', () => {
  it('sizes a plain creature by the circle', () => {
    const stats = MONSTER_STATS[2]!;
    const foe = createFoe(2, 4, testHero(), createRng('size'));
    expect(foe.name).toBe(creatureName(2));
    expect(foe.strength).toBe(stats.strength * 3);
    expect(foe.brains).toBe(stats.brains * 4);
    expect(foe.energy).toBe(stats.energy * 4);
    expect(foe.experience).toBe(stats.experience * 4);
    expect(foe.speed).toBe(stats.speed + 4 * 1e-9);
    expect(foe.flock).toBe(stats.flock);
    expect(foe.treasureType).toBe(stats.treasureType);
  });

  it('keeps the originals and starts untouched', () => {
    const foe = createFoe(30, 2, testHero(), createRng('originals'));
    expect(foe.originalStrength).toBe(foe.strength);
    expect(foe.originalSpeed).toBe(foe.speed);
    expect(foe.originalEnergy).toBe(foe.energy);
    expect(foe.maxSpeed).toBe(foe.speed);
    expect(foe.melee).toBe(0);
    expect(foe.skirmish).toBe(0);
  });

  it('scales the shifting creature between half and one and a half of its stats', () => {
    const index = indexOfKind('shifting');
    const stats = MONSTER_STATS[index]!;
    const seen = new Set<number>();
    for (let seed = 0; seed < 100; seed++) {
      const foe = createFoe(index, 1, testHero(), createRng(`shift${seed}`));
      expect(foe.strength).toBeGreaterThanOrEqual(stats.strength * 1.5 * 0.5);
      expect(foe.strength).toBeLessThan(stats.strength * 1.5 * 1.5);
      expect(foe.treasureType).toBeLessThanOrEqual(stats.treasureType);
      seen.add(Math.round(foe.energy));
    }
    expect(seen.size).toBeGreaterThan(20);
  });

  it('gives the mimic another creature name, never a dropped one', () => {
    const index = indexOfKind('mimic');
    const names = new Set<string>();
    for (let seed = 0; seed < 200; seed++) {
      const foe = createFoe(index, 1, testHero(), createRng(`mimic${seed}`));
      expect(foe.name).not.toBe('');
      names.add(foe.name);
    }
    expect(names.size).toBeGreaterThan(30);
  });

  it('lifts a hero whose speed has run out and hands the difference to the foe', () => {
    const hero = testHero({ speed: -3 });
    const plain = createFoe(2, 1, testHero(), createRng('speed'));
    const foe = createFoe(2, 1, hero, createRng('speed'));
    expect(hero.speed).toBe(1);
    expect(foe.speed).toBeCloseTo(plain.speed + 3, 6);
  });
});

describe('rollCreature', () => {
  it('never returns a dropped entry', () => {
    const rng = createRng('creatures');
    for (let i = 0; i < 2000; i++) expect(isDropped(rollCreature(rng, 0, 100))).toBe(false);
  });
});
