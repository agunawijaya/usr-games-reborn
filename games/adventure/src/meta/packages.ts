import { definePackages, type PackageDefinition } from '@usr-games/kit';

/**
 * The twelve things Underfold remembers for the Hall. The wording is ours; each line says what
 * to do, never what was missed.
 */
export const UNDERFOLD_PACKAGES: readonly PackageDefinition[] = definePackages('adventure', [
  {
    id: 'first-light',
    title: 'First Light',
    description: 'Step into the cave with the lamp already burning.',
    tier: 'core',
  },
  {
    id: 'magic-word',
    title: 'Magic Word',
    description: 'Say the old word at the right place and find yourself somewhere else.',
    tier: 'core',
  },
  {
    id: 'birdcatcher',
    title: 'Birdcatcher',
    description: 'Coax the little bird into its cage without a single ruffled feather.',
    tier: 'core',
  },
  {
    id: 'snake-charmer',
    title: 'Snake Charmer',
    description: 'Let the bird do the talking and the snake slide out of your way.',
    tier: 'core',
  },
  {
    id: 'home-delivery',
    title: 'Home Delivery',
    description: 'Carry your first treasure back to the building and set it down.',
    tier: 'core',
  },
  {
    id: 'turned-the-tables',
    title: 'Turned the Tables',
    description: 'Meet a dwarf, then send its own axe back across the room.',
    tier: 'core',
  },
  {
    id: 'troll-toll',
    title: 'Troll Toll',
    description: 'Get across the bridge with the troll still looking on.',
    tier: 'extra',
  },
  {
    id: 'bare-hands',
    title: 'Bare Hands',
    description: 'Face the dragon with nothing but your fists, and walk away from it.',
    tier: 'extra',
  },
  {
    id: 'bear-friend',
    title: 'Bear Friend',
    description: 'Win over the bear with something from your pocket.',
    tier: 'extra',
  },
  {
    id: 'twisty-escape',
    title: 'Twisty Escape',
    description: 'Wander the maze of passages that all look alike, and find your way out.',
    tier: 'extra',
  },
  {
    id: 'full-hoard',
    title: 'Full Hoard',
    description: 'Bring all fifteen treasures home, whole, to the building.',
    tier: 'rare',
  },
  {
    id: 'the-repository',
    title: 'The Repository',
    description: 'See the closing cave through to its very last page.',
    tier: 'rare',
  },
]);

export type UnderfoldPackageId =
  | 'first-light'
  | 'magic-word'
  | 'birdcatcher'
  | 'snake-charmer'
  | 'home-delivery'
  | 'turned-the-tables'
  | 'troll-toll'
  | 'bare-hands'
  | 'bear-friend'
  | 'twisty-escape'
  | 'full-hoard'
  | 'the-repository';

export function packageTitle(id: string): string {
  return UNDERFOLD_PACKAGES.find((pkg) => pkg.id === id)?.title ?? id;
}
