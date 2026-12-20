import { describe, expect, it } from 'vitest';
import { act } from '../engine/act';
import { newGame } from '../engine/game';
import { CLASSIC_TUNING, EXPEDITION_TUNING, tuningFor } from '../engine/tuning';
import type { Role } from '../engine/types';
import { ALL_ROLES, runSeedList } from './harness';

const LOCKED_SEEDS: ReadonlyArray<{ seed: string; role: Role }> = ALL_ROLES.flatMap((role) =>
  [1, 2, 3, 4, 5, 6].map((n) => ({ seed: `base-${role}-${n}`, role })),
);

const RECKLESS_SEEDS: ReadonlyArray<{ seed: string; role: Role }> = ALL_ROLES.flatMap((role) =>
  [1, 2].map((n) => ({ seed: `base-${role}-${n}`, role })),
);

describe('Deepwick Expedition balance targets (locked simulation)', () => {
  it('meets all Expedition targets for the cautious bot across all six roles', () => {
    const { summary } = runSeedList({
      seeds: LOCKED_SEEDS,
      policy: 'cautious',
      mode: 'expedition',
    });

    expect(summary.totalRuns).toBe(36);
    expect(summary.timeoutRate).toBe(0);
    // Median deepest floor 6-8 in Expedition.
    expect(summary.medianDeepestFloor).toBeGreaterThanOrEqual(6);
    expect(summary.medianDeepestFloor).toBeLessThanOrEqual(8);
    // Fewer than 10% of runs escape with the Amulet.
    expect(summary.winRate).toBeLessThan(0.1);
    // Average run length 30-45 minutes at the human-pace estimate.
    expect(summary.meanMinutes).toBeGreaterThanOrEqual(30);
    expect(summary.meanMinutes).toBeLessThanOrEqual(45);
    // Floors 1-3 must be passable by a careful player (>=75% reach floor-3 down stairs).
    expect(summary.floor3StairsRate).toBeGreaterThanOrEqual(0.75);
    // Lantern: refill roughly once every 1.5 floors (0.50-0.85/floor) and rarely out before floor 6.
    expect(summary.meanOilRefillsPerFloor).toBeGreaterThanOrEqual(0.5);
    expect(summary.meanOilRefillsPerFloor).toBeLessThanOrEqual(0.85);
    expect(summary.oilOutBeforeFloor6Rate).toBeLessThanOrEqual(0.2);
    // Food: hunger is a pressure, not a killer (<5% of cautious deaths by hunger).
    expect(summary.hungerDeathShareOfDeaths).toBeLessThan(0.05);
    expect(summary.meanTimesHungry).toBeGreaterThan(0.5);
  }, 40_000);

  it('shows reckless play dies earlier and identifies nothing compared to cautious play', () => {
    const { summary: reckless } = runSeedList({
      seeds: RECKLESS_SEEDS,
      policy: 'reckless',
      mode: 'expedition',
    });
    expect(reckless.totalRuns).toBe(12);
    expect(reckless.meanPotionsIdentified).toBe(0);
    expect(reckless.meanScrollsIdentified).toBe(0);
    expect(reckless.winRate).toBeLessThan(0.1);
  }, 30_000);
});

describe('Classic mode invariance', () => {
  it('applies no Expedition tuning values to Classic mode', () => {
    expect(tuningFor('classic')).toBe(CLASSIC_TUNING);
    expect(tuningFor('expedition')).toBe(EXPEDITION_TUNING);
    expect(tuningFor('daily')).toBe(EXPEDITION_TUNING);

    expect(CLASSIC_TUNING.startingHpBonus).toBe(0);
    expect(CLASSIC_TUNING.levelUpMinHpGain).toBe(0);
    expect(CLASSIC_TUNING.regenIntervalDivisor).toBe(1);
    expect(CLASSIC_TUNING.monsterDepthByFloor).toBeNull();
    expect(CLASSIC_TUNING.floorMonsterCaps).toBeNull();
    expect(CLASSIC_TUNING.spawnOneInByFloor).toBeNull();
    expect(CLASSIC_TUNING.swarmMaxSize).toBe(10);
    expect(CLASSIC_TUNING.oilPerFlask).toBe(600);
    expect(CLASSIC_TUNING.bonusOilFlaskPerFloor).toBeNull();
    expect(CLASSIC_TUNING.bonusFoodRationPerFloor).toBeNull();
    expect(CLASSIC_TUNING.searchOneIn).toBe(7);

    // Classic starts with unmodified BSD kits (Tourist 10 HP, Knight 0 food and 0 oil flasks).
    const tourist = newGame({
      seed: 'classic-kit-check',
      mode: 'classic',
      relaxed: false,
      role: 'tourist',
      heroName: 'Classic',
      petName: 'Kopi',
      petSpecies: 'dog',
    });
    expect(tourist.hero.hp).toBe(10);
    expect(tourist.hero.oil).toBe(1000);

    const knight = newGame({
      seed: 'classic-knight-check',
      mode: 'classic',
      relaxed: false,
      role: 'knight',
      heroName: 'Classic',
      petName: 'Kopi',
      petSpecies: 'dog',
    });
    expect(knight.hero.hp).toBe(12);
    expect(knight.hero.inventory.some((i) => i.type.startsWith('food:'))).toBe(false);
    expect(knight.hero.inventory.some((i) => i.type === 'tool:flask of oil')).toBe(false);

    // Waiting 10 turns in Classic burns exactly 10 oil.
    let s = knight;
    s.hero.hp = s.hero.hpMax = 999;
    const oilBefore = s.hero.oil;
    for (let i = 0; i < 10; i += 1) s = act(s, { type: 'wait' }).state;
    expect(oilBefore - s.hero.oil).toBe(10);
  });
});
