import { describe, expect, it } from 'vitest';
import { testHero } from './combat-fixtures';
import { BAND_THRESHOLDS } from './mercy';
import { findScene, sagaAt } from './saga-fixtures';
import { bandOf, creatureThreat, threatOf } from './threat';

const WEAK_CREATURE = 14;
const STRONG_CREATURE = 60;

const newHero = () =>
  testHero({ level: 0, might: 12, energy: 40, maxEnergy: 40, shield: 2, speed: 12, brains: 10 });

describe('threat bands', () => {
  it('cut at the stated thresholds', () => {
    expect(bandOf(BAND_THRESHOLDS.easy)).toBe('easy');
    expect(bandOf(BAND_THRESHOLDS.easy - 0.01)).toBe('even');
    expect(bandOf(BAND_THRESHOLDS.even)).toBe('even');
    expect(bandOf(BAND_THRESHOLDS.even - 0.01)).toBe('hard');
    expect(bandOf(BAND_THRESHOLDS.hard)).toBe('hard');
    expect(bandOf(BAND_THRESHOLDS.hard - 0.01)).toBe('deadly');
  });

  it('calls a mighty hero against a tame creature easy, and a new hero against a strong one deadly', () => {
    expect(threatOf(testHero(), WEAK_CREATURE, 1).band).toBe('easy');
    expect(threatOf(newHero(), STRONG_CREATURE, 2).band).toBe('deadly');
  });

  it('falls as the creature grows stronger', () => {
    const hero = newHero();
    const tame = threatOf(hero, WEAK_CREATURE, 1).winChance;
    const strong = threatOf(hero, STRONG_CREATURE, 2).winChance;
    expect(strong).toBeLessThan(tame);
  });

  it('gives the same answer every time and leaves the hero untouched', () => {
    const hero = newHero();
    const before = JSON.stringify(hero);
    const first = threatOf(hero, 20, 2);
    expect(threatOf({ ...hero }, 20, 2)).toEqual(first);
    expect(JSON.stringify(hero)).toBe(before);
  });

  it('answers an uncached question within a few milliseconds', () => {
    const hero = testHero({ might: 33, energy: 123 });
    const started = performance.now();
    for (let monster = 14; monster < 34; monster++) threatOf(hero, monster, 2);
    expect((performance.now() - started) / 20).toBeLessThan(15);
  });
});

describe('creatureThreat', () => {
  const found = findScene((scene) => scene.creatures.length > 0);
  const state = sagaAt(found.seed, found.cell);

  it('rates a creature standing in the scene the hero is in', () => {
    const creature = found.scene.creatures[0]!;
    expect(creatureThreat(state, creature.id)).toEqual(
      threatOf(state.hero, creature.monster, found.scene.circle),
    );
  });

  it('is null for a creature that is not in the scene', () => {
    expect(creatureThreat(state, 'nowhere:1:0')).toBeNull();
  });
});
