import type { PackageDefinition, PackageTier } from '../../achievements/packages';
import type { Category } from '../../manifest/manifest';
import type { GameInfo } from '../rules';

import GENERATED_ROWS from './collection.generated.json';

/**
 * A model of the collection for balance simulations: every catalog id with its directory,
 * typical session length and whether it offers a daily challenge. The rows are generated from
 * the Hall catalog and the games' manifests by `scripts/sim-collection.ts`, which `pnpm test`,
 * `pnpm sim` and `pnpm build` run first; never edit `collection.generated.json` by hand.
 */
interface GeneratedRow {
  id: string;
  category: Category;
  sessionMinutes: [number, number];
  daily: boolean;
}

export const PLANNED_COLLECTION: readonly GameInfo[] = (GENERATED_ROWS as GeneratedRow[]).map(
  ({ id, category, sessionMinutes, daily }) => ({
    id,
    title: id,
    category,
    sessionMinutes: [sessionMinutes[0], sessionMinutes[1]] as const,
    daily,
  }),
);

/** The eight adopted games, the first shipped wave. */
export const FIRST_WAVE_IDS = [
  'pom',
  'worms',
  'rain',
  'sail',
  'trek',
  'hunt',
  'robots',
  'battlestar',
];

const TYPICAL_TIERS: PackageTier[] = [
  'core',
  'core',
  'core',
  'core',
  'core',
  'core',
  'extra',
  'extra',
  'extra',
  'extra',
  'rare',
  'rare',
];

/** Twelve packages per game in the tier mix the game briefs aim for; toys ship six small ones. */
export function modelPackages(game: GameInfo): PackageDefinition[] {
  const tiers = game.category === 'toys' ? TYPICAL_TIERS.slice(0, 6) : TYPICAL_TIERS;
  return tiers.map((tier, index) => ({
    id: `${game.id}-${index + 1}`,
    title: `${game.id} ${index + 1}`,
    description: 'Simulated package.',
    tier,
    ...(game.category === 'toys' ? { xp: 15 } : {}),
  }));
}
