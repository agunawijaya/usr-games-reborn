// Adapted from rxp.c / quiz.c of BSD quiz (Jim R. Oldroyd, The Instruction Set; 1991, 1993 The Regents of the University of California). BSD licence: see LICENSES/.

/*
 * The original's round, reproduced: the same way of picking the next question, the same scoring,
 * and the tutorial's habit of bringing missed questions back. Every function returns a new state;
 * the random stream travels inside the state so a round replays exactly from its seed.
 */

import { createRng, restoreRng, type Rng, type RngState } from '@usr-games/kit';
import { makeChoices } from './choices.ts';
import type { Direction, QuestionItem } from './directions.ts';
import { fold } from './fold.ts';
import { judge, type Verdict } from './judge.ts';

export type AnswerMode = 'typed' | 'choice';

export interface ClassicOptions {
  readonly mode: AnswerMode;
  readonly length: number;
  readonly tutorial: boolean;
}

/**
 * Plain data. `direction` is carried along so the other functions need only the state; to save a
 * round, use saveClassic and resumeClassic, which leave the (large) direction out.
 */
export interface ClassicState {
  readonly direction: Direction;
  readonly options: ClassicOptions;
  readonly seed: string;
  readonly rng: RngState;
  /** The original's qsize: the range new questions are drawn from; it shrinks as items finish. */
  readonly remaining: number;
  readonly asked: readonly boolean[];
  readonly answered: readonly boolean[];
  readonly finished: number;
  readonly current: number | null;
  readonly choiceOptions: readonly string[] | null;
  readonly choiceCorrect: number;
  readonly rights: number;
  readonly wrongs: number;
  readonly extraGuesses: number;
  readonly forgiven: number;
  readonly reveals: number;
}

export type SavedClassic = Omit<ClassicState, 'direction'>;

export interface ClassicQuestion {
  readonly number: number;
  readonly item: QuestionItem;
  readonly options?: readonly string[];
}

export interface Tally {
  readonly rights: number;
  readonly wrongs: number;
  readonly extraGuesses: number;
  readonly forgiven: number;
  readonly reveals: number;
  readonly percent: number;
}

/** The chance, out of 100, that tutorial mode does not repeat a missed question (draw > 20). */
const TUTORIAL_FRESH_DRAW_ABOVE = 20;

type Draft = { -readonly [Key in keyof ClassicState]: ClassicState[Key] };

function draftOf(state: ClassicState): Draft {
  return { ...state, asked: [...state.asked], answered: [...state.answered] };
}

export interface Selection {
  readonly remaining: number;
  readonly asked: readonly boolean[];
  readonly answered: readonly boolean[];
  readonly tutorial: boolean;
}

/**
 * The original's selection loop (quiz.c): start at a random place in the remaining range, walk
 * forward to the first unanswered item, and when the walk falls off the end shrink the range to
 * that start. In tutorial mode most draws walk on to an item already asked and missed.
 * Returns the chosen index (null when nothing is left) and the possibly shrunken range.
 */
export function selectNext(
  selection: Selection,
  rng: Pick<Rng, 'nextUint32'>,
): { index: number | null; remaining: number } {
  const { asked, answered, tutorial } = selection;
  let remaining = selection.remaining;
  for (;;) {
    if (remaining === 0) return { index: null, remaining };
    const start = rng.nextUint32() % remaining;
    let at = start;
    while (at < answered.length && answered[at]) at++;
    if (at >= answered.length) {
      remaining = start;
      continue;
    }
    if (tutorial && rng.nextUint32() % 100 > TUTORIAL_FRESH_DRAW_ABOVE) {
      while (at < answered.length && (!asked[at] || answered[at])) at++;
      if (at >= answered.length) continue;
    }
    return { index: at, remaining };
  }
}

/**
 * Picks the next index. Items in `excluded` count as answered for this one pick; if that leaves
 * nothing, the exclusion is dropped so a round never ends just because of it.
 */
function pickIndex(
  draft: Draft,
  rng: Rng,
  excluded: ReadonlySet<number>,
): { index: number | null; remaining: number } {
  const selection = { ...draft, tutorial: draft.options.tutorial };
  if (excluded.size === 0) return selectNext(selection, rng);
  const blocked = draft.answered.map((done, at) => done || excluded.has(at));
  const first = selectNext({ ...selection, answered: blocked }, rng);
  // The range may have shrunk only because of the excluded item, so keep the full range.
  if (first.index !== null) return { index: first.index, remaining: draft.remaining };
  return selectNext(selection, rng);
}

function present(draft: Draft, rng: Rng, excluded: ReadonlySet<number> = new Set()): void {
  let at: number | null = null;
  if (draft.finished < draft.options.length) {
    const next = pickIndex(draft, rng, excluded);
    draft.remaining = next.remaining;
    at = next.index;
  }
  draft.current = at;
  draft.choiceOptions = null;
  draft.choiceCorrect = -1;
  if (at === null) return;
  (draft.asked as boolean[])[at] = true;
  if (draft.options.mode === 'choice') {
    const item = draft.direction.items[at] as QuestionItem;
    const choices = makeChoices(draft.direction, item, rng);
    draft.choiceOptions = choices.options;
    draft.choiceCorrect = choices.correct;
  }
}

export function startClassic(
  direction: Direction,
  seed: string,
  options: ClassicOptions,
): ClassicState {
  const rng = createRng(seed);
  const draft: Draft = {
    direction,
    options,
    seed,
    rng: rng.state(),
    remaining: direction.items.length,
    asked: direction.items.map(() => false),
    answered: direction.items.map(() => false),
    finished: 0,
    current: null,
    choiceOptions: null,
    choiceCorrect: -1,
    rights: 0,
    wrongs: 0,
    extraGuesses: 0,
    forgiven: 0,
    reveals: 0,
  };
  advance(draft, rng);
  return draft;
}

export function currentQuestion(state: ClassicState): ClassicQuestion | null {
  if (state.current === null) return null;
  const item = state.direction.items[state.current] as QuestionItem;
  const question = { number: state.finished + 1, item };
  return state.choiceOptions ? { ...question, options: state.choiceOptions } : question;
}

function markDone(draft: Draft, at: number): void {
  (draft.answered as boolean[])[at] = true;
  draft.finished++;
}

/** Moves to the next question and stores where the random stream stopped. */
function advance(draft: Draft, rng: Rng, excluded: ReadonlySet<number> = new Set()): void {
  present(draft, rng, excluded);
  draft.rng = rng.state();
}

export function submit(
  state: ClassicState,
  input: string,
): { state: ClassicState; verdict: Verdict; advanced: boolean } {
  if (state.current === null) return { state, verdict: { kind: 'wrong' }, advanced: false };
  const at = state.current;
  const item = state.direction.items[at] as QuestionItem;
  const verdict = judge(input, item, state.direction);
  const draft = draftOf(state);

  if (verdict.kind === 'wrong') {
    draft.extraGuesses++;
    return { state: draft, verdict, advanced: false };
  }

  if (verdict.kind === 'reveal') {
    draft.wrongs++;
    draft.reveals++;
    // Outside the tutorial a revealed question is spent; inside it can come round again.
    if (!state.options.tutorial) markDone(draft, at);
  } else {
    draft.rights++;
    if (verdict.kind === 'forgiven') draft.forgiven++;
    markDone(draft, at);
  }
  advance(draft, restoreRng(state.rng));
  return { state: draft, verdict, advanced: true };
}

export function choose(
  state: ClassicState,
  optionIndex: number,
): { state: ClassicState; verdict: Verdict; advanced: true } {
  if (state.current === null || state.choiceOptions === null) {
    throw new Error('choose needs a multiple-choice question in progress');
  }
  const at = state.current;
  const item = state.direction.items[at] as QuestionItem;
  const draft = draftOf(state);
  let verdict: Verdict;
  if (optionIndex === state.choiceCorrect) {
    draft.rights++;
    markDone(draft, at);
    verdict = { kind: 'right', exact: true, shown: item.answer.shown };
  } else {
    draft.wrongs++;
    if (!state.options.tutorial) markDone(draft, at);
    verdict = { kind: 'wrong' };
  }
  advance(draft, restoreRng(state.rng));
  return { state: draft, verdict, advanced: true };
}

export function scorePercent(rights: number, wrongs: number, extraGuesses: number): number {
  const total = rights + wrongs + extraGuesses;
  return total === 0 ? 0 : Math.floor((rights * 100) / total);
}

export function tally(state: ClassicState): Tally {
  return {
    rights: state.rights,
    wrongs: state.wrongs,
    extraGuesses: state.extraGuesses,
    forgiven: state.forgiven,
    reveals: state.reveals,
    percent: scorePercent(state.rights, state.wrongs, state.extraGuesses),
  };
}

export function saveClassic(state: ClassicState): SavedClassic {
  const { direction, ...saved } = state;
  void direction;
  return saved;
}

export function resumeClassic(saved: SavedClassic, direction: Direction): ClassicState {
  return { ...saved, direction };
}

/** The direction with ask and answer swapped, if the subject offers it. */
export function reverseOf(direction: Direction, all: readonly Direction[]): Direction | undefined {
  return all.find(
    (other) =>
      other.subject.id === direction.subject.id &&
      other.ask.index === direction.answer.index &&
      other.answer.index === direction.ask.index,
  );
}

/** Can this round flip to `reversed` in its answer mode? */
export function canFlip(state: ClassicState, reversed: Direction | undefined): boolean {
  if (!reversed) return false;
  return state.options.mode === 'typed' ? reversed.typed : reversed.choice;
}

/**
 * The subject's rows that make up one item: every row sharing the item's prompt in the asking
 * column (rows with the same prompt are grouped into one item), skipping rows an item ignores.
 */
function rowsOfItem(direction: Direction, item: QuestionItem): number[] {
  const { ask, answer, subject } = direction;
  const promptKey = fold(ask.kind, item.prompt.shown);
  return subject.rows
    .filter((row) => {
      const prompt = row.cells[ask.index];
      return prompt && row.cells[answer.index] && fold(ask.kind, prompt.shown) === promptKey;
    })
    .map((row) => row.index);
}

function rowsOfFlags(direction: Direction, flags: readonly boolean[]): Set<number> {
  const rows = new Set<number>();
  direction.items.forEach((item, at) => {
    if (flags[at]) for (const row of rowsOfItem(direction, item)) rows.add(row);
  });
  return rows;
}

/**
 * Turns the board over. Progress is carried across by row: an item of the new direction counts
 * as answered (and asked) when any row that forms it was finished (or asked) in the old one.
 * The question on the board is put back unspent, and the next one comes from a different row so
 * the flip never shows the answer to the question you were just asked.
 */
export function flipClassic(state: ClassicState, reversed: Direction): ClassicState {
  const oldDirection = state.direction;
  const onBoard =
    state.current === null
      ? new Set<number>()
      : new Set(rowsOfItem(oldDirection, oldDirection.items[state.current] as QuestionItem));
  const asked = state.asked.map((flag, at) => flag && at !== state.current);
  const finishedRows = rowsOfFlags(oldDirection, state.answered);
  const askedRows = rowsOfFlags(oldDirection, asked);

  const rowsPerItem = reversed.items.map((item) => rowsOfItem(reversed, item));
  const draft: Draft = {
    ...state,
    direction: reversed,
    remaining: reversed.items.length,
    asked: rowsPerItem.map((rows) => rows.some((row) => askedRows.has(row))),
    answered: rowsPerItem.map((rows) => rows.some((row) => finishedRows.has(row))),
    current: null,
    choiceOptions: null,
    choiceCorrect: -1,
  };
  if (state.current === null) return draft;

  const excluded = new Set<number>();
  rowsPerItem.forEach((rows, at) => {
    if (rows.some((row) => onBoard.has(row))) excluded.add(at);
  });
  advance(draft, restoreRng(state.rng), excluded);
  return draft;
}
