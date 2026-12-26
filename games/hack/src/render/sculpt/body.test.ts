import { describe, expect, it } from 'vitest';
import { sculptBody, type BodySpec } from './body';
import { bodyDistance } from './sdf';
import { surfaceNets } from './surface-nets';

/** A small body with the shapes that overstate distances: flat ellipsoids, blended and carved. */
const SPEC: BodySpec = {
  id: 'test-body',
  cell: 0.02,
  bones: [
    { name: 'torso', at: [0, 0, 0] },
    { name: 'arm', parent: 'torso', at: [0.3, 0, 0] },
  ],
  parts: [
    {
      shape: { kind: 'ellipsoid', c: [0, 0, 0], r: [0.32, 0.09, 0.2], turn: [0.3, 0, 0.4] },
      bone: 'torso',
      colour: 0x8a4b37,
    },
    {
      shape: { kind: 'cone', a: [0.25, 0, 0], b: [0.6, 0.2, 0], ra: 0.08, rb: 0.03 },
      bone: 'arm',
      colour: 0xffffff,
      blend: 0.1,
      bare: true,
    },
    {
      shape: { kind: 'ellipsoid', c: [0, 0.08, 0.1], r: [0.05, 0.05, 0.05] },
      bone: 'torso',
      colour: 0,
      blend: 0.02,
      carve: true,
    },
  ],
};

function sculpted() {
  const steps = sculptBody(SPEC);
  let step = steps.next();
  while (!step.done) step = steps.next();
  return step.value;
}

describe('sculpting a body', () => {
  it('gives the same mesh as measuring every point of the grid', () => {
    const body = sculpted();
    // The corners sculptBody finds for itself: every solid part's bounds and three cells around.
    const min = [-0.38, -0.38, -0.38] as const;
    const max = [0.74, 0.38, 0.38] as const;
    const every = surfaceNets((x, y, z) => bodyDistance(SPEC.parts, x, y, z), min, max, SPEC.cell);
    expect(body.positions.length).toBeGreaterThan(1000);
    expect(body.positions).toEqual(every.positions);
    expect(body.normals).toEqual(every.normals);
    expect(body.indices).toEqual(every.indices);
  });

  it('hangs every vertex on its bones, with weights that add up to one', () => {
    const { positions, skinIndex, skinWeight, furMask } = sculpted();
    let arm = 0;
    for (let v = 0; v < positions.length / 3; v += 1) {
      const weights = skinWeight.subarray(v * 4, v * 4 + 4);
      expect(weights.reduce((sum, weight) => sum + weight, 0)).toBeCloseTo(1, 5);
      if (positions[v * 3]! < 0.55) continue;
      arm += 1;
      expect(skinIndex[v * 4]).toBe(1);
      expect(furMask[v]).toBeLessThan(0.1);
    }
    expect(arm).toBeGreaterThan(10);
  });
});
