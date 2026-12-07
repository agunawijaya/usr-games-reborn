/*
 * Blitz: an endless run of mixed-subject questions, scored with a combo. The clock belongs to
 * the caller; nothing here reads the time.
 */

import { createRng } from '@usr-games/kit';
import type { Subject } from './bank.ts';
import { askQuestion, chooseDirection, playableDirections, type DailyQuestion } from './daily.ts';
import type { Direction } from './directions.ts';

export type BlitzQuestion = DailyQuestion;

export interface BlitzEvent {
  readonly correct: boolean;
  readonly how: 'typed' | 'choice';
}

export interface BlitzProgress {
  readonly score: number;
  /** Rights in a row since the last wrong answer. */
  readonly streak: number;
  readonly bestStreak: number;
  /** The multiplier the next right answer would earn. */
  readonly combo: number;
}

const NO_REPEAT_WINDOW = 50;
const REVERSE_CHANCE_BLITZ = 0.5;
const ATTEMPTS_BEFORE_ALLOWING_REPEAT = 30;
const TYPED_POINTS = 100;
const CHOICE_POINTS = 60;
const STREAK_PER_COMBO_STEP = 5;
const COMBO_STEP = 0.5;
const MAX_COMBO = 3;

export function comboFor(streak: number): number {
  return Math.min(MAX_COMBO, 1 + Math.floor(streak / STREAK_PER_COMBO_STEP) * COMBO_STEP);
}

/** Questions forever. An item is not repeated within the last 50 unless the shelf is too small. */
export function* blitzStream(
  subjects: readonly Subject[],
  seed: string,
): Generator<BlitzQuestion, never, void> {
  const rng = createRng(seed);
  const shelf = subjects
    .map((subject) => playableDirections(subject))
    .filter((directions) => directions.length > 0);
  if (shelf.length === 0)
    throw new RangeError('Blitz needs at least one subject with a playable direction');

  const recent: string[] = [];
  for (;;) {
    let choice: { direction: Direction; rowKey: string; itemIndex: number } | null = null;
    for (let attempt = 0; attempt <= ATTEMPTS_BEFORE_ALLOWING_REPEAT; attempt++) {
      const direction = chooseDirection(rng.pick(shelf), rng.chance(REVERSE_CHANCE_BLITZ));
      if (!direction) continue;
      const itemIndex = rng.int(0, direction.items.length - 1);
      const row = direction.items[itemIndex]?.row;
      const rowKey = `${direction.subject.id}#${row?.index ?? itemIndex}`;
      choice = { direction, rowKey, itemIndex };
      if (!recent.includes(rowKey)) break;
    }
    if (!choice) continue;
    recent.push(choice.rowKey);
    if (recent.length > NO_REPEAT_WINDOW) recent.shift();
    const item = choice.direction.items[choice.itemIndex];
    if (item) yield askQuestion(choice.direction, item, rng);
  }
}

export function blitzProgress(events: readonly BlitzEvent[]): BlitzProgress {
  let score = 0;
  let streak = 0;
  let bestStreak = 0;
  for (const event of events) {
    if (!event.correct) {
      streak = 0;
      continue;
    }
    // The combo is earned by the streak so far, so the fifth right in a row is the last at ×1.
    score += Math.round((event.how === 'typed' ? TYPED_POINTS : CHOICE_POINTS) * comboFor(streak));
    streak++;
    bestStreak = Math.max(bestStreak, streak);
  }
  return { score, streak, bestStreak, combo: comboFor(streak) };
}

export function blitzScore(events: readonly BlitzEvent[]): number {
  return blitzProgress(events).score;
}
