import type { Appearance } from '@usr-games/kit';

/**
 * Where key art that is a picture comes from: a snapshot a hosted game sent (this visit, or kept on
 * the poster shelf from an earlier one) or the still `pnpm build` captured of a game. Only the sources
 * live here, apart from the drawing code in art.ts, so the Hall can restore them at start-up
 * without loading every poster renderer into its first download.
 */

export interface PosterSource {
  /** A data URL from the game, or the site-relative path of its build-time still. */
  url: string;
  /** Changes whenever the art does (a new snapshot, an image finishing loading), for the caches. */
  revision: number;
}

const snapshots = new Map<string, PosterSource>();
const builds = new Map<string, Record<Appearance, PosterSource>>();
const listeners = new Set<(gameId: string) => void>();
let revisions = 0;

function announce(gameId: string): void {
  for (const listener of listeners) listener(gameId);
}

/** Hears when a game's poster changes, so mounted posters can repaint. */
export function onPosterChange(listener: (gameId: string) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Key art a hosted game drew of itself (a validated inline data URL from the bridge). */
export function rememberGamePoster(gameId: string, image: string): void {
  snapshots.set(gameId, { url: image, revision: ++revisions });
  announce(gameId);
}

export function forgetGamePoster(gameId: string): void {
  if (snapshots.delete(gameId)) announce(gameId);
}

/** A still captured at build time (`play/<id>/poster.*`): one for both appearances, or one each. */
export function rememberBuildPoster(
  gameId: string,
  still: string | Readonly<Record<Appearance, string>>,
): void {
  const { dark, light } = typeof still === 'string' ? { dark: still, light: still } : still;
  const darkSource = { url: dark, revision: ++revisions };
  builds.set(gameId, {
    dark: darkSource,
    light: light === dark ? darkSource : { url: light, revision: ++revisions },
  });
  announce(gameId);
}

export function hasBuildPoster(gameId: string): boolean {
  return builds.has(gameId);
}

/** The game's own art: its snapshot when it has sent one, else its build-time still. */
export function gamePosterSource(gameId: string, appearance: Appearance): PosterSource | undefined {
  return snapshots.get(gameId) ?? builds.get(gameId)?.[appearance];
}

/** The image behind a source has loaded; stills painted before it showed only a placeholder. */
export function posterLoaded(gameId: string, url: string): void {
  const still = builds.get(gameId);
  const source = [snapshots.get(gameId), still?.dark, still?.light].find(
    (candidate) => candidate?.url === url,
  );
  if (!source) return;
  source.revision = ++revisions;
  announce(gameId);
}
