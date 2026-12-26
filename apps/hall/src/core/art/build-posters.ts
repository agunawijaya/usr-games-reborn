import { rememberBuildPoster } from './game-posters';

/**
 * Stills captured by `pnpm build` (scripts/lib/posters.ts): each hosted game was opened in the
 * built Hall, and its own snapshot (or a still of its frame) was written to `play/<id>/poster.*`,
 * listed in `play/posters.js`. Native games whose posters are slow to draw have one still for each
 * appearance. They give Console Home and Holo Collection
 * real art on a first visit, before the player has opened a single game. The files live only in
 * the built site, never in the repository (ADR 0002); the dev server answers with an empty list.
 */

const POSTER_PATH = /^play\/[a-z][a-z0-9-]*\/poster\.(?:(?:dark|light)\.)?(?:webp|jpg|png)$/;
const isPosterPath = (path: unknown): path is string =>
  typeof path === 'string' && POSTER_PATH.test(path);

let listed: Promise<void> = Promise.resolve();

/** Settles once the list of stills has been read, so no slow poster is drawn in vain before it. */
export const buildPostersListed = (): Promise<void> => listed;

export function loadBuildPosters(base: string = import.meta.env.BASE_URL): Promise<void> {
  listed = readList(base);
  return listed;
}

async function readList(base: string): Promise<void> {
  let list: unknown;
  try {
    list = ((await import(/* @vite-ignore */ `${base}play/posters.js`)) as { default?: unknown })
      .default;
  } catch {
    return;
  }
  if (typeof list !== 'object' || list === null) return;
  for (const [gameId, path] of Object.entries(list)) {
    if (isPosterPath(path)) rememberBuildPoster(gameId, base + path);
    else if (typeof path === 'object' && path !== null) {
      const { dark, light } = path as Record<string, unknown>;
      if (isPosterPath(dark) && isPosterPath(light))
        rememberBuildPoster(gameId, { dark: base + dark, light: base + light });
    }
  }
}
