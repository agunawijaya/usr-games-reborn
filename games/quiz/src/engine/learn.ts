/*
 * Learn mode: Leitner boxes decide when a question comes back, and the original tutorial's
 * rhythm (most draws revisit what was missed, a few bring something new) decides what is next.
 */

import { addDays, type Rng } from '@usr-games/kit';
import { directionKey, type Direction, type QuestionItem } from './directions.ts';

export interface LearnCard {
  readonly box: number;
  readonly due: string;
  readonly seen: number;
  readonly right: number;
}

export type LearnStore = Readonly<Record<string, Readonly<Record<string, LearnCard>>>>;

/** Days until a card comes back, by box. */
const BOX_INTERVALS_IN_DAYS = [0, 1, 2, 4, 8, 16] as const;
const TOP_BOX = BOX_INTERVALS_IN_DAYS.length - 1;

/** The same "draw above 20" as the original tutorial: about four draws in five revisit. */
const REVISIT_DRAW_ABOVE = 20;

function cardOf(
  store: LearnStore,
  direction: Direction,
  item: QuestionItem,
): LearnCard | undefined {
  return store[directionKey(direction)]?.[item.key];
}

export function learnPick(
  store: LearnStore,
  direction: Direction,
  today: string,
  missedThisSession: ReadonlySet<string>,
  rng: Rng,
): QuestionItem {
  const revisit: QuestionItem[] = [];
  const fresh: QuestionItem[] = [];
  for (const item of direction.items) {
    const card = cardOf(store, direction, item);
    const isDue = card !== undefined && card.due <= today;
    if (missedThisSession.has(item.key) || isDue) revisit.push(item);
    else fresh.push(item);
  }
  const wantsRevisit = rng.nextUint32() % 100 > REVISIT_DRAW_ABOVE;
  const [preferred, other] = wantsRevisit ? [revisit, fresh] : [fresh, revisit];
  return rng.pick(preferred.length > 0 ? preferred : other);
}

export function learnRecord(
  store: LearnStore,
  direction: Direction,
  item: QuestionItem,
  correct: boolean,
  today: string,
): LearnStore {
  const key = directionKey(direction);
  const before = cardOf(store, direction, item) ?? { box: 0, due: today, seen: 0, right: 0 };
  const box = correct ? Math.min(before.box + 1, TOP_BOX) : 0;
  const after: LearnCard = {
    box,
    due: addDays(today, BOX_INTERVALS_IN_DAYS[box] ?? 0),
    seen: before.seen + 1,
    right: before.right + (correct ? 1 : 0),
  };
  return { ...store, [key]: { ...store[key], [item.key]: after } };
}

export function mastery(store: LearnStore, direction: Direction): number {
  if (direction.items.length === 0) return 0;
  const boxes = direction.items.map((item) => cardOf(store, direction, item)?.box ?? 0);
  const total = boxes.reduce((sum, box) => sum + box, 0);
  return total / (boxes.length * TOP_BOX);
}
