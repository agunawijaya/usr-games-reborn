import { describe, expect, it } from 'vitest';
import { createNoise } from './noise';
import { paintBand, type PaintedSurface, type Painting } from './painting';

const noise = createNoise('painting-test');
const PATCH: Painting = {
  size: 32,
  bumpiness: 2,
  paint: (u, v, out) => {
    out.r = u * 255;
    out.g = v * 255;
    out.b = 40;
    out.height = noise.fbm(u * 4, v * 4, 4, 3);
    out.roughness = 0.5;
  },
};

function band(index: number, count: number): PaintedSurface {
  const steps = paintBand(PATCH, { index, count });
  let step = steps.next();
  while (!step.done) step = steps.next();
  return step.value;
}

describe('painting a surface in bands', () => {
  it.each(['colour', 'normal', 'orm'] as const)('leaves no seam in the %s', (map) => {
    const whole = band(0, 1)[map];
    const bands = [0, 1, 2].flatMap((index) => [...band(index, 3)[map]]);
    expect(whole).toHaveLength(32 * 32 * 4);
    expect(bands).toEqual([...whole]);
  });
});
