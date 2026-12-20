import { definePackages, type PackageDefinition } from '@usr-games/kit';
import { BADGES, type BadgeId } from './badges';

/**
 * The badges, as the Hall's packages. Ids, names and wording stay the badges' own so the Journal
 * and the Hall never disagree; only the tier is decided here.
 */
const TIERS: Record<BadgeId, PackageDefinition['tier']> = {
  'first-steps': 'core',
  'deep-5': 'core',
  'all-sorts': 'core',
  'best-friend': 'core',
  'daily-regular': 'core',
  'deep-10': 'extra',
  'the-twelfth': 'extra',
  'lights-out': 'extra',
  'ghost-hunter': 'extra',
  'the-amulet': 'rare',
  'out-alive': 'rare',
  'abyss-40': 'rare',
};

export const DEEPWICK_PACKAGES: readonly PackageDefinition[] = definePackages(
  'hack',
  BADGES.map(({ id, name, description }) => ({
    id,
    title: name,
    description,
    tier: TIERS[id],
  })),
);

export function packageTitle(id: string): string {
  return DEEPWICK_PACKAGES.find((pkg) => pkg.id === id)?.title ?? id;
}
