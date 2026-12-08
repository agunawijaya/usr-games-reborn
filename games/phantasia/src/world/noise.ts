import { hashString } from '@usr-games/kit';

/**
 * Smooth value noise for shaping land and scattering props. It is seeded, so every run of the
 * preview grows the same meadow, but it is not the kit's stream RNG: terrain is sampled at any
 * point in any order, which a sequential generator cannot do.
 */
export class FieldNoise {
  private readonly seed: number;

  constructor(label: string) {
    this.seed = hashString(label);
  }

  private lattice(x: number, z: number): number {
    let h = Math.imul(x, 0x27d4eb2d) ^ Math.imul(z, 0x165667b1) ^ this.seed;
    h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  /** Value noise in [0, 1). */
  at(x: number, z: number): number {
    const ix = Math.floor(x);
    const iz = Math.floor(z);
    const fx = x - ix;
    const fz = z - iz;
    const sx = fx * fx * (3 - 2 * fx);
    const sz = fz * fz * (3 - 2 * fz);
    const a = this.lattice(ix, iz);
    const b = this.lattice(ix + 1, iz);
    const c = this.lattice(ix, iz + 1);
    const d = this.lattice(ix + 1, iz + 1);
    return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
  }

  /** Fractal sum of `octaves` layers, in [0, 1). */
  fbm(x: number, z: number, octaves = 4): number {
    let sum = 0;
    let amplitude = 0.5;
    let norm = 0;
    for (let octave = 0; octave < octaves; octave++) {
      sum += amplitude * this.at(x, z);
      norm += amplitude;
      x = x * 2.03 + 17.1;
      z = z * 2.03 + 9.2;
      amplitude *= 0.5;
    }
    return sum / norm;
  }
}

/** Shared GLSL noise for shaders that sway, drift or shimmer. */
export const GLSL_NOISE = /* glsl */ `
  float phHash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float phNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 s = f * f * (3.0 - 2.0 * f);
    return mix(mix(phHash(i), phHash(i + vec2(1.0, 0.0)), s.x),
               mix(phHash(i + vec2(0.0, 1.0)), phHash(i + vec2(1.0, 1.0)), s.x), s.y);
  }
  float phFbm(vec2 p) {
    float sum = 0.0;
    float amplitude = 0.5;
    for (int octave = 0; octave < 4; octave++) {
      sum += amplitude * phNoise(p);
      p = p * 2.03 + vec2(17.1, 9.2);
      amplitude *= 0.5;
    }
    return sum / 0.9375;
  }
`;
