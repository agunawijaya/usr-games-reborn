/*
 * Decides whether a typed answer is right: first by the original's own matcher, then by the
 * forgiving comparison, and finally by allowing a typo when nothing else could have been meant.
 */

import type { Cell } from './bank.ts';
import type { Direction, QuestionItem } from './directions.ts';
import { editDistance, fold, typoAllowance } from './fold.ts';
import { matchPattern } from './pattern.ts';

export type Verdict =
  | { readonly kind: 'right'; readonly exact: boolean; readonly shown: string }
  | { readonly kind: 'forgiven'; readonly meant: string; readonly shown: string }
  | { readonly kind: 'wrong'; readonly otherAnswer?: string }
  | { readonly kind: 'reveal'; readonly shown: string };

interface Closest {
  readonly distance: number;
  readonly spelling: string;
  readonly cell: Cell;
}

function otherItems(item: QuestionItem, direction: Direction): QuestionItem[] {
  return direction.items.filter((other) => other.key !== item.key);
}

function findOtherAnswer(
  input: string,
  folded: string,
  others: readonly QuestionItem[],
): string | undefined {
  for (const other of others) {
    for (const cell of other.accepted) {
      if (cell.folded.includes(folded) || matchPattern(cell.pattern, input)) return cell.shown;
    }
  }
  return undefined;
}

function closestSpelling(folded: string, item: QuestionItem, direction: Direction): Closest | null {
  const kind = direction.answer.kind;
  let best: Closest | null = null;
  for (const cell of item.accepted) {
    for (const spelling of cell.spellings) {
      const target = fold(kind, spelling);
      const allowance = typoAllowance(kind, target);
      if (allowance === 0) continue;
      const distance = editDistance(folded, target, allowance);
      if (distance <= allowance && (best === null || distance < best.distance)) {
        best = { distance, spelling, cell };
      }
    }
  }
  return best;
}

/** True when another answer in the direction is at least as near to what was typed. */
function someOtherAnswerIsAsClose(
  folded: string,
  closest: Closest,
  item: QuestionItem,
  others: readonly QuestionItem[],
): boolean {
  const ownAnswers = new Set(item.accepted.flatMap((cell) => cell.folded));
  for (const other of others) {
    for (const cell of other.accepted) {
      for (const candidate of cell.folded) {
        if (ownAnswers.has(candidate)) continue;
        if (editDistance(folded, candidate, closest.distance) <= closest.distance) return true;
      }
    }
  }
  return false;
}

export function judge(input: string, item: QuestionItem, direction: Direction): Verdict {
  const typed = input.trim();
  if (typed.length === 0) return { kind: 'reveal', shown: item.answer.shown };

  const exactCell = item.accepted.find((cell) => matchPattern(cell.pattern, typed));
  if (exactCell) return { kind: 'right', exact: true, shown: exactCell.shown };

  const folded = fold(direction.answer.kind, typed);
  const foldedCell = item.accepted.find((cell) => cell.folded.includes(folded));
  if (foldedCell) return { kind: 'right', exact: false, shown: foldedCell.shown };

  const others = otherItems(item, direction);
  const otherAnswer = findOtherAnswer(typed, folded, others);
  if (otherAnswer !== undefined) return { kind: 'wrong', otherAnswer };

  const closest = closestSpelling(folded, item, direction);
  if (closest && !someOtherAnswerIsAsClose(folded, closest, item, others)) {
    return { kind: 'forgiven', meant: closest.spelling, shown: closest.cell.shown };
  }
  return { kind: 'wrong' };
}
