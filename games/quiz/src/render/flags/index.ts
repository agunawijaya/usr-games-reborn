import { AFRICA, AFRICA_SKIPPED } from './africa';
import { AMERICAS, AMERICAS_SKIPPED } from './americas';
import type { FlagArt, FlagRecipes, SkippedFlags } from './art';
import { ASIA, ASIA_SKIPPED } from './asia';
import { EUROPE, EUROPE_SKIPPED } from './europe';
import { OCEANIA, OCEANIA_SKIPPED } from './oceania';

/**
 * National flags drawn as SVG from their official construction sheets: proportions, stripe and
 * cross widths and colours as each country's law or standard gives them. Never a raster image.
 * A flag whose emblem is a fine coat of arms, a figure or writing is left undrawn rather than
 * drawn wrong (see the *_SKIPPED lists); its country simply has no flag question.
 */

export type { FlagArt } from './art';

const FLAGS: FlagRecipes = { ...EUROPE, ...AFRICA, ...AMERICAS, ...ASIA, ...OCEANIA };

export const SKIPPED_FLAGS: SkippedFlags = {
  ...EUROPE_SKIPPED,
  ...AFRICA_SKIPPED,
  ...AMERICAS_SKIPPED,
  ...ASIA_SKIPPED,
  ...OCEANIA_SKIPPED,
};

export function flagArt(code: string): FlagArt | null {
  const make = FLAGS[code.toLowerCase()];
  return make ? make() : null;
}

/** A complete inline SVG for the DOM, titled for screen readers. */
export function flagSvg(code: string, title: string, className = ''): string | null {
  const art = flagArt(code);
  if (!art) return null;
  return `<svg class="${className}" viewBox="0 0 ${art.width} ${art.height}" role="img" aria-label="${escapeAttribute(title)}" preserveAspectRatio="xMidYMid meet" style="aspect-ratio:${art.width}/${art.height}">${art.body}</svg>`;
}

export function hasFlag(code: string): boolean {
  return code.toLowerCase() in FLAGS;
}

export function drawnFlagCodes(): string[] {
  return Object.keys(FLAGS).sort();
}

function escapeAttribute(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}
