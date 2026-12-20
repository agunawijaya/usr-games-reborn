import type { Biome } from '../types';

const BIOMES: readonly Biome[] = ['oldCellar', 'boilerWorks', 'catacomb', 'deepHollows'];

/**
 * Which biome a floor belongs to: the four biomes share the run's floors in equal runs, in order.
 * Expedition and Daily (12 floors) give three floors each; Classic (40) gives ten.
 */
export function biomeForFloor(depth: number, floorCount: number): Biome {
  const run = Math.max(1, floorCount / BIOMES.length);
  return BIOMES[Math.min(BIOMES.length - 1, Math.floor((depth - 1) / run))]!;
}

/** The ramp's top value. */
export const MAX_VARIANT = 9;

/**
 * The floor's look variant, 0 to 9: how far down the run it is, spread evenly over the floors.
 * The renderer turns it into colour drift and decay, so floor 33 of 40 differs from floor 3.
 */
export function floorVariant(depth: number, floorCount: number): number {
  const span = Math.max(1, floorCount);
  return Math.min(MAX_VARIANT, Math.floor(((depth - 1) * (MAX_VARIANT + 1)) / span));
}
