import { VOCAB_DEFLATED } from '../../data/vocab.data';
import { inflateHex, unpackWords } from '../../lib/wordpack';
import {
  ANSWER_MAX_SIZE,
  difficultyOf,
  MAX_ANSWER_LETTERS,
  MIN_ANSWER_LETTERS,
  type Tag,
  tagsOf,
} from './wordtags';

export { difficultyOf };

interface Vocabulary {
  common: ReadonlySet<string>;
  answers: ReadonlyArray<{ word: string; size: number; tags: readonly Tag[] }>;
}

let loading: Promise<Vocabulary> | null = null;
let loaded: Vocabulary | null = null;

function build(text: string): Vocabulary {
  const common = new Set<string>();
  const answers: Array<{ word: string; size: number; tags: readonly Tag[] }> = [];
  unpackWords(text, (word, size) => {
    common.add(word);
    if (
      size <= ANSWER_MAX_SIZE &&
      word.length >= MIN_ANSWER_LETTERS &&
      word.length <= MAX_ANSWER_LETTERS
    ) {
      answers.push({ word, size, tags: tagsOf(word) });
    }
  });
  answers.sort((a, b) => difficultyOf(a.word) - difficultyOf(b.word) || (a.word < b.word ? -1 : 1));
  return { common, answers };
}

/**
 * Inflates the bundled list once. The browser can only inflate asynchronously, so call this
 * (and wait) before `isWord` or `answerPool`.
 */
export function loadVocab(): Promise<void> {
  loading ??= inflateHex(VOCAB_DEFLATED).then((text) => {
    loaded = build(text);
    return loaded;
  });
  return loading.then(() => undefined);
}

function vocabulary(): Vocabulary {
  if (!loaded) throw new Error('vocabulary not loaded: await loadVocab() first');
  return loaded;
}

/** Whether a lower-case word is in the common dictionary (size 50 or smaller). */
export function isWord(word: string): boolean {
  return vocabulary().common.has(word);
}

/**
 * Answer words (3–9 letters, SCOWL size 35 or smaller) that carry `tier`, easiest first; every
 * answer word when no tier is given. `maxSize` narrows the pool to commoner words (10, 20, 35).
 */
export function answerPool(tier?: Tag, maxSize: number = ANSWER_MAX_SIZE): readonly string[] {
  return vocabulary()
    .answers.filter((a) => a.size <= maxSize && (tier === undefined || a.tags.includes(tier)))
    .map((a) => a.word);
}
