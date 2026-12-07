/*
 * Multiple-choice options: the right answer among look-alikes drawn from the same column, so a
 * choice question is a real question and never a giveaway.
 */

import type { Rng } from '@usr-games/kit';
import type { Cell } from './bank.ts';
import type { Direction, QuestionItem } from './directions.ts';
import { fold } from './fold.ts';
import { matchPattern } from './pattern.ts';

const DEFAULT_OPTION_COUNT = 4;
const BEST_POOL_SIZE = 8;
const WORD_COUNT_WEIGHT = 3;

function wordCount(text: string): number {
  return text.split(/\s+/).filter((word) => word.length > 0).length;
}

/** How far a candidate is from the right answer; smaller is more plausible. */
function distanceFrom(direction: Direction, correct: Cell, candidate: Cell): number {
  if (direction.answer.kind === 'number') {
    return Math.abs(Number(correct.shown) - Number(candidate.shown));
  }
  return (
    Math.abs(correct.shown.length - candidate.shown.length) +
    WORD_COUNT_WEIGHT * Math.abs(wordCount(correct.shown) - wordCount(candidate.shown))
  );
}

function givesAwayAnotherRightAnswer(item: QuestionItem, candidate: Cell): boolean {
  return item.accepted.some(
    (cell) =>
      cell.folded.some((text) => candidate.folded.includes(text)) ||
      matchPattern(cell.pattern, candidate.shown),
  );
}

function usableDistractors(direction: Direction, item: QuestionItem): Cell[] {
  const kind = direction.answer.kind;
  const taken = new Set([fold(kind, item.answer.shown)]);
  const cells: Cell[] = [];
  for (const other of direction.items) {
    if (other.key === item.key) continue;
    const candidate = other.answer;
    const canonical = fold(kind, candidate.shown);
    if (taken.has(canonical) || givesAwayAnotherRightAnswer(item, candidate)) continue;
    taken.add(canonical);
    cells.push(candidate);
  }
  return cells;
}

export function makeChoices(
  direction: Direction,
  item: QuestionItem,
  rng: Rng,
  count: number = DEFAULT_OPTION_COUNT,
): { options: string[]; correct: number } {
  const pool = rng
    .shuffle(usableDistractors(direction, item))
    .map((cell) => ({ cell, distance: distanceFrom(direction, item.answer, cell) }))
    .sort((a, b) => a.distance - b.distance)
    .slice(0, Math.max(BEST_POOL_SIZE, count - 1));
  const distractors = rng.shuffle(pool).slice(0, count - 1);

  const correctText = item.answer.shown;
  const options = rng.shuffle([correctText, ...distractors.map((entry) => entry.cell.shown)]);
  return { options, correct: options.indexOf(correctText) };
}
