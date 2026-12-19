import { describe, expect, it } from 'vitest';
import type { Place, SceneCreature } from './types';
import { crossingTarget, journeyCells, journeyHours, restResult, walkPlan } from './travel';

const START: Place = { cell: { cx: 0, cy: 1 }, u: 0.1, v: 0.5 };
const creature = (id: string, u: number, v: number, notice = 0.12): SceneCreature => ({
  id,
  monster: 14,
  u,
  v,
  notice,
});

describe('walkPlan', () => {
  it('measures distance, hours and the wandering chance', () => {
    const plan = walkPlan(START, { u: 0.9, v: 0.5 }, 0, [], []);
    expect(plan.distance).toBeCloseTo(0.8);
    expect(plan.hours).toBeCloseTo(3.2);
    expect(plan.wanderingChance).toBeCloseTo(1 - Math.pow(0.8, 0.8));
    expect(plan.noticedBy).toBeNull();
  });

  it('stops at the first creature whose notice radius the path passes through', () => {
    const creatures = [creature('far', 0.8, 0.55), creature('near', 0.4, 0.58)];
    const plan = walkPlan(START, { u: 0.9, v: 0.5 }, 0, creatures, []);
    expect(plan.noticedBy?.creature).toBe('near');
    expect(plan.noticedBy?.at).toBeGreaterThan(0);
    expect(plan.noticedBy?.at).toBeLessThan(0.5);
  });

  it('ignores cleared creatures and those the path misses', () => {
    expect(
      walkPlan(START, { u: 0.9, v: 0.5 }, 0, [creature('a', 0.5, 0.52)], ['a']).noticedBy,
    ).toBeNull();
    expect(
      walkPlan(START, { u: 0.9, v: 0.5 }, 0, [creature('b', 0.5, 0.9)], []).noticedBy,
    ).toBeNull();
  });

  it('notices at once when already inside the radius', () => {
    const plan = walkPlan(START, { u: 0.9, v: 0.5 }, 0, [creature('c', 0.15, 0.5)], []);
    expect(plan.noticedBy).toEqual({ creature: 'c', at: 0 });
  });
});

describe('crossingTarget', () => {
  it('lands just inside the opposite edge', () => {
    const place: Place = { cell: { cx: 3, cy: -2 }, u: 0.3, v: 0.7 };
    expect(crossingTarget(place, 'north')).toEqual({ cell: { cx: 3, cy: -1 }, u: 0.3, v: 0.04 });
    expect(crossingTarget(place, 'south')).toEqual({ cell: { cx: 3, cy: -3 }, u: 0.3, v: 0.96 });
    expect(crossingTarget(place, 'east')).toEqual({ cell: { cx: 4, cy: -2 }, u: 0.04, v: 0.7 });
    expect(crossingTarget(place, 'west')).toEqual({ cell: { cx: 2, cy: -2 }, u: 0.96, v: 0.7 });
  });
});

describe('journeyCells', () => {
  it('walks straight lines in order, excluding the start', () => {
    expect(journeyCells({ cx: 0, cy: 0 }, { cx: 3, cy: 0 })).toEqual([
      { cx: 1, cy: 0 },
      { cx: 2, cy: 0 },
      { cx: 3, cy: 0 },
    ]);
    expect(journeyCells({ cx: 0, cy: 0 }, { cx: 0, cy: -2 })).toEqual([
      { cx: 0, cy: -1 },
      { cx: 0, cy: -2 },
    ]);
    expect(journeyCells({ cx: 1, cy: 1 }, { cx: 1, cy: 1 })).toEqual([]);
  });
  it('steps diagonally on exact diagonals and ends on the target', () => {
    expect(journeyCells({ cx: 0, cy: 0 }, { cx: 2, cy: 2 })).toEqual([
      { cx: 1, cy: 1 },
      { cx: 2, cy: 2 },
    ]);
    const cells = journeyCells({ cx: 0, cy: 0 }, { cx: 5, cy: 2 });
    expect(cells.at(-1)).toEqual({ cx: 5, cy: 2 });
    for (let i = 1; i < cells.length; i++) {
      expect(Math.abs(cells[i]!.cx - cells[i - 1]!.cx)).toBeLessThanOrEqual(1);
      expect(Math.abs(cells[i]!.cy - cells[i - 1]!.cy)).toBeLessThanOrEqual(1);
    }
  });
  it('costs hours per cell', () => {
    expect(journeyHours(journeyCells({ cx: 0, cy: 0 }, { cx: 4, cy: 0 }), 0)).toBe(16);
  });
});

describe('restResult', () => {
  it('recovers energy and mana three times, capped at the ceiling', () => {
    const hero = { energy: 10, maxEnergy: 60, shield: 0, level: 3, mana: 5 };
    const result = restResult(hero, 2);
    expect(result.energy).toBeCloseTo(10 + 3 * (60 / 15 + 1 + 2));
    expect(result.mana).toBeCloseTo(5 + (3 * (2 + 3)) / 4);
    expect(restResult({ ...hero, energy: 59 }, 2).energy).toBe(60);
  });
});
