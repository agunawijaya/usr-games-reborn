import { describe, expect, it } from 'vitest';
import {
  cellCentre,
  cellKey,
  cellOf,
  circleOf,
  exitsOf,
  isMarsh,
  isThrone,
  placeOf,
  pointIn,
  RINGS,
  ringOf,
  tradingPostIn,
} from './world';

describe('circles and rings', () => {
  it('counts 125-unit bands', () => {
    expect(circleOf(0, 0)).toBe(1);
    expect(circleOf(124, 0)).toBe(1);
    expect(circleOf(125, 0)).toBe(2);
    expect(circleOf(300, 400)).toBe(5);
  });
  it('names the ring of a point', () => {
    expect(ringOf(0, 0)).toBe('heartland');
    expect(ringOf(300, 0)).toBe('ember-wood');
    expect(ringOf(900, 0)).toBe('stonefold');
    expect(ringOf(2000, 0)).toBe('saltreach');
    expect(ringOf(10000, 0)).toBe('frostwall');
    expect(ringOf(50000, 0)).toBe('cinder-barrens');
    expect(ringOf(500000, 0)).toBe('last-mile');
    expect(ringOf(0, -1100000)).toBe('beyond');
    expect(RINGS.map((r) => r.id)).toHaveLength(8);
  });
  it('finds the marsh and the throne', () => {
    expect(isMarsh(19)).toBe(false);
    expect(isMarsh(20)).toBe(true);
    expect(isMarsh(34)).toBe(true);
    expect(isMarsh(35)).toBe(false);
    expect(isThrone(0, 0)).toBe(true);
    expect(isThrone(0, 1)).toBe(false);
  });
});

describe('cells', () => {
  it('centres cells on multiples of 50', () => {
    expect(cellOf(0, 0)).toEqual({ cx: 0, cy: 0 });
    expect(cellOf(24, -24)).toEqual({ cx: 0, cy: 0 });
    expect(cellOf(25, -26)).toEqual({ cx: 1, cy: -1 });
    expect(cellCentre({ cx: -2, cy: 3 })).toEqual({ x: -100, y: 150 });
    expect(cellKey({ cx: -2, cy: 3 })).toBe('-2,3');
  });
  it('maps points both ways', () => {
    const cell = { cx: 2, cy: -1 };
    expect(pointIn(cell, 0.5, 0.5)).toEqual({ x: 100, y: -50 });
    expect(pointIn(cell, 0, 1)).toEqual({ x: 75, y: -25 });
    const place = placeOf(80, -40);
    expect(place.cell).toEqual(cell);
    expect(place.u).toBeCloseTo(0.1);
    expect(place.v).toBeCloseTo(0.7);
  });
  it('puts trading posts at (±100,±100) and (±400,±400)', () => {
    for (const [x, y] of [
      [100, 100],
      [-100, 100],
      [100, -100],
      [-100, -100],
      [400, 400],
      [-400, -400],
      [400, -400],
    ] as const) {
      const cell = cellOf(x, y);
      expect(tradingPostIn(cell)).toEqual({ u: 0.5, v: 0.5 });
      expect(pointIn(cell, 0.5, 0.5)).toEqual({ x, y });
    }
    expect(tradingPostIn({ cx: 0, cy: 0 })).toBeNull();
    expect(tradingPostIn({ cx: 4, cy: 4 })).toBeNull();
    expect(tradingPostIn({ cx: 2, cy: 4 })).toBeNull();
    expect(tradingPostIn({ cx: 18, cy: 18 })).toEqual({ u: 0.5, v: 0.5 });
  });
  it('opens every edge: all eight rings are walkable', () => {
    const open = { north: true, south: true, east: true, west: true };
    expect(exitsOf({ cx: 0, cy: 0 })).toEqual(open);
    expect(exitsOf({ cx: 15, cy: 0 })).toEqual(open);
    expect(exitsOf({ cx: 22000, cy: -3 })).toEqual(open);
  });
});
