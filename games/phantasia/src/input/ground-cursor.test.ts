import { describe, expect, it } from 'vitest';
import {
  cyclePoint,
  distanceBetween,
  isNudgeKey,
  nudge,
  type PointOfInterest,
  type WalkableArea,
} from './ground-cursor';

const wideArea: WalkableArea = { minX: -10, maxX: 10, minZ: -10, maxZ: 10 };
const origin = { x: 0, z: 0 };

describe('nudge', () => {
  it('moves away from a camera that looks toward -z', () => {
    const moved = nudge(origin, 'ArrowUp', 0, 1, wideArea);
    expect(moved.x).toBeCloseTo(0);
    expect(moved.z).toBeCloseTo(-1);
    expect(nudge(origin, 'd', 0, 1, wideArea).x).toBeCloseTo(1);
  });

  it('follows the camera when it is turned a quarter circle', () => {
    const moved = nudge(origin, 'w', Math.PI / 2, 1, wideArea);
    expect(moved.x).toBeCloseTo(-1);
    expect(moved.z).toBeCloseTo(0);
    const right = nudge(origin, 'ArrowRight', Math.PI / 2, 1, wideArea);
    expect(right.x).toBeCloseTo(0);
    expect(right.z).toBeCloseTo(-1);
  });

  it('stays inside the walkable area', () => {
    const edge = nudge({ x: 9.5, z: -9.5 }, 'ArrowRight', 0, 5, wideArea);
    expect(edge.x).toBe(10);
    expect(nudge({ x: 0, z: -9.5 }, 'W', 0, 5, wideArea).z).toBe(-10);
  });

  it('recognises only movement keys', () => {
    expect(isNudgeKey('A')).toBe(true);
    expect(isNudgeKey('Enter')).toBe(false);
    expect(isNudgeKey('toString')).toBe(false);
  });
});

describe('cyclePoint', () => {
  const points: PointOfInterest[] = [
    { id: 'hero', name: 'Hero', at: { x: 0, z: 0 } },
    { id: 'boar', name: 'Boar', at: { x: 5, z: 0 } },
    { id: 'oak', name: 'Old oak', at: { x: 9, z: 4 } },
  ];

  it('steps forward and wraps to the first point', () => {
    expect(cyclePoint(points, 'hero', false, origin)?.id).toBe('boar');
    expect(cyclePoint(points, 'oak', false, origin)?.id).toBe('hero');
  });

  it('steps backward and wraps to the last point', () => {
    expect(cyclePoint(points, 'boar', true, origin)?.id).toBe('hero');
    expect(cyclePoint(points, 'hero', true, origin)?.id).toBe('oak');
  });

  it('starts at the nearest point when nothing is selected', () => {
    expect(cyclePoint(points, null, false, { x: 8, z: 3 })?.id).toBe('oak');
    expect(cyclePoint([], null, false, origin)).toBeUndefined();
  });

  it('measures straight-line distance', () => {
    expect(distanceBetween({ x: 0, z: 0 }, { x: 3, z: 4 })).toBe(5);
  });
});
