import { fullSpelling, isRevealed, suggestableVocabulary } from './lexicon.ts';
import {
  CURATED_VERBS,
  DIRECTION_TAKERS,
  DIRECTION_WORDS,
  LONE_VERBS,
  SCENERY_TAKERS,
  VERB_SYNONYMS,
} from './tables.ts';
import type { ParseContext } from './types.ts';

const MAX_SUGGESTIONS = 8;

function unique(words: readonly string[]): string[] {
  return [...new Set(words)];
}

interface Nameable {
  name: string;
  words: readonly string[];
}

/** One completion per thing: a short word the reader would type beats the full display name. */
function completionFor(thing: Nameable, prefix: string): string | undefined {
  const lowered = [...thing.words.map((word) => word.toLowerCase()), thing.name.toLowerCase()];
  const word = lowered.find((candidate) => candidate.startsWith(prefix));
  if (word !== undefined) return word;
  const name = thing.name.toLowerCase();
  return name.split(/\s+/).some((part) => part.startsWith(prefix)) ? name : undefined;
}

function matchingThings(context: ParseContext, prefix: string, includeScenery: boolean): string[] {
  const things: readonly Nameable[] = includeScenery
    ? [...context.visibleObjects, ...context.scenery]
    : context.visibleObjects;
  const completions = things.map((thing) => completionFor(thing, prefix));
  return unique(completions.filter((completion): completion is string => completion !== undefined));
}

function revealedMagicWords(context: ParseContext): string[] {
  return [...context.usedMagicWords].map((word) => word.toLowerCase());
}

function completeVerb(prefix: string, context: ParseContext): string[] {
  const secondary = [
    ...DIRECTION_WORDS,
    ...suggestableVocabulary(),
    ...Object.keys(VERB_SYNONYMS).filter((word) => word.length >= 3),
    ...revealedMagicWords(context),
  ].filter((word) => isRevealed(word, context.usedMagicWords));
  return unique([...CURATED_VERBS, ...secondary])
    .filter((word) => word.startsWith(prefix))
    .map(fullSpelling);
}

function completeThing(verb: string, prefix: string, context: ParseContext): string[] {
  if (LONE_VERBS.has(verb)) return [];
  if (DIRECTION_TAKERS.has(verb)) return DIRECTION_WORDS.filter((word) => word.startsWith(prefix));
  if (verb === 'say') {
    return revealedMagicWords(context).filter((word) => word.startsWith(prefix));
  }
  return matchingThings(context, prefix, SCENERY_TAKERS.has(verb));
}

/**
 * Suggestions for the line being typed, best first. The first word completes from the curated
 * verb list, then the rest of the vocabulary; the second completes only from things the reader can
 * see. Secret words appear only once the reader has typed them.
 */
export function complete(prefix: string, context: ParseContext): string[] {
  const lowered = prefix.toLowerCase().replace(/^\s+/, '');
  const spaceAt = lowered.indexOf(' ');
  if (spaceAt === -1) {
    return lowered === '' ? [] : completeVerb(lowered, context).slice(0, MAX_SUGGESTIONS);
  }

  const verb = lowered.slice(0, spaceAt);
  const typedRest = lowered.slice(spaceAt + 1).replace(/^\s+/, '');
  if (/\s/.test(typedRest)) return [];
  const resolvedVerb = VERB_SYNONYMS[verb] ?? verb;
  return completeThing(resolvedVerb, typedRest, context)
    .slice(0, MAX_SUGGESTIONS)
    .map((thing) => `${verb} ${thing}`);
}
