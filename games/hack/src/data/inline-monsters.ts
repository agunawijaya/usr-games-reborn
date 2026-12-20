import type { MonsterData } from './types';

/**
 * Creatures the original defines inline instead of in its monster table: the hell hound that
 * sleeps by the Amulet (hack.mkmaze.c:73) and the vault guard (hack.vault.c:107).
 */
export const INLINE_MONSTERS: readonly MonsterData[] = [
  {
    key: 'hell hound',
    symbol: 'd',
    level: 12,
    speed: 14,
    armourClass: 2,
    damageDice: 3,
    damageSides: 6,
    inDefaultBuild: true,
    table: 'special',
  },
  {
    key: 'guard',
    symbol: '@',
    level: 12,
    speed: 12,
    armourClass: -1,
    damageDice: 4,
    damageSides: 10,
    inDefaultBuild: true,
    table: 'special',
  },
];
