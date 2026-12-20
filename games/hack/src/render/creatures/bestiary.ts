import type { Creature } from './creature';
import { buildBat, buildHound, buildRat } from './cellar-monsters';
import { buildCat, buildDog } from './pets';
import {
  buildCentaur,
  buildGhost,
  buildMimic,
  buildSpikeDropper,
  buildWallSlipper,
} from './oddities';
import { buildBiped } from './plans/biped';
import { buildBlob } from './plans/blob';
import { buildInsect } from './plans/insect';
import { buildSerpent } from './plans/serpent';
import { BLOBS, INSECTS, SERPENTS } from './species/others';
import { buildQuadruped } from './plans/quadruped';
import { BIPEDS } from './species/bipeds';
import { QUADRUPEDS } from './species/quadrupeds';

/**
 * Every monster's body by its data key. The game builds bodies only for kinds on the current
 * floor; the Journal's turntables build them on demand. `height` frames a creature in a
 * turntable or on the studio plinth.
 */
export interface BestiaryEntry {
  build(): Creature;
  height: number;
}

const entries: Record<string, BestiaryEntry> = {
  'giant rat': { build: buildRat, height: 0.4 },
  bat: { build: buildBat, height: 0.55 },
  'giant bat': { build: buildBat, height: 0.55 },
  jackal: { build: buildHound, height: 0.78 },
  'large dog': { build: buildDog, height: 0.72 },
  'little dog': { build: buildDog, height: 0.72 },
  cat: { build: buildCat, height: 0.45 },
};

for (const [key, spec] of Object.entries(QUADRUPEDS)) {
  entries[key] = { build: () => buildQuadruped(spec), height: spec.shoulder * 1.7 };
}

for (const [key, spec] of Object.entries(BIPEDS)) {
  entries[key] = { build: () => buildBiped(spec), height: spec.height * 1.1 };
}

for (const [key, spec] of Object.entries(BLOBS))
  entries[key] = { build: () => buildBlob(spec), height: spec.size * 1.1 };
for (const [key, spec] of Object.entries(INSECTS))
  entries[key] = {
    build: () => buildInsect(spec),
    height: spec.length * 0.9 + (spec.hover ?? 0) * spec.length * 0.3,
  };
for (const [key, spec] of Object.entries(SERPENTS))
  entries[key] = {
    build: () => buildSerpent(spec),
    height: spec.thickness * 6 + spec.length * 0.2,
  };
entries.mimic = { build: buildMimic, height: 0.6 };
entries.xorn = { build: buildWallSlipper, height: 0.8 };
entries.piercer = { build: buildSpikeDropper, height: 0.6 };
entries.centaur = { build: buildCentaur, height: 1.2 };
entries.ghost = { build: () => buildGhost(), height: 1.2 };
// The wumpus shares the long worm's slot in the original; both have bodies here.

export const BESTIARY: Readonly<Record<string, BestiaryEntry>> = entries;

/** The body for a monster kind; an unknown kind falls back to the rat rather than failing. */
export function buildMonster(kind: string): Creature {
  return (BESTIARY[kind] ?? BESTIARY['giant rat']!).build();
}
