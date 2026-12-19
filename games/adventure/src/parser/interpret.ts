import { didYouMean } from './suggest.ts';
import { codesFor, hasKind, KIND_ACTION, KIND_MOTION, KIND_SPECIAL, stemOf } from './lexicon.ts';
import { buildScope, resolveNoun, type NounRef, type Scope } from './scope.ts';
import {
  ADJECTIVES,
  ADJECTIVE_NOUNS,
  AGAIN_WORDS,
  AMBIENT_VERBS,
  DIRECTION_SYNONYMS,
  ENTERABLE_OBJECTS,
  ENTERING_PREPOSITIONS,
  EXAMINE_VERBS,
  FILLER,
  META_NOUNS,
  META_VERBS,
  MOVERS,
  PARTICLE_VERBS,
  PHRASE_REWRITES,
  PREPOSITIONS,
  PRONOUNS,
  SCENERY_VERBS,
  SPEAKING_VERBS,
  VERB_SYNONYMS,
} from './tables.ts';
import type { Interpretation, MetaAction, ParseContext, SceneryVerb } from './types.ts';

const EMPTY: Interpretation = { kind: 'empty' };

function engine(line: string): Interpretation {
  return { kind: 'engine', line };
}

/** Lower-cases, drops punctuation (but keeps "?"), folds "north east" into "ne", and splits into words. */
function tokenize(input: string): string[] {
  let text = input
    .toLowerCase()
    .replace(/'/g, '')
    .replace(/[^a-z0-9?\s-]/g, ' ');
  for (const [pattern, replacement] of PHRASE_REWRITES) text = text.replace(pattern, replacement);
  return text.replace(/-/g, ' ').split(/\s+/).filter(Boolean);
}

/** Looks a word up in a table keyed by full words, matching the way the original does (five letters). */
function inTable<T>(table: Readonly<Record<string, T>>, word: string): T | undefined {
  if (Object.hasOwn(table, word)) return table[word];
  const stem = stemOf(word);
  const key = Object.keys(table).find(
    (candidate) => stemOf(candidate) === stem && candidate.length > 5,
  );
  return key === undefined ? undefined : table[key];
}

function inSet(set: ReadonlySet<string>, word: string): boolean {
  if (set.has(word)) return true;
  const stem = stemOf(word);
  return [...set].some((member) => member.length > 5 && stemOf(member) === stem);
}

function metaActionFor(tokens: readonly string[]): MetaAction | undefined {
  const nouns = new Set<MetaAction>();
  for (const token of tokens) {
    const noun = META_NOUNS[token];
    if (noun) nouns.add(noun);
    else if (!META_VERBS.has(token)) return undefined;
  }
  const [only] = [...nouns];
  return nouns.size === 1 ? only : undefined;
}

/** "take it" refers to the last thing the reader named, if the previous line had one. */
function resolvePronouns(tokens: string[], lastLine: string | undefined): string[] {
  if (!tokens.some((token) => PRONOUNS.has(token))) return tokens;
  const lastWords = tokenize(lastLine ?? '');
  const antecedent = lastWords.length >= 2 ? lastWords[lastWords.length - 1] : undefined;
  return antecedent === undefined
    ? tokens
    : tokens.map((token) => (PRONOUNS.has(token) ? antecedent : token));
}

interface SplitLine {
  /** The verb word as the engine should see it (canonical when we translated it). */
  verb: string;
  rest: string[];
  /** The reader said "into", "through" or similar: they mean to go inside. */
  entering: boolean;
}

/** Works out the verb, folding particle verbs ("pick up", "turn off", "look at") into one word. */
function splitVerb(tokens: readonly string[]): SplitLine {
  const [head = '', ...tail] = tokens;
  const particleVerb = inTable(PARTICLE_VERBS, head);

  if (particleVerb) {
    const index = particleVerb.particleMustFollow
      ? tail.length > 0
        ? 0
        : -1
      : tail.findIndex((word) => word in particleVerb.byParticle);
    const particle = index >= 0 ? tail[index] : undefined;
    const chosen = particle !== undefined ? particleVerb.byParticle[particle] : undefined;
    if (chosen !== undefined) {
      const rest = tail.filter((_, position) => position !== index);
      return {
        verb: chosen,
        rest: chosen === 'look' ? [] : rest,
        entering: ENTERING_PREPOSITIONS.has(particle ?? ''),
      };
    }
    if (particleVerb.bare !== undefined)
      return { verb: particleVerb.bare, rest: tail, entering: false };
  }
  const verb = inTable(VERB_SYNONYMS, head) ?? head;
  return { verb, rest: tail, entering: false };
}

/** The first word of a noun phrase the reader meant, or the first word nobody knows. */
type NounPhrase =
  { kind: 'none' } | { kind: 'thing'; ref: NounRef } | { kind: 'unknown'; word: string };

function readNounPhrase(rest: readonly string[], scope: Scope): NounPhrase {
  const words = rest.filter((word) => !PREPOSITIONS.has(word));
  if (words.length === 0) return { kind: 'none' };

  let head: NounRef | undefined;
  let stranger: string | undefined;
  for (const word of words) {
    if (ADJECTIVES.has(word)) continue;
    const ref = resolveNoun(word, scope);
    if (ref === undefined) stranger ??= word;
    else head ??= ref;
  }
  if (stranger !== undefined) return { kind: 'unknown', word: stranger };
  if (head !== undefined) return { kind: 'thing', ref: head };

  // Only descriptive words were given: "brass" alone still points at the lantern.
  for (const word of words) {
    const named = ADJECTIVE_NOUNS[word];
    const ref = named === undefined ? undefined : resolveNoun(named, scope);
    if (ref !== undefined) return { kind: 'thing', ref };
  }
  return { kind: 'unknown', word: words[0] ?? '' };
}

function isKnownVerb(word: string): boolean {
  return codesFor(word).some((code) => code < 1000 || code >= 2000);
}

function isMotionWord(word: string): boolean {
  return hasKind(word, KIND_MOTION);
}

function unknownWord(word: string, context: ParseContext): Interpretation {
  const suggestion = didYouMean(word, context);
  return suggestion === undefined
    ? { kind: 'unknown', word }
    : { kind: 'unknown', word, suggestion };
}

function sceneryAnswer(verbWord: string, ref: NounRef, entering: boolean): Interpretation {
  const verb: SceneryVerb = inTable(SCENERY_VERBS, verbWord) ?? (entering ? 'enter' : 'examine');
  return { kind: 'scenery', verb, noun: ref.sceneryName ?? ref.token };
}

/** The reader typed only a thing's name: the original answers "what do you want to do with it?". */
function interpretSingleWord(token: string, scope: Scope, context: ParseContext): Interpretation {
  const direction = DIRECTION_SYNONYMS[token];
  if (direction !== undefined) return engine(direction);
  if (inSet(EXAMINE_VERBS, token)) return engine('look');
  if (AMBIENT_VERBS.has(token))
    return { kind: 'scenery', verb: inTable(SCENERY_VERBS, token) ?? 'examine', noun: '' };
  const translated = inTable(VERB_SYNONYMS, token);
  if (translated !== undefined) return engine(translated === 'examine' ? 'look' : translated);
  if (isKnownVerb(token) || hasKind(token, KIND_SPECIAL)) return engine(token);

  const ref = resolveNoun(token, scope);
  if (ref === undefined) return unknownWord(token, context);
  if (ref.motionWord !== undefined) return engine(ref.motionWord);
  if (ref.objectNumber !== undefined) return engine(ref.engineWord);
  return sceneryAnswer('examine', ref, false);
}

/** Verbs like "listen" and "push" that only the scenery layer answers; the original has no such word. */
function interpretSceneryVerb(
  line: SplitLine,
  phrase: NounPhrase,
  context: ParseContext,
): Interpretation {
  if (phrase.kind === 'thing' && phrase.ref.sceneryName !== undefined && !phrase.ref.visible) {
    return sceneryAnswer(line.verb, phrase.ref, false);
  }
  if (phrase.kind === 'none' && AMBIENT_VERBS.has(line.verb))
    return sceneryAnswer(line.verb, { token: '', engineWord: '', visible: false }, false);
  if (phrase.kind === 'unknown') return unknownWord(phrase.word, context);
  return unknownWord(line.verb, context);
}

function interpretWithThing(
  line: SplitLine,
  phrase: NounPhrase,
  context: ParseContext,
): Interpretation {
  const { verb, entering } = line;
  const isOnlyScenery = inTable(SCENERY_VERBS, verb) !== undefined && !isKnownVerb(verb);
  if (isOnlyScenery) return interpretSceneryVerb(line, phrase, context);
  const isExamine = inSet(EXAMINE_VERBS, verb);
  const isMover = inSet(MOVERS, verb);

  if (phrase.kind === 'none') return engine(isExamine ? 'look' : verb);
  if (phrase.kind === 'unknown') {
    return SPEAKING_VERBS.has(verb)
      ? engine(`${verb} ${phrase.word}`)
      : unknownWord(phrase.word, context);
  }
  const { ref } = phrase;
  const onlyScenery = ref.sceneryName !== undefined && !ref.visible;

  if (isExamine) {
    if (onlyScenery) return sceneryAnswer('examine', ref, false);
    // The original reads "examine" as "look"; the engine decides what a closer look shows.
    return engine(ref.objectNumber === undefined ? 'look' : `examine ${ref.engineWord}`);
  }
  if (isMover) {
    if (ref.motionWord !== undefined) return engine(ref.motionWord);
    if (ref.objectNumber !== undefined && ENTERABLE_OBJECTS.has(ref.objectNumber) && ref.visible) {
      return engine('enter');
    }
    if (onlyScenery)
      return sceneryAnswer(entering || verb === 'enter' ? 'enter' : 'examine', ref, entering);
  }
  if (onlyScenery) return sceneryAnswer(verb, ref, entering);

  const verbIsMotion = isMotionWord(verb) && !hasKind(verb, KIND_ACTION);
  if (verbIsMotion) return engine(verb);
  return engine(`${verb} ${ref.engineWord}`);
}

/**
 * Reduces what the reader typed to something the 1977 engine understands: at most a verb and one
 * thing, in the original's words. It never decides a rule; unknown words and scenery are answered
 * by the layers above the engine.
 */
export function interpret(input: string, context: ParseContext): Interpretation {
  const scope = buildScope(context);
  const raw = tokenize(input);
  if (raw.length === 0) return EMPTY;

  const tokens = resolvePronouns(
    raw.filter((token) => !FILLER.has(token)),
    context.lastLine,
  );
  if (tokens.length === 0) return EMPTY;

  if (tokens.length === 1 && AGAIN_WORDS.has(tokens[0] ?? '')) {
    const last = context.lastLine?.trim();
    return last ? engine(last) : EMPTY;
  }

  const meta = metaActionFor(tokens);
  if (meta !== undefined) return { kind: 'meta', action: meta };

  if (tokens.length === 1) return interpretSingleWord(tokens[0] ?? '', scope, context);

  // "lantern on": a thing followed by a switch word reads as "light lantern".
  const [first = '', second = ''] = tokens;
  if (tokens.length === 2 && (second === 'on' || second === 'off') && !isKnownVerb(first)) {
    const ref = resolveNoun(first, scope);
    if (ref?.objectNumber !== undefined) {
      return engine(`${second === 'on' ? 'light' : 'extinguish'} ${ref.engineWord}`);
    }
  }

  const line = splitVerb(tokens);
  const isVerb =
    isKnownVerb(line.verb) ||
    inTable(VERB_SYNONYMS, line.verb) !== undefined ||
    inTable(SCENERY_VERBS, line.verb) !== undefined;
  if (!isVerb) {
    if (resolveNoun(line.verb, scope) === undefined) return unknownWord(line.verb, context);
  }
  return interpretWithThing(line, readNounPhrase(line.rest, scope), context);
}
