import { monsterData } from './tables';
import type { Monster, Point } from './types';

/**
 * How long a monster keeps chasing the spot where it last saw the hero, in its own turns. This is
 * Deepwick's rule, not the original's (there, every monster always knows where the hero is):
 * minds differ, so memories do.
 */
export type MindKind = 'smart' | 'animal' | 'mindless';

export const MEMORY_TURNS: Readonly<Record<MindKind, number>> = {
  smart: 20,
  animal: 10,
  mindless: 3,
};

/** Cunning creatures that plan and track; anything not listed here is an animal. */
const SMART: ReadonlySet<string> = new Set([
  'gnome',
  'hobgoblin',
  'kobold',
  'leprechaun',
  'homunculus',
  'imp',
  'orc',
  'nymph',
  'quasit',
  'centaur',
  'tengu',
  'troll',
  'stalker',
  'vampire',
  'ettin',
  'demon',
  'nurse',
  'shopkeeper',
  'wizard of Yendor',
  'wraith',
  'dragon',
  'chameleon',
]);

/** Things that barely think: slimes, fungi, spheres, undead husks, ambushers and the stone-walker. */
const MINDLESS: ReadonlySet<string> = new Set([
  'acid blob',
  'floating eye',
  'yellow light',
  'zombie',
  'fog cloud',
  'quivering blob',
  'violet fungi',
  'gelatinous cube',
  'freezing sphere',
  'mimic',
  'xorn',
  'piercer',
  'lurker above',
  'trapper',
  'ghost',
]);

export function mindOf(kind: string): MindKind {
  if (SMART.has(kind)) return 'smart';
  if (MINDLESS.has(kind)) return 'mindless';
  return 'animal';
}

export function memoryTurnsFor(kind: string): number {
  monsterData(kind);
  return MEMORY_TURNS[mindOf(kind)];
}

/** The monster sees the hero: remember the spot and restart the clock. */
export function rememberHero(monster: Monster, at: Point): void {
  monster.memory.lastSeen = { x: at.x, y: at.y };
  monster.memory.forgetIn = memoryTurnsFor(monster.kind);
}

/** One of the monster's turns without sight of the hero; the memory fades after its limit. */
export function fadeMemory(monster: Monster): void {
  if (!monster.memory.lastSeen) return;
  monster.memory.forgetIn -= 1;
  if (monster.memory.forgetIn <= 0) {
    monster.memory.lastSeen = null;
    monster.memory.forgetIn = 0;
  }
}
