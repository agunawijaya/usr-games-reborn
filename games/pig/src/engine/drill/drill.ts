import { createRng, type Rng } from '@usr-games/kit';
import { accepts, type Explanation, explain } from '../latin/decode';
import { type Dialect, pigWord, translate } from '../latin/pigout';
import { answerPool, isWord } from '../latin/vocab';
import { type Tag, tagsOf } from '../latin/wordtags';
import { PHRASES } from './phrases.data';

export type DrillKind = 'decode' | 'encode';
export type DrillPace = 'calm' | 'rush';

/** A Calm round is ten prompts; a Rush runs on from there until the clock stops it. */
export const CALM_PROMPTS = 10;
export const RUSH_SECONDS = 90;

export interface DrillPrompt {
  index: number;
  /** What the player decodes to, or encodes from. */
  english: string;
  /** `translate(english, dialect).text`. */
  pig: string;
  kind: 'word' | 'phrase';
  /** The tags of its words (union). */
  tags: readonly Tag[];
  caps: 'lower' | 'capitalised' | 'all';
}

export interface DrillVerdict {
  right: boolean;
  typed: string;
  /** Decode: the English we had in mind; encode: the Pig Latin. */
  expected: string;
  /** Decode, right answer: the words the player typed that we accepted ("eat" for "weat"). */
  accepted: string | null;
  /** Per word of the English, the rule that made its Pig Latin. */
  steps: readonly { english: string; pig: string; explanation: Explanation }[];
}

export interface DrillSetup {
  kind: DrillKind;
  dialect: Dialect;
  seed: string;
}

type Topic = 'vowel' | 'single' | 'cluster' | 'qu' | 'y' | 'capitalised' | 'phrase';

/** The climb through the first ten prompts, one topic each. */
const CLIMB: readonly Topic[] = [
  'vowel',
  'vowel',
  'single',
  'single',
  'cluster',
  'cluster',
  'qu',
  'y',
  'capitalised',
  'phrase',
];

/** After the climb, prompts 4 to 8 come round again in this order, a phrase breaking in. */
const RUSH_WORD_CYCLE: readonly Topic[] = ['cluster', 'cluster', 'qu', 'y', 'capitalised'];

/** Every phrase is in capitals, so a Calm round's one phrase can earn "Loud and clear". */
const ALL_CAPS_PHRASE_EVERY = 1;
const RUSH_PHRASE_EVERY = 3;
const RUSH_ALL_CAPS_EVERY = 7;

const VOWEL_LETTERS = { min: 3, max: 5 } as const;
const COMMON_SIZE = 20;
/** Each Rush lap draws from a longer easy-to-hard stretch of the pool. */
const RUSH_START_SHARE = 0.35;
const RUSH_SHARE_PER_LAP = 0.15;
/** Small pools make a tag's words repeat sooner, so give up on freshness only after this. */
const FRESH_TRIES = 40;

const TRAILING_MARKS = /[.,!?]+$/;

function topicAt(index: number): Topic {
  if (index < CLIMB.length) return CLIMB[index]!;
  if (index % RUSH_PHRASE_EVERY === 0) return 'phrase';
  const wordsBefore = index - CLIMB.length - Math.floor((index - CLIMB.length) / RUSH_PHRASE_EVERY);
  return RUSH_WORD_CYCLE[wordsBefore % RUSH_WORD_CYCLE.length]!;
}

function lapOf(index: number): number {
  return index < CLIMB.length ? 0 : Math.floor((index - CLIMB.length) / RUSH_WORD_CYCLE.length) + 1;
}

function capitalise(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

function poolFor(topic: Topic): readonly string[] {
  switch (topic) {
    case 'vowel':
      return answerPool('vowel', COMMON_SIZE).filter(
        (w) => w.length >= VOWEL_LETTERS.min && w.length <= VOWEL_LETTERS.max,
      );
    case 'single':
      return answerPool('single', COMMON_SIZE);
    case 'cluster':
      return answerPool('cluster');
    case 'qu':
    case 'y': {
      const common = answerPool(topic, COMMON_SIZE);
      return common.length >= 12 ? common : answerPool(topic);
    }
    case 'capitalised':
      return answerPool(undefined, COMMON_SIZE).filter((w) => w.length >= 4 && w.length <= 7);
    case 'phrase':
      return PHRASES;
  }
}

/** The easy end of the pool in the climb, a wider and harder stretch with every Rush lap. */
function windowOf(pool: readonly string[], lap: number): readonly string[] {
  if (lap === 0) return pool;
  const share = Math.min(1, RUSH_START_SHARE + RUSH_SHARE_PER_LAP * lap);
  return pool.slice(0, Math.max(12, Math.ceil(pool.length * share)));
}

function pickFresh(pool: readonly string[], used: ReadonlySet<string>, rng: Rng): string {
  for (let attempt = 0; attempt < FRESH_TRIES; attempt++) {
    const word = rng.split(`try:${attempt}`).pick(pool);
    if (!used.has(word.toLowerCase())) return word;
  }
  return pool.find((word) => !used.has(word.toLowerCase())) ?? rng.pick(pool);
}

function wordsOf(text: string): string[] {
  return text
    .trim()
    .split(/\s+/)
    .map((word) => word.replace(TRAILING_MARKS, ''))
    .filter(Boolean);
}

/** The typed text as words: case, spacing and trailing `.,!?` do not matter. */
function normalise(text: string): string[] {
  return wordsOf(text.toLowerCase());
}

function capsOf(topic: Topic, index: number, phraseNumber: number): DrillPrompt['caps'] {
  if (index >= CLIMB.length && index % RUSH_ALL_CAPS_EVERY === 0) return 'all';
  if (topic === 'phrase' && phraseNumber % ALL_CAPS_PHRASE_EVERY === 0) return 'all';
  return topic === 'capitalised' ? 'capitalised' : 'lower';
}

function explainSteps(english: string, dialect: Dialect): DrillVerdict['steps'] {
  return wordsOf(english).map((word) => ({
    english: word,
    pig: pigWord(word, dialect),
    explanation: explain(word, dialect),
  }));
}

/**
 * A drill of Decode or Encode prompts. Prompts are made on demand and remembered: the same
 * seed always gives the same prompt at an index, and no word or phrase comes twice.
 */
export function createDrill(setup: DrillSetup): {
  prompt(index: number): DrillPrompt;
  check(prompt: DrillPrompt, typed: string): DrillVerdict;
} {
  const root = createRng(`oinkway-drill:${setup.seed}:${setup.kind}:${setup.dialect}`);
  const made: DrillPrompt[] = [];
  const used = new Set<string>();
  let phrasesSoFar = 0;

  function make(index: number): DrillPrompt {
    const topic = topicAt(index);
    const phraseNumber = topic === 'phrase' ? ++phrasesSoFar : 0;
    const pool = windowOf(poolFor(topic), lapOf(index));
    const base = pickFresh(pool, used, root.split(`prompt:${index}`));
    used.add(base.toLowerCase());
    const caps = capsOf(topic, index, phraseNumber);
    const english =
      caps === 'all' ? base.toUpperCase() : caps === 'capitalised' ? capitalise(base) : base;
    const tags = [...new Set(wordsOf(english).flatMap((word) => tagsOf(word)))];
    return {
      index,
      english,
      pig: translate(english, setup.dialect).text,
      kind: topic === 'phrase' ? 'phrase' : 'word',
      tags,
      caps,
    };
  }

  return {
    prompt(index) {
      if (!Number.isInteger(index) || index < 0) throw new RangeError(`bad prompt index ${index}`);
      while (made.length <= index) made.push(make(made.length));
      return made[index]!;
    },

    check(prompt, typed) {
      const typedWords = normalise(typed);
      const englishWords = wordsOf(prompt.english);
      const steps = explainSteps(prompt.english, setup.dialect);
      if (setup.kind === 'encode') {
        const expected = normalise(prompt.pig);
        const right =
          typedWords.length === expected.length && typedWords.every((w, i) => w === expected[i]);
        return { right, typed, expected: prompt.pig, accepted: null, steps };
      }
      const right =
        typedWords.length === englishWords.length &&
        typedWords.every(
          (word, i) =>
            word === englishWords[i]!.toLowerCase() ||
            accepts(word, pigWord(englishWords[i]!, setup.dialect), setup.dialect, isWord),
        );
      return {
        right,
        typed,
        expected: prompt.english,
        accepted: right ? typedWords.join(' ') : null,
        steps,
      };
    },
  };
}
