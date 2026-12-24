/**
 * `pnpm run sim:collection`: writes the progression simulations' model of the collection
 * (`packages/kit/src/progression/sim/collection.generated.json`) from the Hall catalog and each
 * game's manifest: id, directory, session minutes and daily flag, in catalog order.
 *
 * The model used to be a hand-kept list in the kit, and it drifted every time a game's manifest
 * settled on its own session length (KNOWN-ISSUES #51, #54, #57–#65). Now `pnpm test`, `pnpm sim`
 * and `pnpm build` regenerate it first, so the simulations always see the catalog as it is.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import type { Category } from '../packages/kit/src/manifest/manifest';
import { type CatalogRead, readCatalog } from './lib/catalog';
import { fromRepo, isMainModule } from './lib/paths';

export const SIM_COLLECTION_PATH = fromRepo(
  'packages/kit/src/progression/sim/collection.generated.json',
);

export interface SimCollectionRow {
  id: string;
  category: Category;
  sessionMinutes: [number, number];
  daily: boolean;
}

/** Every listed game with a valid manifest; placeholders count, since the catalog shows them. */
export function simCollectionRows(read: CatalogRead): SimCollectionRow[] {
  return read.games.flatMap(({ manifest }) =>
    manifest
      ? [
          {
            id: manifest.id,
            category: manifest.category,
            sessionMinutes: [manifest.sessionMinutes[0], manifest.sessionMinutes[1]],
            daily: manifest.daily,
          },
        ]
      : [],
  );
}

export function renderSimCollection(rows: readonly SimCollectionRow[]): string {
  // One game per line keeps the diff readable when a single manifest changes; the spacing is
  // Prettier's, so the formatter check leaves the generated file alone.
  const lines = rows.map(
    ({ id, category, sessionMinutes: [shortest, longest], daily }) =>
      `  { "id": ${JSON.stringify(id)}, "category": ${JSON.stringify(category)}, ` +
      `"sessionMinutes": [${shortest}, ${longest}], "daily": ${daily} }`,
  );
  return `[\n${lines.join(',\n')}\n]\n`;
}

/** Writes the model only when it changed, so an unchanged catalog leaves the file untouched. */
export function writeSimCollection(read: CatalogRead = readCatalog()): boolean {
  const next = renderSimCollection(simCollectionRows(read));
  let current = '';
  try {
    current = readFileSync(SIM_COLLECTION_PATH, 'utf8');
  } catch {
    // First run: nothing to compare with.
  }
  if (current === next) return false;
  writeFileSync(SIM_COLLECTION_PATH, next);
  return true;
}

if (isMainModule(import.meta.url)) {
  const read = readCatalog();
  if (read.problems.length > 0) {
    console.error(read.problems.join('\n'));
    process.exitCode = 1;
  } else {
    const changed = writeSimCollection(read);
    console.log(
      changed
        ? 'sim:collection: model updated from the catalog'
        : 'sim:collection: model already matches the catalog',
    );
  }
}
