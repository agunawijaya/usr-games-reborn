import { createRng, type Rng } from '@usr-games/kit';

/**
 * Tileable value noise for the textures painted in code. Every texture wraps across its edges,
 * so the period of each octave must divide the texture evenly; the lattice simply wraps.
 */
export interface Noise2 {
  /** Smooth noise in 0–1, repeating every `period` lattice cells. */
  value(x: number, y: number, period: number): number;
  /** Fractal sum of octaves, normalised to 0–1. `period` is the coarsest octave's cell count. */
  fbm(x: number, y: number, period: number, octaves: number, gain?: number): number;
  /** Ridged fractal noise: thin bright creases, used for cracks, veins and wood grain. */
  ridged(x: number, y: number, period: number, octaves: number): number;
  /** Cellular distance to the nearest feature point (0 at a point), wrapping every `period`. */
  cells(x: number, y: number, period: number): { near: number; edge: number; id: number };
}

const smooth = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
/** One remainder, not two: a texture asks for this millions of times. */
const wrap = (i: number, n: number) => {
  const rest = i % n;
  return rest < 0 ? rest + n : rest;
};

export function createNoise(seed: string): Noise2 {
  const rng: Rng = createRng(`noise:${seed}`);
  const size = 256;
  const table = new Float32Array(size * size);
  for (let i = 0; i < table.length; i += 1) table[i] = rng.next();
  const jitter = new Float32Array(size * size * 2);
  for (let i = 0; i < jitter.length; i += 1) jitter[i] = rng.next();

  const value = (x: number, y: number, period: number) => {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = smooth(x - ix);
    const fy = smooth(y - iy);
    const left = wrap(ix, period);
    const right = wrap(ix + 1, period);
    const top = wrap(iy, period) * size;
    const bottom = wrap(iy + 1, period) * size;
    const a = table[top + left] ?? 0;
    const b = table[top + right] ?? 0;
    const c = table[bottom + left] ?? 0;
    const d = table[bottom + right] ?? 0;
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };

  const fbm = (x: number, y: number, period: number, octaves: number, gain = 0.5) => {
    let sum = 0;
    let amplitude = 1;
    let total = 0;
    let p = period;
    let fx = x;
    let fy = y;
    for (let o = 0; o < octaves; o += 1) {
      sum += value(fx, fy, p) * amplitude;
      total += amplitude;
      amplitude *= gain;
      fx *= 2;
      fy *= 2;
      p *= 2;
    }
    return sum / total;
  };

  const ridged = (x: number, y: number, period: number, octaves: number) => {
    let sum = 0;
    let amplitude = 1;
    let total = 0;
    let p = period;
    let fx = x;
    let fy = y;
    for (let o = 0; o < octaves; o += 1) {
      const n = 1 - Math.abs(value(fx, fy, p) * 2 - 1);
      sum += n * n * amplitude;
      total += amplitude;
      amplitude *= 0.5;
      fx *= 2;
      fy *= 2;
      p *= 2;
    }
    return sum / total;
  };

  const cells = (x: number, y: number, period: number) => {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    let first = 9;
    let second = 9;
    let id = 0;
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        const cx = wrap(ix + dx, period);
        const cy = wrap(iy + dy, period);
        const k = (cy * size + cx) * 2;
        const px = ix + dx + (jitter[k] ?? 0.5);
        const py = iy + dy + (jitter[k + 1] ?? 0.5);
        const d = Math.hypot(px - x, py - y);
        if (d < first) {
          second = first;
          first = d;
          id = cy * period + cx;
        } else if (d < second) {
          second = d;
        }
      }
    }
    return { near: first, edge: second - first, id };
  };

  return { value, fbm, ridged, cells };
}
