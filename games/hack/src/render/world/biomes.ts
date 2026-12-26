import type { Biome } from '../../engine/types';
import type { Look } from '../looks';
import {
  caveFloor,
  caveRock,
  carvedStone,
  rivetedIron,
  steelDeck,
  wornMosaic,
} from '../textures/surfaces';
import { CELLAR_ROOM, type RoomStyle } from './room';

/**
 * The four depths, each a material set and a light. The cellar is brick and concrete under a
 * broken bulb; the boiler works are iron and coal dust in amber; the catacomb is pale stone in a
 * cold, still air; the hollows are wet rock lit by what grows there.
 */
export const BIOME_ROOMS: Readonly<Record<Biome, RoomStyle>> = {
  oldCellar: CELLAR_ROOM,
  boilerWorks: {
    wall: rivetedIron,
    floor: steelDeck,
    wallRelief: 1.0,
    floorRelief: 0.8,
    metalWalls: true,
    section: { cap: 0x3a3634, stub: 0x5a5550, glow: 0x100c0a },
  },
  catacomb: {
    wall: carvedStone,
    floor: wornMosaic,
    wallRelief: 1.1,
    floorRelief: 0.7,
    section: { cap: 0x6a6252, stub: 0x9a907c, glow: 0x18160f },
  },
  deepHollows: {
    wall: caveRock,
    floor: caveFloor,
    wallRelief: 1.4,
    floorRelief: 1.0,
    tall: 1.5,
    cave: true,
    section: { cap: 0x8a867e, stub: 0x9a968e, glow: 0x0c1012 },
  },
};

interface Shift {
  fog: { colour: number; density: number };
  ambient: { sky: number; ground: number; intensity: number };
  memory: { tint: number; strength: number };
  gain: [number, number, number];
  saturation: number;
  /** Day keeps its shafts only where grates still open to the yard. */
  shafts: number;
  bloom: number;
}

const NIGHT: Record<Exclude<Biome, 'oldCellar'>, Shift> = {
  boilerWorks: {
    fog: { colour: 0x070605, density: 0.12 },
    ambient: { sky: 0x2a2622, ground: 0x0a0806, intensity: 0.16 },
    memory: { tint: 0x9aa4a8, strength: 0.72 },
    gain: [1.06, 0.98, 0.88],
    saturation: 0.9,
    shafts: 0,
    bloom: 0.6,
  },
  catacomb: {
    fog: { colour: 0x050608, density: 0.12 },
    ambient: { sky: 0x1c2232, ground: 0x050506, intensity: 0.16 },
    memory: { tint: 0xb0b8d0, strength: 0.85 },
    gain: [0.97, 1.0, 1.05],
    saturation: 0.8,
    shafts: 0,
    bloom: 0.55,
  },
  deepHollows: {
    fog: { colour: 0x030607, density: 0.1 },
    ambient: { sky: 0x10242a, ground: 0x030405, intensity: 0.14 },
    memory: { tint: 0x7ab0b4, strength: 0.65 },
    gain: [0.92, 1.0, 1.05],
    saturation: 1.0,
    shafts: 0,
    bloom: 0.75,
  },
};
const DAY: Record<Exclude<Biome, 'oldCellar'>, Shift> = {
  boilerWorks: {
    fog: { colour: 0x283038, density: 0.075 },
    ambient: { sky: 0x8a9aa8, ground: 0x201e1c, intensity: 0.38 },
    memory: { tint: 0xb0b8c0, strength: 0.55 },
    gain: [1.0, 0.99, 0.98],
    saturation: 0.85,
    shafts: 0.6,
    bloom: 0.45,
  },
  // Day below ground is the light appearance, not daylight: a cool, airy grade where the stone
  // reads pale and dry, and memory is a soft grey wash rather than a colour.
  catacomb: {
    fog: { colour: 0x3a4250, density: 0.055 },
    ambient: { sky: 0x9aa6b8, ground: 0x24242a, intensity: 0.52 },
    memory: { tint: 0xd4d8e2, strength: 0.75 },
    gain: [0.98, 1.0, 1.04],
    saturation: 0.72,
    shafts: 0,
    bloom: 0.42,
  },
  deepHollows: {
    fog: { colour: 0x2c3a3e, density: 0.055 },
    ambient: { sky: 0x8aa2a4, ground: 0x161c1e, intensity: 0.46 },
    memory: { tint: 0xb4c8c8, strength: 0.7 },
    gain: [0.96, 1.0, 1.03],
    saturation: 0.82,
    shafts: 0,
    bloom: 0.55,
  },
};

/**
 * The look for a floor: the base Night or Day look shifted for its biome, then nudged by the
 * floor's variant (0–9) so Classic's thirtieth floor is older and greyer than its third.
 */
export function biomeLook(base: Look, biome: Biome, variant = 0): Look {
  const decay = variant * 0.012;
  const nudge = (look: Look): Look => ({
    ...look,
    grade: {
      ...look.grade,
      saturation: look.grade.saturation * (1 - decay),
      vignette: look.grade.vignette + decay,
    },
    fog: { ...look.fog, density: look.fog.density * (1 + decay) },
  });
  if (biome === 'oldCellar') return nudge(base);
  const shift = (base.name === 'night' ? NIGHT : DAY)[biome];
  return nudge({
    ...base,
    fog: shift.fog,
    ambient: shift.ambient,
    memory: shift.memory,
    shaft: {
      ...base.shaft,
      intensity: base.shaft.intensity * shift.shafts,
      beam: base.shaft.beam * shift.shafts,
    },
    grade: { ...base.grade, gain: shift.gain, saturation: shift.saturation },
    bloom: { ...base.bloom, strength: shift.bloom },
  });
}
