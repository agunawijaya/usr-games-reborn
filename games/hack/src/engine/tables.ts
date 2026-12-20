import { MONSTERS } from '../data/monsters.generated';
import { OBJECTS } from '../data/objects.generated';
import { INLINE_MONSTERS } from '../data/inline-monsters';
import type { MonsterData, ObjectClass, ObjectData } from '../data/types';
import { OIL_FLASK_DATA } from './extras';

const MONSTER_BY_KEY = new Map<string, MonsterData>(
  [...MONSTERS, ...INLINE_MONSTERS].map((m) => [m.key, m]),
);
const OBJECT_BY_KEY = new Map<string, ObjectData>([
  ...OBJECTS.map((o): [string, ObjectData] => [o.key, o]),
  [OIL_FLASK_DATA.key, OIL_FLASK_DATA],
]);

export function monsterData(kind: string): MonsterData {
  const data = MONSTER_BY_KEY.get(kind);
  if (!data) throw new Error(`unknown monster kind "${kind}"`);
  return data;
}

/** Undefined for things that are not in the object table (gold, boulders). */
export function objectData(type: string): ObjectData | undefined {
  return OBJECT_BY_KEY.get(type);
}

export function objectsOfClass(objectClass: ObjectClass): ObjectData[] {
  return OBJECTS.filter((o) => o.objectClass === objectClass);
}

/**
 * The monsters `makemon` may pick at random: the first CMNUM (55) default-build entries of the
 * original's table (def.permonst.h:88). The table runs roughly from easy to hard, which is what
 * the depth formula in `randomMonsterKind` relies on.
 */
export const COMMON_MONSTER_COUNT = 55;
export const COMMON_MONSTERS: readonly MonsterData[] = MONSTERS.filter(
  (m) => m.inDefaultBuild && m.table === 'mons',
).slice(0, COMMON_MONSTER_COUNT);

/**
 * Remains are indexed by the monster's letter in the original (`CORPSE + letter`, hack.mkobj.c
 * mkobj): human first, then A to Z, then a to z. The generated table lists them in that order.
 */
const REMAINS_LETTERS = '@ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const REMAINS_KEYS = OBJECTS.filter(
  (o) =>
    o.objectClass === 'food' &&
    o.originalName.startsWith('dead ') &&
    o.originalName !== 'dead lizard',
).map((o) => o.key);
const REMAINS_BY_SYMBOL = new Map<string, string>(
  [...REMAINS_LETTERS].map((letter, i): [string, string] => [letter, REMAINS_KEYS[i]!]),
);

export function remainsKeyFor(symbol: string): string | undefined {
  return REMAINS_BY_SYMBOL.get(symbol);
}

export function isRemains(type: string): boolean {
  return REMAINS_KEYS.includes(type);
}

/** The letter of the monster a remains object came from. */
export function remainsLetter(type: string): string {
  return REMAINS_LETTERS[REMAINS_KEYS.indexOf(type)] ?? '';
}

export const MISSILE_TYPES: ReadonlySet<string> = new Set([
  'weapon:arrow',
  'weapon:sling bullet',
  'weapon:crossbow bolt',
  'weapon:dart',
  'weapon:rock',
]);

/** Weapons the original swings properly: everything from boomerang to spear in its table. */
export const MELEE_WEAPON_TYPES: ReadonlySet<string> = new Set([
  'weapon:boomerang',
  'weapon:mace',
  'weapon:axe',
  'weapon:flail',
  'weapon:long sword',
  'weapon:two handed sword',
  'weapon:dagger',
  'weapon:worm tooth',
  'weapon:crysknife',
  'weapon:spear',
]);

/** `mlarge` in hack.fight.c: monsters that take a weapon's large damage. */
export const LARGE_MONSTER_SYMBOLS = "bCDdegIlmnoPSsTUwY',&";
