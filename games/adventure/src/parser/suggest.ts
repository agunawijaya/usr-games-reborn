import { allowedDistance, editDistance } from './distance.ts';
import { fullSpelling, isRevealed, suggestableVocabulary } from './lexicon.ts';
import { CURATED_VERBS, DIRECTION_SYNONYMS, NOUN_SYNONYMS, VERB_SYNONYMS } from './tables.ts';
import type { ParseContext } from './types.ts';

function wordsOf(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length >= 3);
}

/** Words the reader can see or the room mentions, so a typo of "axe" is caught while an axe is here. */
function wordsInReach(context: ParseContext): string[] {
  const names = context.visibleObjects.flatMap((object) => [object.name, ...object.words]);
  const things = context.scenery.flatMap((thing) => [thing.name, ...thing.words]);
  return [...names, ...things].flatMap(wordsOf);
}

/**
 * Every word we would be happy to offer back, best first. Secret words only join once the reader
 * has typed them, so a near-miss never gives a puzzle away.
 */
export function suggestionPool(context: ParseContext): string[] {
  const revealed = [...context.usedMagicWords].map((word) => word.toLowerCase());
  const pool = [
    ...CURATED_VERBS,
    ...wordsInReach(context),
    ...suggestableVocabulary(),
    ...Object.keys(VERB_SYNONYMS).filter((word) => word.length >= 3),
    ...Object.keys(NOUN_SYNONYMS),
    ...Object.keys(DIRECTION_SYNONYMS),
    ...revealed,
  ];
  return [...new Set(pool)].filter((word) => isRevealed(word, context.usedMagicWords));
}

/** The closest known word within a small number of slips, or undefined when nothing is close. */
export function didYouMean(typed: string, context: ParseContext): string | undefined {
  const limit = allowedDistance(typed.length);
  if (limit === 0) return undefined;

  let best: string | undefined;
  let bestDistance = limit + 1;
  for (const candidate of suggestionPool(context)) {
    if (Math.abs(candidate.length - typed.length) > limit) continue;
    const distance = editDistance(typed, candidate);
    if (distance < bestDistance) {
      best = candidate;
      bestDistance = distance;
    }
  }
  return best === undefined ? undefined : fullSpelling(best);
}
